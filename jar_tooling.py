"""Experimental printable silicone casting tools for straight cylindrical jars.

Outer silicone is cast upside down around a solid master, secured to the tool floor.
Core silicone is cast separately in a stepped cup. A removable four-spoke bridge
supports its flange during final casting. Printed parts need sealing and real tests.
"""
from dataclasses import dataclass, asdict
from pathlib import Path
import math
import json
import numpy as np
import trimesh
from jar import JarSettings, profile_solid

@dataclass(frozen=True)
class ToolSettings:
    print_wall: float = 3.0
    print_floor: float = 3.0
    bridge_thickness: float = 4.0
    core_fit: float = 0.3
    flange_thickness: float = 5.0

    def validate(self, jar):
        jar.validate()
        for k,v in asdict(self).items():
            if not math.isfinite(v) or v <= 0:
                raise ValueError(f'{k} must be finite and positive')
        if jar.jar_wall < 4:
            raise ValueError('Experimental bridge requires jar wall of at least 4 mm')
        if jar.silicone_wall < 4:
            raise ValueError('Experimental bridge requires silicone wall of at least 4 mm')
        if self.core_fit >= min(1.0,jar.jar_wall/6):
            raise ValueError('Core fit is too large for bridge/flange geometry')


def bridge_mesh(radii, n, thickness):
    """Extrude a watertight polar grid with four radial spokes and four pour windows.
    Mesh contains only exterior faces; shared-cell internal faces are omitted.
    """
    rings=len(radii)
    if rings!=4 or any(a>=b for a,b in zip(radii,radii[1:])):
        raise ValueError('Bridge radii must be increasing')
    angles=np.arange(n)*2*math.pi/n
    unit=np.column_stack([np.cos(angles),np.sin(angles)])
    verts=[]
    for z in (0,thickness):
        for r in radii:verts.extend(np.column_stack([unit*r,np.full(n,z)]).tolist())
    def idx(z,k,i):return z*rings*n+k*n+i%n
    cells={(k,i) for k in range(3) for i in range(n)
           if k!=1 or min(i%(n//4),n//4-1-i%(n//4))<max(1,n//64)}
    faces=[]
    def quad(a,b,c,d):faces.extend([[a,b,c],[a,c,d]])
    for k,i in sorted(cells):
        j=i+1
        a,b,c,d=idx(0,k,i),idx(0,k+1,i),idx(0,k+1,j),idx(0,k,j)
        A,B,C,D=idx(1,k,i),idx(1,k+1,i),idx(1,k+1,j),idx(1,k,j)
        quad(d,c,b,a);quad(A,B,C,D)
        if (k-1,i) not in cells:quad(a,A,D,d)
        if (k+1,i) not in cells:quad(b,c,C,B)
        if (k,(i-1)%n) not in cells:quad(a,b,B,A)
        if (k,(i+1)%n) not in cells:quad(c,d,D,C)
    mesh=trimesh.Trimesh(vertices=verts,faces=faces,process=True)
    mesh.remove_unreferenced_vertices()
    if not mesh.is_volume:raise RuntimeError('Invalid bridge mesh')
    return mesh


def generate_tooling(s=JarSettings(),t=ToolSettings()):
    t.validate(s)
    n=s.segments;r=s.diameter/2;ri=r-s.jar_wall
    ro=r+s.silicone_wall
    f=t.print_floor;w=t.print_wall
    outer_depth=s.height+s.silicone_base
    # Inverted outer mold: flat master bottom equals the future jar's open rim.
    outer_box=profile_solid([(0,0),(ro+w,0),(ro+w,f+outer_depth),(ro,f+outer_depth),
                             (ro,f),(0,f)],n)
    outer_master=profile_solid([(0,0),(r,0),(r,s.height),(0,s.height)],n)
    outer_master.apply_translation([0,0,f])
    # Core flange is supported by a bridge on the silicone rim at the finished jar top.
    core_length=s.height-s.jar_base+t.bridge_thickness
    flange_r=ri+min(4.0,s.jar_wall/2)
    inner_ring_out=ri+min(2.0,s.jar_wall/3)
    core_height=core_length+t.flange_thickness
    core_box=profile_solid([(0,0),(flange_r+w,0),(flange_r+w,f+core_height),
                            (flange_r,f+core_height),(flange_r,f+core_length),
                            (ri,f+core_length),(ri,f),(0,f)],n)
    bridge=bridge_mesh([ri+t.core_fit,inner_ring_out,r+0.5,ro],n,t.bridge_thickness)
    core=profile_solid([(0,s.jar_base),(ri,s.jar_base),(ri,s.height+t.bridge_thickness),
                        (flange_r,s.height+t.bridge_thickness),
                        (flange_r,s.height+t.bridge_thickness+t.flange_thickness),
                        (0,s.height+t.bridge_thickness+t.flange_thickness)],n)
    outer=profile_solid([(0,-s.silicone_base),(ro,-s.silicone_base),(ro,s.height),
                         (r,s.height),(r,0),(0,0)],n)
    assembled_bridge=bridge.copy();assembled_bridge.apply_translation([0,0,s.height])
    finished=profile_solid([(0,0),(r,0),(r,s.height),(ri,s.height),(ri,s.jar_base),(0,s.jar_base)],n)
    parts={'print-outer-box':outer_box,'print-outer-master':outer_master,
           'print-core-box':core_box,'print-core-bridge':bridge,
           'ref-outer-silicone':outer,'ref-core-silicone':core,
           'ref-assembled-bridge':assembled_bridge,'ref-finished-jar':finished}
    report={'status':'experimental_tooling_not_physically_validated',
            'jar':asdict(s),'tool':asdict(t),
            'outer_silicone_ml':round(float(outer.volume/1000),3),
            'core_silicone_ml':round(float(core.volume/1000),3),
            'total_silicone_ml':round(float((outer.volume+core.volume)/1000),3),
            'casting_ml':round(float(finished.volume/1000),3),
            'parts':{k:{'dimensions_mm':[round(float(x),3) for x in m.extents],
                        'volume_ml':round(float(m.volume/1000),3)} for k,m in parts.items()},
            'warning':'Prototype only. Secure and seal outer master to box floor, test silicone compatibility and fit, and verify bridge stiffness and core centering. No draft or material-specific shrinkage compensation. Use open pour windows; inspect trapped air and cure.'}
    return parts,report


def export_tooling(output,s=JarSettings(),t=ToolSettings()):
    parts,report=generate_tooling(s,t)
    out=Path(output);out.mkdir(parents=True,exist_ok=True)
    for name,mesh in parts.items():mesh.export(out/(name+'.stl'))
    (out/'tooling-report.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    return report


if __name__=='__main__':
    import argparse
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',default='tooling-output')
    for k,v in {**asdict(JarSettings()),**asdict(ToolSettings())}.items():
        parser.add_argument('--'+k.replace('_','-'),type=type(v),default=v)
    a=vars(parser.parse_args());out=a.pop('output')
    print(json.dumps(export_tooling(out,JarSettings(**{k:a[k] for k in asdict(JarSettings())}),
                                    ToolSettings(**{k:a[k] for k in asdict(ToolSettings())})),indent=2))
