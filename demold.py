"""Sampled rigid axial release risk: cross-sections should nest toward the split.

This is a screening heuristic, not a proof of demoldability. It can miss narrow
undercuts between samples, side features, interference, friction and deformation.
"""
import numpy as np
import trimesh
from shapely.geometry import LineString,Polygon
from shapely.ops import polygonize,unary_union


def section_polygon(mesh,z):
    segments=trimesh.intersections.mesh_plane(mesh,[0,0,1],[0,0,z])
    if not len(segments):return Polygon()
    xy=np.round(segments[:,:,:2],7)
    lines=[LineString(s) for s in xy if not np.array_equal(s[0],s[1])]
    if not lines:return Polygon()
    # Noded linework and parity preserve nested holes.
    pieces=list(polygonize(unary_union(lines)))
    if not pieces:raise ValueError('Section could not form closed polygons')
    a=xy[:,0,:];b=xy[:,1,:]
    kept=[]
    for p in pieces:
        q=p.representative_point();x,y=q.x,q.y
        cross=(a[:,1]>y)!=(b[:,1]>y)
        aa=a[cross];bb=b[cross]
        intersections=aa[:,0]+(y-aa[:,1])*(bb[:,0]-aa[:,0])/(bb[:,1]-aa[:,1])
        if np.count_nonzero(intersections>x)%2:kept.append(p)
    return unary_union(kept) if kept else Polygon()


def estimate_release(mesh,split_z,samples_per_half=12):
    if not 3<=samples_per_half<=32:raise ValueError('Samples per half must be 3 to 32')
    low,high=mesh.bounds[:,2]
    if not low<split_z<high:raise ValueError('Split lies outside master')
    if len(mesh.faces)>100000:
        return {'status':'not_tested','reason':'Mesh exceeds 100000 triangles for sampled release screening'}
    # Avoid sampling exactly at a vertex or split plane, where planar faces are ambiguous.
    def scan(start,end):
        z=np.linspace(start,end,samples_per_half+2)[1:-1]
        z=np.append(z,end+(start-end)*1e-4)
        max_loss=0.0;violations=0;previous=None
        for height in z:
            p=section_polygon(mesh,float(height))
            if previous is not None and not previous.is_empty:
                loss=float(previous.difference(p).area)
                tolerance=max(0.02,0.001*previous.area)
                if loss>tolerance:
                    violations+=1;max_loss=max(max_loss,loss)
            previous=p
        return {'non_nested_steps':violations,'max_lost_area_mm2':round(max_loss,4)}
    try:
        lower=scan(low,split_z);upper=scan(high,split_z)
        risk=lower['non_nested_steps']+upper['non_nested_steps']>0
        return {'status':'sampled_undercut_risk' if risk else 'no_risk_detected_in_samples',
                'samples_per_half':samples_per_half+1,'lower':lower,'upper':upper,
                'warning':'Sampled XY cross-sections only; not a guarantee of release. Inspect all surfaces and test physically.'}
    except Exception as e:
        return {'status':'not_tested','reason':str(e)}
