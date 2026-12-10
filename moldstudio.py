"""Vita Gratia MoldStudio: local, millimetre-based silicone mold box generator."""
from dataclasses import dataclass
from pathlib import Path
import argparse
import json
import math
import numpy as np
import trimesh
from mesh_quality import read_mesh


@dataclass(frozen=True)
class Settings:
    clearance: float = 10.0
    wall: float = 3.0
    floor: float = 3.0
    bottom_gap: float = 10.0
    top_gap: float = 10.0
    shape: str = 'round'
    scale: float = 1.0
    density: float = 1.15
    rotation_x: float = 0.0
    rotation_y: float = 0.0
    rotation_z: float = 0.0
    copies_x: int = 1
    copies_y: int = 1
    copy_gap: float = 10.0
    envelope_only: bool = False

    def validate(self):
        for name in ('clearance', 'wall', 'floor', 'scale', 'density'):
            v = getattr(self, name)
            if not math.isfinite(v) or v <= 0:
                raise ValueError(f'{name}: must be finite and positive')
        for name in ('bottom_gap', 'top_gap'):
            v = getattr(self, name)
            if not math.isfinite(v) or v < 0:
                raise ValueError(f'{name}: must be finite and non-negative')
        for name in ('rotation_x', 'rotation_y', 'rotation_z'):
            if not math.isfinite(getattr(self, name)):
                raise ValueError(f'{name}: must be finite')
        for n in (self.copies_x, self.copies_y):
            if isinstance(n, bool) or not isinstance(n, int) or not 1 <= n <= 10:
                raise ValueError('Copies must be integers between 1 and 10')
        if not math.isfinite(self.copy_gap) or self.copy_gap <= 0:
            raise ValueError('Copy gap must be positive')
        if self.shape not in ('round', 'rect', 'hull'):
            raise ValueError('Shape must be round, rect or hull')


def load_master(path, settings):
    settings.validate()
    mesh = read_mesh(path)
    mesh.remove_unreferenced_vertices()
    if not isinstance(mesh, trimesh.Trimesh) or not len(mesh.faces):
        raise ValueError('STL must contain a triangle mesh')
    if not np.isfinite(mesh.vertices).all():
        raise ValueError('Invalid coordinates in STL')
    mesh.apply_scale(settings.scale)
    mesh.apply_transform(trimesh.transformations.euler_matrix(*np.radians([settings.rotation_x, settings.rotation_y, settings.rotation_z]), axes='sxyz'))
    if min(mesh.extents) <= 0:
        raise ValueError('Model must have nonzero dimensions in all axes')
    if not mesh.is_volume and not settings.envelope_only:
        raise ValueError('The STL is not a closed positive-volume solid. Inspect/repair it, re-export from CAD, or enable envelope-only mode for a box without a silicone estimate.')
    if settings.copies_x * settings.copies_y > 1:
        if len(mesh.faces) * settings.copies_x * settings.copies_y > 2000000:
            raise ValueError('Array exceeds two million triangles; simplify the master or reduce copies')
        x, y, _ = mesh.extents
        copies = []
        for i in range(settings.copies_x):
            for j in range(settings.copies_y):
                part = mesh.copy()
                part.apply_translation([i*(x+settings.copy_gap), j*(y+settings.copy_gap), 0])
                copies.append(part)
        mesh = trimesh.util.concatenate(copies)
    mesh.apply_translation([-mesh.bounds.mean(axis=0)[0], -mesh.bounds.mean(axis=0)[1], settings.floor + settings.bottom_gap - mesh.bounds[0, 2]])
    return mesh


def open_box(inner, outer, floor, height):
    """Four CCW rings: bottom outer, top outer, top inner, cavity floor.
    Close each horizontal bottom with a triangle fan. No overlapping faces.
    """
    n = len(inner)
    center = inner.mean(axis=0)
    vertices = np.vstack([np.column_stack([outer, np.zeros(n)]),
                          np.column_stack([outer, np.full(n, height)]),
                          np.column_stack([inner, np.full(n, height)]),
                          np.column_stack([inner, np.full(n, floor)]),
                          [[*center, 0], [*center, floor]]])
    faces = []
    for i in range(n):
        j = (i + 1) % n
        for k in range(3):
            a,b,c,d = k*n+i,k*n+j,(k+1)*n+j,(k+1)*n+i
            faces.extend([[a,b,c],[a,c,d]])
        faces.extend([[4*n,j,i],[4*n+1,3*n+i,3*n+j]])
    mesh = trimesh.Trimesh(vertices=vertices, faces=faces, process=True)
    if not mesh.is_volume:
        raise RuntimeError('Generated mold box did not pass solid-mesh validation')
    return mesh


def convex_outline(points):
    """Andrew monotone chain on distinct XY vertices; CCW convex outline."""
    p=sorted(set(map(tuple,np.asarray(points,dtype=float))))
    if len(p)<3:raise ValueError('Projected model has no polygonal footprint')
    def cross(a,b,c):
        return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    def half(seq):
        out=[]
        for x in seq:
            while len(out)>=2 and cross(out[-2],out[-1],x)<=0:out.pop()
            out.append(x)
        return out
    hull=np.array(half(p)[:-1]+half(reversed(p))[:-1],dtype=float)
    if len(hull)<3:raise ValueError('Projected model footprint is degenerate')
    return hull


def offset_convex(poly,distance):
    """Offset every supporting line outward, intersect neighbors.
    Conservative mitered shape: at least distance from every original edge.
    """
    edges=np.roll(poly,-1,axis=0)-poly
    lengths=np.linalg.norm(edges,axis=1)
    if np.any(lengths<=0):raise ValueError('Degenerate outline edge')
    normals=np.column_stack([edges[:,1],-edges[:,0]])/lengths[:,None]
    result=[]
    for i,p in enumerate(poly):
        a,b=normals[i-1],normals[i]
        # Angle-bisector intersection; parallel same-direction edges are safe.
        denom=1+float(a@b)
        if denom<1e-5:raise ValueError('Outline has an excessively sharp corner; choose round or rect')
        result.append(p+distance*(a+b)/denom)
    return np.array(result)


def polygon_area(poly):
    nxt=np.roll(poly,-1,axis=0)
    return float(np.sum(poly[:,0]*nxt[:,1]-poly[:,1]*nxt[:,0])/2)


def generate(path, settings):
    master = load_master(path, settings)
    x, y, z = master.extents
    depth = z + settings.bottom_gap + settings.top_gap
    height = depth + settings.floor
    if settings.shape == 'round':
        # Circumscribed polygon guarantees clearance even between vertices.
        n = 128
        r = (np.linalg.norm(master.vertices[:, :2], axis=1).max() + settings.clearance) / math.cos(math.pi/n)
        angles = np.arange(n) * 2 * math.pi / n
        unit = np.column_stack([np.cos(angles), np.sin(angles)])
        inner = unit * r
        outer = unit * (r + settings.wall / math.cos(math.pi/n))
        inner_area = n * r*r * math.sin(2*math.pi/n) / 2
    elif settings.shape == 'hull':
        outline = convex_outline(master.vertices[:,:2])
        inner = offset_convex(outline, settings.clearance)
        outer = offset_convex(outline, settings.clearance + settings.wall)
        inner_area = polygon_area(inner)
    else:
        a, b = x/2 + settings.clearance, y/2 + settings.clearance
        def ring(a,b):
            return np.array([[-a,-b],[a,-b],[a,b],[-a,b]])
        inner = ring(a,b)
        outer = ring(a+settings.wall,b+settings.wall)
        inner_area = 4*a*b
    box = open_box(inner, outer, settings.floor, height)
    silicone = None if settings.envelope_only else (inner_area * depth - master.volume) / 1000
    if silicone is not None and silicone < 0:
        raise ValueError('Invalid silicone volume')
    stats = {'model_mm': [round(float(v),3) for v in master.extents],
             'box_mm': [round(float(v),3) for v in box.extents],
             'silicone_ml': None if silicone is None else round(float(silicone),2),
             'silicone_g': None if silicone is None else round(float(silicone * settings.density),2),
             'silicone_g_with_10pct_reserve': None if silicone is None else round(float(silicone * settings.density * 1.10),2),
             'envelope_only': settings.envelope_only,
             'master_closed_volume': bool(master.is_volume),
             'printed_box_material_cm3': round(float(box.volume/1000),2),
             'shape': settings.shape,
             'copies': settings.copies_x * settings.copies_y,
             'rotation_degrees': [settings.rotation_x,settings.rotation_y,settings.rotation_z],
             'warning': ('Envelope-only: master is reference geometry, not certified printable. No silicone estimate. Repair or re-export the source before casting.' if settings.envelope_only else 'Volume assumes all free cavity space is filled; fixtures and sealed cavities are not accounted for. Master requires physical support if bottom gap is nonzero. No demolding analysis.')}
    return box, master, stats


def protect_source(source,output,names):
    source=Path(source).resolve()
    if any((Path(output)/n).resolve()==source for n in names):
        raise ValueError('Choose a different output directory; export cannot overwrite the source model')


def export(path, output, settings):
    protect_source(path,output,('mold-box.stl','master-positioned.stl','master-reference-unvalidated.stl','report.json','preview.scad'))
    box, master, stats = generate(path, settings)
    return export_meshes(box, master, stats, output)


def export_meshes(box, master, stats, output):
    output = Path(output)
    output.mkdir(parents=True, exist_ok=True)
    box.export(output/'mold-box.stl')
    # The positioned master remains reference-only in envelope mode; never label it repaired.
    if stats.get('envelope_only'):
        master.export(output/'master-reference-unvalidated.stl')
        master_name='master-reference-unvalidated.stl'
    else:
        master.export(output/'master-positioned.stl')
        master_name='master-positioned.stl'
    (output/'report.json').write_text(json.dumps(stats, indent=2), encoding='utf-8')
    (output/'preview.scad').write_text('color([0.3,0.6,0.8,0.45]) import("mold-box.stl");\ncolor("gold") import("'+master_name+'");\n', encoding='utf-8')
    return stats


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('stl')
    parser.add_argument('--output', default='output')
    parser.add_argument('--shape', choices=['round','rect','hull'], default='round')
    for field in ('clearance','wall','floor','bottom_gap','top_gap','scale','density'):
        parser.add_argument('--'+field.replace('_','-'), type=float, default=getattr(Settings(),field))
    for field in ('rotation_x','rotation_y','rotation_z','copy_gap'):
        parser.add_argument('--'+field.replace('_','-'),type=float,default=getattr(Settings(),field))
    for field in ('copies_x','copies_y'):
        parser.add_argument('--'+field.replace('_','-'),type=int,default=1)
    parser.add_argument('--envelope-only',action='store_true',help='Generate box around raw geometry without a silicone volume estimate')
    args = vars(parser.parse_args())
    path, output = args.pop('stl'), args.pop('output')
    print(json.dumps(export(path, output, Settings(**args)), indent=2))

if __name__ == '__main__':
    main()
