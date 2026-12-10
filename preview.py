"""Dependency-free orthographic mesh preview using Tk and NumPy."""
import math
import tkinter as tk
import numpy as np


def project(vertices, center, azimuth, elevation):
    q = np.asarray(vertices) - center
    a, e = np.radians([azimuth, elevation])
    x = q[:,0]*math.cos(a) - q[:,1]*math.sin(a)
    y = q[:,0]*math.sin(a) + q[:,1]*math.cos(a)
    return np.column_stack((x, q[:,2]*math.cos(e)-y*math.sin(e),
                            y*math.cos(e)+q[:,2]*math.sin(e)))


class MeshPreview(tk.Canvas):
    def __init__(self, parent, **kw):
        super().__init__(parent, bg='#17242a', highlightthickness=0, **kw)
        self.meshes = []
        self.bounds = None
        self.azimuth, self.elevation, self.zoom = 35, 25, 1
        self.show_box, self.show_model = True, True
        self.drag = None
        self.bind('<Configure>', lambda _: self.render())
        self.bind('<ButtonPress-1>', self.press)
        self.bind('<B1-Motion>', self.move)
        self.bind('<MouseWheel>', lambda e: self.change_zoom(1.12 if e.delta > 0 else 1/1.12))
        self.bind('<Button-4>', lambda _: self.change_zoom(1.12))
        self.bind('<Button-5>', lambda _: self.change_zoom(1/1.12))
    def set_meshes(self, box, master):
        self.meshes = []
        present=[m for m in (box,master) if m is not None]
        if not present:
            self.bounds=None;self.render();return
        self.bounds=(np.min([m.bounds[0] for m in present],axis=0),np.max([m.bounds[1] for m in present],axis=0))
        for mesh,color in ((box,'#79b9ac'),(master,'#e6bb76')):
            if mesh is None:
                self.meshes.append(None);continue
            faces=np.asarray(mesh.faces)
            stride=max(1,math.ceil(len(faces)/2200))
            chosen=faces[::stride]
            indices, inverse=np.unique(chosen,return_inverse=True)
            self.meshes.append((np.asarray(mesh.vertices)[indices],inverse.reshape(chosen.shape),color))
        self.reset()
    def press(self, event):
        self.drag = event.x, event.y
    def move(self, event):
        if self.drag is None: return
        x,y = self.drag
        self.azimuth += (event.x-x)*0.6
        self.elevation = max(-89,min(89,self.elevation+(event.y-y)*0.6))
        self.drag = event.x,event.y
        self.render()
    def change_zoom(self, factor):
        self.zoom = max(0.15,min(12,self.zoom*factor))
        self.render()
    def reset(self):
        self.azimuth,self.elevation,self.zoom = 35,25,1
        self.render()
    def render(self):
        self.delete('all')
        w,h = self.winfo_width(),self.winfo_height()
        if not self.meshes or min(w,h)<10: return
        lo,hi=self.bounds
        center=(lo+hi)/2
        scale=0.85*min(w,h)/max(np.linalg.norm(hi-lo),1e-8)*self.zoom
        for index,item in enumerate(self.meshes):
            if item is None:continue
            vertices,faces,color=item
            if index==0 and not self.show_box or index==1 and not self.show_model: continue
            # Sampling is only for rendering; exported triangles are never simplified.
            p=project(vertices,center,self.azimuth,self.elevation)
            xy=p[:,:2]*[scale,-scale]+[w/2,h/2]
            for f in faces:
                self.create_polygon(*xy[f].ravel().tolist(),fill='',outline=color,width=1)
        self.create_text(12,12,anchor='nw',text='3D | wireframe',fill='#e8f1f0')
