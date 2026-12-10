import tempfile
import unittest
from pathlib import Path
import math
import numpy as np
import trimesh
from moldstudio import Settings, generate
from jar import JarSettings, generate_jar, export_jar
from preview import project

class AdvancedTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name);self.path=self.root/'master.stl'
        trimesh.creation.box(extents=[20,30,40]).export(self.path)
    def test_rotation(self):
        _,m,r=generate(self.path,Settings(rotation_x=90))
        self.assertEqual(r['model_mm'],[20,40,30]);self.assertTrue(m.is_volume)
    def test_array(self):
        b,m,r=generate(self.path,Settings(shape='rect',copies_x=3,copies_y=2,copy_gap=10))
        self.assertEqual(r['model_mm'],[80,70,40]);self.assertEqual(r['copies'],6)
        self.assertEqual(len(m.split()),6);self.assertAlmostEqual(m.volume,144000)
        self.assertTrue(b.is_volume)
    def test_array_invalid(self):
        for s in (Settings(copies_x=0),Settings(copies_y=11),Settings(copy_gap=0),Settings(rotation_x=float('inf'))):
            with self.assertRaises(ValueError):generate(self.path,s)
    def test_projection(self):
        p=project([[1,2,3]],np.zeros(3),0,0)
        np.testing.assert_allclose(p,[[1,3,2]])
    def test_jar_solids(self):
        s=JarSettings();outer,core,master,r=generate_jar(s)
        for mesh in (outer,core,master):self.assertTrue(mesh.is_volume)
        polygon_area=lambda radius:s.segments*radius**2*math.sin(2*math.pi/s.segments)/2
        expected=(polygon_area(40)*90-polygon_area(34)*82)/1000
        self.assertAlmostEqual(master.volume/1000,expected)
        self.assertAlmostEqual(core.bounds[0,2],8)
        self.assertAlmostEqual(outer.bounds[0,2],-12)
        self.assertEqual(r['status'],'experimental_reference_only')
    def test_jar_invalid(self):
        for s in (JarSettings(jar_wall=40),JarSettings(jar_base=90),JarSettings(segments=33),JarSettings(height=float('nan'))):
            with self.assertRaises(ValueError):generate_jar(s)
    def test_jar_export(self):
        out=self.root/'jar';export_jar(out)
        for name in ('outer-silicone-reference','core-silicone-reference','finished-jar-reference'):
            self.assertTrue(trimesh.load_mesh(out/(name+'.stl')).is_volume)
        self.assertTrue((out/'jar-report.json').exists())

if __name__=='__main__':unittest.main()
