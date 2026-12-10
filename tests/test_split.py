import tempfile
import unittest
from pathlib import Path
import trimesh
from split_mold import SplitSettings,generate_split,export_split

class SplitTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.addCleanup(self.temp.cleanup)
        self.root=Path(self.temp.name);self.path=self.root/'master.stl'
        trimesh.creation.icosphere(subdivisions=2,radius=15).export(self.path)
    def test_sphere_mold(self):
        lo,hi,m,r=generate_split(self.path,SplitSettings(vent_radius=1,vent_x=7))
        for mesh in (lo,hi,m):self.assertTrue(mesh.is_volume)
        self.assertEqual(len(lo.split()),1);self.assertEqual(len(hi.split()),1)
        self.assertEqual(len(r['pin_centers_xy']),2)
        self.assertGreater(r['casting_ml'],0)
        overlap=trimesh.boolean.intersection([lo,hi],engine='manifold')
        self.assertLess(abs(float(overlap.volume)),0.01)
    def test_invalid_gate(self):
        with self.assertRaises(ValueError):generate_split(self.path,SplitSettings(pour_x=24))
    def test_bad_parameters(self):
        for s in (SplitSettings(margin=3),SplitSettings(split_fraction=0),SplitSettings(vent_radius=-1)):
            with self.assertRaises(ValueError):generate_split(self.path,s)
    def test_export(self):
        out=self.root/'split';export_split(self.path,out)
        self.assertEqual(len(list(out.glob('*.stl'))),3)
        for p in out.glob('*.stl'):self.assertTrue(trimesh.load_mesh(p).is_volume)
