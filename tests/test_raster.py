import unittest
import numpy as np
import trimesh
from raster import rasterize,render_scene,project

class RasterTests(unittest.TestCase):
    def test_depth_nearer_wins_independent_of_face_order(self):
        a=np.array([[8,8,1],[50,8,1],[8,50,1],[8,8,-1],[50,8,-1],[8,50,-1]])
        faces=np.array([[0,1,2],[3,4,5]])
        rgb,z=rasterize(a,faces,64,64,(200,180,120),(-2,2))
        rgb2,z2=rasterize(a,faces[::-1],64,64,(200,180,120),(-2,2))
        np.testing.assert_array_equal(rgb,rgb2)
        np.testing.assert_array_equal(z>>np.uint64(32),z2>>np.uint64(32))
        self.assertGreater(int(z[15,15]>>np.uint64(32)),10000000)
        self.assertEqual(z[60,60],0)
    def test_clipped_and_degenerate_triangles(self):
        p=np.array([[-100,-100,0],[150,-100,0],[0,150,0],[1,1,0],[1,1,0],[1,1,0]])
        rgb,z=rasterize(p,[[0,1,2],[3,4,5]],40,40,(200,200,200),(-1,1))
        self.assertGreater(np.count_nonzero(z),1000)
    def test_dense_sphere_full_surface(self):
        m=trimesh.creation.icosphere(subdivisions=5,radius=20)
        self.assertGreater(len(m.faces),20000)
        v=m.vertices.copy();f=m.faces.copy()
        img=render_scene([(v,f,(230,195,140),False)],m.bounds,300,240,mode='solid')
        bg=render_scene([],m.bounds,300,240)
        mask=np.any(img!=bg,axis=2)
        expected=np.pi*(0.86*240/np.linalg.norm(m.extents)*20)**2
        self.assertLess(abs(mask.sum()-expected)/expected,0.08)
        self.assertTrue(mask[120,150])
        np.testing.assert_array_equal(v,m.vertices)
        np.testing.assert_array_equal(f,m.faces)
    def test_translucent_container_preserves_master(self):
        m=trimesh.creation.box(extents=[10,10,10])
        b=trimesh.creation.box(extents=[20,20,20])
        parts=[(b.vertices,b.faces,(60,180,200),True),(m.vertices,m.faces,(230,190,120),False)]
        a=render_scene(parts,b.bounds,100,100,mode='solid')
        x=render_scene(parts,b.bounds,100,100,mode='xray')
        self.assertFalse(np.array_equal(a[50,50],x[50,50]))
    def test_open_mesh_renderable(self):
        m=trimesh.creation.box();m.update_faces(range(10))
        self.assertFalse(m.is_watertight)
        img=render_scene([(m.vertices,m.faces,(220,180,120),False)],m.bounds,100,100)
        self.assertEqual(img.shape,(100,100,3))
