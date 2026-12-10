import tempfile
import unittest
from pathlib import Path
import trimesh
from jar import JarSettings
from jar_tooling import ToolSettings, generate_tooling, export_tooling

class ToolTests(unittest.TestCase):
    def test_solids_and_dimensions(self):
        parts,r=generate_tooling()
        self.assertEqual(len(parts),8)
        for mesh in parts.values():
            self.assertTrue(mesh.is_volume)
        self.assertAlmostEqual(parts['print-outer-box'].bounds[1,2],105)
        self.assertAlmostEqual(parts['print-outer-master'].bounds[0,2],3)
        self.assertAlmostEqual(parts['ref-core-silicone'].bounds[0,2],8)
        self.assertAlmostEqual(parts['ref-assembled-bridge'].bounds[0,2],90)
        self.assertEqual(r['status'],'experimental_tooling_not_physically_validated')
    def test_bridge_has_windows_and_one_component(self):
        p,_=generate_tooling()
        bridge=p['print-core-bridge']
        self.assertEqual(len(bridge.split()),1)
        self.assertLess(bridge.volume,3.1416*(52**2-34.3**2)*4)
        self.assertGreater(bridge.volume,0)
    def test_material_balance(self):
        p,r=generate_tooling()
        self.assertAlmostEqual(p['ref-finished-jar'].volume/1000,r['casting_ml'],places=2)
        self.assertAlmostEqual((p['ref-outer-silicone'].volume+p['ref-core-silicone'].volume)/1000,r['total_silicone_ml'],places=2)
    def test_bad_fit(self):
        for s,t in [(JarSettings(jar_wall=2),ToolSettings()),(JarSettings(silicone_wall=2),ToolSettings()),(JarSettings(),ToolSettings(core_fit=2))]:
            with self.assertRaises(ValueError):generate_tooling(s,t)
    def test_export(self):
        with tempfile.TemporaryDirectory() as d:
            export_tooling(d)
            for path in Path(d).glob('*.stl'):
                self.assertTrue(trimesh.load_mesh(path).is_volume)
            self.assertEqual(len(list(Path(d).glob('*.stl'))),8)

if __name__=='__main__':unittest.main()
