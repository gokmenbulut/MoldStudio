"""Parametric cylindrical jar mold reference shapes, in millimetres.

The two components describe a silicone mold's intended geometry, not an
automatically manufactured silicone mold. External centering/support is required.
"""
from dataclasses import dataclass, asdict
from pathlib import Path
import math
import json
import numpy as np
import trimesh


@dataclass(frozen=True)
class JarSettings:
    diameter: float = 80
    height: float = 90
    jar_wall: float = 6
    jar_base: float = 8
    silicone_wall: float = 12
    silicone_base: float = 12
    core_handle: float = 15
    segments: int = 128

    def validate(self):
        for k,v in asdict(self).items():
            if not math.isfinite(v) or v <= 0:
                raise ValueError(f'{k} must be positive and finite')
        if self.diameter <= 2*self.jar_wall or self.height <= self.jar_base:
            raise ValueError('Jar wall/base leaves no internal cavity')
        if not isinstance(self.segments,int) or not 32 <= self.segments <= 512 or self.segments%4:
            raise ValueError('Segments must be a multiple of 4 from 32 to 512')


def profile_solid(profile, n):
    """CCW radial profile from bottom centre to top/cavity centre.
    First and last points have zero radius; all intermediate rings are positive.
    """
    if len(profile)<3 or profile[0][0]!=0 or profile[-1][0]!=0:
        raise ValueError('Profile must start/end on axis')
    ang=np.arange(n)*2*math.pi/n
    u=np.column_stack([np.cos(ang),np.sin(ang)])
    verts=[[0,0,profile[0][1]]]
    for r,z in profile[1:-1]:
        if r<=0: raise ValueError('Interior ring radius must be positive')
        verts.extend(np.column_stack([u*r,np.full(n,z)]).tolist())
    verts.append([0,0,profile[-1][1]])
    faces=[]
    last=len(verts)-1
    rings=len(profile)-2
    for i in range(n):
        j=(i+1)%n
        faces.append([0,1+j,1+i])
        for k in range(rings-1):
            a,b,c,d=1+k*n+i,1+k*n+j,1+(k+1)*n+j,1+(k+1)*n+i
            faces.extend([[a,b,c],[a,c,d]])
        faces.append([last,1+(rings-1)*n+i,1+(rings-1)*n+j])
    mesh=trimesh.Trimesh(vertices=verts,faces=faces,process=True)
    if not mesh.is_volume: raise ValueError('Profile did not form a closed solid')
    return mesh


def generate_jar(s=JarSettings()):
    s.validate()
    r=s.diameter/2; inner=r-s.jar_wall; top=s.height; base=s.jar_base
    # Coordinate origin is the finished jar bottom; external silicone extends below it.
    master=profile_solid([(0,0),(r,0),(r,top),(inner,top),(inner,base),(0,base)],s.segments)
    outer=profile_solid([(0,-s.silicone_base),(r+s.silicone_wall,-s.silicone_base),
                         (r+s.silicone_wall,top),(r,top),(r,0),(0,0)],s.segments)
    core=profile_solid([(0,base),(inner,base),(inner,top+s.core_handle),
                        (0,top+s.core_handle)],s.segments)
    report={'jar_mm':[s.diameter,s.diameter,s.height],
            'casting_ml':round(float(master.volume/1000),3),
            'outer_silicone_ml':round(float(outer.volume/1000),3),
            'core_silicone_ml':round(float(core.volume/1000),3),
            'settings':asdict(s),
            'status':'experimental_reference_only',
            'warning':'No integrated core fixture, draft, gates or vents. Do not pour without an independently designed core support and physical validation.'}
    return outer,core,master,report


def export_jar(output,s=JarSettings()):
    outer,core,master,report=generate_jar(s)
    out=Path(output);out.mkdir(parents=True,exist_ok=True)
    for name,mesh in [('outer-silicone-reference',outer),('core-silicone-reference',core),('finished-jar-reference',master)]:
        mesh.export(out/(name+'.stl'))
    (out/'jar-report.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    return report


if __name__=='__main__':
    import argparse
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',default='jar-output')
    for k,v in asdict(JarSettings()).items():
        parser.add_argument('--'+k.replace('_','-'),type=type(v),default=v)
    a=vars(parser.parse_args());output=a.pop('output')
    print(json.dumps(export_jar(output,JarSettings(**a)),indent=2))
