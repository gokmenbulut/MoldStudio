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


def diagnose(m):
    counts=np.bincount(m.edges_unique_inverse,minlength=len(m.edges_unique))
    components=trimesh.graph.connected_components(m.face_adjacency,nodes=np.arange(len(m.faces)))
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
            'connected_face_components':int(len(components)),
            'self_intersection':'not_tested',
            'demolding':'not_tested'}


def inspect_mesh(path):
    m=read_mesh(path)
    return m,diagnose(m)


def repair_mesh(path,fill_small_holes=False):
    m,before=inspect_mesh(path)
    # Preserve valid closed meshes, including intentionally nested cavity shells.
    if not before['positive_closed_volume'] or before['degenerate_faces'] or before['duplicate_faces']:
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
    return m,{'before':before,'after':after,'small_hole_fill_requested':bool(fill_small_holes),
              'warning':'Limited topology repair. Self-intersections, nested shells, mold release and printability not verified. Compare the repaired mesh visually before using it.'}


def export_repair(path,output,fill_small_holes=False):
    source=Path(path).resolve()
    out=Path(output);out.mkdir(parents=True,exist_ok=True)
    target=out/'repaired-master.stl'
    if target.resolve()==source:raise ValueError('Repair cannot overwrite the source STL')
    m,r=repair_mesh(path,fill_small_holes)
    m.export(target)
    (out/'repair-report.json').write_text(json.dumps(r,indent=2),encoding='utf-8')
    return m,r


if __name__=='__main__':
    import argparse
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('stl')
    parser.add_argument('--repair-output')
    parser.add_argument('--fill-small-holes',action='store_true')
    a=parser.parse_args()
    if a.fill_small_holes and not a.repair_output:parser.error('--fill-small-holes requires --repair-output')
    _,r=export_repair(a.stl,a.repair_output,a.fill_small_holes) if a.repair_output else inspect_mesh(a.stl)
    print(json.dumps(r,indent=2))
