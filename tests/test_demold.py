import unittest
import trimesh
from demold import estimate_release

class DemoldTests(unittest.TestCase):
    def test_sphere_at_equator(self):
        m=trimesh.creation.icosphere(subdivisions=2,radius=15)
        result=estimate_release(m,0)
        self.assertEqual(result['status'],'no_risk_detected_in_samples')
    def test_cone_split_risk(self):
        m=trimesh.creation.cone(radius=15,height=30,sections=64)
        z=float(m.bounds[:,2].mean())
        result=estimate_release(m,z)
        self.assertEqual(result['status'],'sampled_undercut_risk')
        self.assertGreater(result['lower']['non_nested_steps'],0)
    def test_invalid_split(self):
        with self.assertRaises(ValueError):estimate_release(trimesh.creation.box(),5)
