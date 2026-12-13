# MoldStudio

Import STL, edit models, create mold tooling automatically and download STL. No installation, account or sample model. Geometry stays in the browser.

- Move, rotate, resize, delete individual models; use Solid or X-ray.
- Repair is optional and non-destructive: exact duplicate/degenerate triangles and winding only. No voxel reconstruction, welding or hole filling. Failed repairs leave the original intact.
- Automatic generation does not require repair or confirmation. For open meshes the output is a conservative physical-master tool, not a validated negative or net silicone estimate.
- Choose the source unit **before** importing. STL files carry no reliable unit. A 7.5 cm object should appear as 75 mm. Import different units in separate batches.
- The planner selects a tray, a split shell or an upright vessel fixture with a filler bridge. Suitable prisms and tapers use smooth outlines. Sculpted surfaces use sampled distances when possible. The report identifies vertical contour fallback.
- Move the master to change the exported coordinates. Moving, separating or reassembling the preview parts leaves the STL files unchanged.
- Each download contains printable tools. The combined ZIP becomes available after all models finish, when more than one printable part exists.
- Review physical master seating, release, material and sealing. Separate models get separate mold sets. Model dimensions and position carry into STL exports.

Run from repository root on Windows:

```powershell
powershell -NoProfile -File .\scripts\Update-Publish.ps1
```

Add `-BrowserTests` to verify the published MVC application in Chromium. Upload only publish contents to Plesk. Requires .NET 10 Hosting Bundle. See [owner acceptance](docs/FINAL-OWNER-TEST.md) and [algorithm review](docs/AUTOMATIC-MOLD-ALGORITHM.md).
