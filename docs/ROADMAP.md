# Roadmap

**Execution order:** [1.0 delivery plan](V1-DELIVERY-PLAN.md). This roadmap is a capability inventory, not an unbounded release task list. Scope deferrals require owner approval; use the delivery gates to determine completion.

MoldStudio is a free browser-only mold design application. The goal is reliable practical casting workflows.

## Engineering priority

The [adapted silicone box system](MOLD-SYSTEM-DESIGN.md) remains the engineering target. As of 0.35.0-dev, experimental Morph tooling, upright vessel filler tooling, parallel multipart silicone stages, tapered registration keys and base mounting are implemented. The next priorities are quantified local surface fidelity, independently editable parting planes, practical closure/sealing and physical casting acceptance. Existing direct-negative and basic box modes are experimental/basic utilities, not substitutes for the complete system.

## Platform and import
- [x] ASP.NET Core MVC, Three.js and Manifold WASM.
- [x] IIS publish pipeline; live status and health verified for v0.14.0-dev.
- [x] ASCII/binary STL, explicit unit confirmation with local per-file preference and basic mesh repair.
- [x] GPU viewport, visual section clipping and generated-part isolation.
- [x] Color-coded mesh defect edge visualization.
- [x] Reproducible production-inspired jar, lid, tray and ornament regression fixture suite.
- [ ] Advanced repair, source-component isolation and actual customer STL regression fixtures.
- [x] Two-point measurement and single-part physical section contours, area/perimeter and loop count.
- [x] Directional sampled material thickness screening, thin interval overlay and ambiguity counts.
- [ ] Certified minimum wall thickness and robust handling of vertex-coincident section planes.

## Mold geometry
- [x] Experimental open-top height-following convex loft morph tooling for dense/open STL.
- [ ] True concave 3D morph offsets, contour-following seam rails and separate quick-release clips (reference workflow).
- [x] Preview object translation gizmo and numeric offsets.
- [ ] Persistent design-space placement and multi-master layout.
- [x] Experimental vessel external base bolts and continuous base gasket groove.
- [x] Experimental vessel wall-seam transverse bolts and vertical gasket grooves.
- [ ] Gasket junction/compression, quick-release clamps, master fixture and physical leak acceptance.
- [x] Experimental upright vessel silicone displacement filler with registered bridge and split rectangular tooling.
- [ ] Master seating fixtures, final two-region silicone casting alignment, seals and physical acceptance.
- [x] Experimental bounded 3D-adapted tooling: split shell, separate base, inlet and silicone reference.
- [x] Experimental dense/open STL projected silhouette tooling with split walls, base and optional bolt ears.
- [ ] Scale true 3D adapted geometry to dense models; integrated base closure, seals, vents and physical acceptance.
- [x] Rectangular, round and convex casting boxes.
- [x] Experimental open-face and split negatives, pins, pour and optional vent.
- [x] Bounded automatic high-point vent placement in split direct negatives.
- [ ] Trapped-air analysis and vent planning for final flexible silicone molds.
- [x] Experimental supported direct negative for a single open-mouth vessel.
- [ ] Two-stage flexible silicone tooling and physical core fixture validation.
- [ ] Removable casting boxes and locking features.
- [x] Experimental master directional draft/occlusion screening and blocked-sample overlay.
- [ ] Rigid mold-part extraction path verification, flexible silicone release analysis, material optimization and multiple masters.
- [ ] Physical print and casting validation.

## Workspace and release
- [x] Local project save/open.
- [x] Session-only design settings undo/redo, bounded history and keyboard shortcuts.
- [x] English/Turkish UI localization foundation, language preference, controls, guidance and report headings.
- [ ] Full technical diagnostic/warning localization, localized exported instructions and mesh-edit undo/redo.
- [x] Responsive workspace foundation, focus view, quick section navigation and compact reports.
- [ ] Manual accessibility, browser compatibility, examples and novice usability acceptance.
- [ ] Source/distribution license approval and third-party notice review.
- [ ] Stable web release with verified publish, checksums and known limitations.
- [ ] Optional accounts and database only when needed; guest workflows stay free and local.

See [release acceptance](RELEASE-ACCEPTANCE.md).

## Usability and interoperability
- [x] Purpose-first quick guide with explicit mold selection and accessible expert settings.
- [x] Assembly ZIP with printable tools separated from references and manifest.
- [x] Experimental local short T-slot rails and separate sliding clips for Morph, with checked insertion sweep.
- [x] Optional removable clip keeper pins with nominal lift blocking and checked horizontal insertion/removal.
- [x] Continuous Morph base gasket groove with actual footprint and mounting-bore checks.
- [x] Two contour-following Morph seam grooves with checked base-mouth overlap and mating material.
- [ ] Physical base/seam junction continuity, continuous contour-following rails, clamping/preload, base locking, physical clip fit and sealing tests.
- [x] Bounded geometry-only OBJ import with explicit source units.
- [x] Optional compound linear silicone/casting shrinkage compensation and compensated model STL export.
- [x] Restricted local SVG filled contour import and extrusion.
- [ ] Broader SVG compatibility, adaptive curve error bounds and full guided design/confirmation stages.
- [x] Turkish/English interface foundation.
- [ ] Manual novice usability acceptance.

- [x] Experimental concave height-dependent raster slabs with checked connected cavities and optional clip assembly.
- [ ] Smooth concave surface reconstruction with quantified 3D clearance and wall thickness; physical release and leakage tests.

- [x] Experimental rounded level-set reconstruction of conservative stepped cavity envelopes; explicit containment and resource bounds.
- [ ] Exact source surface offsets, certified minimum thickness, broad real-model acceptance.

- [x] Experimental parallel vertical 2–4 silicone region planning, live plane preview and temporary staged divider tools for closed models.
- [x] Independently adjustable parallel parting plane offsets, live color-coded preview and coordinate readout.
- [x] Custom common vertical parting angle with consistent projection, divider and registration-key orientation.
- [x] Selected-plane 3D normal translation with numeric offset persistence and invalid-release cancellation.
- [x] Experimental individual vertical plane angles relative to common normal (±15°), full-width order/spacing guards, preview and persisted settings.
- [ ] Arbitrary tilted planes, intersecting plane networks, physical divider fixtures/extraction and multipart casting acceptance.

- [x] Experimental tapered silicone keys, matching temporary divider recesses and stage target preview.
- [ ] Physical key/fixture extraction, final casting alignment, quick-release base lock and validated release.

- [x] Experimental automatic Morph base bolt placement and matching base ears with checked access.
- [ ] Quick-release base lock, continuous seal, physical strength/fit and real casting acceptance.

- [x] Experimental matching T-junction seam stitching and optional small simple concave hole patches.
- [ ] Large/branched holes, intersecting shell reconstruction and quantified master fidelity.

- [x] Defect region focus and bounded repair profile comparison with explicit acceptance.
- [ ] Measured surface fidelity and broader complex source recovery; bounded voxel reconstruction is available below.

- [x] Experimental bounded voxel/flood-fill reconstruction with explicit acceptance and raster-coverage checks.
- [ ] Exact bidirectional surface-distance measurement, broader real-model acceptance, preserved thin features and cavities.

- [x] Explicit closed-solid optimization with symmetric volume and bounds checks; optional single-pour Morph rigid-tool-only workflow.
- [x] Bidirectional sampled point-to-triangle surface deviation with bounded work and explicit optimization acceptance limit.
- [ ] Certified/adaptive local surface fidelity, real-model multipart compatibility and broader geometry acceptance.

- [x] Optional fixed-axis print-bed splitting and separate package for basic boxes/plain single-pour Morph tooling.
- [x] Optional paired blind sockets and loose alignment dowels per print-bed cut, with final-leaf adjacency and connected joint graph checks.
- [ ] Protected hardware-aware cuts, rotated placement and physical joint validation.

- [x] Lower-allocation topology inspection and direct binary STL export.
- [ ] Browser-scale runtime and peak-memory profiling on actual dense production STLs; further optimization based on measurements.

See [reference gap review](COMPETITIVE-GAP-REVIEW.md) for the documented reference capabilities, open gaps and priority order.

- [x] Experimental dedicated integral silhouette tray for flat-seated closed masters.
- [ ] Tray draft/closure options, physical master seating and release acceptance.
- [ ] Material-specific measured shrinkage calibration, directional shrinkage and physical dimensional validation.

- [x] Experimental nested stepped cavity-adapted vessel filler with solid clearance guards.
- [ ] Smooth shape-adapted inner filler, broader cavity acceptance and final silicone core alignment/physical extraction validation.

- [x] Experimental integral vessel base posts and corresponding silicone displacement.
- [ ] Positive anti-lift restraint, general master foundation, support opening plugs and physical fixture acceptance.

- [x] Optional tapered pour inlet for split direct negatives with outlet/depth settings and vent spacing checks.
- [x] Experimental bounded angled primary pour and independent second straight inlet, plus adjustable spread/high-point vent sampling and proximity report for split negatives.
- [ ] Arbitrary multi-segment fill paths, flexible silicone channel tools and physical flow validation.

- [x] Actual parametric external mounting-tab edit on separate rigid bases and review-before-export gate.
- [ ] General selectable component editing, direct geometry handles, multiple independent edits and physical validation.

- [x] Experimental top-face SVG logo and outlined-text emboss/engrave with preview and explicit apply.
- [ ] Built-in text typesetting, arbitrary surface placement, curved-face branding, editable branding history and physical detail acceptance.

- [x] Experimental identical-master rectangular grid, per-product material estimate and layout export.
- [ ] Mixed master imports, optimized packing, independent cavities and physical multi-cavity validation.

- [x] Reusable fixed-size rectangular box with compatible master fit and fill-depth report.
- [ ] Modular removable walls, interchangeable inserts, reusable tooling inventory and physical reuse acceptance.

- [x] Two-point 3D surface measurement in physical assembly coordinates.
- [ ] Vertex/edge snapping, persistent annotations, automatic wall-thickness and minimum clearance analysis.

- [x] Experimental existing-silicone mother mold, split convex height-following support walls and base.
- [ ] Exact concave support fit, independently oriented splits, clamp hardware, certified clearance and physical load/release acceptance.

- [x] Experimental adjustable Mother Mold integral seam bolt fixtures and straight hardware access checks.
- [ ] General independent fixture placement, positive master anti-lift restraint, base retention and physical mechanical acceptance.

- [x] Experimental two-part plaster mold planning, removable frame/base and separate porous plaster reference geometry.
- [ ] Rigid release analysis, automated parting beds, keys and inlet pattern, drainage and physical slip-casting/firing acceptance.

- [x] Experimental thin poured silicone skin with nominal thickness, separate tooling/reference and volume comparison.
- [ ] Dense master 3D skin offsets, thickness certification, venting, multi-piece flexible skin release, automatic cured-skin support and physical acceptance.

- [x] Pairwise assembly fit inspection with solid overlap, bounded sampled clearance and bounded triangle-box lower-bound refinement for ambiguous thresholds.
- [ ] Certified exact minimum surface distance, hardware motion/extraction and physical fit acceptance.

- [x] Experimental Morph base registration with four loose dowels and guarded blind sockets, serialized assembly verification and persisted settings.
- [ ] Physical base registration fit, positive quick-release locking and full hardware motion validation.

- [x] Experimental removable horizontal Morph base locks with external fork/lug joints, checked nominal vertical lift blocking and pin travel, separate STL pins and bilingual controls.
- [ ] Physical base lock strength, preload, lateral restraint and leakage acceptance.
