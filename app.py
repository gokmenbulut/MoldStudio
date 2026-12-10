"""Turkish desktop UI. STL files remain on the local computer."""
import tkinter as tk
from tkinter import ttk, filedialog, messagebox
from pathlib import Path
import threading
from queue import Queue, Empty
from moldstudio import Settings, generate, export

class App(tk.Tk):
    def __init__(self):
        super().__init__()
        self.title('Vita Gratia | MoldStudio 0.1.0')
        self.geometry('760x630')
        self.minsize(630,550)
        self.path = tk.StringVar()
        self.shape = tk.StringVar(value='round')
        self.entries = {}
        self.results = Queue()
        self.busy = False
        self.columnconfigure(0, weight=1)
        root = ttk.Frame(self,padding=20); root.grid(sticky='nsew'); root.columnconfigure(1,weight=1)
        ttk.Label(root,text='MoldStudio',font=('Segoe UI',24,'bold')).grid(row=0,columnspan=3,sticky='w')
        ttk.Label(root,text='Vita Gratia • Silikon kalıp kutusu tasarımı').grid(row=1,columnspan=3,sticky='w',pady=(0,12))
        ttk.Label(root,text='STL model').grid(row=2,column=0,sticky='w')
        ttk.Entry(root,textvariable=self.path).grid(row=2,column=1,sticky='ew',padx=8)
        ttk.Button(root,text='Dosya seç',command=self.pick).grid(row=2,column=2)
        ttk.Label(root,text='Kutu şekli').grid(row=3,column=0,sticky='w',pady=4)
        ttk.Combobox(root,textvariable=self.shape,values=('round','rect'),state='readonly').grid(row=3,column=1,sticky='ew',padx=8)
        fields = [('clearance','Yan silikon kalınlığı (mm)'),('wall','Kutu duvarı (mm)'),('floor','Kutu tabanı (mm)'),('bottom_gap','Model alt boşluğu (mm)'),('top_gap','Model üst boşluğu (mm)'),('scale','STL ölçek katsayısı'),('density','Silikon yoğunluğu (g/ml)')]
        for row,(key,label) in enumerate(fields,4):
            ttk.Label(root,text=label).grid(row=row,column=0,sticky='w',pady=4)
            var=tk.StringVar(value=str(getattr(Settings(),key))); self.entries[key]=var
            ttk.Entry(root,textvariable=var).grid(row=row,column=1,sticky='ew',padx=8)
        self.preview_btn=ttk.Button(root,text='Hesapla',command=lambda:self.start(False)); self.preview_btn.grid(row=11,column=0,pady=12,sticky='ew')
        self.export_btn=ttk.Button(root,text='STL dışa aktar',command=lambda:self.start(True)); self.export_btn.grid(row=11,column=1,sticky='ew',padx=8)
        self.info=tk.StringVar(value='STL seçin. Modelin Z ekseni yukarı olmalıdır. Ölçüler mm kabul edilir. round = yuvarlak, rect = dikdörtgen.')
        ttk.Label(root,textvariable=self.info,wraplength=600,justify='left').grid(row=12,columnspan=3,sticky='w')
        self.canvas=tk.Canvas(root,height=145,bg='white',highlightthickness=1,highlightbackground='#cccccc'); self.canvas.grid(row=13,columnspan=3,sticky='ew',pady=12)
        self.after(100,self.poll)
    def pick(self):
        p=filedialog.askopenfilename(filetypes=[('STL model','*.stl')]);
        if p: self.path.set(p)
    def start(self,save):
        if self.busy: return
        try:
            p=Path(self.path.get())
            if not p.is_file(): raise ValueError('Geçerli bir STL dosyası seçin.')
            s=Settings(shape=self.shape.get(),**{k:float(v.get().replace(',','.')) for k,v in self.entries.items()}); s.validate()
            out=filedialog.askdirectory(title='Çıktı klasörü') if save else None
            if save and not out: return
            if save and any((Path(out)/f).exists() for f in ('mold-box.stl','master-positioned.stl','report.json','preview.scad')):
                if not messagebox.askyesno('Üzerine yaz','Bu klasörde mevcut çıktılar var. Üzerine yazılsın mı?'): return
        except Exception as e:
            messagebox.showerror('Hata',str(e)); return
        self.busy=True
        self.preview_btn.state(['disabled']); self.export_btn.state(['disabled']); self.info.set('Hesaplanıyor…')
        def work():
            try:
                stats=export(p,out,s) if save else generate(p,s)[2]
                self.results.put((stats,s,out,None))
            except Exception as e: self.results.put((None,s,out,str(e)))
        threading.Thread(target=work,daemon=True).start()
    def poll(self):
        try:
            stats,s,out,error=self.results.get_nowait(); self.busy=False
            self.preview_btn.state(['!disabled']); self.export_btn.state(['!disabled'])
            if error: self.info.set('İşlem başarısız.'); messagebox.showerror('Hata',error)
            else:
                self.info.set(f"Model: {stats['model_mm']} mm | Kutu: {stats['box_mm']} mm\nSilikon: {stats['silicone_ml']} ml / {stats['silicone_g']} g ( %10 pay ile {stats['silicone_g_with_10pct_reserve']} g)\nKutu malzemesi: {stats['printed_box_material_cm3']} cm³. Alt boşluk için model desteği gerekir." + (f'\nKaydedildi: {out}' if out else ''))
                self.draw(stats,s)
        except Empty: pass
        self.after(100,self.poll)
    def draw(self,stats,s):
        c=self.canvas; c.delete('all'); w=max(c.winfo_width(),350); h=145
        bx,by,_=stats['box_mm']; mx,my,_=stats['model_mm']; scale=min((w-30)/bx,(h-35)/by)
        def bounds(x,y): return (w/2-x*scale/2,80-y*scale/2,w/2+x*scale/2,80+y*scale/2)
        fn=c.create_oval if s.shape=='round' else c.create_rectangle
        fn(*bounds(bx,by),fill='#b7d4ca',outline='#24594c',width=2)
        fn(*bounds(bx-2*s.wall,by-2*s.wall),fill='#f2f7f5',outline='#24594c')
        c.create_rectangle(*bounds(mx,my),outline='#a57031',dash=(4,3),width=2)
        c.create_text(w/2,10,text='Üst görünüş — modelin sınır kutusu (kesikli çizgi)',fill='#333333')

if __name__=='__main__': App().mainloop()
