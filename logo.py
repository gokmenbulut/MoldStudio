"""Filled SVG logo to embossed/engraved flat round or rectangular master.

Supported: vector filled shapes, compound paths and transforms. Text, raster,
strokes-only art, clipping and gradients must be flattened to filled paths first.
All parsing and geometry processing is local.
"""
from dataclasses import dataclass,asdict
from pathlib import Path
import math
import io
import json
import numpy as np
import trimesh
from defusedxml.ElementTree import fromstring
from svgelements import SVG, Path as SVGPath, Shape, Move, Close, Line
from shapely.geometry import LineString,Polygon,MultiPolygon
from shapely.ops import polygonize,unary_union
from shapely.affinity import translate,scale
from jar import profile_solid
from split_mold import solid,block

@dataclass(frozen=True)
class LogoSettings:
    shape: str = 'round'
    width: float = 80
    length: float = 60
    thickness: float = 5
    logo_size: float = 40
    relief: float = 1
    mode: str = 'emboss'
    rim: float = 2
    spigot_diameter: float = 0
    spigot_height: float = 0

    def validate(self):
        for k,v in asdict(self).items():
            if k in ('shape','mode'):continue
            if not math.isfinite(v):raise ValueError(f'{k} must be finite')
        for k in ('width','length','thickness','logo_size','relief','rim'):
            if getattr(self,k)<=0:raise ValueError(f'{k} must be positive')
        if self.shape not in ('round','rect') or self.mode not in ('emboss','engrave'):
            raise ValueError('Invalid shape or logo mode')
        if self.mode=='engrave' and self.relief>=self.thickness:raise ValueError('Engraving would cut through master')
        if self.spigot_diameter<0 or self.spigot_height<0:raise ValueError('Spigot values cannot be negative')
        if bool(self.spigot_diameter)!=bool(self.spigot_height):raise ValueError('Spigot diameter and height must both be positive or zero')
        if self.spigot_diameter and (self.shape!='round' or self.spigot_diameter>=self.width):
            raise ValueError('Spigot requires round master and smaller diameter than lid')


def winding(ring,x,y):
    count=0
    for (ax,ay),(bx,by) in zip(ring,ring[1:]):
        cross=(bx-ax)*(y-ay)-(by-ay)*(x-ax)
        if ay<=y<by and cross>0:count+=1
        elif by<=y<ay and cross<0:count-=1
    return count


def path_rings(path):
    rings=[];points=[]
    def finish():
        if len(points)>=3:
            ring=list(points)
            if ring[0]!=ring[-1]:ring.append(ring[0])
            if len(set(ring))>=3:rings.append(ring)
        points.clear()
    def xy(p):
        return (float(p.x),float(p.y))
    for segment in path:
        if isinstance(segment,Move):
            finish()
            if segment.end is not None:points.append(xy(segment.end))
            continue
        if segment.start is None or segment.end is None:continue
        if not points:points.append(xy(segment.start))
        steps=1 if isinstance(segment,(Line,Close)) else 32
        points.extend(xy(segment.point(i/steps)) for i in range(1,steps+1))
        if isinstance(segment,Close):finish()
    finish()
    return rings


def svg_outline(path):
    data=Path(path).read_bytes()
    if len(data)>2000000:raise ValueError('SVG exceeds 2 MB; simplify vector artwork')
    root=fromstring(data)
    if root.tag.split('}')[-1]!='svg':raise ValueError('Not an SVG document')
    unsupported={'script','foreignObject','image','text','textPath','clipPath','mask','filter',
                 'linearGradient','radialGradient','pattern','use','animate','animateTransform','style'}
    for el in root.iter():
        if el.tag.split('}')[-1] in unsupported:raise ValueError('Flatten unsupported SVG elements to filled paths first: '+el.tag.split('}')[-1])
        for k,v in el.attrib.items():
            if k.split('}')[-1]=='href' or 'url(' in str(v).lower():
                raise ValueError('External references and paint servers are unsupported')
    svg=SVG.parse(io.BytesIO(data),reify=True)
    polygons=[];point_count=0
    for element in svg.elements():
        if not isinstance(element,(Shape,SVGPath)):continue
        vals=getattr(element,'values',{})
        if vals.get('visibility')=='hidden' or vals.get('display')=='none':continue
        fill=getattr(element,'fill',None)
        if fill is None or getattr(fill,'value',None) is None:continue
        if float(vals.get('opacity',1))<=0 or float(vals.get('fill-opacity',1))<=0:continue
        p=SVGPath(element);p.reify()
        rings=path_rings(p)
        if not rings:continue
        point_count+=sum(map(len,rings))
        if point_count>30000:raise ValueError('SVG exceeds 30000 sampled points; simplify artwork')
        if not np.isfinite(np.array([point for ring in rings for point in ring])).all():
            raise ValueError('Invalid SVG coordinates')
        lines=unary_union([LineString(ring) for ring in rings])
        rule=vals.get('fill-rule','nonzero')
        for face in polygonize(lines):
            q=face.representative_point()
            n=sum(winding(r,q.x,q.y) for r in rings)
            if (n%2!=0 if rule=='evenodd' else n!=0):polygons.append(face)
    if not polygons:raise ValueError('No supported filled SVG paths; convert text/strokes to filled outlines')
    outline=unary_union(polygons)
    if not isinstance(outline,(Polygon,MultiPolygon)) or not outline.is_valid or outline.area<=0:
        raise ValueError('SVG outline is not a valid polygon')
    return outline


def generate_logo(path,s=LogoSettings()):
    s.validate()
    outline=svg_outline(path)
    x0,y0,x1,y1=outline.bounds
    size=max(x1-x0,y1-y0)
    if size<=0:raise ValueError('Logo has no area')
    outline=translate(outline,-(x0+x1)/2,-(y0+y1)/2)
    # SVG Y points down; CAD top view Y points up.
    outline=scale(outline,s.logo_size/size,-s.logo_size/size,origin=(0,0))
    polys=[outline] if isinstance(outline,Polygon) else list(outline.geoms)
    points=np.array([p for poly in polys for p in poly.exterior.coords])
    if s.shape=='round':
        if np.linalg.norm(points,axis=1).max()>=s.width/2-s.rim:raise ValueError('Logo exceeds round master rim')
        r=s.width/2
        if s.spigot_diameter:
            q=s.spigot_diameter/2
            master=profile_solid([(0,-s.spigot_height),(q,-s.spigot_height),(q,0),(r,0),(r,s.thickness),(0,s.thickness)],128)
        else:
            master=profile_solid([(0,0),(r,0),(r,s.thickness),(0,s.thickness)],128)
    else:
        if np.max(np.abs(points[:,0]))>=s.width/2-s.rim or np.max(np.abs(points[:,1]))>=s.length/2-s.rim:
            raise ValueError('Logo exceeds rectangular master rim')
        master=block([-s.width/2,-s.length/2,0],[s.width/2,s.length/2,s.thickness])
    z=s.thickness-min(0.1,s.thickness/2) if s.mode=='emboss' else s.thickness-s.relief
    extra=s.thickness-z+s.relief if s.mode=='emboss' else s.relief+0.1
    logos=[]
    for p in polys:
        m=trimesh.creation.extrude_polygon(p,height=extra,engine='earcut')
        m.apply_translation([0,0,z]);logos.append(solid(m,'Logo extrusion'))
    combined=trimesh.util.concatenate(logos)
    if s.mode=='emboss':
        result=solid(trimesh.boolean.union([master,*logos],engine='manifold'),'Embossed master')
    else:
        result=solid(trimesh.boolean.difference([master,*logos],engine='manifold'),'Engraved master')
    if len(result.split())!=1:raise ValueError('Result has detached pieces')
    report={'status':'experimental_logo_master','settings':asdict(s),
            'logo_area_mm2':round(float(outline.area),3),
            'master_mm':[round(float(x),3) for x in result.extents],
            'material_ml':round(float(result.volume/1000),3),
            'warning':'Check print resolution, fit and demolding. SVG curves are sampled; unsupported elements must be converted to filled outlines.'}
    return result,combined,report


def export_logo(path,output,s=LogoSettings()):
    m,_,r=generate_logo(path,s)
    out=Path(output);out.mkdir(parents=True,exist_ok=True)
    m.export(out/'logo-master.stl')
    (out/'logo-report.json').write_text(json.dumps(r,indent=2),encoding='utf-8')
    return r


if __name__=='__main__':
    import argparse
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('svg');parser.add_argument('--output',default='logo-output')
    for k,v in asdict(LogoSettings()).items():parser.add_argument('--'+k.replace('_','-'),type=type(v),default=v)
    a=vars(parser.parse_args());p=a.pop('svg');out=a.pop('output')
    print(json.dumps(export_logo(p,out,LogoSettings(**a)),indent=2))
