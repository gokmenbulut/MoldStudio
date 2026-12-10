import tempfile
import unittest
from pathlib import Path
import trimesh
from moldstudio import Settings, generate, export

class GeometryTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory(); self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name); self.stl=self.root/'master.stl'
        trimesh.creation.box(extents=[20,30,40]).export(self.stl)
    def test_rect_dimensions_volume(self):
        box,master,stats=generate(self.stl,Settings(shape='rect'))
        self.assertTrue(box.is_volume); self.assertTrue(master.is_volume)
        self.assertEqual(stats['box_mm'],[46,56,63]); self.assertAlmostEqual(stats['silicone_ml'],96)
        self.assertAlmostEqual(box.volume,46*56*63-40*50*60)
    def test_round_dimensions(self):
        box,master,stats=generate(self.stl,Settings())
        self.assertTrue(box.is_volume); self.assertGreater(stats['silicone_ml'],0)
        self.assertGreater(stats['box_mm'][0],62)
    def test_export_reimport(self):
        out=self.root/'out'; export(self.stl,out,Settings())
        self.assertTrue(trimesh.load_mesh(out/'mold-box.stl').is_volume)
        self.assertTrue((out/'report.json').is_file()); self.assertTrue((out/'preview.scad').is_file())
    def test_bad_values(self):
        with self.assertRaises(ValueError): generate(self.stl,Settings(wall=0))
        with self.assertRaises(ValueError): generate(self.stl,Settings(clearance=float('nan')))
    def test_open_mesh_rejected(self):
        m=trimesh.creation.box(); m.update_faces(range(11)); m.export(self.stl)
        with self.assertRaises(ValueError): generate(self.stl,Settings())
    def test_scale_and_position(self):
        _,master,stats=generate(self.stl,Settings(scale=2,bottom_gap=0))
        self.assertEqual(stats['model_mm'],[40,60,80]); self.assertAlmostEqual(master.bounds[0,2],3)

if __name__=='__main__': unittest.main()
