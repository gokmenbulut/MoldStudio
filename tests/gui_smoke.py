"""Exercise real GUI import, full-mesh viewport and generation under Xvfb."""
import sys
import time
import tempfile
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import numpy as np
import trimesh
from PIL import Image
from app import App

def until(app,condition,timeout=40):
    end=time.monotonic()+timeout
    while time.monotonic()<end:
        app.update()
        if condition():return
        time.sleep(0.025)
    raise AssertionError('GUI operation timed out: '+app.info.get())

def main():
    out=Path(sys.argv[1] if len(sys.argv)>1 else 'gui-artifacts')
    out.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as d:
        path=Path(d)/'dense.stl'
        # Over 80k triangles: substantially denser than the reported screenshots.
        m=trimesh.creation.icosphere(subdivisions=6,radius=30)
        m.export(path)
        app=App()
        app.geometry('1260x850+0+0')
        app.update()
        app.path.set(str(path))
        app.quality(False)
        until(app,lambda:not app.busy and app.preview.last_frame is not None and app.preview.displayed_sequence==app.preview.sequence)
        assert app.last[1]=='inspect'
        assert app.last[0]['triangles']==len(m.faces)
        assert len(app.preview.meshes[1][1])==len(m.faces)
        assert app.preview.last_frame.shape[0]>100
        Image.fromarray(app.preview.last_frame).save(out/'dense-stl-viewport.png')
        app.preview.view('top')
        until(app,lambda:app.preview.displayed_sequence==app.preview.sequence)
        app.shape.set('rect')
        app.start(False)
        until(app,lambda:not app.busy and app.preview.last_frame is not None and app.preview.displayed_sequence==app.preview.sequence)
        assert app.last[1] is False and app.last[0]['silicone_ml']>0
        assert len(app.preview.meshes[1][1])==len(m.faces)
        Image.fromarray(app.preview.last_frame).save(out/'mold-box-viewport.png')
        # Open mesh is still fully viewable and explicitly supports envelope-only.
        broken=Path(d)/'open.stl'
        b=trimesh.creation.box(extents=[20,30,40]);b.update_faces(range(11));b.export(broken)
        app.path.set(str(broken));app.quality(False)
        until(app,lambda:not app.busy and app.preview.last_frame is not None and app.preview.displayed_sequence==app.preview.sequence)
        assert not app.last[0]['positive_closed_volume']
        app.envelope_only.set(True);app.start(False)
        until(app,lambda:not app.busy and app.preview.last_frame is not None and app.preview.displayed_sequence==app.preview.sequence)
        assert app.last[0]['envelope_only'] and app.last[0]['silicone_ml'] is None
        app.lang.set('Türkçe');app.translate();app.update()
        app.destroy()
    print('GUI smoke PASS: dense STL import, full viewport, mold generation and open-STL envelope mode')

if __name__=='__main__':main()
