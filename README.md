# MoldStudio

**Design your molds. Create without subscriptions.**

MoldStudio is a free, local-first web application for designing 3D-printable silicone casting tools, mold boxes, and experimental negative molds. It is developed by Vita Gratia for makers, artists, small manufacturers, and the 3D printing community.

[![Web CI](https://github.com/gokmenbulut/MoldStudio/actions/workflows/web.yml/badge.svg?branch=main)](https://github.com/gokmenbulut/MoldStudio/actions/workflows/web.yml)
![.NET](https://img.shields.io/badge/.NET-10-blue)
![Three.js](https://img.shields.io/badge/Three.js-WebGL2-black)
![Status](https://img.shields.io/badge/status-release%20candidate-orange)
![Price](https://img.shields.io/badge/price-free-brightgreen)

**[Open MoldStudio](https://moldstudio.vitagratia.com/)** · [Features](#features) · [Development](#development) · [Deployment](#deployment) · [Documentation](#documentation) · [Report a bug](https://github.com/gokmenbulut/MoldStudio/issues/new?template=bug.yml)

> **Web 1.0.0-rc.1 — owner acceptance candidate.** The default workflow is simple: import, choose mold type, set dimensions, generate, inspect and download. Advanced tools remain available. Release candidate status does not establish physical casting validation or live deployment. Check the CI result and validate fit, release and materials with real samples.

## Product direction

MoldStudio is evolving from basic geometry utilities into complete silicone mold-making systems: model-following removable tooling, controlled silicone thickness, alignment, sealing, fill and release planning. The current casting box and direct-negative modes are not equivalent to this target. See the [mold-system engineering specification](docs/MOLD-SYSTEM-DESIGN.md) for workflow requirements and physical acceptance criteria.

## Why MoldStudio?

- Free for everyone: no subscription, mandatory account or paid API.
- Local-first: STL files and solid geometry operations remain inside the browser.
- Real mold creation: configure a casting box or an experimental negative, inspect the parts and download STL.
- Extensible ASP.NET Core MVC host, ready for future optional services without moving geometry processing to the server.

## Features

| Feature | Web availability |
| --- | --- |
| ASCII / binary STL import, drag and drop | Available |
| GPU-accelerated 3D viewport, on-demand redraw, orbit, pan, zoom and view presets | Available |
| Explicit source unit confirmation, physical dimensions, rotation and scale | Available |
| Remember confirmed units for identical STL contents in local browser storage | Available on supported secure origins |
| Mesh topology diagnostics and conservative repair, restore original | Available |
| Opt-in small convex near-planar hole patching | Experimental; no global surface reconstruction |
| Color-coded defect edge overlay (open, non-manifold, winding) | Available; visual only |
| Rectangular, round and convex-outline silicone casting boxes | Available |
| Dense/open STL projected silhouette tooling, split walls, base, optional bolt ears | Experimental; XY projection, not full 3D offset |
| Morph sliding T-slot clips with short local rails and bottom stops | Experimental; geometric fit/insertion only |
| Rounded Morph level-set reconstruction | Experimental; conservative padding, bounded grid |
| Detailed Morph with concave stepped envelopes | Experimental; bounded raster slabs, not exact smooth offset |
| Open-top morph tooling with height-following convex lofts | Experimental; dense/open STL, not exact concave offset |
| Preview object translation gizmo, numeric XYZ offsets and reset | Available; exports unchanged |
| 3D-adapted tooling, two shell halves, base, inlet and silicone reference | Experimental; closed flat-based masters up to 1,200 triangles |
| Silicone material estimates for validated solid masters | Available |
| Box-only generation for open STL, without volume estimate | Available |
| Open-face negative and separate interior components | Experimental |
| Two-part negative, pins, pour and optional manual/automatic high-point vents | Experimental |
| X/Y/Z visual section clipping and individual mold part selection | Available; exports unchanged |
| Purpose-first quick guide with import, size, build and review stages | Available |
| Binary STL export and JSON material report | Available |
| Assembly ZIP with print-tool/reference folders, report and manifest | Available; local ZIP32, bounded size |
| Local `.moldstudio` project save/open, source and repair candidate | Available |
| ASP.NET Core MVC host, status endpoint and health check | Available |
| Supported single-cavity vessel negative with integral bridge and registration pins | Experimental |
| Workflow suitability hints and explicit alternative mode selection | Available |
| Vessel transverse seam bolts and vertical gasket grooves | Experimental; external hardware/seal required |
| Vessel base through-bolts and shallow continuous base gasket groove | Experimental; external hardware/seal required |
| Upright vessel silicone displacement filler, registered bridge and split box | Experimental; observed-surface clearance for open STL |
| Final silicone casting alignment, advanced repair, trapped-air simulation | Planned |
| Optional accounts, cloud project persistence and database | Future; not required for local workflows |

MoldStudio is a browser-only product. Project files are local binary documents containing master triangle coordinates, an optional repair candidate and mold settings. Reopen and regenerate outputs; generated mold meshes are not stored.

## Architecture

```text
Browser
  Three.js / WebGL2          Rendering
  Web Worker / Manifold WASM Local geometry operations
           |
           | HTML, JS, CSS, WASM (no STL upload)
           v
ASP.NET Core MVC (.NET 10)
  Controllers / Razor views / Services / Status API
  IIS or Kestrel
```

The Vite workspace in `web/` is the canonical browser UI. The build prepares a Razor workspace view and copies the hashed frontend assets into the MVC project's static web root. The application currently requires no database, authentication, server-side Node.js. The document CSP prohibits JavaScript string evaluation; a scoped exception on the bundled geometry worker is required by Manifold's current Embind glue.

## Quick start

1. Open the hosted app or start the development server.
2. Select an STL and explicitly confirm its source unit in the mold configuration. Generation and project saving require confirmation. Identical previously confirmed files can restore their unit from local browser storage; STL contents are not stored or uploaded for this preference.
3. Inspect mesh health. Optionally attempt conservative repair, or use box-only for an open STL.
4. Choose a purpose card or the expert mold type selector, check side clearance and thicknesses, then generate.
5. Inspect the result, download individual STLs or the complete assembly ZIP, and read the report. Save a `.moldstudio` project to resume later.
6. Verify in a slicer and validate physical casting. Experimental negatives do not guarantee demolding or provide automatic core fixtures.

## Development

Prerequisites: .NET 10 SDK and Node.js 22.x or 24.x. The repository's `global.json` selects a .NET 10 SDK (latest installed 10.0 feature band/patch), even when .NET 11 is also installed. Browser acceptance runs sequentially to avoid competing software-rendered WebGL contexts on low-resource systems.

From the repository root:

```bash
cd web
npm install
npm test
npm run build:mvc
cd ..
dotnet run --project server/MoldStudio.Web --urls http://localhost:5187
```

On Windows, run `powershell -NoProfile -File .\scripts\Prepare-Publish.ps1` from the repository root to test and create a clean IIS publish folder. For interactive development, open http://localhost:5187 after starting the MVC host. Frontend-only development remains available with `npm run dev` inside `web/`. Run `npm run build:mvc` again after frontend changes before building or publishing MVC. Open `MoldStudio.slnx` in a compatible .NET IDE after preparing the frontend.

## Deployment

On Windows, `powershell -NoProfile -File .\scripts\Update-Publish.ps1 -BrowserTests` safely fast-forwards main and runs the publish script. A failed build never signals readiness. CI also exercises the actual Windows PowerShell publish script with Node 24; Linux CI uses Node 22.

```bash
cd web
npm install
npm run build:mvc
cd ..
dotnet publish server/MoldStudio.Web -c Release -o publish --no-self-contained
```

Deploy **only the contents of the publish directory**. IIS requires the .NET 10 ASP.NET Core Hosting Bundle and a correctly configured application pool. The CI pipeline produces `MoldStudio-IIS-Publish` after geometry, browser and publish checks.

- [Web build and publish artifacts](https://github.com/gokmenbulut/MoldStudio/actions/workflows/web.yml)
- [IIS / Plesk deployment guide](docs/WEB-DEPLOYMENT.md)
- [Stable releases](https://github.com/gokmenbulut/MoldStudio/releases) — after acceptance and license review.

## Documentation

- [Web deployment guide](docs/WEB-DEPLOYMENT.md)
- [Web user guide](docs/USER-GUIDE.md)
- [Owner acceptance checklist](docs/FINAL-OWNER-TEST.md)
- [1.0 delivery plan](docs/V1-DELIVERY-PLAN.md)
- [Roadmap](docs/ROADMAP.md)
- [Release acceptance checklist](docs/RELEASE-ACCEPTANCE.md)
- [Changelog](CHANGELOG.md)
- [Contributing](CONTRIBUTING.md)

## Feedback and support

Use [GitHub Issues](https://github.com/gokmenbulut/MoldStudio/issues) to report bugs or propose features. Include the version, browser/OS, reproducible steps and expected versus actual output. Attach only models you have permission to share.

## License

MoldStudio is intended to remain free for everyone. Source is publicly visible, but a redistribution license has not yet been selected by the project owner. Public access alone does not grant general permission to redistribute or modify source code. Third-party dependencies retain their respective licenses.

## Live deployment verification

The maintainer verified `/api/status` and `/health` on the public IIS deployment of v0.14.0-dev. This verifies the host and version, not physical casting or every browser feature.

## Documentation policy

Keep this English README, CHANGELOG.md and relevant documentation synchronized with every feature change. Update version, availability and limitations with the code. Distinguish CI verification from manual hosting and physical casting acceptance. The maintainer deploys the tested publish output.

---

Developed by **Vita Gratia** · Local-first · Made for the maker community

### Supported vessel core (experimental)

Import an upright, closed, single open-mouth vessel or use the hollow vessel sample. Generate the rectangular outer negative and the core with integral raised bridge and matching registration pins. The generator rejects ambiguous cavities, inadequate bridge seating, socket breakout and solid overlap. It produces direct negative geometry only; flexible silicone tooling, release and physical fit are not yet validated.

### Experimental 3D-adapted tooling

Uses a conservative faceted-ball Minkowski dilation, clipped at the flat master base. The shell follows the master in all three dimensions; the report gives the kernel reach bound and body-volume comparison against a rectangular box with the same nominal side/top margin. Exports two shell halves, a separate base and a clearly marked silicone reference mesh. Numerical zero-volume split artifacts (absolute volume at most 0.000001 mm³) are discarded and recorded; substantive disconnected components are rejected. The seam has no integrated closure or seal yet; manually clamp/seal and test. One vertical inlet, no automatic vent/release analysis. The current bounded algorithm rejects open or dense masters rather than silently simplifying them. The sample is synthetic, not a production-accepted mold.

### Dense/open STL silhouette tooling (experimental)

Conservatively rasterizes every projected triangle, fills enclosed footprint holes and offsets the nonconvex XY profile. Generates two vertically extruded wall halves and a separate base; optional through-bolt ears require successful cavity and attachment checks. Grid resolution is bounded and may be coarsened automatically. Open/invalid sources report gross cavity capacity only; a closed kernel-validated master can additionally produce net silicone and a reference mesh. This is not a full 3D offset or automatic repair. Seal the base/seams, fixture the master and validate printing, hardware and release physically. Project files from 0.19 and earlier default to 1 mm resolution and no bolt ears.

### Upright vessel silicone filler tooling (experimental)

Creates two rectangular shell halves, separate base and removable cylindrical displacement filler with integral bridge, exterior registration bosses and pins. A two-pass scan avoids retaining a second copy of the complete triangle list. Automatic radius/depth use the observed cavity floor and conservative clipped-triangle clearance; no automatic repair or interior-solid inference. Fill two silicone regions separately to the rim, not above it. A closed kernel-validated flat-rim master can produce separate outer/inner silicone references if decomposition confirms exactly two regions. Open STL gets no net silicone estimate; displacement is geometry only, not guaranteed actual savings. The master must be independently supported above the base. Sealing, clamping, subsequent casting alignment, and physical release are not complete. This is not a full production mold system.

### Vessel assembly options

Optional four external through-bolts attach the split vessel walls to the separate base. A shallow continuous rectangular gasket groove can be generated under the wall. Matching bore diameter and grip length are in the report. Supply bolts, washers, nuts and compatible gasket/sealant independently. The split wall seam remains a separate sealing/clamping problem. No claim of watertightness or structural strength without physical tests. Workflow guidance uses mesh topology and the current 3D offset limit, never silently switches modes or treats an open STL as a solid.

### Limited hole patching

Opt-in patches isolated consistently directed convex near-planar boundary loops of at most 64 vertices and within a user-selected 0.05–2 mm diameter bound (also at most 10% of the model size). Adds a center fan without moving existing candidate vertices. Branched, non-manifold, concave, large and ambiguous holes are skipped; topology is checked again. This is not global self-intersection repair, nor a guarantee that real source files become solid. Restore the original to compare detail.

### Vessel seam assembly (experimental)

Enable four transverse seam bolts to add two external full-height flanges with two matching horizontal through-bores each. Enable two vertical seam gasket grooves to cut shallow channels into the left mating face. These options work with the existing base bolts and base groove; conflict and cavity checks reject incompatible dimensions. The report lists bore axes, positions, diameter, grip length and groove dimensions. Separate bolts, washers, nuts and compatible gasket are required. The base-to-vertical groove junction and gasket compression must be validated physically. No pressure or leak rating. Previous project documents default these options to off.

### Height-following morph tooling (experimental)

Unlike a vertical silhouette extrusion, the mold-making shell uses clipped triangle projections at successive heights, circumscribed convex support polygons and lofted solid bands. Up to 40 height bands, 32 support directions and 300,000 triangles, with bounded computation. Produces two open-top shell halves and a shaped separate base; reports gross capacity and comparison against a rectangular body. Closed accepted masters may produce a silicone reference. This is a conservative convex-per-height approximation, not a true concave 3D distance offset or certified minimum wall thickness. Manual clamps/seals and physical release checks remain necessary. Optional short local T-slot rails and removable sliding clips are available; continuous contour-following rails remain a future feature.

### Preview object movement

Enable Move preview objects, select the master or a generated part and drag the XYZ gizmo or enter numeric offsets (mm). Reset all restores assembly position relative to the Separate parts setting. Movement is inspection-only, not a change to the master, project settings or exported STL coordinates. New generation/import resets offsets.

### Guided workflow and assembly package

The four-step quick guide (Import, Size, Build, Review) responds to actual workspace state. Purpose cards select existing modes explicitly; expert settings remain accessible. The source-unit control is near the imported model. Download assembly ZIP creates a local uncompressed ZIP32 archive with printable tools under `print-parts/`, silicone previews under `reference-only/`, the material report, assembly manifest and usage note. Preview movement does not change assembly coordinates. Invalidating generation removes the package action. Large packages are bounded; individual exports remain available. No physical acceptance is implied.

### Morph base gasket (experimental)

Enable Add continuous base gasket groove under Base mounting & sealing. A continuous ring is offset from the actual cavity footprint at Z=0, not a bounding rectangle. Width 0.6–3 mm (default 1 mm); depth 0.3–2 mm (default 0.6 mm). The generator requires two nominal 0.5 mm sealing lands and at least 1 mm remaining base thickness, and checks for mounting-bore conflicts, continuous ring topology, contained subtraction and the exported base groove. Incompatible footprints are rejected. Optionally enable two contour-following seam gasket grooves in the negative-X mating wall. Channels follow the actual cavity section in the X=0 plane, from base to rim; width and land are measured horizontally along Y. The generator requires uninterrupted grooves, material backing, mating-face coverage, no bore conflict and at least 50% overlap (minimum 0.05 mm²) of each seam mouth with the base-groove footprint. Incompatible geometries are rejected. This is a geometric junction check, not a seal continuity or compression guarantee. Supply compatible compressible seal material and manually fit the junctions. Compression, printed fit and leak resistance require physical tests.

### Morph sliding clips (experimental)

Enable Add removable sliding clips in Morph mode. Independent short T rails at height-dependent seam positions attach to both shell halves. Separate C-channel clips slide down from above onto the rails, with integral bottom stops. Configure fit clearance (0.15–0.8 mm) and target spacing (20–80 mm; at most six per seam side). The generator checks attachment, cavity clearance, connected tool geometry, assembly intersections and the entire straight insertion sweep. Incompatible geometries are rejected. Clips are individual printable STL files in assembly coordinates and included in the ZIP package. Optional removable keeper pins add taller rails with square cross-bores and separate printed pins. Insert each pin horizontally after its clip is seated; remove the pin before lifting the clip. The generator checks nominal blocking, straight pin access and serialized STL assembly intersections. This clearance-fit design is not a spring clamp or a validated preload/retention system. Physical material, dimensional fit, strength, repeated use, sealing and release are unverified. Short local rails are not continuous contour-following rails.

### Detailed Morph (experimental)

Choose Detailed under Morph surface to retain concave projected outlines at successive heights, instead of filling each slice's convex hull. Every observed triangle in each expanded height window is clipped and rasterized; enclosed footprint holes are filled, not reconstructed as a source solid. Slabs are offset, joined and checked for containment, connection, and solid overlaps. Outer slabs include neighboring inner sections for conservative transition material. The result is deliberately stepped, not a smooth concave distance-field surface or certified uniform wall thickness. At most 24 slabs and 300,000 input triangles, bounded grid/work budgets; reported actual grid may be coarser than requested. Optional clips are subject to existing fit/sweep checks. Old projects retain smooth convex mode by default. Physical release, sealing and clip strength remain unverified.

The synthetic cross regression measures both envelope volumes and directly probes a concave recess. A 10% minimum improvement is required for that fixture only; the initial 20% test target was not met. No universal savings percentage is promised.

Detailed slab transitions prefer exact contact. Only if the connected-solid check fails, both envelopes are rebuilt with up to 0.01 mm overlap, recorded as `bandOverlapMm` in the report. All later export checks remain mandatory. The overall height is unchanged.

### Rounded Morph (experimental)

The third Morph surface option reconstructs rounded envelopes using Manifold's level-set extraction of a positive-inside field over the union of conservative stepped cavity prisms. A padding allowance of 1.5 grid cells expands the cavity; the outer envelope adds the nominal wall. Both are clipped to the intended height. The Boolean containment check must retain the previous stepped reference (within 0.002 mm³ numerical tolerance), and all existing connectedness, export and clip checks remain required. This is not a source-mesh SDF, exact constant-distance wall, guaranteed volume saving, or physical release proof. The grid must be at most half the wall thickness; bounded cell/evaluation budgets reject overly expensive models. Report includes actual projection/field grid, added allowance and reference volume. Original geometry is unchanged.

Rounded export checks include a shifted reconstruction grid to avoid exact alignment with the planar cuts. If an STL export still collapses microscopic triangles, only generated parts may be simplified at 0.0001 or 0.001 mm, with recorded tolerance and symmetric volume difference, closed mesh revalidation and cavity/assembly overlap checks. The master is never altered. Failed candidates remain rejected.

The rounded field reuses exact XY distance evaluations across heights and identical section polygons. The cache is bounded at 500,000 entries, with hit count and evaluation work reported; no coordinate quantization or geometry change is used. Grid and work budgets still apply.

### Multipart silicone stage planning (experimental)

Morph can optionally divide the validated silicone volume into two, three or four parallel vertical regions, with X/Y axis or a custom common vertical normal angle (0 to less than 180 degrees), shared plane shift, independent additional shifts and color-coded plane preview. Each individual shift is a percentage-point offset relative to equal spacing plus the shared shift. Actual cut coordinates in mm are displayed and reported. Plane order, edge clearance and divider spacing are checked before geometry generation. Legacy projects default to zero individual offsets. The custom angle uses the actual transformed master projection. The preview, silicone division, divider tools, registration keys and exploded silicone view use the same normal. All planes remain parallel and vertical; independent tilt/orientation is not implemented. Enable Move parting plane in 3D and select an active plane: its red local-axis arrow changes only the corresponding offset, commits on valid release, and invalidates generated exports. An invalid final position cancels the drag. This is separate from preview-object movement and is not a full geometric generation check. Closed kernel-accepted masters only. The rigid exterior shell split is unchanged. Individual silicone regions are reference-only. Temporary nominal-fit divider slabs (1–3 mm) are separate printable tools; each occupies the following region until removed, not a permanent gap in the finished silicone. Report and manifest identify stages. Region volume conservation, connectivity and intersections are checked. Manual fixture, sealing, removal access, compatible release, alignment and physical validation are required. Optional registration keys are described below; no guaranteed divider removal or demolding. Previous projects default to one silicone region.

### Tapered silicone registration keys and staged preview (experimental)

Enable keys in multipart Morph. Choose 1–4 keys per interface, 1–4 mm base radius and 0.5–2 mm depth; defaults 2 keys, 2 mm radius, 0.8 mm depth. A deterministic bounded grid search checks a guard cylinder against the validated silicone volume (1 mm extra radial allowance), with spacing between keys. Keys transfer material from the following region into the preceding region, forming matching nominal silicone recesses; corresponding recesses are cut from the temporary divider, leaving at least 0.5 mm backing. The master and outer shell are not modified. Region volume conservation, connectivity and intersections remain mandatory; reject models with insufficient space. The stage selector shows earlier/current target silicone regions and only the active divider with tools, not a physical simulation. No printed fit, tear strength, fixture, sealing, divider extraction or physical demolding guarantee. Old projects default to keys disabled.

### Morph base mounting (experimental)

Enable four external base bolts under Morph Base mounting. The generator searches lower shell walls for attached external ears, extends the shaped base locally, and creates matching vertical through-bores. It checks fill-domain containment, positive attachment overlap, connected outputs, bolt access and optional clip interference. Adjustable nominal bolt diameter (2–6 mm) and radial clearance (0.1–0.8 mm); report contains locations, bore, grip and access dimensions. The master and silicone cavity stay unchanged. Reject incompatible shapes rather than returning partial hardware. External bolts, washers and nuts are required. No quick-release mechanism, gasket, tool-access certification, clamping force, structural rating or physical leak/fit acceptance. Old projects default to off.

Mount placement also checks the candidate's actual float32 triangle export before accepting it; alternative positions are tried rather than relaxing topology checks. The final exported assembly and bolt paths are independently rechecked.

### Extended conservative repair (experimental)

Optional T-junction stitching finds unambiguous opposite boundary chains matching a longer edge, splits the affected original triangle into a fan and preserves existing vertices. The deviation limit is 0.0001–0.01 mm (also at most 0.1% of model size), with bounded chain search and conflict rejection. Reports stitched seams, maximum deviation and whether the candidate passed topology checks; rejected stitch candidates retain the previous cleanup. Optional concave hole patching adds ear-clipped triangles to small, simple near-planar loops, rejecting self-crossing or ambiguous polygons. It is not global remeshing, watertight reconstruction, self-intersection repair or detail certification. Original STL remains recoverable and the solid kernel must accept the candidate before solid-only workflows.

Each candidate hole patch is checked before insertion: boundary edges must close with opposite winding; internal diagonals must not already exist in the source; new vertices may not coincide with unrelated vertices. Rejected loops are counted separately while valid patches remain. A final whole-mesh topology check is still mandatory. This does not test all geometric surface intersections.

### Defect regions and repair assistant

Mesh diagnostics now group defective edges by shared vertices, report the full region count and list the 50 largest edge-connected regions, independently of the overlay display cap. Focus a region to inspect its bounds with the camera; Fit restores the full view. The optional repair assistant compares cleanup-only, precision (up to 0.005 mm weld, 0.001 mm seam, 0.5 mm hole), seam-first (zero weld, up to 0.001 mm seam and 1 mm hole), and balanced (up to 0.01 mm weld/seam, 1 mm hole) profiles, with model-size limits and a 300,000-triangle cap. It rejects candidates that worsen any tracked topology metric versus the current or original mesh or exceed the weld allowance for bounds drift. It prioritizes kernel-accepted solids, then lower total defect count; ties favor the earlier profile. Nothing is applied automatically. Suggestions are discarded when model coordinates change; original remains recoverable. This is topology ranking, not full surface reconstruction or a guarantee of preserved fine detail.

### Experimental voxel reconstruction

After conservative repair, optionally build a separate approximate solid from the current mesh. Surface voxelization uses triangle-to-grid-center distance, bounded 6-neighbor closing, exterior flood fill and Manifold level-set extraction. Choose 0.25–3 mm voxel size and 0–2 closing steps. Reject empty/leaking interiors, disconnected results, invalid float32 STL exports and excessive raster support/bounds changes. Bidirectional coverage counts surface cells farther than two 6-neighbor steps (limits 5% source, 10% candidate); this is not a true surface-distance or detail-fidelity measurement. Bounds drift limit is 2.5 grid cells. Maximum 300,000 source triangles, 1.5 million cells and bounded raster work. Optional recentered candidate preview and explicit apply; original source remains recoverable. Internal cavities, thin walls, sharp corners and logos can change even when checks pass. No guaranteed repair of arbitrary STL or physical acceptance.

Voxel export can retry a shifted reconstruction lattice and simplify generated geometry only (up to 0.1 grid cell, at most 1% change of volume relative to the extracted solid), then recheck the actual float32 STL, connectivity, kernel acceptance and raster coverage. The tolerance and volume change are reported. This does not certify local detail accuracy or ensure the output meets every downstream mode's triangle limit.

### Closed-solid optimization and single-pour tool-only Morph

Optimize closed solid creates a separate simplified candidate of a kernel-accepted single connected solid (up to 400,000 source triangles). Set 0.01–0.20 mm simplification tolerance. Exact float32 source-coordinate export is rechecked in physical millimetres: closed topology, connectivity, at most 1% symmetric solid volume difference and bounds drift no more than twice the requested tolerance. Bidirectional sampled surface distances must also stay within twice the requested tolerance (plus numerical allowance). Each direction tests the vertices and centroid of up to 2,048 deterministically selected faces against the nearest triangle of the other mesh using a bounded spatial tree. Max, directional P95, RMS and sample counts are included in the report. Exceeding the measurement work budget rejects the candidate. Sampling is not area-weighted and can miss local features. The candidate must reduce triangle count. Preview and explicitly apply; original remains recoverable. This is not a certified Hausdorff bound or local feature guarantee. The report indicates whether the 300,000-triangle Detailed/Rounded and 400,000-triangle Smooth Morph limits are met, not whether generation will succeed. For single-pour Morph, optionally uncheck Export single-pour silicone reference STL. The unchanged master must still pass containment checks for the net capacity estimate; no silicone Boolean reference is constructed. Rigid tools are unchanged. Multipart always requires its reference geometry and retains strict checks. No physical production or demolding guarantee.

Exact collinear zero-area triangles introduced during simplification may be retriangulated with their consistently oriented neighbor across the longest edge, without moving vertices. Reject reused diagonals, invalid final topology, or changed connectivity/volume beyond the existing checks. Smooth Morph accepts up to 400,000 triangles with its existing work budget; Detailed/Rounded retain 300,000. No silent decimation or relaxed topology acceptance.

### Automatic air vents (experimental direct negative)

In Two-part negative mode enable automatic high-point air vents to replace the manual vent. Choose 1–4 vents, radius 0.3–2 mm. The generator samples the upward-visible cavity surface on a bounded grid, prioritizes high points separated from existing openings, and checks solid cavity contact, side clearance, alignment pin clearance and the serialized upper STL. The report lists actual count, coordinates and contact volumes; partial placement is reported, and no viable vent rejects generation. Requires at least 1 mm top cover. This is not a trapped-air or liquid-flow simulation, and does not add channels to flexible silicone casting tooling. Physical validation required.

### Demolding direction screening (experimental)

In Mesh health & repair, open Demolding direction screening and choose one of six axis directions and a low-draft threshold (0–30°). Closed, consistently oriented masters up to 200,000 triangles are supported. Surface-area totals indicate back-facing and low-draft faces; deterministic samples of up to 4,096 forward-facing triangle centroids are tested for occlusion against projected triangles. Red faces indicate blocked samples, not all undercuts. Sampling is bounded to eight million grid/ray operations; excessive work fails with a message. The analysis is local and does not change model or exports. Back-facing faces may be normal on other mold halves. It neither models rigid mold-part collision nor silicone deformation, and cannot certify demolding.

### Printer build volume (experimental)

Enable Create separate print-bed package and enter XYZ dimensions (20–1500 mm) and a per-side margin (0–10 mm). Each printable tool is checked in its original assembly axes; oversized basic boxes and plain single-pour Morph shells/bases without clips, bolts or gasket grooves are recursively split along the largest relative excess. Other oversized tools cause the alternative package to be unavailable, while the original mold stays available. Connected closed STL pieces must fit the usable bed, not overlap and reconstruct the original solid within a bounded volume tolerance. At most 64 pieces and 400,000 input triangles for cutting. The report lists each cut plane and parent/child relationship. Print-bed ZIP is an alternative set of tools, excludes reference-only meshes, and preserves original assembly coordinates. Optional two loose alignment dowels are available for exactly one cut per oversized source tool. Both sockets are blind with checked backing and radial land; pins and socket voids stay inside the original tool envelope. Final STL assembly is compared to the intended source-minus-sockets-plus-pins geometry. Multi-cut connector layouts, rotation, bed packing, support generation and physical joint validation are not included. Flat butt joints need separate fixtures and compatible sealing. Inspect all pieces in your slicer before printing.

### Design undo/redo

The active model has a session-only history of up to 50 validated design settings snapshots, including source unit, mode, dimensions, orientation, parting plane settings (including completed 3D plane drags), closure, sealing, vents and print-bed settings. Undo/Redo clears generated molds and requires regeneration. A new valid edit after undo discards the redo branch. Invalid numeric edits can be discarded with Undo. Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z or Ctrl/Cmd+Y work outside editable controls. Importing a new model, opening a project or changing the mesh (repair, remesh, optimization, restore) resets the history. No geometry copies, inspection offsets, camera views, unapplied candidates or generated exports are kept in history; history is not persisted in project files.

### Language selection (English / Türkçe)

Use the header selector to switch English and Turkish without resetting the model, settings, history or generated files. The preference is stored locally in the browser; English is the default. The Turkish presentation covers static controls, workflow guidance, report headings and common dynamic status messages. Untranslated technical diagnostics and detailed geometry warnings remain in English; exported file names, JSON reports, manifests, project settings and package instructions stay in their original technical format. Localization does not modify geometry or exported data.

### Responsive workspace

The design sidebar includes quick Import, Build, Generate and Review navigation. Focus view temporarily hides the settings panel without changing the model, design history or exports. On tall desktop screens the viewport stays within the browser window and settings/results scroll independently. Narrow screens use a stacked layout. Existing advanced inspection controls remain available. English/Turkish controls and keyboard focus indicators are supported; manual accessibility and novice acceptance remain required.

### Production-style regression fixtures

Automated tests generate four original synthetic masters in millimetres: an open-mouth cylindrical candle jar with a flat base, a recessed round lid with raised emblem strokes, an asymmetric L-shaped recessed tray and a tapered decorative ornament. The tests exercise vessel filler, round box, projected silhouette and Morph workflows respectively, including binary STL and project round trips, closed output topology, kernel volume checks, master/tool and part/part intersections, report consistency and assembly manifest role separation. An intentionally open jar tests fail-closed net silicone reporting. These fixtures are reproducible CAD proxies, not actual customer STLs or physical casting acceptance. Run `cd web && npm test` to execute the suite.

### Performance safeguards

Topology inspection packs exact integer edge identifiers and counts into numeric map entries, avoiding per-face arrays and string edge keys. Coordinate transforms write directly to Float32 storage. Binary STL exports write triangle positions and face normals directly without temporary render geometries. Existing mesh limits, worker timeouts and geometric acceptance criteria are unchanged. A development microbenchmark on 120,000 synthetic triangles (10,000 disconnected cubes, three runs per implementation) gave median inspection times of 649 ms before and 327 ms after in the same JavaScript execution environment, with identical reports. This is not a browser latency, peak memory or real-model benchmark.

### Geometry-only OBJ import

Import STL or UTF-8 Wavefront OBJ locally. OBJ accepts XYZ vertices, triangles and strictly convex planar polygons (3–64 vertices), including relative vertex indices. Materials, normals and texture coordinates are ignored; no external assets are loaded. Concave, self-intersecting, nonplanar or ambiguous polygons must be triangulated in source CAD first. Units require explicit confirmation. Existing STL topology and generation rules apply. See [reference gap review](docs/COMPETITIVE-GAP-REVIEW.md) for the remaining scope.

### Integral silhouette tray (experimental)

Select Tray / soap / flat decoration for a closed flat-seated master. A single printed open-top container follows its conservative XY silhouette, with an integral floor (no wall split or removable base). The model is seated at Z=0; zero bottom gap and at least 1 mm clearance, printed wall, floor and top cover are required. The downward-facing triangles exactly on Z=0 must cover at least 25% of the raster footprint. A closed connected master, tool and silicone reference, containment, serialized solid intersections and cavity reconstruction are checked. The report includes seating area, gross capacity, net silicone volume and rectangular baseline savings (which may be negative). This is an experimental geometrical screen, not proof of seating stability, seal, release or physical printability. Secure and seal the master to the base; prevent silicone underflow. Oversized tray auto-splitting is not supported.

### Material shrinkage compensation

Optional measured linear silicone shrinkage (0–10%) and final casting shrinkage (0–20%) are separate from source units and manual scale. The master is enlarged by `1 / ((1 - siliconePct/100) * (1 - castPct/100))`; direct negative modes require silicone shrinkage zero. Tool wall thickness, floor, clearances and hardware dimensions stay in millimetres. Preview and generation use the same factor; project and Undo/Redo retain the original scale and both percentages separately. Reports show nominal target and compensated model dimensions. Download compensated model STL separately from the assembly ZIP; for silicone workflows use it to prepare the physical master rather than pouring around the original unscaled master. The exported model is in assembly coordinates. Rates default to zero; importing a new model resets them. This is a uniform isotropic linear estimate, not a material-specific simulation or dimensional guarantee. It excludes tool printing shrinkage, constrained curing and anisotropy.

### Shape-adapted stepped vessel filler (experimental)

In Vessel mode, enable Shape-adapted stepped filler for a closed connected upright vessel with at most 100,000 triangles, a flat mouth, and an accessible central cavity. The existing cylindrical clearance scan establishes the depth and central probe. Up to 24 horizontal cavity contours are inset and nested so every lower footprint fits within the upper one. Expanded XY and Z clearance guards are checked against the master solid; geometry that fails is rejected, not silently switched to a cylinder. The filler is integrated with the registered bridge, requires two validated silicone regions, and is checked after STL conversion. Band spacing is 2–15 mm (default 5), adjusted to respect the band cap. This is conservative stepped geometry, not an exact smooth 3D offset or physical extraction guarantee. Master supports, final silicone core alignment, physical release and dimensional verification remain separate requirements.

### Integral vessel master supports (experimental)

Enable four integral support posts in Vessel mode for a closed connected master with a flat underside, up to 100,000 triangles. Four symmetric cylindrical posts are placed on checked downward-facing bottom polygons, with 0.5 mm extra contact margin. Radius is 1.5–8 mm (default 3); post height follows the bottom gap. The base is a single printed solid, and the post displacement is subtracted from the outer silicone reference. The result requires two validated silicone regions and is rechecked for exported overlaps. Posts leave openings in cured silicone, do not prevent flotation or provide positive fixation, and require independent anti-lift restraint plus a subsequent casting seal strategy. Physical stability, material strength and leak resistance are not verified.

### Customizable tapered pour inlet

In two-part direct negative mode, choose Straight channel (default) or Tapered funnel. The existing pour radius sets the throat; the optional funnel outlet radius (1–30 mm) and depth (1–30 mm) set a concentric tapered widening at the top. Outlet must be larger than the throat and leave at least 0.5 mm of cover below the funnel. Side-wall, registration pin and manual/automatic vent spacing checks use the larger outlet radius. The upper STL is reimported to check channel obstruction. Report includes shape, throat, outlet and depth. This is geometry only, not a flow solver or a flexible silicone channel system.

### Component editing and design confirmation (experimental)

In Profile, Adapted, Vessel or Morph mode, the Component editing panel can add an actual external fastening tab with a through-hole to the separate rigid base. Choose +X or -X, length and width (8–60 mm), hole diameter (2–12 mm) and Y center. At least 2 mm floor thickness and 2 mm material around the hole are required. The attachment must be fully supported by the original base; existing material and holes, master and other components are preserved. Closed solid and exported intersection checks require valid solid inputs, with 400,000 total triangles and 32 parts maximum. Generate to inspect the modified geometry, isolate the base using Inspect edited base and Confirm edited design to unlock downloads. Changing settings invalidates confirmation. The edit is persisted as settings; review is session-only. This is a bounded parametric edit, not freeform CAD or physical fastener validation.

### Local SVG extrusion (experimental)

Before importing SVG, choose physical drawing width (5–500 mm) and extrusion thickness (0.5–50 mm); height preserves the actual contour aspect ratio and is capped at 500 mm. A restricted detached XML reader accepts filled closed paths (M/L/H/V/C/S/Q/T/Z, absolute or relative), polygons, plain rectangles, circles, ellipses and groups, using nonzero or even-odd fill. Bézier curves are sampled at 24 segments and circles at 96; this is approximate, not a certified curve tolerance. Flatten transforms and styles, convert strokes, text and arc commands to filled cubic outlines, and remove metadata/comments before import. No images, external references, scripts, entities or active content are accepted. Limits: 1 MB, 512 elements, 20,000 contour points and 200,000 output triangles. Solid extrusion is checked locally in the worker; disconnected filled islands may require a compatible mold mode. Projects store the resulting mesh in mm, not the original editable SVG. No branding onto existing components yet.

### SVG logo and outlined-text marking (experimental)

Import a closed connected master, confirm source units and reset all rotation angles to zero. In SVG logo / outlined text marking choose Raised logo or Engraved logo, width (5–200 mm), depth (0.5–5 mm) and XY center relative to the model's centered physical coordinates. Select a restricted filled SVG (including text converted to outlines). The worker checks complete solid backing beneath the entire filled footprint at the top plane, at least 0.5 mm backing beneath an engraving, connected topology, preserved unrelated geometry and round-trip solid volume. Preview and explicitly apply the candidate. Existing generated mold downloads remain unchanged until application; application invalidates them and retains the original mesh for Restore. Regenerate the mold from the edited master. Project files retain the resulting candidate mesh, not an editable SVG or live text object. Subsequent scale/rotation affect the entire marked model. Limits: 100,000 source and 200,000 output triangles; curve approximation and physical detail/strength remain unverified. Curved or side faces, freeform positioning and built-in text typesetting are not supported.

### Multi-cavity grid (experimental)

In rectangular silicone box mode, enable Multiple identical masters. Select 1–4 columns and rows, 2–16 copies total, with 2–50 mm bounding-box gap. The source must be a closed connected master; geometry is transformed once, copied into a centered grid and checked for actual Float32 separation, component count, material volume and tool overlap. The grid is limited to 400,000 triangles and 1500 mm XY span. Report includes total silicone and silicone per product; download master-layout.stl separately as a placement reference, not as the mold tool. Project/history retain grid settings. Shrinkage target dimensions refer to one master. This does not support mixed products, packing optimization, separate cavities or physical release validation. Secure every physical master and validate silicone bridges and pouring before production.

### Reusable fixed-size rectangular box

Enable fixed internal dimensions in Basic silicone casting box. Set width, length and height (10–1500 mm), wall and floor. Different compatible masters (including identical-master grids) generate byte-identical tool geometry for the same specification. The master and requested side, bottom and top clearances must fit; envelope-only and nonrectangular shapes are rejected. Silicone estimates use the required fill depth from the internal floor, not the full capacity of the box. The report lists gross capacity, required size, fill depth, headspace and a deterministic dimension specification. The specification identifies geometry dimensions, not a physical tool ID or durability certification. Reuse requires independent cleaning, sealing and release checks. No modular wall connections or interchangeable inserts are provided by this feature.

### Two-point 3D measurement

Confirm the source unit, then choose Measure distance in the inspection toolbar. Click two visible triangle surfaces to obtain assembly-coordinate points, Euclidean distance and signed X/Y/Z deltas in physical millimetres. Raycasting selects the nearest visible surface, including transparent tooling; hide obstructing parts first. Dragging to orbit does not select a point if the pointer ends more than four CSS pixels from its start. Markers and a line are inspection overlays only. Click a third point to start another measurement, or clear the measurement. Section view, exploded view, nonzero preview offsets and candidate comparison are excluded to avoid misleading dimensions; changing assembly visibility/geometry clears measurements. No automatic wall thickness, minimum clearance, snapping, section contours or dimensional certification. Measurements are session-only and never change exports.

### Mother mold support shell (experimental)

Import an existing cured silicone mold as a closed, connected mesh, upright with its intended casting opening at the top. Do not import the product master instead. Select Mother mold support shell, confirm source units and use zero shrinkage compensation. Set nominal XY fit allowance (0.25–3 mm, default 0.5), band spacing (1–15 mm, default 4), wall and floor (at least 2 mm). The conservative convex height-following envelope creates two rigid walls split at X=0 and a separate base. Closed STL, connected solids, containment, exported overlap and split material checks are required. No silicone volume estimate or new silicone negative is generated. Limits: 100,000 source triangles and the bounded Morph profile budget. Manual clamps and independent physical support, fit, access, release and strength checks are required; the envelope is not an exact concave offset or certified contact fit.

### Custom Mother Mold seam fixtures (experimental)

Enable custom seam bolt fixtures in Mother mold mode. Set 1–3 connections per vertical seam (2–6 total), nominal bolt diameter 2–8 mm, radial clearance 0.1–1 mm and ear thickness per half 4–12 mm. Matching integral ears extend from the two shell halves outside the protected silicone envelope. The algorithm checks actual attachment overlap, connected walls, original wall preservation, clear through-bores and straight washer access, including the reimported STL geometry. Unsupported dimensions fail instead of silently omitting connections. The report lists each bolt center, axis, nominal and hole diameters, grip length and washer access diameter. Supply suitable bolts, washers and nuts; no printed threads, base retention, strength, torque or preload certification. Physical clamping and release acceptance remain necessary.

### Two-part plaster mold planning (experimental)

Select Ceramic / plaster mold with a closed connected master (up to 100,000 triangles). Use at least 5 mm of side/bottom plaster stock, 2 mm top stock, printed wall and base, and zero silicone shrinkage. Optional uniform casting shrinkage is an estimate only. A vertical X=0 parting plane divides the plaster stock around the master and a cylindrical inlet centered on the seam; adjust inlet radius (2–20 mm) and Y position to reach the master. The printable tools are two external frame walls and a separate base. The two plaster-half STLs are references, not plastic printing tools. Prepare the parting bed, inlet pattern, registration keys, master support and seals separately for sequential pouring. Mixed plaster volume and mass use the user-entered density (0.5–3 g/ml); no water/plaster recipe is inferred. Rigid release, drainage, porosity, drying, firing shrinkage and strength require physical validation.

Mother Mold serialization checks compare individual halves instead of rejoining coincident seam faces. A 0.01 mm inward cavity guard distinguishes nominal boundary noise; actual silicone overlap and pairwise overlaps retain the 0.002 mm³ limit. Per-part differences and split volume errors are reported.

### Thin poured silicone skin (experimental)

Select Thin silicone skin for a closed flat-seated master up to 1,200 triangles. This workflow reuses the bounded faceted 3D dilation engine rather than claiming exact constant thickness. Nominal skin thickness 2–6 mm (default 3), inlet radius 0.5–3 mm (no greater than half nominal thickness), printed wall/base at least 2 mm, zero bottom gap. Generate two removable casting shell halves, a separate base and one silicone reference. The reference is not a printing tool. Reimported solids are checked for connected topology and pairwise overlap (0.01 mm³ limit). The pre-export kernel versus reimport volume difference is limited to 0.01% or 0.01 mm³, whichever is larger; the independent exported triangle-volume versus reimport check retains 0.0001% or 0.01 mm³. Per-part differences and limits are reported. The report compares total silicone including the inlet against a rectangular box with the same nominal margin; savings are not guaranteed. Faceted offsets can bridge narrow recesses or thicken corners. This is poured tooling, not a brush-on silicone application simulator; verify venting, tear strength, rigid tool removal, flexible skin release and separate cured-skin support physically.

### Physical section contours

With confirmed units, enable Section view, show exactly one visible master/tool/reference, disable separated or moved preview objects, and choose Calculate section contour. The axis plane intersects the actual stored triangle coordinates, drawing the intersection segments as an inspection-only overlay. Consistently oriented closed contours report signed net area (inner boundaries subtract), total perimeter (including inner boundaries), and loop count. Planes within 0.000001 mm of a mesh vertex or ambiguous/open contours withhold area; move the plane slightly. Limits: 200,000 triangles, 50,000 segments. The computation runs only on explicit request; changing the plane, geometry or visibility clears the result. It is not a self-intersection/solid certification, minimum wall-thickness analysis or a mesh edit. No STL or project data changes.

### Directional material thickness screening

With confirmed units, show exactly one closed model/tool/reference, disable section/separated/moved/candidate views, select X/Y/Z, a thin threshold of 0.1–50 mm and a 16/32/64 square sampling grid. The worker validates the mesh and pairs oriented crossings on each sampled ray to measure material chords, excluding voids and ambiguous rays. Reports sampled min/median/max, thin intervals, valid/empty/ambiguous ray counts, and draws up to 5,000 thin intervals in red. Limits: 200,000 triangles, 8 million work steps. These are directional material chords, not nearest-surface distances, a certified minimum wall thickness, or a coverage guarantee. Changing the view, target or settings clears the result; exports remain unchanged.

Skin Mold strict export now retries bounded kernel simplification (up to 0.005 mm) and collinear refacing before STL acceptance. Independent triangle-volume, original-solid symmetric difference, connectivity and overlap checks remain required. The earlier approximately 54 mm³ reimport discrepancy is not accepted by relaxing limits; successful CI verification of the new approach is still required.

### Assembly fit and clearance inspection

After generation, open Part fit and clearance, choose two distinct components (master, tool or reference) and a threshold from 0 to 50 mm. The worker validates closed meshes (up to 200,000 triangles each), computes solid intersection volume with a 0.002 mm³ reporting tolerance, and calculates a conservative AABB lower bound plus a sampled nearest-surface upper bound using up to 1,024 faces in each direction (four sample points per face). Positive overlap is reported separately from surface distance. AABB separation can establish geometric clearance; sampled near points can establish a threshold violation; otherwise clearance is unresolved. The surface distance is not a certified exact minimum, and fit/strength/release remain unverified. Only assembly coordinates are used; preview movement, separation, section and candidate views disable the tool. No export changes.

Skin strict export additionally constructs each half from separately intersected stock and cavity, then validates actual STL solids against the complete outer envelope with pairwise intersection, containment and volume conservation. This is a new correction attempt; CI confirmation is required.
