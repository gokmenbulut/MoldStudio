# Roadmap

## Platform
- [x] Browser-first Three.js and Manifold WASM workspace.
- [x] ASP.NET Core MVC host and IIS publish pipeline.
- [ ] Live IIS MVC acceptance by maintainer.
- [ ] Optional persistence, project libraries, accounts and database when required; guest workflows stay free and local.

MoldStudio is a free public project, not a commercial-product clone. The goal is a reliable, practical casting workflow, not nominal feature-count parity.

## P0 — trustworthy import and viewport
- [x] Full-triangle shaded depth-buffered rendering.
- [x] Separate visual import from solid validation.
- [x] Explicit envelope-only generation with no false volume estimate.
- [ ] Verify dense real-world user STL samples on Windows.
- [x] Selectable mesh components, isolate and export selected geometry.
- [x] User-controlled grid weld and limited topology repair.
- [ ] Advanced repair of severe non-manifold meshes and larger holes.
- [ ] GPU-accelerated viewport if CPU performance proves insufficient.
- [x] X/Y/Z visual section preview and part isolation in web workspace.
- [ ] Dimension tools, section contour measurement and optional edge overlays.

## P1 — production geometry
- [ ] Validate round, rectangular and adapted boxes through physical prints.
- [ ] Model-specific split planes, multi-axis release and more robust undercut analysis.
- [ ] Advanced flexible silicone tool design, removable sections, locking shells, support fixtures.
- [ ] Jar core centering and bridge acceptance, adjustable draft and shrinkage.
- [ ] Multi-product layouts, optimized material use, vent and gate placement.
- [ ] Physical logo and lid fit validation.

## P2 — public release experience
- [ ] Streamlined workspace, richer project files, undo/redo and localization.
- [ ] Windows install, upgrade, uninstall and high-DPI acceptance.
- [ ] User guide, authentic screenshots, reproducible example projects.
- [ ] Source/distribution license approval and third-party notice review.
- [ ] Stable release with portable ZIP, installer, checksums and known limitations.

The [release acceptance checklist](RELEASE-ACCEPTANCE.md) is authoritative. Development features are not automatically production-approved.
