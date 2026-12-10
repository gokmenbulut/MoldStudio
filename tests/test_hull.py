import unittest
import tempfile
from pathlib import Path
import numpy as np
import trimesh
from moldstudio import convex_outline,offset_convex,polygon_area,generate,Settings

class HullTests(unittest.TestCase):
    def test_square_offset(self):
        h=convex_outline([[0,0],[10,0],[10,10],[0,10],[5,5],[0,0]])
        p=offset_convex(h,2)
        self.assertAlmostEqual(polygon_area(p),196)
        np.testing.assert_allclose(p.min(axis=0),[-2,-2])
    def test_rotated_box_saves_silicone(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'m.stl';trimesh.creation.box(extents=[15,70,30]).export(p)
            h,_,hs=generate(p,Settings(shape='hull',rotation_z=45))
            _,_,rs=generate(p,Settings(shape='rect',rotation_z=45))
            self.assertTrue(h.is_volume)
            self.assertLess(hs['silicone_ml'],rs['silicone_ml'])
    def test_cylinder_hull(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'m.stl';trimesh.creation.cylinder(radius=25,height=45,sections=64).export(p)
            h,_,stats=generate(p,Settings(shape='hull'))
            self.assertTrue(h.is_volume);self.assertGreater(stats['silicone_ml'],0)
    def test_degenerate_hull(self):
        with self.assertRaises(ValueError):convex_outline([[0,0],[1,1],[2,2]])
