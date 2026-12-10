"""CPU triangle rasterizer with a per-pixel depth buffer.

Every triangle is considered. Rendering resolution may change during navigation,
but the imported mesh is never decimated or modified by the viewer.
"""
import math
import numpy as np


def project(vertices, center, azimuth, elevation):
    q=np.asarray(vertices,dtype=np.float64)-center
    a,e=np.radians([azimuth,elevation])
    x=q[:,0]*math.cos(a)-q[:,1]*math.sin(a)
    y=q[:,0]*math.sin(a)+q[:,1]*math.cos(a)
    return np.column_stack((x,q[:,2]*math.cos(e)-y*math.sin(e),
                            y*math.cos(e)+q[:,2]*math.sin(e)))


def rasterize(points,faces,width,height,color,depth_range):
    """Return RGB and packed depth (zero = background); larger depth is nearer."""
    points=np.asarray(points,dtype=np.float64)
    faces=np.asarray(faces,dtype=np.int64)
    zmin,zmax=depth_range
    image=np.zeros((height,width,3),dtype=np.uint8)
    depth=np.zeros(width*height,dtype=np.uint64)
    if not len(faces):return image,depth.reshape(height,width)
    n=len(faces)
    if n>=2**32-1:raise ValueError('Too many triangles for preview')
    palette=np.empty((n,3),dtype=np.uint8)
    # Work in bounded batches; even a large screen-space triangle is clipped.
    for f0 in range(0,n,32768):
        f1=min(n,f0+32768)
        t=points[faces[f0:f1]]
        a=t[:,0];b=t[:,1];c=t[:,2]
        normal=np.cross(b-a,c-a)
        norm=np.linalg.norm(normal,axis=1)
        light=np.array([-0.35,-0.45,0.82])
        shade=0.36+0.64*np.abs(normal@light)/np.maximum(norm,1e-20)
        palette[f0:f1]=np.clip(shade[:,None]*np.asarray(color),0,255).astype(np.uint8)
        mn=np.floor(t[:,:,:2].min(axis=1)).clip([0,0],[width,height]).astype(np.int64)
        mx=np.ceil(t[:,:,:2].max(axis=1)).clip([-1,-1],[width-1,height-1]).astype(np.int64)
        spans=np.maximum(mx-mn+1,0)
        denom=(b[:,0]-a[:,0])*(c[:,1]-a[:,1])-(b[:,1]-a[:,1])*(c[:,0]-a[:,0])
        areas=spans[:,0]*spans[:,1]
        areas[(np.abs(denom)<1e-10)|(norm<1e-15)]=0
        ids=np.flatnonzero(areas)
        if not len(ids):continue
        sizes=areas[ids]
        ends=np.cumsum(sizes)
        pos=0
        while pos<len(ids):
            prev=ends[pos-1] if pos else 0
            stop=max(pos+1,int(np.searchsorted(ends,prev+350000,side='right')))
            selected=ids[pos:stop]
            counts=areas[selected]
            offsets=np.cumsum(counts)-counts
            row=np.repeat(selected,counts)
            offset=np.arange(int(counts.sum()))-np.repeat(offsets,counts)
            sx=spans[row,0]
            x=mn[row,0]+offset%sx
            y=mn[row,1]+offset//sx
            px=x+0.5-a[row,0];py=y+0.5-a[row,1]
            u=(px*(c[row,1]-a[row,1])-py*(c[row,0]-a[row,0]))/denom[row]
            v=((b[row,0]-a[row,0])*py-(b[row,1]-a[row,1])*px)/denom[row]
            ok=(u>=-1e-8)&(v>=-1e-8)&(u+v<=1.00000001)
            row=row[ok];u=u[ok];v=v[ok];x=x[ok];y=y[ok]
            z=a[row,2]+u*(b[row,2]-a[row,2])+v*(c[row,2]-a[row,2])
            q=(np.clip((z-zmin)/max(zmax-zmin,1e-12),0,1)*16777214).astype(np.uint64)+1
            packed=(q<<np.uint64(32))|(row.astype(np.uint64)+np.uint64(f0+1))
            np.maximum.at(depth,y*width+x,packed)
            pos=stop
    mask=depth!=0
    image.reshape(-1,3)[mask]=palette[((depth[mask]&np.uint64(0xffffffff))-1).astype(np.int64)]
    return image,depth.reshape(height,width)


def render_scene(meshes,bounds,width,height,azimuth=35,elevation=25,zoom=1,pan=(0,0),mode='xray'):
    """meshes: (vertices, faces, RGB, is_container), in world coordinates."""
    width=max(1,int(width));height=max(1,int(height))
    lo,hi=np.asarray(bounds,dtype=float)
    center=lo+(hi-lo)/2
    diameter=max(float(np.linalg.norm(hi-lo)),1e-9)
    scale=0.86*min(width,height)/diameter*zoom
    layers=[]
    for vertices,faces,color,is_container in meshes:
        p=project(vertices,center,azimuth,elevation)
        p[:,:2]=p[:,:2]*[scale,-scale]+[width/2+pan[0]*width,height/2+pan[1]*height]
        p[:,2]*=scale
        rgb,z=rasterize(p,faces,width,height,color,(-diameter*scale,diameter*scale))
        layers.append((rgb,z,is_container))
    # Calm neutral gradient with a true depth test for all opaque objects.
    grad=np.linspace(42,25,height)[:,None,None]
    background=np.broadcast_to(np.clip(grad+np.array([0,7,13]),0,255),(height,width,3)).astype(np.uint8).copy()
    solid_depth=np.zeros((height,width),np.uint64)
    for rgb,z,is_container in layers:
        if mode=='xray' and is_container:continue
        nearest=(z>>np.uint64(32))>(solid_depth>>np.uint64(32))
        background[nearest]=rgb[nearest]
        solid_depth[nearest]=z[nearest]
    if mode=='xray':
        # Container is translucent, not the master; one visible layer per object.
        for rgb,z,is_container in layers:
            if not is_container:continue
            visible=(z>>np.uint64(32))>(solid_depth>>np.uint64(32))
            background[visible]=(0.34*rgb[visible]+0.66*background[visible]).astype(np.uint8)
            solid_depth[visible]=z[visible]
    return background
