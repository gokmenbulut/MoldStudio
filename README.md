# MoldStudio

A small, free web application for making printable mold tools from STL.

1. Import one or more STL files, choosing their source unit (mm by default).
2. Select each model to move, rotate or resize it in 3D. Repair detected mesh defects when a safe repair is found; restore the original if necessary.
3. Click **Create mold**. MoldStudio automatically selects suitable tooling and dimensions, previews it and provides printable STL downloads.

No account, database, installation or mold configuration panel. Geometry processing runs locally in the browser.

Automatic selection supports flat-seated trays, upright deep hollow vessels and general shape-following silicone tooling. For non-vessels a validated basic container may be used if the shape-following tool cannot be built; this is explicitly labeled. Unsupported models fail with an explanation. Damaged meshes may, with explicit consent, generate surface-only tools without modifying the source or claiming a net silicone volume or solid-model fit. Separate imported or safely separated disjoint models get independent molds, not a shared mold. Position edits are baked into the downloaded STL assembly coordinates, matching the workspace. Each model has its own mold set. Silicone reference geometry is not offered as a print part.

STL geometry does not specify the user's casting material or guarantee demolding. Physically secure the master, inspect fit and seals, and verify silicone curing and release. Maximum 24 models / 300,000 triangles, model dimensions 0.5–1,000 mm. Automatic repair tries conservative local cleanup first, then a bounded volumetric reconstruction candidate if needed. The approximate candidate requires explicit consent; it can change fine details and remains reversible. Not every defect is repairable.

## Build and publish

ASP.NET Core MVC / .NET 10, Vite, Three.js and Manifold WASM. Run from the repository root on Windows:

```powershell
powershell -NoProfile -File .\scripts\Update-Publish.ps1 -BrowserTests
```

Upload only the contents of the resulting `publish` directory to IIS/Plesk. No separate publish ZIP is required. The server requires the .NET 10 Hosting Bundle. The existing publish scripts and security policy are retained.

Version 1.0.0-rc.2 replaces the previous workspace. Old source history remains in Git; the internal geometry libraries and their regression tests are retained where useful. See [current scope](docs/V1-DELIVERY-PLAN.md) and [user guide](docs/USER-GUIDE.md). The previous release-candidate acceptance record is historical, not evidence for this rewrite.
