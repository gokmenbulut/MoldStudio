# Changelog

All entries are development milestones, not stable releases.

## 0.14.0-dev
- Interactive X/Y/Z visual section clipping with position and flip; no geometry changes.
- Individual mold part selection and fit to visible geometry.
- Optional vertical vent channel in split negatives, with cavity-contact, pin and overlap checks.
- Added local Windows PowerShell test/publish workflow.

## 0.13.0-dev
- Introduced ASP.NET Core MVC on .NET 10, with controllers, compiled Razor workspace, layout, service and view model.
- Retained local Three.js and Manifold WASM geometry processing.
- Added read-only /api/status and /health, static asset MIME handling and security headers; scoped Manifold Embind compatibility to the geometry worker CSP.
- Added framework-dependent IIS publish pipeline, actual MVC browser acceptance tests and separate static fallback.
- Updated English README and deployment guide. No database or accounts added.

## 0.12.0-dev
- Explicit STL source units, physical-size confirmation and immediate scale/orientation preview.
- Conservative local vertex welding, duplicate/degenerate face removal and winding repair with original restore and separate candidate STL.
- Clearer casting-box versus negative/core mode terminology; optional viewport grid.
- Public deployment link and documentation maintenance policy.

## 0.11.0-dev — browser direction
- Three.js hardware-accelerated STL workspace; local geometry worker.
- Rectangular, round and convex-outline casting boxes.
- Manifold WASM open-face and two-part negatives; separated interior components, pins and pour channel.
- Binary STL downloads, material reports and static-host deployment.
- Desktop source retained.

## 0.10.0-dev
- Replaced sampled wireframes with filled, depth-buffered full-triangle rendering.
- Added orbit, pan, zoom, orthographic camera shortcuts and translucent container display.
- Automatically preview STL imports, independent of solid validation.
- Added explicit envelope-only box generation with unavailable silicone estimate for unvalidated geometry.
- Added connected-component selection/export and optional grid weld with measured displacement.
- Updated workspace styling, scrollable panels and English public-project documentation.

## 0.9.0-dev
- Sampled axial undercut risk screening.
- Unsigned Windows per-user installer build and acceptance checklist.

## 0.8.0-dev
- STL diagnostics and limited repair; dependency refresh; GUI smoke test.

## 0.7.0-dev
- Filled SVG logo master generation, emboss/engrave and lid spigot.

## 0.6.0-dev
- Experimental two-part rigid negatives with alignment pins and pour/vent channels.

## 0.5.0-dev
- Convex-outline boxes and public feedback templates.

## 0.3–0.4.0-dev
- Bilingual desktop UI, project persistence, model rotation and arrays; experimental cylindrical jar tooling.

## 0.1.0
- Initial local STL mold-box generator.
