# MoldStudio

Import STL, edit models, create mold tooling automatically and download STL. No installation, account or sample model. Geometry stays in the browser.

- Move, rotate, resize, delete individual models; use Solid or X-ray.
- Repair is optional and non-destructive: exact duplicate/degenerate triangles and winding only. No voxel reconstruction, welding or hole filling. Failed repairs leave the original intact.
- Automatic generation does not require repair or confirmation. For open meshes the output is a conservative physical-master tool, not a validated negative or net silicone estimate.
- Deep upright vessel: observed inner cavity and separate filler bridge. Tall closed models: height-adaptive loft where supported. Other shapes: conservative triangle projection and directional sweep, choosing the smaller X/Y footprint; vertical walls, not an exact 3D offset. No silent rectangular-box fallback.
- Review physical master seating, release, material and sealing. Separate models get separate mold sets. Model dimensions and position carry into STL exports.

Run from repository root on Windows:

```powershell
powershell -NoProfile -File .\scripts\Update-Publish.ps1
```

Add -BrowserTests only for local browser testing. Upload only publish contents to Plesk. Requires .NET 10 Hosting Bundle. See [algorithm review](docs/AUTOMATIC-MOLD-ALGORITHM.md).
