import tempfile
import unittest
from pathlib import Path
import trimesh
from mesh_quality import inspect_mesh,repair_mesh,export_repair

class QualityTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.addCleanup(self.temp.cleanup)
        self.root=Path(self.temp.name);self.p=self.root/'master.stl'
    def test_closed_box(self):
        trimesh.creation.box().export(self.p)
        m,r=inspect_mesh(self.p)
        self.assertTrue(r['positive_closed_volume']);self.assertEqual(r['boundary_edges'],0)
        self.assertEqual(r['connected_face_components'],1);self.assertEqual(r['triangles'],12)
    def test_inverted_normals(self):
        m=trimesh.creation.box();m.invert();m.export(self.p)
        _,before=inspect_mesh(self.p);self.assertFalse(before['positive_closed_volume'])
        fixed,r=repair_mesh(self.p);self.assertTrue(fixed.is_volume)
        self.assertTrue(r['after']['positive_closed_volume'])
    def test_hole_explicit(self):
        m=trimesh.creation.box();m.update_faces(range(11));m.export(self.p)
        _,r=inspect_mesh(self.p);self.assertEqual(r['boundary_edges'],3)
        with self.assertRaises(ValueError):repair_mesh(self.p)
        fixed,_=repair_mesh(self.p,True);self.assertTrue(fixed.is_volume)
    def test_export_preserves_original(self):
        trimesh.creation.box().export(self.p);original=self.p.read_bytes()
        export_repair(self.p,self.root/'out')
        self.assertEqual(self.p.read_bytes(),original)
        self.assertTrue((self.root/'out/repaired-master.stl').exists())
        with self.assertRaises(ValueError):export_repair(self.root/'out/repaired-master.stl',self.root/'out')
