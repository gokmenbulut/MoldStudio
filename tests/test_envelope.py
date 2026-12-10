import tempfile
import unittest
from pathlib import Path
import trimesh
from moldstudio import Settings,generate,export
from split_mold import generate_split

class EnvelopeTests(unittest.TestCase):
    def test_open_mesh_preview_and_box_without_false_estimate(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);p=root/'open.stl'
            m=trimesh.creation.box(extents=[20,30,40]);m.update_faces(range(11));m.export(p)
            with self.assertRaises(ValueError):generate(p,Settings())
            b,master,r=generate(p,Settings(shape='rect',envelope_only=True))
            self.assertTrue(b.is_volume);self.assertFalse(master.is_volume)
            self.assertEqual(r['box_mm'],[46,56,63]);self.assertIsNone(r['silicone_ml'])
            self.assertIsNone(r['silicone_g']);self.assertTrue(r['envelope_only'])
            out=root/'out';export(p,out,Settings(envelope_only=True))
            self.assertTrue((out/'master-reference-unvalidated.stl').exists())
            self.assertFalse((out/'master-positioned.stl').exists())
            self.assertIn('master-reference-unvalidated.stl',(out/'preview.scad').read_text())
            with self.assertRaises(ValueError):generate_split(p,model=Settings(envelope_only=True))
    def test_closed_master_envelope_explicit(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'m.stl';trimesh.creation.box().export(p)
            _,_,r=generate(p,Settings(envelope_only=True))
            self.assertTrue(r['master_closed_volume']);self.assertIsNone(r['silicone_ml'])

    def test_source_cannot_be_overwritten(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);p=root/'master-positioned.stl'
            trimesh.creation.box().export(p);before=p.read_bytes()
            with self.assertRaises(ValueError):export(p,root,Settings())
            self.assertEqual(p.read_bytes(),before)
