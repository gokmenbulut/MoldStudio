import tempfile
import unittest
from pathlib import Path
from logo import LogoSettings,generate_logo,svg_outline,export_logo

class LogoTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.addCleanup(self.temp.cleanup)
        self.root=Path(self.temp.name);self.svg=self.root/'logo.svg'
        self.svg.write_text('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><path fill="black" fill-rule="evenodd" d="M10 10 H90 V90 H10 Z M30 30 H70 V70 H30 Z"/></svg>',encoding='utf-8')
    def test_hole_and_emboss(self):
        p=svg_outline(self.svg);self.assertEqual(len(p.interiors),1)
        m,_,r=generate_logo(self.svg,LogoSettings(logo_size=30))
        self.assertTrue(m.is_volume);self.assertAlmostEqual(m.bounds[1,2],6,places=4)
        self.assertAlmostEqual(r['logo_area_mm2'],675,places=2)
    def test_engrave(self):
        m,_,r=generate_logo(self.svg,LogoSettings(shape='rect',mode='engrave',logo_size=30))
        self.assertTrue(m.is_volume);self.assertAlmostEqual(m.bounds[1,2],5)
        self.assertAlmostEqual(m.volume,80*60*5-675,places=2)
    def test_spigot(self):
        m,_,_=generate_logo(self.svg,LogoSettings(logo_size=30,spigot_diameter=60,spigot_height=3))
        self.assertAlmostEqual(m.bounds[0,2],-3);self.assertTrue(m.is_volume)
    def test_bad_svg(self):
        self.svg.write_text('<svg xmlns="http://www.w3.org/2000/svg"><text>Logo</text></svg>',encoding='utf-8')
        with self.assertRaises(ValueError):svg_outline(self.svg)
    def test_bad_relief(self):
        with self.assertRaises(ValueError):generate_logo(self.svg,LogoSettings(mode='engrave',relief=5))
    def test_export(self):
        export_logo(self.svg,self.root/'out',LogoSettings(logo_size=30))
        self.assertTrue((self.root/'out/logo-master.stl').exists())
