import tempfile
import unittest
from pathlib import Path
import numpy as np
import trimesh
from mesh_quality import read_mesh, components, component_catalog, select_components, grid_weld, repair_mesh

class ImportTests(unittest.TestCase):
    def test_binary_and_ascii_preserve_faces(self):
        m=trimesh.creation.icosphere(subdivisions=5,radius=30)
        with tempfile.TemporaryDirectory() as d:
            for fmt in ('stl','stl_ascii'):
                p=Path(d)/(fmt+'.stl');m.export(p,file_type=fmt)
                imported=read_mesh(p)
                self.assertEqual(len(imported.faces),len(m.faces))
                self.assertTrue(imported.is_volume)
                np.testing.assert_allclose(imported.extents,m.extents,rtol=1e-6)
    def test_component_catalog_and_extraction(self):
        a=trimesh.creation.icosphere(subdivisions=2,radius=10)
        b=trimesh.creation.box(extents=[2,2,2]);b.apply_translation([100,0,0])
        m=trimesh.util.concatenate([a,b])
        groups=components(m);rows=component_catalog(m,groups)
        self.assertEqual(len(rows),2);self.assertEqual(rows[0]['triangles'],len(a.faces))
        chosen=select_components(m,groups,[1])
        self.assertEqual(len(chosen.faces),len(a.faces));self.assertTrue(chosen.is_volume)
        self.assertEqual(len(m.faces),len(a.faces)+len(b.faces))
        with self.assertRaises(ValueError):select_components(m,groups,[])
    def test_grid_weld_reports_actual_displacement(self):
        m=trimesh.Trimesh(vertices=[[0,0,0],[1,0,0],[0,1,0],[0.001,0,0],[0,0,1]],faces=[[0,1,2],[3,4,1]],process=False)
        welded,r=grid_weld(m,0.01)
        self.assertEqual(r['vertices_merged'],1)
        self.assertAlmostEqual(r['max_displacement_mm'],0.001)
        self.assertEqual(len(welded.faces),2)
        with self.assertRaises(ValueError):grid_weld(m,2)
    def test_grid_weld_can_close_tiny_stl_seam(self):
        m=trimesh.creation.box(extents=[10,10,10])
        # Make independent triangle vertices and displace one corner in one face.
        v=m.vertices[m.faces].reshape(-1,3).copy()
        v[0,0]+=0.001
        raw=trimesh.Trimesh(vertices=v,faces=np.arange(len(v)).reshape(-1,3),process=False)
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'seam.stl';raw.export(p)
            fixed,r=repair_mesh(p,weld_mm=0.01)
            self.assertTrue(fixed.is_volume);self.assertGreater(r['grid_weld']['vertices_merged'],0)
