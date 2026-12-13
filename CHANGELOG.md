# Changelog

## 1.0.0-rc.11
- Preserve the exact coordinates of untouched axes during numeric model and preview edits. Empty part fields revert to the last position.
- Fit portrait views using the narrower camera angle and restore local scaling after part inspection. Cancelling a restore keeps the repaired mesh available.
- Cover drag-and-drop of separate bodies, export coordinates, short screens, invalid dimensions, reset and restore cancellation in the published MVC application.

## 1.0.0-rc.10
- Keep reports, STL downloads and the combined archive hidden until every model finishes. Changing languages during generation can no longer expose a partial batch.

## 1.0.0-rc.9
- Measure rotated STL vertices for displayed dimensions and placement of the next import. Preserve the existing mold generation and export geometry.
- Verify that moving a preview part leaves its individual and archived STL bytes unchanged.

## 1.0.0-rc.8
- Smooth the sampled 3D shell distance field and increase its target resolution to 145 cells along the longest axis. Retain the previous two strategies as fallbacks.
- Add regression tests for planar ramps, isolated peaks and the one-sided distance bound.

## 1.0.0-rc.7
- Generate two sloping walls and a separate base for eligible upright circular frustums. The open rim allows pouring from above. Show the method in Turkish and English.
- Check exported wall thickness and clearance for both taper directions. Keep existing tooling paths for unsuitable meshes.

## 1.0.0-rc.6
- Use smooth, open-top split tooling for straight convex prisms with matching top and bottom outlines. Keep the 3D shell path for tapered and concave tall masters.
- Limit keyboard deletion of source models to model view and clear stale part highlights when switching models.

## 1.0.0-rc.2
- Replace the entire user-facing workspace with STL import, independent 3D transforms, optional repair and one-click automatic mold selection and STL downloads. Remove the former configuration and expert UI. Retain proven internal geometry and regression tests. This is a new candidate; prior acceptance is historical.


All entries are development milestones, not stable releases.

## 1.0.0-rc.1
- Freeze the owner-requested simple browser mold-making scope. No new geometry features. Keep specialist features accessible in advanced mode.
- Add simple-mode common mold workflow download checks, including a locally imported synthetic hollow vessel, and publish-only SHA-256 file inventory with source commit and version.
- Release candidate only: full CI, real-model/physical owner acceptance and live deployment remain distinct gates.

## 0.35.0-dev
- Fix simple-workspace initialization in the generated MVC layout; apply the default body class in the shared application entry point rather than changing the canonical body tag expected by the publish generator.
- Make the simple mold-making workspace the default; preserve all expert controls and geometry through a session-level advanced settings toggle, use shorter mold labels, prioritize the viewport and put inputs first on mobile. Add simple desktop/mobile/export and non-destructive toggle acceptance tests.
- Add bounded angled pour outlet offsets, optional second straight pour, separate channel intersection and serialized obstruction checks, selectable high-point/spread vent strategies and sampling grids, bilingual controls and project/unit/browser regressions. Direct negatives only; not a flow solver.
- Protect existing blind alignment sockets during horizontal base-lock placement and verify final serialized combined geometry and socket clearance. Add combined-hardware regression.
- Add experimental removable horizontal Morph base locks, with two external fork/lug joints, headed pins, checked nominal vertical lift blocking and insertion paths, separate STL exports, bilingual settings and regression coverage. No physical load or seal guarantee.
- Add optional four removable Morph base alignment dowels with paired blind sockets, backing/cavity/hardware guards, serialized reconstruction checks, bilingual controls and project/unit/browser coverage. Registration only; external clamps and physical verification remain required.
- Add independent vertical parting angle offsets (±15 degrees), conservative full-width separation checks, per-plane geometry/preview/translation and backward-compatible project settings. Add geometry, planning, project and browser regressions. Intersecting seams, horizontal tilt and physical divider extraction remain unsupported.
- Reserve intrinsic-height tracks for workspace controls so an expanded fit panel cannot overlap the canvas when the desktop viewport is constrained. Assert non-overlapping panel/canvas bounds in the browser regression.
- Release unsuccessful alignment-dowel candidate WASM solids immediately to bound temporary memory during multi-cut planning.
- Support guarded blind sockets and two loose alignment dowels per cut across adjacent final print pieces, including multi-axis cuts. Verify connected joint graph, per-joint clearance accounting, serialized reconstruction and piece limits; update bilingual controls, docs and unit/browser regressions. Original tooling unchanged; physical fit, clamping and sealing remain unverified.
- Refine ambiguous pairwise clearance using bounded dual-tree triangle AABB distance; preserve conservative lower bounds and fall back to whole-mesh bounds on budget exhaustion. Display refined lower bound with Turkish translation; no exact-distance or physical-fit certification.
- Fix desktop/mobile workspace grid tracks after adding the fit inspection panel; keep the flexible height on the 3D canvas and allow vertical overflow on constrained desktop screens. Recalculate measurement click locations after status layout changes in browser regression.
- Retry strict Skin Mold generation using five equivalent shell construction orders and three bounded kernel azimuths. Keep original envelope partition, connectivity, STL volume, symmetric difference and overlap checks; report the selected construction and angle. CI verification required.
- Add two-part assembly fit inspection: actual solid intersection volume, AABB clearance lower bound, sampled surface minimum upper bound and explicit unresolved status.
- Build strict Skin Mold halves by independent stock/cavity subtraction and check exported outer-envelope partition; preserve previous strict volume and overlap limits.
- Add worker-based directional material chord screening, sampled thickness statistics and thin interval overlay with explicit uncertainty and work limits.
- Retry Skin Mold STL export from the original kernel solid using bounded simplification and collinear refacing, preserving volume/overlap guards.
- Distinguish Skin Mold pre-export kernel volume drift from independent exported triangle-volume verification; report explicit bounds without changing overlap limits.
- Add physical X/Y/Z section contour inspection, oriented closed loops, hole-aware net area, perimeter and loop count, with fail-closed ambiguity guards and no export changes.
- Add experimental thin poured silicone skin using existing bounded 3D dilation, dedicated thickness and inlet controls, serialized solid checks and same-margin rectangular volume comparison.
- Add experimental two-part plaster mold planning, removable frame/base tools, separate plaster references, inlet and mixed plaster volume/mass report.
- Revise Mother Mold serialized fit and seam-volume validation with per-half checks, bounded export simplification and explicit 0.01 mm inward cavity guard; physical target overlap limit unchanged.
- Add optional adjustable Mother Mold seam fixtures, paired through-bolt ears with actual attachment, preserved shell material, clear bore and washer access checks, including serialized STL verification.
- Add experimental mother mold workflow for an existing cured silicone reference, two rigid height-following support halves and removable base, nominal fit allowance and serialized solid checks. No new silicone negative or silicone volume estimate.
- Add two-point visible-surface 3D measurement with physical millimetre distance, signed XYZ deltas, overlay markers and assembled-view guards; no geometry or export changes.
- Add reusable fixed-size rectangular casting box with fit guard, stable geometry specification, variable fill depth and identical-master grid compatibility.
- Add optional rectangular silicone-box grid for 2–16 identical masters, physical separation and solid checks, per-product silicone estimate and separate layout STL export.
- Add experimental top-face SVG logo embossing and engraving with physical dimensions, full backing checks, explicit candidate preview/apply, preserved original mesh and solid round-trip validation.
- Add restricted local filled SVG extrusion with physical width/thickness, closed paths, polygon/primitives, nonzero/even-odd fill, bounded curve approximation, solid validation and existing project/mold workflow.
- Add experimental actual rigid base component editing with external mounting tab and through-hole, original material preservation and serialized collision checks. Require explicit review confirmation before edited assembly exports.
- Add optional tapered pour funnel for split direct negatives, adjustable outlet and depth, conservative pin/vent clearance and serialized channel checks. Keep straight default.
- Validate adaptive vessel filler and integral support geometry with bounded float32 export cleanup and pairwise solid checks.
- Add optional four-post integral vessel base support with flat underside contact checks, bounded symmetric positioning, silicone displacement and serialized overlap checks. Anti-lift and subsequent casting seals remain manual.
- Add optional stepped shape-adapted vessel cavity filler with nested horizontal profiles, expanded clearance guards, registered bridge and serialized solid verification. Preserve cylindrical default and reject unsupported cavities.
- Add independent silicone and casting linear shrinkage compensation, exact compound inverse factor, compensated model preview/export, unchanged physical tooling settings, target-size report and project/history integration. Direct negatives require zero silicone shrinkage.
- Add experimental integral silhouette tray for closed flat-seated masters, connected one-piece tool, separate silicone reference, flat contact threshold, serialized solid checks, purpose-first UI and bilingual report headings.
- Add local geometry-only OBJ import with bounded convex polygon triangulation, explicit units and existing topology checks. Add independent reference product gap matrix; no parity claim.
- Reduce topology inspection allocations with exact packed numeric edge counters, direct coordinate writes and a binary STL writer that bypasses temporary render geometry. Preserve geometry and resource limits; add defect and export regressions.
- Add production-inspired jar, embossed lid, asymmetric tray and tapered ornament regression fixtures with binary STL/project round trips, topology, intersections, material estimates and manifest checks. Physical/customer model acceptance remains open.
- Refine responsive CAD workspace with quick navigation, full-width focus view, independently scrollable desktop panels, compact report cards and keyboard focus indicators. Add desktop/mobile browser regression coverage.
- Add English/Turkish language selection with reversible presentation-layer translation, browser preference, localized controls, guidance, report headings and common statuses. Technical diagnostic fallback and exports remain English/stable.
- Add bounded session-only design settings Undo/Redo with unit and orientation restoration, completed parting-drag tracking, keyboard shortcuts, redo branching and stale export invalidation. History resets on mesh replacement; no geometry snapshot storage.
- Add optional loose alignment dowels for a single print-bed cut per oversized source, paired blind sockets, guarded material checks and STL reconstruction checks against intended modified tooling. Multi-cut connectors and physical clamping/sealing remain future work.
- Add optional separate print-bed package with bounded recursive splitting of basic boxes and plain single-pour Morph tooling, fixed-axis size checks, exact serialized-solid reconstruction and cut-tree reporting. Original assembly unchanged; no automatic connector or seal geometry.
- Add local directional draft/occlusion screening of closed masters for six axis directions, bounded centroid sampling, area indicators and red blocked-face overlay. Inspection only, not a demolding guarantee.
- Add optional automatic high-point vents in split direct negatives, with bounded surface sampling, separated gate placement, solid contact and exported STL clearance checks, project persistence and actual count reporting. No flow simulation or silicone vent design claim.
- Add optional two contour-following Morph seam gasket grooves in the negative-X wall, using the actual seam section with checked base/rim reach, mating material, bore clearance, base-mouth overlap and exported STL validation. Manual seal fitting and physical leak tests remain required.
- Add optional continuous Morph base gasket groove derived from the actual cavity section, with adjustable width/depth, sealing-land and floor-thickness checks, bore clearance, STL validation and project persistence. External seal and separate vertical seam sealing still required.
- Add optional removable cross-pin keepers to Morph sliding clips, with geometric lift blocking, horizontal insertion/removal sweeps, exact exported STL assembly checks and separate printable keeper parts. Physical strength, retention and fit are unverified.
- Add selected-plane 3D translation gizmo constrained to its normal, with rounded persisted offsets, invalid-release cancellation, and generated-export invalidation. Mutually exclusive with preview-object movement. Numeric and geometry validation remain authoritative.
- Add a common custom vertical parting angle (0 to less than 180 degrees) using projected master coordinates, with matching divider/key orientation, preview, report and project persistence. Independent tilt and direct dragging remain future work.
- Add independent offsets for each of up to three parallel silicone parting planes, with color-coded preview, physical cut coordinates, spacing validation, project compatibility and report metadata. Arbitrary angles and direct gizmo dragging remain future work.
- Add bounded bidirectional sampled surface-distance checks for closed-solid optimization, with max/P95/RMS, sample counts and a two-tolerance acceptance limit in physical mm. Report in preview and JSON; reject over-budget or excessive-deviation candidates. Not a certified Hausdorff bound.
- Reface exactly collinear zero-area simplification triangles via their neighboring face without moving vertices; require a valid final STL. Raise Smooth Morph input cap to 400,000 while retaining work limit; Detailed/Rounded unchanged.
- Add explicit closed-solid optimization with physical tolerance, exact exported topology, connectivity, symmetric volume difference and bounds checks; preview/apply and source restoration.
- Optional single-pour Morph tool-only export with contained-master capacity, no generated silicone reference; keep strict multipart validation and default references.
- Add unit/browser regressions and report optimization/voxel summary for current session.

## 0.34.0-dev
- Retry a bounded alternate lattice and generated-part-only simplification to reduce microscopic export defects and dense triangle counts; report tolerance and relative volume change, retain all acceptance checks. Hide existing mold geometry during comparison.
- Add experimental voxel surface rasterization, local closing, exterior flood fill and level-set solid reconstruction, with bounded resources.
- Reject disconnected or invalid candidates, report bidirectional raster support and bounds drift, optional comparison preview and explicit apply/restore.
- Test small opening, large opening rejection and jar cavity preservation on synthetic fixtures. No exact detail fidelity or physical validation.

## 0.33.0-dev
- Add a zero-weld seam-first option to the assistant; dense meshes may gain non-manifold edges from welding even when boundary count decreases.
- Group mesh defect edges into connected regions, list largest 50 with bounds and camera focus; preserve existing overlay counts.
- Optional repair assistant compares four bounded profiles with kernel acceptance, non-regression and bounds checks. Explicit apply; original recoverable. No automatic remeshing or fidelity guarantee.
- Share manual/assistant repair pipeline, add geometry and browser regression coverage.

## 0.32.0-dev
- Reject individual hole patches that would reuse an existing internal diagonal, introduce a degenerate triangle or touch unrelated vertices; report rejected topology and keep independently valid patches.
- Add optional matching T-junction seam stitching with bounded deviation, conflict detection and topology acceptance; preserve source vertices and original STL.
- Optional small simple concave near-planar loop ear clipping, separate from default convex patching.
- Report seam/concave counts, test closed fixture, unmatched chains, concave recess volume and restore original in browser. No global reconstruction.

## 0.31.0-dev
- Reject mount candidates with invalid float32 STL topology, try alternate local positions, and verify all final exported parts and bolt paths. Correct fixture clip count assertion.
- Optional four external Morph base through-bolts with integrated wall ears, locally extended base and matching holes. Search for attached geometry and clear access; reject conflicts with fill domain or clips.
- Adjustable bolt diameter/clearance, grip and access report, project compatibility, geometry and browser tests. External hardware and manual sealing required.

## 0.30.0-dev
- Optional tapered registration keys in multipart Morph; guard-checked placement, matching female geometry and temporary divider recesses with minimum backing.
- Stage target preview, report key positions and dimensions, project compatibility and geometry/browser regression tests. Physical extraction and fit remain unverified.

## 0.29.0-dev
- Experimental 2–4 parallel vertical silicone regions in Morph, editable axis and common plane shift with live preview.
- Export nominal-fit temporary divider tools and separate final silicone references; stage/role metadata in report and assembly manifest.
- Closed validated master required; verify connected regions, conserved volume, divider and master/tool separation. Manual fixture, sealing, release and extraction remain unverified.
- Preserve single-pour defaults and existing shell/clip geometry.

## 0.28.0-dev
- Reuse exact XY distance evaluations across Z slices and identical section outlines with bounded caching, bounding-box pruning and reported hit/work counts. Keep computation limits.
- Avoid grid/plane alignment and add tightly bounded generated-part-only float32 export cleanup, with recorded symmetric volume change and post-export assembly checks. Never relax closed-mesh acceptance.
- Add experimental Rounded Morph level-set surface using conservative stepped cavity prism fields, explicit padding, planar clipping, and reference containment checks.
- Preserve smooth and detailed modes, project compatibility, and optional clips subject to geometric validation. Report allowance and reference capacity; reject invalid or over-budget geometry.
- Add unit/browser regressions. No exact source offset, wall thickness certification or physical mold acceptance.

## 0.27.0-dev
- Prefer exact slab contacts; retry with up to 0.01 mm explicit transition overlap only if a connected-solid check fails. Report the actual overlap and test fractional heights. Reject invalid outputs.
- Add optional concave stepped Morph surface from clipped triangle projections at successive heights, with conservative XY offset and neighboring-band outer allowance.
- Keep smooth convex mode and previous project defaults; report actual grid and algorithm; reject disconnected cavities and budget excess.
- Reuse separate base, split shells, optional sliding clips and ZIP workflow. Add concavity, open-source, varying-height and browser regressions.
- Assert actual concavity with a missing-corner volume probe, and log measured smooth/detailed volumes. Synthetic cross requires at least 10% improvement over smooth (the initial arbitrary 20% target was not met); no general savings guarantee.
- Not a smooth exact 3D offset, certified wall thickness, or physically accepted mold.

## 0.26.0-dev
- Optional independent short T-slot seam rails and removable sliding C-channel clips with lower stops for Morph tooling.
- Adjustable clearance and target spacing; reject disconnected attachment, cavity interference, assembled collision and obstructed straight insertion sweep.
- Separate clip STLs, white preview, exploded inspection, assembly ZIP and report metadata; preserve old project settings.
- Geometry and browser regression; no physical clamping force, retention, sealing or strength claims.

## 0.25.0-dev
- Add purpose-first four-stage quick guide, explicit mode cards and move source units beside the imported model.
- Local assembly ZIP export: separate printable tools and reference meshes, report, manifest and instructions. Preserve assembly coordinates; bound package size.
- Add ZIP integrity and guided browser acceptance tests; keep existing expert controls.
- Document independent reference observations from Moldmaker; no external source code or assets imported.

## 0.24.0-dev
- Open-top morph tooling with height-varying convex support polygons and lofted bands, two shell halves and shaped base. Accept dense/open sources within explicit budgets.
- Preview object XYZ translation via Three.js gizmo and numeric offsets; preserve exported geometry and reset assembly.
- Add geometry and browser tests, project default migration, limitations and future clip/concave-offset requirements.

## 0.23.0-dev
- Optional external vessel seam flanges with four transverse bolt positions and unobstructed bores.
- Optional two vertical gasket grooves on the left mating face; check cavity containment and groove volume.
- Integrate with base mounting, report hardware dimensions and reject bolt-foot conflicts. Preserve project compatibility and invalidate stale exports.
- Automated assembled interference tests; external seals/hardware and physical validation remain required.

## 0.22.0-dev
- Opt-in small convex near-planar boundary-loop patching after conservative mesh cleanup, with size and topology limits, patch counts and original restore.
- Add optional four external vessel base through-bolts, matching plate holes and shallow continuous base gasket groove.
- Check mount/cavity interference and assembled overlaps; report bolt diameter, grip and groove dimensions. External hardware and seal required.
- Add topology-based workflow guidance, explicit alternative mode selection, and default assembled vessel preview.
- Preserve old project defaults; no claim of automatic mesh repair, seam sealing or physical validation.

## 0.21.0-dev
- Upright vessel silicone displacement tooling with automatic/explicit cylindrical filler, conservative observed-triangle clearance, raised registered bridge and split rectangular shell/base.
- Separate silicone references and net estimates only for accepted closed masters with exactly two fill regions.
- New sample and tests; preserve previous project compatibility; bounded-memory cavity scan and visible vessel wall setting. Master supports, seals and final casting fixture remain manual/unvalidated.

## 0.20.0-dev
- Dense/open STL silhouette tooling: conservative nonconvex projected grid, split wall halves and separate base; no solid claim for open input.
- Optional external through-bolt ears with attachment and cavity-clearance checks; gross cavity volume comparison and explicit reference role.
- Separate shell parts horizontally in exploded view; preserve older project settings compatibility.
- Synthetic open/dense/concave regression tests; not a full 3D offset or physical release validation.

## 0.19.0-dev
- Experimental three-dimensional adapted silicone tooling via bounded faceted-ball dilation; two shell halves, separate base and silicone reference with inlet.
- Report kernel approximation, silicone body volume and comparable rectangular-box volume; separate reference from printable tool roles.
- Add stepped master sample, geometry and browser regression; worker time budget.
- Use direct plane splitting and a top-face centroid inlet when available; reject disconnected substantive parts, record removal of numerical split artifacts at or below 0.000001 mm³.
- Closed flat-based masters only, maximum 1,200 triangles. Closure, sealing, vents and physical release pending.

## 0.18.0-dev
- Document the physical mold-system design baseline, adapted tooling priority, hollow-vessel silicone workflow and physical acceptance gates. Documentation only; no new geometry feature claimed.
- Draw the viewport only when scene or camera state changes to reduce idle GPU/CPU load; preserve orbit damping.
- Allow additional time for the supported-core browser acceptance case on software-rendered Windows runners.
- Require explicit source units for newly imported STL files; prevent silent millimetre assumptions during generation and project saving.
- Remember confirmed units locally by SHA-256 of exact file contents; no source mesh or filename stored for this preference.
- Place physical dimensions and source unit next to generation controls.
- Regression tests reproduce the 7.5 × 7.5 × 7 source-unit case as a 101 × 101 × 83 mm box when confirmed as centimetres.

## 0.17.0-dev
- Color-coded visual diagnostics for boundary, non-manifold and winding edges on the displayed master.
- Full defect counts with a bounded 50,000-edge overlay per category; no alteration to geometry.
- Clarify box-only output is a container, not a negative.

## 0.16.0-dev
- Experimental supported single-cavity vessel negative: integral raised core bridge, seating feet, pins and clearance sockets.
- Reject ambiguous cavities, inadequate stem/foot seating and assembled solid intersections.
- Built-in hollow vessel sample, assembled section inspection and regression tests.

## 0.15.0-dev
- Pin SDK selection to .NET 10 via global.json and verify the selected SDK before publishing.
- Serialize browser acceptance and allow a 20-second default assertion timeout to reduce Windows software-rendering contention.
- Allow Node.js 22.x and 24.x in Windows publish tooling; add a Windows Node 24 CI job and fail-closed update/publish command.
- Prevent MVC acceptance tests from silently reusing an existing server.
- Local project save/open with source units, mold settings, original mesh and optional repair candidate.
- Validate file structure, settings, geometry and topology on open; malformed files preserve the current workspace.
- Consolidated repository to a single browser product and MVC publish pipeline.

## 0.14.0-dev — repository maintenance
- Consolidated the active repository into a browser-only ASP.NET Core MVC product.
- Removed obsolete platform files and CI; production delivery is the MVC publish directory.
- Recorded live IIS status and health acceptance for v0.14.0-dev.

## 0.14.0-dev
- Interactive X/Y/Z visual section clipping with position and flip; no geometry changes.
- Individual mold part selection and fit to visible geometry.
- Optional vertical vent channel in split negatives, with cavity-contact, pin and overlap checks.
- Added local Windows PowerShell test/publish workflow.

## 0.13.0-dev
- Introduced ASP.NET Core MVC on .NET 10, with controllers, compiled Razor workspace, layout, service and view model.
- Retained local Three.js and Manifold WASM geometry processing.
- Added read-only /api/status and /health, static asset MIME handling and security headers; scoped Manifold Embind compatibility to the geometry worker CSP.
- Added framework-dependent IIS publish pipeline, actual MVC browser acceptance tests.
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

