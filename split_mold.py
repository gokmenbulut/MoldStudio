"""Experimental two-part rigid negative mold for closed STL masters.

Uses Manifold boolean operations. No automated undercut, release, material or
thermal analysis. A mold may be geometrically valid but physically unusable.
"""
from dataclasses import dataclass,asdict
from pathlib import Path
import math
import json
import numpy as np
import trimesh
from moldstudio import Settings,load_master,protect_source
from demold import estimate_release


@dataclass(frozen=True)
class SplitSettings:
    margin: float = 12.0
    split_fraction: float = 0.5
    pin_radius: float = 2.5
    pin_height: float = 4.0
    pin_clearance: float = 0.25
    pour_radius: float = 3.0
    pour_x: float = 0.0
    pour_y: float = 0.0
    vent_radius: float = 0.0
    vent_x: float = 0.0
    vent_y: float = 0.0

    def validate(self):
        for k,v in asdict(self).items():
            if not math.isfinite(v):raise ValueError(f'{k} must be finite')
        for k in ('margin','pin_radius','pin_height','pin_clearance','pour_radius'):
            if getattr(self,k)<=0:raise ValueError(f'{k} must be positive')
        if not 0.05<=self.split_fraction<=0.95:raise ValueError('Split fraction must be 0.05 to 0.95')
        if self.vent_radius<0:raise ValueError('Vent radius cannot be negative')
        if self.margin/2<=self.pin_radius+self.pin_clearance:raise ValueError('Margin too small for pins')
        if self.pin_height+self.pin_clearance>=self.margin:raise ValueError('Pin too tall for mold margin')


def solid(mesh,label):
    if not isinstance(mesh,trimesh.Trimesh) or not mesh.is_volume:
        raise ValueError(f'{label} is not a closed positive-volume mesh')
    return mesh


def block(lo,hi):
    lo,hi=np.asarray(lo),np.asarray(hi)
    return trimesh.creation.box(extents=hi-lo,transform=trimesh.transformations.translation_matrix((lo+hi)/2))


def cyl(x,y,z0,z1,r):
    return trimesh.creation.cylinder(radius=r,height=z1-z0,sections=64,
            transform=trimesh.transformations.translation_matrix([x,y,(z0+z1)/2]))


def difference(mesh,cutters,label):
    return solid(trimesh.boolean.difference([mesh,*cutters],engine='manifold'),label)


def channel(master,x,y,r,split_z,top,lo,hi,label):
    if x-r<=lo[0] or x+r>=hi[0] or y-r<=lo[1] or y+r>=hi[1]:
        raise ValueError(f'{label} would break a side wall')
    probe=cyl(x,y,split_z,top+1,r)
    hit=trimesh.boolean.intersection([master,probe],engine='manifold',check_volume=True)
    if not isinstance(hit,trimesh.Trimesh) or not len(hit.faces) or hit.volume<=1e-5:
        raise ValueError(f'{label} does not meet the master above the split; adjust X/Y')
    # Start slightly inside the topmost intersection to keep the channel connected.
    z0=max(split_z,float(hit.bounds[1,2])-min(0.5,r/2))
    if z0>=top:raise ValueError(f'{label} cannot reach cavity')
    result=cyl(x,y,z0,top+1,r)
    contact=trimesh.boolean.intersection([master,result],engine='manifold')
    if not len(contact.faces) or contact.volume<=1e-5:
        raise ValueError(f'{label} contact is too small; adjust channel')
    return result


def generate_split(path,s=SplitSettings(),model=Settings()):
    s.validate();model.validate()
    if model.envelope_only:raise ValueError('Split mold requires a closed solid; disable envelope-only mode')
    if model.copies_x!=1 or model.copies_y!=1:raise ValueError('Split mold supports one master')
    master=load_master(path,model)
    if len(master.faces)>300000:raise ValueError('Simplify master to at most 300000 triangles')
    b0,b1=master.bounds
    lo=b0-s.margin;hi=b1+s.margin
    z=float(b0[2]+s.split_fraction*(b1[2]-b0[2]))
    lower=difference(block(lo,[hi[0],hi[1],z]),[master],'lower cavity')
    upper=difference(block([lo[0],lo[1],z],hi),[master],'upper cavity')
    gates=[channel(master,s.pour_x,s.pour_y,s.pour_radius,z,hi[2],lo,hi,'Pour channel')]
    if s.vent_radius:
        if math.hypot(s.vent_x-s.pour_x,s.vent_y-s.pour_y)<=s.vent_radius+s.pour_radius:
            raise ValueError('Pour and vent channels overlap')
        gates.append(channel(master,s.vent_x,s.vent_y,s.vent_radius,z,hi[2],lo,hi,'Vent channel'))
    pins=[];holes=[];positions=[]
    for x in (b0[0]-s.margin/2,b1[0]+s.margin/2):
        y=float((b0[1]+b1[1])/2)
        pins.append(cyl(x,y,z-1,z+s.pin_height,s.pin_radius))
        holes.append(cyl(x,y,z-0.1,z+s.pin_height+s.pin_clearance,s.pin_radius+s.pin_clearance))
        for gate in gates:
            if math.hypot(x-gate.centroid[0],y-gate.centroid[1])<=s.pin_radius+s.pin_clearance+max(s.pour_radius,s.vent_radius):
                raise ValueError('Channel too close to alignment pin')
        positions.append([float(x),y])
    lower=solid(trimesh.boolean.union([lower,*pins],engine='manifold'),'lower with pins')
    upper=difference(upper,[*holes,*gates],'upper with channels')
    if len(lower.split())!=1 or len(upper.split())!=1:raise ValueError('Mold half is disconnected; adjust split or margin')
    report={'status':'experimental_rigid_negative_not_physically_validated',
            'model_mm':[round(float(x),3) for x in master.extents],
            'split_z':round(z,3),'pin_centers_xy':positions,
            'release_screening':estimate_release(master,z),
            'lower_material_ml':round(float(lower.volume/1000),3),
            'upper_material_ml':round(float(upper.volume/1000),3),
            'casting_ml':round(float(master.volume/1000),3),
            'settings':asdict(s),'model_settings':asdict(model),
            'warning':'Sampled undercut screening is not a release guarantee. This is a rigid negative prototype, not an automatically validated silicone casting tool. Check material compatibility, orientation, draft, fit and venting before casting.'}
    return lower,upper,master,report


def export_split(path,output,s=SplitSettings(),model=Settings()):
    protect_source(path,output,('split-lower.stl','split-upper.stl','split-master-reference.stl','split-report.json'))
    lower,upper,master,report=generate_split(path,s,model)
    out=Path(output);out.mkdir(parents=True,exist_ok=True)
    for name,m in [('split-lower',lower),('split-upper',upper),('split-master-reference',master)]:
        m.export(out/(name+'.stl'))
    (out/'split-report.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    return report


if __name__=='__main__':
    import argparse
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('stl');parser.add_argument('--output',default='split-output')
    for k,v in asdict(SplitSettings()).items():parser.add_argument('--'+k.replace('_','-'),type=float,default=v)
    a=vars(parser.parse_args());p=a.pop('stl');out=a.pop('output')
    print(json.dumps(export_split(p,out,SplitSettings(**a)),indent=2))
