"""Interactive, shaded and depth-buffered local 3D viewport."""
import threading
import tkinter as tk
from queue import Queue,Empty
import numpy as np
from PIL import Image,ImageTk
from raster import project,render_scene


class MeshPreview(tk.Canvas):
    def __init__(self,parent,**kw):
        super().__init__(parent,bg='#1c2530',highlightthickness=0,**kw)
        self.meshes=[];self.bounds=None
        self.azimuth,self.elevation,self.zoom=35,25,1
        self.pan=(0,0);self.show_box=True;self.show_model=True;self.mode='xray'
        self.drag=None;self.drag_kind=None
        self.pending=None;self.running=False;self.sequence=0
        self.results=Queue();self.photo=None;self.scheduled=None;self.last_frame=None;self.displayed_sequence=None
        self.bind('<Configure>',lambda _:self.render())
        self.bind('<ButtonPress-1>',lambda e:self.press(e,'orbit'))
        self.bind('<B1-Motion>',self.move)
        self.bind('<ButtonRelease-1>',self.release)
        for button in (2,3):
            self.bind(f'<ButtonPress-{button}>',lambda e:self.press(e,'pan'))
            self.bind(f'<B{button}-Motion>',self.move)
            self.bind(f'<ButtonRelease-{button}>',self.release)
        self.bind('<MouseWheel>',lambda e:self.change_zoom(1.12 if e.delta>0 else 1/1.12))
        self.bind('<Button-4>',lambda _:self.change_zoom(1.12))
        self.bind('<Button-5>',lambda _:self.change_zoom(1/1.12))
        self.bind('<Double-Button-1>',lambda _:self.reset())
        self.after(30,self.poll)
    def set_meshes(self,box,master,container=True):
        self.meshes=[];self.last_frame=None;self.displayed_sequence=None;self.delete('all')
        present=[m for m in (box,master) if m is not None]
        if not present:
            self.bounds=None;self.render();return
        self.bounds=(np.min([m.bounds[0] for m in present],axis=0),np.max([m.bounds[1] for m in present],axis=0))
        for mesh,color,is_container in ((box,(91,172,184),container),(master,(226,195,139),False)):
            if mesh is None:self.meshes.append(None);continue
            # Copy all faces/vertices once. No stride sampling or decimation.
            self.meshes.append((np.array(mesh.vertices,copy=True),np.array(mesh.faces,copy=True),color,is_container))
        self.reset()
    def press(self,event,kind):
        self.drag=event.x,event.y;self.drag_kind=kind
    def move(self,event):
        if self.drag is None:return
        x,y=self.drag;dx,dy=event.x-x,event.y-y
        if self.drag_kind=='orbit':
            self.azimuth+=dx*0.55
            self.elevation=max(-90,min(90,self.elevation+dy*0.55))
        else:
            self.pan=(self.pan[0]+dx/max(1,self.winfo_width()),self.pan[1]+dy/max(1,self.winfo_height()))
        self.drag=event.x,event.y;self.render(interactive=True)
    def release(self,event):
        self.drag=None;self.drag_kind=None;self.render()
    def change_zoom(self,factor):
        self.zoom=max(0.1,min(15,self.zoom*factor));self.render()
    def reset(self):
        self.azimuth,self.elevation,self.zoom=35,25,1
        self.pan=(0,0);self.render()
    def view(self,name):
        self.azimuth,self.elevation={'iso':(35,25),'top':(0,90),'front':(0,0),'right':(90,0)}[name]
        self.render()
    def render(self,interactive=False):
        self.sequence+=1
        if self.scheduled is not None:
            self.after_cancel(self.scheduled);self.scheduled=None
        self.scheduled=self.after(12 if interactive else 25,lambda:self.request(interactive))
    def request(self,interactive):
        self.scheduled=None
        w,h=self.winfo_width(),self.winfo_height()
        if not self.bounds or min(w,h)<10:
            self.pending=None;self.delete('all');self.create_text(w/2,h/2,text='Open an STL to begin',fill='#a8bac7');return
        selected=[m for i,m in enumerate(self.meshes) if m is not None and (self.show_box if i==0 else self.show_model)]
        cap=560 if interactive else 1100
        ratio=min(1,cap/max(w,h))
        self.pending=(self.sequence,selected,self.bounds,max(1,int(w*ratio)),max(1,int(h*ratio)),
                      self.azimuth,self.elevation,self.zoom,self.pan,self.mode,w,h)
        self.start_pending()
    def start_pending(self):
        if self.running or self.pending is None:return
        job=self.pending;self.pending=None;self.running=True
        def work():
            seq,meshes,bounds,w,h,a,e,z,p,mode,dw,dh=job
            try:
                arr=render_scene(meshes,bounds,w,h,a,e,z,p,mode)
                self.results.put((seq,arr,dw,dh,a,e,None))
            except Exception as exc:self.results.put((seq,None,dw,dh,a,e,str(exc)))
        threading.Thread(target=work,daemon=True).start()
    def poll(self):
        try:
            seq,arr,w,h,a,e,error=self.results.get_nowait();self.running=False
            # Keep displaying intermediate frames during orbit, but never a frame
            # from an old model after the latest request has completed.
            if seq==self.sequence or (self.drag is not None and self.pending is not None):
                self.delete('all')
                if error:self.create_text(15,15,anchor='nw',text='Viewport error: '+error,fill='#ffb2a8')
                else:
                    self.last_frame=arr;self.displayed_sequence=seq
                    im=Image.fromarray(arr)
                    if im.size!=(w,h):im=im.resize((w,h),Image.Resampling.BILINEAR)
                    self.photo=ImageTk.PhotoImage(im,master=self)
                    self.create_image(0,0,anchor='nw',image=self.photo)
                    self.create_text(14,14,anchor='nw',text='ORTHOGRAPHIC  /  '+self.mode.upper(),fill='#cbd8e1',font=('Segoe UI',10))
                    origin=np.array([42.,h-44.])
                    axes=project(np.eye(3),np.zeros(3),a,e)
                    for i,(name,col) in enumerate(zip('XYZ',('#ff7979','#7ddfa2','#80b8ff'))):
                        end=origin+axes[i,:2]*[26,-26]
                        self.create_line(*origin,*end,fill=col,width=2)
                        self.create_text(*(end+axes[i,:2]*[8,-8]),text=name,fill=col,font=('Segoe UI',9,'bold'))
        except Empty:pass
        self.start_pending()
        self.after(30,self.poll)
