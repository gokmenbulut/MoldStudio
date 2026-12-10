"""MoldStudio local desktop application."""
from dataclasses import asdict
from pathlib import Path
from queue import Queue, Empty
import json
import threading
import tkinter as tk
from tkinter import ttk, filedialog, messagebox, simpledialog
from moldstudio import Settings, generate, export_meshes, protect_source
from preview import MeshPreview
from jar import JarSettings, generate_jar, export_jar
from jar_tooling import generate_tooling, export_tooling
from split_mold import SplitSettings, generate_split, export_split
from logo import LogoSettings, generate_logo, export_logo
from mesh_quality import inspect_mesh, export_repair, components, component_catalog, select_components, diagnose

BOX_LABELS={
'clearance':('Yan silikon (mm)','Side clearance (mm)'),
'wall':('Kutu duvarı (mm)','Box wall (mm)'),
'floor':('Kutu tabanı (mm)','Box floor (mm)'),
'bottom_gap':('Alt boşluk (mm)','Bottom gap (mm)'),
'top_gap':('Üst boşluk (mm)','Top gap (mm)'),
'scale':('Model ölçeği','Model scale'),
'density':('Yoğunluk (g/ml)','Density (g/ml)'),
'rotation_x':('X dönüşü (°)','X rotation (°)'),
'rotation_y':('Y dönüşü (°)','Y rotation (°)'),
'rotation_z':('Z dönüşü (°)','Z rotation (°)'),
'copies_x':('X kopya','X copies'),
'copies_y':('Y kopya','Y copies'),
'copy_gap':('Kopya aralığı (mm)','Copy gap (mm)')}
JAR_LABELS={
'diameter':('Dış çap (mm)','Outside diameter (mm)'),
'height':('Yükseklik (mm)','Height (mm)'),
'jar_wall':('Kavanoz duvarı (mm)','Jar wall (mm)'),
'jar_base':('Kavanoz tabanı (mm)','Jar base (mm)'),
'silicone_wall':('Silikon duvarı (mm)','Silicone wall (mm)'),
'silicone_base':('Silikon tabanı (mm)','Silicone base (mm)'),
'core_handle':('Çekirdek uzantısı (mm)','Core extension (mm)'),
'segments':('Çember bölümü','Circle segments')}

class App(tk.Tk):
    def __init__(self):
        super().__init__()
        self.title('MoldStudio 0.10.0-dev • Vita Gratia')
        self.geometry('1320x860')
        self.minsize(1000,690)
        style=ttk.Style(self)
        style.theme_use('clam')
        self.configure(bg='#eef2f5')
        style.configure('.',font=('Segoe UI',10),background='#eef2f5',foreground='#243746')
        style.configure('TFrame',background='#eef2f5')
        style.configure('TNotebook',background='#eef2f5',borderwidth=0)
        style.configure('TNotebook.Tab',padding=(11,9))
        style.map('TNotebook.Tab',background=[('selected','#ffffff')],foreground=[('selected','#146b75')])
        style.configure('TButton',padding=(8,5))
        style.configure('Accent.TButton',background='#137c85',foreground='white',padding=(12,7))
        style.map('Accent.TButton',background=[('active','#10626a'),('disabled','#aebdc2')])
        self.lang=tk.StringVar(value='English')
        self.labels=[]
        self.path=tk.StringVar()
        self.shape=tk.StringVar(value='round')
        self.envelope_only=tk.BooleanVar(value=False)
        self.box_vars={k:tk.StringVar(value=str(getattr(Settings(),k))) for k in BOX_LABELS}
        self.jar_vars={k:tk.StringVar(value=str(getattr(JarSettings(),k))) for k in JAR_LABELS}
        self.split_vars={k:tk.StringVar(value=str(v)) for k,v in asdict(SplitSettings()).items()}
        self.logo_path=tk.StringVar()
        self.logo_shape=tk.StringVar(value='round')
        self.logo_mode=tk.StringVar(value='emboss')
        self.logo_vars={k:tk.StringVar(value=str(v)) for k,v in asdict(LogoSettings()).items() if k not in ('shape','mode')}
        self.show_box=tk.BooleanVar(value=True)
        self.show_model=tk.BooleanVar(value=True)
        self.q=Queue()
        self.busy=False
        self.last=None
        self.inspected_mesh=None
        self.inspected_path=None
        self.inspect_source=None
        self.buttons=[]
        self.columnconfigure(0,weight=1);self.rowconfigure(1,weight=1)
        header=ttk.Frame(self,padding=(18,12));header.grid(row=0,column=0,sticky='ew')
        ttk.Label(header,text='MoldStudio',font=('Segoe UI',24,'bold')).pack(side='left')
        ttk.Label(header,text='  0.10.0-dev • Vita Gratia').pack(side='left',padx=8)
        language=ttk.Combobox(header,textvariable=self.lang,values=('English','Türkçe'),state='readonly',width=11)
        language.pack(side='right');language.bind('<<ComboboxSelected>>',lambda _:self.translate())
        body=ttk.Frame(self,padding=(14,0,14,12));body.grid(row=1,column=0,sticky='nsew')
        body.columnconfigure(1,weight=1);body.rowconfigure(0,weight=1)
        self.tabs=ttk.Notebook(body);self.tabs.grid(row=0,column=0,sticky='nsew',padx=(0,12))
        self.box_tab,box=self.scroll_tab('STL')
        self.jar_tab,jar=self.scroll_tab('Jar')
        self.split_tab,split=self.scroll_tab('Split')
        self.logo_tab,logo=self.scroll_tab('Logo')
        self.label(logo,('Dolgulu SVG (yazı ve çizgileri yola çevirin)','Filled SVG (convert text and strokes to paths)'),wraplength=310).grid(row=0,columnspan=2,sticky='w')
        ttk.Entry(logo,textvariable=self.logo_path,width=25).grid(row=1,column=0,sticky='ew')
        self.button(logo,('SVG seç','Browse SVG'),self.pick_logo).grid(row=1,column=1,sticky='e')
        self.label(logo,('Şekil','Shape')).grid(row=2,column=0,sticky='w')
        ttk.Combobox(logo,textvariable=self.logo_shape,values=('round','rect'),state='readonly',width=13).grid(row=2,column=1)
        self.label(logo,('Logo tipi','Logo mode')).grid(row=3,column=0,sticky='w')
        ttk.Combobox(logo,textvariable=self.logo_mode,values=('emboss','engrave'),state='readonly',width=13).grid(row=3,column=1)
        logo_labels={'width':('Çap / genişlik','Diameter / width'),'length':('Dikdörtgen uzunluğu','Rectangle length'),'thickness':('Ürün kalınlığı','Master thickness'),'logo_size':('Logo boyutu','Logo size'),'relief':('Kabartma / oyma','Relief depth'),'rim':('Kenar boşluğu','Rim clearance'),'spigot_diameter':('Kapak geçme çapı','Lid spigot diameter'),'spigot_height':('Kapak geçme yüksekliği','Lid spigot height')}
        self.fields(logo,logo_labels,self.logo_vars,4)
        self.label(logo,('Deneysel ana model. STL sekmesinden kalıp kutusu oluşturabilirsiniz.','Experimental master. Create a mold box via the STL tab.'),wraplength=300).grid(row=12,columnspan=2,sticky='w',pady=8)
        self.label(split,('STL sekmesindeki modeli kullanır. Deneysel sert negatif.','Uses the STL tab master. Experimental rigid negative.'),wraplength=310).grid(row=0,columnspan=2,sticky='w',pady=(0,8))
        split_labels={'margin':('Kenar payı','Margin (mm)'),'split_fraction':('Ayrım oranı','Split fraction'),'pin_radius':('Pim yarıçapı','Pin radius'),'pin_height':('Pim yüksekliği','Pin height'),'pin_clearance':('Pim toleransı','Pin clearance'),'pour_radius':('Döküm yarıçapı','Pour radius'),'pour_x':('Döküm X','Pour X'),'pour_y':('Döküm Y','Pour Y'),'vent_radius':('Hava yarıçapı (0=kapalı)','Vent radius (0=off)'),'vent_x':('Hava X','Vent X'),'vent_y':('Hava Y','Vent Y')}
        self.fields(split,split_labels,self.split_vars,1)
        self.label(split,('Örneklemeli ters açı kontrolü. Fiziksel doğrulama gerekli.','Sampled undercut screening only. Physical validation required.'),wraplength=300).grid(row=12,columnspan=2,sticky='w',pady=8)
        self.label(box,('STL ana model','STL master model')).grid(row=0,column=0,columnspan=2,sticky='w')
        ttk.Entry(box,textvariable=self.path,width=29).grid(row=1,column=0,sticky='ew')
        self.button(box,('Seç','Browse'),self.pick).grid(row=1,column=1,sticky='e')
        self.label(box,('Kutu şekli','Box shape')).grid(row=2,column=0,sticky='w',pady=4)
        ttk.Combobox(box,textvariable=self.shape,values=('round','rect','hull'),state='readonly',width=13).grid(row=2,column=1,sticky='e')
        self.fields(box,BOX_LABELS,self.box_vars,3)
        opt=ttk.Checkbutton(box,variable=self.envelope_only)
        self.labels.append((opt,('Sadece kutu (açık STL)','Envelope only (open STL)')))
        opt.grid(row=16,columnspan=2,sticky='w',pady=(5,2))
        self.button(box,('Projeyi kaydet','Save project'),self.save_project).grid(row=17,column=0,sticky='ew',pady=(12,3))
        self.button(box,('Projeyi aç','Open project'),self.load_project).grid(row=17,column=1,sticky='ew',pady=(12,3))
        self.button(box,('STL incele','Inspect STL'),lambda:self.quality(False)).grid(row=18,column=0,sticky='ew')
        self.button(box,('STL onar','Repair STL'),lambda:self.quality(True)).grid(row=18,column=1,sticky='ew')
        self.button(box,('Model parçaları','Mesh components'),self.open_components).grid(row=19,columnspan=2,sticky='ew',pady=4)
        self.label(jar,('Deneysel: yalnızca referans geometrisi','Experimental: reference geometry only'),wraplength=300).grid(row=0,columnspan=2,sticky='w',pady=(0,10))
        self.fields(jar,JAR_LABELS,self.jar_vars,1)
        self.label(jar,('Referans geometri doğrulanmadı. Deneysel baskı aparatları aşağıda.','Reference geometry is not validated. Experimental printable tooling is available below.'),wraplength=300).grid(row=10,columnspan=2,sticky='w',pady=12)
        self.button(jar,('Deneysel baskı aparatlarını aktar','Export experimental print tools'),self.export_tools).grid(row=11,columnspan=2,sticky='ew',pady=8)
        right=ttk.Frame(body);right.grid(row=0,column=1,sticky='nsew');right.columnconfigure(0,weight=1);right.rowconfigure(1,weight=1)
        bar=ttk.Frame(right);bar.grid(row=0,column=0,sticky='ew',pady=(0,8))
        generate_button=self.button(bar,('Kalıp oluştur','Generate mold'),lambda:self.start(False));generate_button.configure(style='Accent.TButton');generate_button.pack(side='left',padx=(0,5))
        self.button(bar,('STL dışa aktar','Export STL'),lambda:self.start(True)).pack(side='left',padx=(0,5))
        self.button(bar,('Görünümü sıfırla','Reset view'),lambda:self.preview.reset()).pack(side='left')
        self.preview=MeshPreview(right);self.preview.grid(row=1,column=0,sticky='nsew')
        viewbar=ttk.Frame(right);viewbar.grid(row=5,column=0,sticky='ew',pady=(0,4))
        for name,pair in [('iso',('İzometrik','ISO')),('top',('Üst','Top')),('front',('Ön','Front')),('right',('Sağ','Right'))]:
            self.button(viewbar,pair,lambda n=name:self.preview.view(n)).pack(side='left',padx=(0,3))
        self.view_mode=tk.StringVar(value='xray')
        mode=ttk.Combobox(viewbar,textvariable=self.view_mode,values=('xray','solid'),state='readonly',width=10)
        mode.pack(side='right')
        mode.bind('<<ComboboxSelected>>',lambda _:self.change_view_mode())
        toggles=ttk.Frame(right);toggles.grid(row=2,column=0,sticky='ew',pady=6)
        for var,labels in [(self.show_box,('Kutu / dış silikon','Box / outer silicone')),(self.show_model,('Ana model / çekirdek','Master / core'))]:
            widget=ttk.Checkbutton(toggles,variable=var,command=self.toggle)
            self.labels.append((widget,labels));widget.pack(side='left',padx=(0,12))
        self.label(right,('Sol sürükle: döndür • Sağ sürükle: kaydır • Tekerlek: yakınlaştır','Left drag: orbit • Right drag: pan • Wheel: zoom')).grid(row=3,column=0,sticky='w')
        self.info=tk.StringVar()
        ttk.Label(right,textvariable=self.info,wraplength=600,justify='left').grid(row=4,column=0,sticky='ew',pady=10)
        self.translate()
        self.after(80,self.poll)
    def scroll_tab(self,name):
        page=ttk.Frame(self.tabs)
        self.tabs.add(page,text=name)
        c=tk.Canvas(page,bg='#eef2f5',highlightthickness=0,width=350,height=560)
        scroll=ttk.Scrollbar(page,orient='vertical',command=c.yview)
        c.configure(yscrollcommand=scroll.set)
        c.pack(side='left',fill='both',expand=True);scroll.pack(side='right',fill='y')
        content=ttk.Frame(c,padding=10)
        item=c.create_window((0,0),window=content,anchor='nw')
        def sync(event=None):
            c.configure(scrollregion=c.bbox('all'))
        content.bind('<Configure>',sync)
        c.bind('<Configure>',lambda e:c.itemconfigure(item,width=max(e.width,content.winfo_reqwidth())))
        def wheel(e):
            c.yview_scroll(-1 if e.delta>0 else 1,'units')
            return 'break'
        def attach(widget):
            widget.bind('<MouseWheel>',wheel,add='+')
            for child in widget.winfo_children():attach(child)
        page.after_idle(lambda:attach(content))
        return page,content
    def tr(self,labels):
        return labels[0 if self.lang.get()=='Türkçe' else 1]
    def label(self,parent,labels,**kw):
        w=ttk.Label(parent,**kw);self.labels.append((w,labels));return w
    def button(self,parent,labels,command):
        w=ttk.Button(parent,command=command);self.labels.append((w,labels));self.buttons.append(w);return w
    def fields(self,parent,labels,values,start):
        for row,(k,pair) in enumerate(labels.items(),start):
            self.label(parent,pair).grid(row=row,column=0,sticky='w',pady=3)
            ttk.Entry(parent,textvariable=values[k],width=13).grid(row=row,column=1,sticky='e',pady=3)
    def translate(self):
        for widget,labels in self.labels: widget.configure(text=self.tr(labels))
        self.tabs.tab(self.box_tab,text=self.tr(('Kutu','Box')))
        self.tabs.tab(self.jar_tab,text=self.tr(('Kavanoz','Jar')))
        self.tabs.tab(self.split_tab,text=self.tr(('İki parça','Split')))
        self.tabs.tab(self.logo_tab,text=self.tr(('Logo','Logo')))
        self.render_info()
    def pick_logo(self):
        p=filedialog.askopenfilename(filetypes=[('SVG','*.svg')])
        if p:self.logo_path.set(p)
    def pick(self):
        p=filedialog.askopenfilename(filetypes=[('STL','*.stl')])
        if p:
            self.path.set(p);self.inspected_mesh=None;self.inspected_path=None
            self.preview.set_meshes(None,None);self.quality(False)
    @staticmethod
    def values(vars_,default):
        return {k:type(getattr(default,k))(v.get().replace(',','.')) for k,v in vars_.items()}
    def settings(self):
        s=Settings(shape=self.shape.get(),envelope_only=self.envelope_only.get(),**self.values(self.box_vars,Settings()));s.validate();return s
    def save_project(self):
        try:
            s=self.settings()
            p=filedialog.asksaveasfilename(defaultextension='.json',filetypes=[('MoldStudio project','*.json')])
            if p: Path(p).write_text(json.dumps({'schema':1,'master':self.path.get(),'settings':asdict(s)},indent=2),encoding='utf-8')
        except Exception as e: self.error(e)
    def load_project(self):
        p=filedialog.askopenfilename(filetypes=[('MoldStudio project','*.json')])
        if not p:return
        try:
            data=json.loads(Path(p).read_text(encoding='utf-8'))
            if data['schema']!=1 or not isinstance(data['master'],str):raise ValueError('Unsupported project')
            s=Settings(**data['settings']);s.validate()
            self.path.set(data['master']);self.shape.set(s.shape);self.envelope_only.set(s.envelope_only)
            for k,v in self.box_vars.items():v.set(str(getattr(s,k)))
            if Path(self.path.get()).is_file():self.quality(False)
        except Exception as e:self.error(e)
    def change_view_mode(self):
        self.preview.mode=self.view_mode.get();self.preview.render()
    def toggle(self):
        self.preview.show_box=self.show_box.get();self.preview.show_model=self.show_model.get();self.preview.render()
    def error(self,e):
        messagebox.showerror(self.tr(('Hata','Error')),str(e))
    def open_components(self):
        if self.busy:return
        if self.inspected_mesh is None or self.inspected_path!=self.path.get():
            self.error(self.tr(('Önce STL incelemesini çalıştırın.','Inspect the current STL first.')));return
        mesh=self.inspected_mesh
        try:
            groups=components(mesh)
            if len(groups)>20000:raise ValueError('Too many disconnected fragments; repair in source CAD')
            rows=component_catalog(mesh,groups)
        except Exception as e:self.error(e);return
        dialog=tk.Toplevel(self);dialog.title(self.tr(('Model parçaları','Mesh components')))
        dialog.geometry('650x510');dialog.transient(self);dialog.grab_set()
        original=self.inspected_path
        frame=ttk.Frame(dialog,padding=12);frame.pack(fill='both',expand=True)
        ttk.Label(frame,text=self.tr(('Kenar bağlantılı parçalar; her parça kapalı katı olmayabilir.','Edge-connected parts; a component may not be a closed solid.')),wraplength=590).pack(anchor='w',pady=(0,8))
        tableframe=ttk.Frame(frame);tableframe.pack(fill='both',expand=True)
        table=ttk.Treeview(tableframe,columns=('faces','size'),show='tree headings',selectmode='extended')
        table.heading('#0',text=self.tr(('Parça','Part')));table.column('#0',width=70,stretch=False)
        table.heading('faces',text=self.tr(('Üçgen','Triangles')));table.column('faces',width=100,stretch=False)
        table.heading('size',text=self.tr(('Boyutlar (mm)','Dimensions (mm)')))
        sb=ttk.Scrollbar(tableframe,orient='vertical',command=table.yview);table.configure(yscrollcommand=sb.set)
        table.pack(side='left',fill='both',expand=True);sb.pack(side='right',fill='y')
        for r in rows:table.insert('', 'end',iid=str(r['id']),text=str(r['id']),values=(r['triangles'],' × '.join(map(str,r['dimensions_mm']))))
        if rows:table.selection_set('1')
        def selected():
            return select_components(mesh,groups,[int(i) for i in table.selection()])
        def isolate():
            try:
                part=selected();self.preview.set_meshes(None,part)
                self.info.set(self.tr(('Seçili parçalar önizleniyor; kaynak değişmedi.','Previewing selected components; source unchanged.')))
            except Exception as e:self.error(e)
        def save():
            try:
                part=selected()
                dest=filedialog.asksaveasfilename(parent=dialog,defaultextension='.stl',filetypes=[('STL','*.stl')],initialfile='selected-components.stl')
                if not dest:return
                if Path(dest).resolve()==Path(original).resolve():raise ValueError('Cannot overwrite source STL')
                part.export(dest)
                dialog.destroy()
                self.path.set(dest);self.quality(False)
            except Exception as e:self.error(e)
        actions=ttk.Frame(frame);actions.pack(fill='x',pady=8)
        ttk.Button(actions,text=self.tr(('Tümünü seç','Select all')),command=lambda:table.selection_set(table.get_children())).pack(side='left',padx=3)
        ttk.Button(actions,text=self.tr(('Önizle','Preview selection')),command=isolate).pack(side='left',padx=3)
        ttk.Button(actions,text=self.tr(('STL kaydet ve aç','Save STL and open')),command=save).pack(side='left',padx=3)
        ttk.Button(actions,text=self.tr(('Kapat','Close')),command=dialog.destroy).pack(side='right',padx=3)
    def quality(self,repair):
        if self.busy:return
        try:
            p=Path(self.path.get())
            if not p.is_file():raise ValueError(self.tr(('Geçerli STL seçin','Select a valid STL')))
            out=filedialog.askdirectory() if repair else None
            if repair and not out:return
            if repair and any((Path(out)/n).exists() for n in ('repaired-master.stl','repair-report.json')):
                if not messagebox.askyesno(self.tr(('Üzerine yaz','Overwrite')),self.tr(('Mevcut onarım çıktıları değiştirilsin mi?','Replace repair outputs?'))):return
            weld=0.0
            if repair:
                weld=simpledialog.askfloat(self.tr(('İsteğe bağlı kaynak birleştirme','Optional grid weld')),self.tr(('Izgara aralığı mm (0 = kapalı; geometri değişebilir, ince detaylar etkilenebilir).','Grid spacing in mm (0 = off; geometry may change and fine details may be affected).')),initialvalue=0.0,minvalue=0.0,maxvalue=1.0,parent=self)
                if weld is None:return
            fill=repair and messagebox.askyesno(self.tr(('Küçük delikler','Small holes')),self.tr(('Küçük üçgen/dörtgen delikleri doldurmayı dene?','Attempt filling small triangular/quadrilateral holes?')))
        except Exception as e:self.error(e);return
        self.busy=True
        for b in self.buttons:b.state(['disabled'])
        self.info.set(self.tr(('STL inceleniyor…','Inspecting STL…')))
        self.inspect_source=str(p)
        def work():
            try:
                mesh,report=export_repair(p,out,fill,weld) if repair else inspect_mesh(p)
                self.q.put((None,mesh,report,'repair' if repair else 'inspect',out,None))
            except Exception as e:self.q.put((None,None,None,'inspect',out,str(e)))
        threading.Thread(target=work,daemon=True).start()
    def export_tools(self):
        if self.busy:return
        try:
            s=JarSettings(**self.values(self.jar_vars,JarSettings()));s.validate()
            out=filedialog.askdirectory()
            if not out:return
            if any(Path(out).glob('print-*.stl')) or any(Path(out).glob('ref-*.stl')) or (Path(out)/'tooling-report.json').exists():
                if not messagebox.askyesno(self.tr(('Üzerine yaz','Overwrite')),self.tr(('Mevcut aparat çıktıları değiştirilsin mi?','Replace existing tooling outputs?'))):return
        except Exception as e:self.error(e);return
        self.busy=True
        for b in self.buttons:b.state(['disabled'])
        self.info.set(self.tr(('Aparatlar oluşturuluyor…','Generating tooling…')))
        def work():
            try:
                parts,report=generate_tooling(s)
                export_tooling(out,s)
                self.q.put((parts['ref-outer-silicone'],parts['ref-core-silicone'],report,'tooling',out,None))
            except Exception as e:self.q.put((None,None,None,'tooling',out,str(e)))
        threading.Thread(target=work,daemon=True).start()
    def start(self,save):
        if self.busy:return
        jar_mode=self.tabs.select()==str(self.jar_tab)
        split_mode=self.tabs.select()==str(self.split_tab)
        logo_mode=self.tabs.select()==str(self.logo_tab)
        try:
            if logo_mode:
                s=LogoSettings(shape=self.logo_shape.get(),mode=self.logo_mode.get(),**self.values(self.logo_vars,LogoSettings()));s.validate()
                p=Path(self.logo_path.get())
                if not p.is_file():raise ValueError(self.tr(('Geçerli SVG seçin','Select a valid SVG')))
                names=('logo-master.stl','logo-report.json')
            elif split_mode:
                s=SplitSettings(**self.values(self.split_vars,SplitSettings()));s.validate()
                model=self.settings()
                p=Path(self.path.get())
                if not p.is_file():raise ValueError(self.tr(('STL sekmesinde geçerli model seçin','Select a valid master on STL tab')))
                names=('split-lower.stl','split-upper.stl','split-master-reference.stl','split-report.json')
            elif jar_mode:
                s=JarSettings(**self.values(self.jar_vars,JarSettings()));s.validate();p=None
                names=('outer-silicone-reference.stl','core-silicone-reference.stl','finished-jar-reference.stl','jar-report.json')
            else:
                s=self.settings();p=Path(self.path.get())
                if not p.is_file():raise ValueError(self.tr(('Geçerli STL seçin','Select a valid STL')))
                names=('mold-box.stl','master-positioned.stl','master-reference-unvalidated.stl','report.json','preview.scad')
            out=filedialog.askdirectory() if save else None
            if save and not out:return
            if save and p is not None:protect_source(p,out,names)
            if save and any((Path(out)/n).exists() for n in names):
                if not messagebox.askyesno(self.tr(('Üzerine yaz','Overwrite')),self.tr(('Mevcut çıktılar değiştirilsin mi?','Replace existing outputs?'))):return
        except Exception as e:self.error(e);return
        self.busy=True
        for b in self.buttons:b.state(['disabled'])
        self.info.set(self.tr(('Hesaplanıyor…','Generating…')))
        def work():
            try:
                if logo_mode:
                    outer,core,report=generate_logo(p,s)
                    if save:export_logo(p,out,s)
                elif split_mode:
                    outer,core,_,report=generate_split(p,s,model)
                    if save:export_split(p,out,s,model)
                elif jar_mode:
                    outer,core,_,report=generate_jar(s)
                    if save:export_jar(out,s)
                else:
                    outer,core,report=generate(p,s)
                    if save:export_meshes(outer,core,report,out)
                self.q.put((outer,core,report,'logo' if logo_mode else ('split' if split_mode else jar_mode),out,None))
            except Exception as e:self.q.put((None,None,None,jar_mode,out,str(e)))
        threading.Thread(target=work,daemon=True).start()
    def poll(self):
        try:
            outer,core,report,jar_mode,out,error=self.q.get_nowait();self.busy=False
            for b in self.buttons:b.state(['!disabled'])
            if error:self.info.set(self.tr(('İşlem başarısız','Generation failed')));self.error(error)
            else:
                self.last=(report,jar_mode,out)
                self.preview.set_meshes(outer,core,container=jar_mode not in ('logo','split'))
                if jar_mode=='repair' and out:
                    self.path.set(str(Path(out)/'repaired-master.stl'))
                if jar_mode in ('inspect','repair'):
                    self.inspected_mesh=core;self.inspected_path=self.path.get() if jar_mode=='repair' else self.inspect_source
                self.render_info()
        except Empty:pass
        self.after(80,self.poll)
    def render_info(self):
        if self.busy:return
        if not self.last:
            self.info.set(self.tr(('STL seçin veya kavanoz ölçülerini girin. Ölçüler mm.','Choose an STL or enter jar dimensions. Units: mm.')));return
        r,jar,out=self.last
        if jar in ('inspect','repair'):
            q=r['after'] if jar=='repair' else r
            text=self.tr(('STL ONARIM SONUCU' if jar=='repair' else 'STL KALİTE KONTROLÜ','STL REPAIR RESULT' if jar=='repair' else 'STL QUALITY CHECK'))+'\n'
            text+=self.tr(('Kapalı pozitif hacim','Closed positive volume'))+': '+self.tr(('Evet','Yes') if q['positive_closed_volume'] else ('Hayır','No'))+f" | "+self.tr(('Üçgen','Triangles'))+f": {q['triangles']}\n"
            text+=self.tr(('Açık kenar / çoklu kenar','Boundary / nonmanifold edges'))+f": {q['boundary_edges']} / {q['nonmanifold_edges']} | "+self.tr(('Bileşen','Components'))+f": {q['connected_face_components']}\n"
            text+=self.tr(('Bozuk / tekrarlı yüz','Degenerate / duplicate faces'))+f": {q['degenerate_faces']} / {q['duplicate_faces']}\n"
            text+=self.tr(('Ölçü','Dimensions'))+f": {q['dimensions_mm']} mm\n"
            if not q['positive_closed_volume']:
                text+=self.tr(('Model görüntülenebilir. Onar, CAD üzerinden yeniden aktar veya yalnızca kutu seçeneğini kullan.','Preview available. Repair, re-export from CAD, or enable envelope-only for a box.'))+'\n'
            if jar=='repair' and r.get('grid_weld'):
                text+=self.tr(('Birleştirilen köşe / en büyük kayma','Merged vertices / maximum displacement'))+f": {r['grid_weld']['vertices_merged']} / {r['grid_weld']['max_displacement_mm']} mm\n"
            text+=self.tr(('Kesişme ve kalıptan çıkarma analiz edilmedi.','Self-intersection and demolding not tested.'))
        elif jar=='logo':
            text=self.tr(('LOGOLU ANA MODEL','LOGO MASTER'))+'\n'
            text+=self.tr(('Ölçü','Dimensions'))+f": {r['master_mm']} mm | "+self.tr(('Logo alanı','Logo area'))+f": {r['logo_area_mm2']} mm²\n"
            text+=self.tr(('Baskı ve kalıptan çıkarılabilirliği doğrulayın.','Verify printability and demolding.'))
        elif jar=='split':
            text=self.tr(('DENEYSEL İKİ PARÇA NEGATİF','EXPERIMENTAL TWO-PART NEGATIVE'))+'\n'
            text+=self.tr(('Döküm','Casting'))+f": {r['casting_ml']} ml | "+self.tr(('Alt / üst baskı','Lower / upper print'))+f": {r['lower_material_ml']} / {r['upper_material_ml']} ml\n"
            risk=r.get('release_screening',{}).get('status','not_tested')
            risk_labels={'sampled_undercut_risk':('Ters açı riski bulundu','Undercut risk detected'),'no_risk_detected_in_samples':('Örneklerde risk görülmedi','No risk detected in samples'),'not_tested':('Test edilmedi','Not tested')}
            text+=self.tr(risk_labels.get(risk,risk_labels['not_tested']))+'. '+self.tr(('Fiziksel doğrulama gerekli.','Physical validation required.'))
        elif jar=='tooling':
            text=self.tr(('DENEYSEL BASKI APARATLARI — fiziksel test gerekli','EXPERIMENTAL PRINT TOOLING — physical test required'))+'\n'
            text+=self.tr(('Toplam silikon','Total silicone'))+f": {r['total_silicone_ml']} ml | "+self.tr(('Döküm','Casting'))+f": {r['casting_ml']} ml\n"
            text+=self.tr(('4 baskı STL + 4 referans STL. Aparatların sızdırmazlığını, merkezlemeyi ve rijitliğini doğrulayın.','4 print STLs + 4 reference STLs. Verify sealing, centering and bridge rigidity.'))
        elif jar:
            text=self.tr(('DENEYSEL REFERANS','EXPERIMENTAL REFERENCE'))+'\n'
            text+=self.tr(('Döküm','Casting'))+f": {r['casting_ml']} ml | "+self.tr(('Dış silikon','Outer silicone'))+f": {r['outer_silicone_ml']} ml | "+self.tr(('Çekirdek','Core'))+f": {r['core_silicone_ml']} ml\n"
            text+=self.tr(('Harici çekirdek desteği ve fiziksel doğrulama gerekli.','External core support and physical validation required.'))
        else:
            text=self.tr(('Model','Master'))+f": {r['model_mm']} mm | "+self.tr(('Kutu','Box'))+f": {r['box_mm']} mm\n"
            if r.get('envelope_only'):
                text+=self.tr(('Sadece kutu: silikon hacmi hesaplanmadı; model doğrulanmadı.','Envelope only: silicone estimate unavailable; master unvalidated.'))+'\n'
            else:
                text+=self.tr(('Silikon','Silicone'))+f": {r['silicone_ml']} ml / {r['silicone_g']} g (+10%: {r['silicone_g_with_10pct_reserve']} g)\n"
            text+=self.tr(('Kutu malzemesi','Box material'))+f": {r['printed_box_material_cm3']} cm³ | "+self.tr(('Kopya','Copies'))+f": {r['copies']}\n"
            if not r.get('envelope_only'):
                text+=self.tr(('Tahmin; destek ve kapalı boşluklar hesaba katılmaz.','Estimate excludes fixtures and inaccessible cavities.'))
        if out:text+='\n'+self.tr(('Kaydedildi: ','Exported: '))+out
        self.info.set(text)

if __name__=='__main__':
    import sys
    instance=App()
    if '--smoke' in sys.argv:
        instance.update_idletasks();instance.update()
        instance.lang.set('Türkçe');instance.translate();instance.update_idletasks()
        instance.destroy()
    else:instance.mainloop()
