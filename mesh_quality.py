"""Local STL diagnostics and explicitly requested limited repair.

Topology checks do not prove absence of self-intersection, safe release, or
printability. Repair never overwrites the original STL.
"""
from pathlib import Path
import json
import numpy as np
import trimesh


def read_mesh(path):
    p=Path(path)
    if p.suffix.lower()!='.stl':raise ValueError('Select an STL file')
    if p.stat().st_size>100_000_000:raise ValueError('STL exceeds 100 MB; simplify the model')
    m=trimesh.load_mesh(str(p),file_type='stl',process=False)
    if not isinstance(m,trimesh.Trimesh) or not len(m.faces):raise ValueError('STL contains no mesh')
    if len(m.faces)>2_000_000:raise ValueError('STL exceeds two million triangles')
    if not np.isfinite(m.vertices).all():raise ValueError('Non-finite STL coordinates')
    # STL has independent triangles; merge shared positions to inspect adjacency.
    m.merge_vertices()
    return m


def components(m):
    """Deterministic edge-connected face groups, sorted largest-first.
    Non-manifold edges may separate fragments; groups are not necessarily solids.
    """
    groups=trimesh.graph.connected_components(m.face_adjacency,nodes=np.arange(len(m.faces)))
    return sorted((np.asarray(g,dtype=np.int64) for g in groups),key=lambda g:(-len(g),int(g.min())))


def component_catalog(m,groups=None):
    if groups is None:groups=components(m)
    result=[]
    for i,g in enumerate(groups,1):
        ids=np.unique(m.faces[g])
        xyz=m.vertices[ids]
        result.append({'id':i,'triangles':len(g),'dimensions_mm':[round(float(x),3) for x in np.ptp(xyz,axis=0)]})
    return result


def select_components(mesh,groups,ids):
    ids=set(ids)
    if not ids or not all(isinstance(i,int) and 1<=i<=len(groups) for i in ids):
        raise ValueError('Select at least one valid component')
    faces=np.concatenate([groups[i-1] for i in sorted(ids)])
    out=mesh.copy()
    out.update_faces(faces);out.remove_unreferenced_vertices()
    return out


def grid_weld(m,spacing):
    """Explicit approximate grid weld. Distinct near-grid points may merge,
    while points on opposite grid cells may remain separate. No auto use.
    """
    if not np.isfinite(spacing) or not 0<spacing<=1:
        raise ValueError('Weld grid must be greater than zero and at most 1 mm')
    origin=m.vertices.min(axis=0)
    q=(m.vertices-origin)/spacing
    if np.max(q)>1e12:raise ValueError('Grid too fine for model coordinates')
    keys=np.rint(q).astype(np.int64)
    _,first,inverse=np.unique(keys,axis=0,return_index=True,return_inverse=True)
    inverse=inverse.reshape(-1)
    vertices=np.asarray(m.vertices)[first]
    displacement=float(np.linalg.norm(m.vertices-vertices[inverse],axis=1).max())
    result=trimesh.Trimesh(vertices=vertices,faces=inverse[m.faces],process=False)
    return result,{'grid_mm':spacing,'vertices_merged':int(len(m.vertices)-len(vertices)),
                   'max_displacement_mm':round(displacement,6)}


def diagnose(m):
    counts=np.bincount(m.edges_unique_inverse,minlength=len(m.edges_unique))
    groups=components(m)
    return {'triangles':int(len(m.faces)),
            'vertices':int(len(m.vertices)),
            'dimensions_mm':[round(float(x),4) for x in m.extents],
            'watertight':bool(m.is_watertight),
            'winding_consistent':bool(m.is_winding_consistent),
            'positive_closed_volume':bool(m.is_volume),
            'volume_ml':round(float(m.volume/1000),4) if m.is_volume else None,
            'boundary_edges':int(np.count_nonzero(counts==1)),
            'nonmanifold_edges':int(np.count_nonzero(counts>2)),
            'degenerate_faces':int(np.count_nonzero(~m.nondegenerate_faces())),
            'duplicate_faces':int(np.count_nonzero(~m.unique_faces())),
            'connected_face_components':int(len(groups)),
            'self_intersection':'not_tested',
            'demolding':'not_tested'}


def inspect_mesh(path):
    m=read_mesh(path)
    return m,diagnose(m)


def repair_mesh(path,fill_small_holes=False,weld_mm=0.0):
    m,before=inspect_mesh(path)
    weld=None
    if weld_mm!=0:
        m,weld=grid_weld(m,weld_mm)
    # Preserve valid closed meshes, including intentionally nested cavity shells.
    if weld is not None or not before['positive_closed_volume'] or before['degenerate_faces'] or before['duplicate_faces']:
        keep=m.nondegenerate_faces() & m.unique_faces()
        m.update_faces(keep)
        m.remove_unreferenced_vertices()
        if not len(m.faces):raise ValueError('No valid triangles remain')
        m.merge_vertices()
        if fill_small_holes and not m.is_watertight:
            trimesh.repair.fill_holes(m)
        trimesh.repair.fix_normals(m,multibody=False)
    after=diagnose(m)
    if not after['positive_closed_volume'] or after['degenerate_faces'] or after['duplicate_faces'] or after['nonmanifold_edges']:
        raise ValueError('Limited repair could not produce a valid closed mesh: '+json.dumps(after))
    return m,{'before':before,'after':after,'small_hole_fill_requested':bool(fill_small_holes),'grid_weld':weld,
              'warning':'Limited topology repair. Self-intersections, nested shells, mold release and printability not verified. Compare the repaired mesh visually before using it.'}


def export_repair(path,output,fill_small_holes=False,weld_mm=0.0):
    source=Path(path).resolve()
    out=Path(output);out.mkdir(parents=True,exist_ok=True)
    target=out/'repaired-master.stl'
    if target.resolve()==source:raise ValueError('Repair cannot overwrite the source STL')
    m,r=repair_mesh(path,fill_small_holes,weld_mm)
    m.export(target)
    (out/'repair-report.json').write_text(json.dumps(r,indent=2),encoding='utf-8')
    return m,r


if __name__=='__main__':
    import argparse
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('stl')
    parser.add_argument('--repair-output')
    parser.add_argument('--fill-small-holes',action='store_true')
    parser.add_argument('--weld-mm',type=float,default=0.0,help='Optional approximate grid weld in mm; zero disables')
    a=parser.parse_args()
    if (a.fill_small_holes or a.weld_mm) and not a.repair_output:parser.error('Repair options require --repair-output')
    _,r=export_repair(a.stl,a.repair_output,a.fill_small_holes,a.weld_mm) if a.repair_output else inspect_mesh(a.stl)
    print(json.dumps(r,indent=2))
