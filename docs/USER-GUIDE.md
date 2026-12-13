# MoldStudio web user guide

## Import and prepare a master
Open https://moldstudio.vitagratia.com/, select or drop an STL, and confirm its source unit. STL does not store units: a raw width of 7.5 may mean 75 mm if the source uses centimetres. Use orientation and scale controls to verify physical dimensions. Files stay in the browser.

Inspect the topology report. Limited repair can weld nearby vertices and correct duplicate, degenerate and inconsistently oriented faces. It cannot reconstruct arbitrary missing geometry. Restore the original if details change. A visually complete surface is not necessarily a valid closed solid.

## Create a mold
- Silicone casting box: a printable container around a physical master. Rectangular, round and convex outline shapes are supported. An open STL can use box-only mode, without a silicone estimate.
- Open-face negative: experimental direct negative geometry. Separate interior components may be cores or trapped pockets; they do not have automatic supports.
- Two-part negative: experimental rigid halves with alignment pins, pour channel and optional manually or automatically placed vents. Requires a valid closed master. Check release, tolerances and channel placement.

Set dimensions in millimetres. Generate the mold and inspect it with orbit, pan, zoom, view presets, part selection and X/Y/Z section clipping. Clipping is visual only, with no modification to exported meshes.

## Export and verify
Download individual binary STL parts and the JSON report. Reimport the parts into a slicer, check dimensions and inspect all surfaces. Validate fit, print sealing, silicone compatibility, release and actual material consumption with physical samples. Experimental shapes are not production-approved tools. No hot-material, candle-burning or food-contact suitability is implied.

## Save and resume a project
Use Save project to download a `.moldstudio` file containing the original source coordinates, optional repair candidate, source units and all mold settings. Open project restores those inputs, checks topology again and lets you regenerate the mold. The project does not store generated mold meshes or camera state. It contains the source geometry, so share it only if you have permission to share the model. Invalid files are rejected before replacing the current scene.

## Supported vessel core (experimental)
Orient a closed single-cavity vessel upright with the mouth at the top. Select Supported vessel core or try the hollow vessel sample. Side margin controls the rectangular stock; bridge thickness and gap control the raised crossbar; pin radius also controls the centered stem. The core/bridge and outer negative are two separate STL files in assembly coordinates. Uncheck Separate parts and use section view to check seating, wall clearance and pouring access. Geometry is a direct negative prototype, not a two-stage silicone mold system. Verify physical release, fit, strength and material compatibility before use.

## Locate STL defects
Select Show mesh defects in Mesh health & repair. Red lines mark open edges, orange marks non-manifold edges, purple marks inconsistent winding. The overlay displays up to 50,000 edges per category while reporting full counts. Lines remain visible through the model to aid diagnosis and follow the section plane. This is diagnostic only; it does not fill holes or fix topology. Hide the overlay or import a new model to clear it.

## Source unit confirmation
An imported STL is unconfirmed until you select its source unit. The raw preview assumes millimetres for visualization only. The physical-size panel beside Generate mold displays the converted dimensions. For a 7.5 × 7.5 × 7 source intended as centimetres, choose cm to get 75 × 75 × 70 mm. With default 10 mm side clearance, 3 mm wall and floor, and 10 mm top gap, the rectangular box is 101 × 101 × 83 mm. On supported secure origins, confirmed units are remembered in local browser storage keyed by a SHA-256 fingerprint of the exact file; no STL contents or filename are stored for that preference. Different content requires a new confirmation. Built-in samples and saved projects have explicit units already.

## Experimental 3D-adapted silicone tooling
Try adapted tooling sample, or import a closed flat-based master (up to 1,200 triangles). Orient the flat interface on the base, choose silicone margin, printed wall, base and inlet radius (at most half the margin). The model-following shell is split at X=0, with a separate flat base. The two shell STL files and base are printable tooling; silicone-reference.stl is only a preview of silicone, not a tooling part. Select it from Mold part to inspect it. The comparison uses a rectangular body with equal nominal side/top margin, excluding inlet in both body estimates. The faceted 3D offset is conservative but not an exact constant-distance surface; the report gives the kernel reach bound. No integrated fasteners, seals, vents or release analysis yet. Clamp and seal manually; inspect and physically validate before casting.

## Dense/open STL silhouette tooling
Choose Silhouette split tooling for complex or open source meshes. It uses the complete projected XY footprint and a conservative grid (requested 0.25–5 mm, automatically coarsened when necessary), not a 3D distance field. The model stays unchanged. Export left/right vertical walls and a separate base. Optional bolt ears use nominal bolt radius plus radial clearance; only generated if attachment and cavity checks pass. Gross capacity is the empty cavity, not net silicone. Invalid/open masters never receive a net estimate or silicone reference. Secure the master, clamp and seal the seam and base, and validate physical fit, leakage and release. A separate flexible silicone parting strategy may be required for complex shapes.

## Upright vessel silicone filler tooling (experimental)
Select Vessel silicone filler tooling or the silicone filler sample. Orient mouth upward. Set bottom gap (at least 2 mm) and side margin; physically secure the raised master using separate supports. Select desired inner silicone gap and leave radius/depth at 0 for automatic sizing, or enter smaller safe values. The center X/Y are in centered model coordinates. A registered raised bridge holds the filler; the two shell halves and base must be clamped/sealed. Fill inside and outside separately only up to the rim. Remove filler upward after curing; inspect the inner silicone recess. The references, when available, are not printable tools. Open meshes are checked against observed triangles only, so visually and physically inspect clearance; no net estimate. The separate silicone parts require a validated final casting alignment fixture, not yet generated by this mode.

## Workflow checks and vessel base assembly
The workflow panel explains when an open or dense master is incompatible with a selected mode. Select an alternative explicitly; silhouette is a general open-top XY tool, vessel filler is for upright hollow vessels, and direct negatives still require a closed master. In vessel mode enable Four external base bolts and/or Base gasket groove. Select nominal bolt diameter and radial clearance. The report lists bore diameters and grip lengths. Use separate bolts/washers/nuts and suitable gasket material; seal the wall seam independently. Check screw access, stiffness, torque and leakage physically. These options do not secure the raised master or solve final casting alignment.

## Small-hole patch candidate
After confirming units, enable Patch small convex holes and choose a maximum diameter from 0.05–2 mm. Try mesh repair starts from the original, performs conservative cleanup, then adds faces only across isolated consistently directed, convex near-planar loops of at most 64 vertices. Ambiguous, large and branching openings remain. The original is retained; inspect detail and the topology report, and restore if necessary. Kernel acceptance is not a global self-intersection or physical casting guarantee.

## Vessel seam assembly
Enable Four transverse seam bolts and Two vertical seam gasket grooves in vessel mode. Both shell halves receive matching X-axis through-bores in external flanges, two heights at each seam end. The left mating face receives two shallow vertical grooves. Use the existing nominal bolt diameter and radial clearance controls. The base footprint accommodates the flanges; incompatible base/seam mounting layouts are rejected. Supply appropriate bolts, washers, nuts and compatible gasket. Inspect the grooves at the base junction; seal and test for leaks before casting. These options do not secure the master, provide a final casting fixture, or establish strength or pressure limits.

## Morph open-top tooling and movement
Choose Morph open-top tooling to approximate a model-following body with height-varying convex lofts. Set nominal XY clearance, wall, base and slice spacing (1–15 mm; automatically coarsened to at most 40 bands). It is not a concave exact surface offset; inspect thin regions, seams and release. Separate shell halves and shaped base must be secured and sealed manually. Open STL gives gross capacity only. Enable Move preview objects, select a visible master/part, drag the axis handles or enter XYZ offsets in mm. Reset all restores the assembly/exploded baseline; STL exports and project settings are unchanged. Physical design-position editing is a separate future feature.

## Quick guide and complete assembly package
Use Import, Size, Build and Review in the quick guide. Choose the actual source unit beside the model, then select a purpose card; expert controls remain below. Figurine uses height-following morph, jar uses vessel filler, wide irregular object uses silhouette tooling, and direct negative is an independent rigid workflow. No automatic guarantee of suitability. Review warnings and download the assembly ZIP. Print-parts contains tooling; reference-only contains silicone previews that should not be printed as tooling. The manifest lists roles and units, while the report records settings and warnings. Review in your slicer and validate physical assembly. Editing a geometry setting invalidates the package until regeneration.

## Morph removable sliding clips
Enable Add removable sliding clips in Morph mode. Start with 0.3 mm clearance and 28 mm target spacing. Short split T rails and separate channel clips are generated at matching heights. Slide each clip down from above along Z until its bottom stop; remove upward. Optionally enable Add removable clip keeper pins (quick release). This uses taller rails and separate square pins: insert from +X along the horizontal cross-bore after seating the clip. Pull the pin out toward +X before lifting the clip. Nominal square shaft 1.5 mm, bore 2 mm. The pin geometrically blocks clip lift, but printed retention, strength and fit require testing. Inspect clearance and sweep; failure means change orientation/spacing or disable clips. Print the individual clip STLs and tools from the assembly ZIP. This is a geometric fit prototype, not a spring clamp; choose material and physically test actual printed fit, retention, shell seam sealing, and repeated use. The base still needs independent securing and sealing.

## Detailed Morph surface
In Morph mode choose Smooth for existing convex lofts or Detailed for concave stepped layers. Detailed uses 1–15 mm requested height spacing and 0.25–5 mm requested grid (coarsened within budgets, actual values reported). Each slab contains its projected observed triangles and retains accessible indentations where margin allows. Adjacent slabs must overlap and each cavity must be connected. Open meshes are not repaired or interpreted as solids; only gross capacity is reported. Optional clips use the same geometric insertion validation. The visible steps are intentional. Inspect wall transitions, support, physical release, fit and sealing. If generation rejects the geometry, adjust orientation/spacing/margin or explicitly select Smooth; no silent fallback.

## Rounded Morph
Choose Rounded in Morph surface. The rounded field expands the detailed stepped cavity to avoid losing observed surface coverage; it may consume more silicone than Detailed. Detail grid must be at most half the wall thickness (start with 1 mm and 3 mm wall). Bounded computation and containment checks can reject the model; explicitly choose Detailed or Smooth if needed. Inspect rounded transitions and base, clip fit, and physical release. Open STL still reports gross cavity only. No source geometry is altered.

## Multipart silicone stage planning
In Morph, open Multipart silicone and choose 2–4 regions, X or Y axis or Custom vertical angle, and shared plane shift. Custom angle is the horizontal normal direction measured from +X toward +Y (0 to less than 180 degrees). Each active plane has an additional independent shift from -30 to +30 percentage points of projected master width; zero preserves equal spacing plus shared shift. For example, on an 80 mm wide master a +5 offset moves only that plane by 4 mm. The panel displays actual assembly coordinates in mm and colored design guides, not exported meshes. Crossing, insufficient spacing and edge clearance are rejected; change the offsets or use fewer regions. Planes are vertical. Each active plane can additionally rotate by -15 to +15 degrees relative to the common angle. Zero preserves legacy parallel behavior. The full mold width must have ordered, nonintersecting planes and sufficient divider clearance; preview checks are conservative and generation rechecks the actual cavity. Each temporary divider and its keys use that plane's own normal. Arbitrary tilt and intersecting seams are not supported. Enable Move parting plane in 3D, select an active plane and drag the red local X arrow along its normal. Release at a valid position to update the numeric offset (rounded to 0.01 percentage point) and clear stale mold exports; regenerate. Release at an invalid position to cancel and keep the previous design. The arrow is mutually exclusive with Move preview objects. Plane spacing validation does not certify the resulting mold; generation still performs its full geometry checks. Only a closed kernel-validated master is accepted. Temporary divider tools are nominal-fitting slabs on the unpoured side; fixture and seal them manually. Review the report stages: pour current region, cure, remove its divider, use compatible release on cured silicone, then pour next. Final silicone region STLs are reference-only and intentionally occupy space used by temporary dividers at earlier stages. Inspect removal access; nominal fit does not ensure printed fit, sealing or release. Optional registration keys are available; no automatic demolding guarantee. Select All silicone regions and Separate parts to inspect them. Change a plane setting to invalidate previous exports.

## Registration keys and pour-stage preview
Enable Add tapered silicone registration keys in Multipart silicone. Start with two keys per interface, radius 2 mm, depth 0.8 mm and divider thickness 1.5 mm. If automatic placement fails, increase silicone margin/top gap, reduce key size or number, or disable keys. The divider recess creates the preceding silicone region's taper; subsequent pouring forms the matching female shape. Confirm removal access and use a compatible release between stages; no physical fit or tear-strength validation. Select Pour stage in Mold part to inspect the earlier/current target silicone volumes and active divider with the rigid tools. This is a geometric preview, not a simulation of liquid filling. Select All silicone regions and Separate parts to inspect the finished reference pieces.

## Morph base mounting
Open Base mounting in Morph mode and enable four external base bolts. Start with a 4 mm nominal bolt and 0.25 mm radial clearance. The two shell halves and shaped base receive matching holes; the report records bolt grip length (ear plus base), not the total hardware length. Add suitable washers, nut and thread allowance. If placement fails, reduce bolt size, change orientation or disable mounts. Inspect actual tool access and printed fit, use suitable external hardware, and seal the base and split seam separately. No leak, torque, strength or physical fit guarantee. The feature is bolted mounting, not a quick-release lock.

## Extended mesh repair
After confirming source units, optionally enable Stitch matching T-junction seams with a 0.001 mm deviation limit. It splits a long edge only if a matching oppositely directed boundary chain is found; does not move existing vertices. Also patch simple concave loops is an opt-in extension of Patch small convex holes, which must be enabled too. The repair sequence starts from the original: weld/cleanup, seam stitching, then optional hole patching. Review the counts and compare detail; do not assume open or non-manifold sources will become solids. Restore original remains available. Solid-only operations require kernel acceptance.

## Defect regions and repair assistant
Show mesh defects, choose a connected region and Focus selected region to inspect it. Fit returns to the complete model. Region grouping follows shared defect vertices, not proximity. Confirm source units before Find repair candidate. The assistant compares four limited profiles, including seam-first without vertex welding and reports each result; it never replaces the current mesh until Apply suggested candidate is selected. If no eligible improvement is found, use manual repair or repair the source CAD. Review thin surfaces and logos after applying, and Restore original if needed. No voxel reconstruction is included.

## Experimental voxel reconstruction
Use conservative repair first. In Voxel reconstruction choose voxel size (start 1 mm) and 0–2 closing steps, then Build voxel candidate. The original/current mesh is not changed. Toggle candidate preview to compare the recentered surfaces; bounds drift is separately reported in physical millimetres. Apply only after inspecting cavities, logos and thin surfaces. Restore original remains available. Failed reconstruction is rejected; adjust grid or use source CAD. The reported bidirectional raster coverage is not an exact geometric distance, and a valid closed solid may still differ from the intended product.

## Optimize a closed solid
Inside Voxel reconstruction, use Build optimized candidate after a closed model is loaded or a repaired candidate applied. Start at 0.05 mm, review triangle reduction, symmetric volume difference, bounds drift and sampled surface deviation, then toggle preview and apply if acceptable. The sampled maximum in both directions must be at most twice the selected tolerance (plus numerical allowance); a 0.05 mm tolerance allows 0.10 mm measured deviation. The preview shows the maximum, larger directional P95 and sample count; the JSON report includes both directions and RMS. Up to 2,048 selected triangles per direction contribute vertices and centroid; this is not exhaustive or area-weighted. A rejected or over-budget candidate is not applied. Inspect fine logos, edges and thin walls even if all measurements pass. No automatic application or certified local detail guarantee. Detailed/Rounded Morph have a 300,000-triangle input limit; Smooth Morph allows 400,000 with its existing work budget. Meeting these limits alone does not ensure success. Restore original reverts to imported geometry.

For a single-pour Morph where the optional silicone reference is not needed, uncheck Export single-pour silicone reference STL. This creates only rigid tools and reports net capacity if the unchanged master is validated and contained. No silicone geometry is exported. Multipart ignores this option and requires full region validation.


### Morph continuous base gasket

Open Base mounting & sealing, enable Add continuous base gasket groove, and start with 1 mm width and 0.6 mm depth. Use a sufficiently thick wall and base (e.g. 3 mm each). The groove follows the actual cavity footprint. If generation rejects the geometry, increase wall or floor thickness, reduce groove dimensions, or disable the groove. The generator does not include seal material. Fit a compatible compressible seal separately, seal vertical seams and junctions, and perform a leak test before pouring silicone. Groove geometry does not establish compression, preload or leak resistance.


### Morph vertical seam gaskets

Enable the continuous base gasket first, then Add two contour-following seam gasket grooves. The same width and depth apply to two channels along the negative-X wall's mating face. The report lists each channel's overlap with the base gasket mouth. Geometry that lacks sufficient mating material, continuous channels or base-mouth overlap is rejected. Increase wall thickness or reduce groove dimensions if necessary. Fit external seal material at both junctions; the grooves do not establish physical sealing or leak resistance. Test before casting.


### Automatic air vents in two-part direct negatives

Select Two-part negative, enable Automatically place high-point air vents, set count and radius (start 2 and 0.8 mm), and generate. Automatic vents replace the manual vent setting, while the pour gate remains manual. The report shows the number actually placed and their coordinates. Review the upper negative STL, channel access and any missed high points; change orientation or switch to manual placement if needed. The heuristic samples upward-visible high points, not fluid flow or trapped pockets. It does not create vents in open-top silicone tooling or the final flexible mold. Verify casting physically.


### Demolding direction screening

With a confirmed-unit closed master, open Mesh health & repair > Demolding direction screening. Choose a pull direction (+/- X, Y, Z) and low-draft threshold (default 3°), then Analyze pull direction. Red triangles mark sampled forward-facing centroids obstructed by another surface in that direction. Back-facing and low-draft surface-area percentages are independent and may overlap; they do not represent a failure probability. Compare directions and inspect the result; changing analysis settings clears the overlay without changing the mold. A zero blocked-sample result is not proof of release. Mold split assignment, fixtures, motion, friction and flexible silicone deformation remain outside this screening. Optimize a copy if the work budget is exceeded.


### Printer build volume

Open Printer build volume, enable Create separate print-bed package, enter your printer XYZ build limits and safety margin, then generate. The default 220 × 220 × 250 mm with 2 mm margin is an example, not your printer profile. The original assembly downloads remain unchanged. The separate ZIP contains only printable tooling and a cut tree with plane coordinates. Oversized basic boxes and plain single-pour Morph shells/bases without hardware or seals may be cut; other oversized tools are reported unavailable. Place each piece in the slicer, design external fixtures, and seal the flat joints before pouring. Do not print both original and split sets. Optional Add two loose alignment dowels per cut creates two separate pins and paired blind sockets at each cut between adjacent final pieces, including multiple and multi-axis cuts. Start with 0.7 mm pin radius, 2 mm socket depth and 0.2 mm radial clearance; increase wall/base thickness or disable connectors if guarded placement fails. The alternative package is unavailable if any cut cannot be connected safely, if the final joint graph is disconnected, or if the 64-piece limit including dowels is exceeded. Align with the loose pins, then clamp and seal separately. Rotation, packing, hardware-aware cutting and physical fit are not included.


### Undo and redo design settings

After importing a model, use Undo and Redo above Generate mold to restore up to 50 valid design states. Unit, mode, physical dimensions, rotation and configurable mold features are included. Changing a numeric field records one state when committed, and a valid parting-plane drag records one state on release. Undo can discard an invalid field value. After undo/redo, generate again before exporting. A new edit after undo clears redo. Keyboard shortcuts work outside input controls: Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z or Ctrl/Cmd+Y. History is session-only and resets when importing/opening a project or replacing the mesh. It does not undo mesh repairs, camera movement, preview offsets or downloaded files.


### Language / Dil

Choose English or Türkçe in the header. The language changes immediately without altering your current model, settings or outputs, and the choice is remembered in this browser. Common controls, guidance, report headings and status messages are translated. Detailed technical errors and geometry warnings may remain English. STL filenames, reports, project format and package instructions are unchanged. / Üst menüden English veya Türkçe seçin. Model, ayarlar ve çıktılar değişmez. Dil tercihi tarayıcıda hatırlanır; ayrıntılı teknik hatalar ve geometri uyarıları İngilizce kalabilir.


### Workspace navigation and focus view

Use Import, Build, Generate and Review at the top of the design sidebar to jump to the corresponding controls. Focus view hides the design sidebar to give the 3D viewport more width; Show design settings restores it without losing any model or settings. The Review output button jumps to the report. Tall desktop layouts scroll settings and results separately; mobile layouts stack preview and settings. Existing inspection controls and exports remain unchanged.


### OBJ import

Select an STL or OBJ file. OBJ is imported as geometry only; no textures or external materials are fetched. Export XYZ vertices and triangulate concave or nonplanar polygons in the source application. Confirm the actual source unit, then proceed as with STL. Output remains STL and assembly ZIP.


### Tray / soap / flat decoration

Choose Tray / soap / flat decoration, orient the flat back on Z=0, confirm units, set side margin, wall, floor, top cover and projection cell size. Bottom gap is fixed to zero. Generation rejects open masters, insufficient flat contact, disconnected solids or invalid intersections. Print tray-box.stl only; tray-silicone-reference.stl describes the intended cured silicone. Secure and seal the master before pouring; check silicone underflow and release physically. The tool has an integral floor, not removable walls. For tall, complex or poorly seated masters, choose another workflow.


### Material shrinkage compensation

Open Material shrinkage compensation and enter measured linear percentages for silicone and final casting material. For a 100 mm target, 1% silicone shrinkage and 2% final casting shrinkage give 100/(0.99×0.98) = 103.0715 mm. Direct printed negatives must use zero silicone shrinkage. Do not enter volumetric shrinkage. The original source, units and scale stay independent; physical tooling thickness and clearances are not multiplied. Generate, compare the target and compensated dimensions in the report and download compensated-model.stl separately if preparing the physical master. For direct negatives this is a design reference, not a required extra mold tool. The assembly ZIP still contains the original set of generated tooling/reference files; the compensated master is a separate download. Verify actual material behavior on a test coupon before production.


### Shape-adapted vessel filler

Choose Vessel and enable Shape-adapted stepped filler. The vessel must be a closed connected upright solid, with a flat rim, accessible central cavity and automatic radius. Set inner silicone gap, depth (0 = automatic), center and band spacing. The algorithm nests lower contours inside upper contours and tests expanded clearance guards against the master. If it rejects the shape, change orientation, depth or gap, or explicitly select cylindrical mode. The report lists the actual bands and guard clearance, and the central probe diameter is not the filler outer diameter. Print the registered filler bridge with the other tools. This feature does not guarantee silicone release, master support or final casting alignment.


### Integral master support posts

In Vessel mode, enable Add four integral master support posts for a closed flat-bottom vessel. Set the post radius and the desired bottom silicone gap. If four guarded symmetric contact points cannot be placed, reduce the radius or use separate supports. The posts are part of vessel-base.stl and reduce the silicone volume. They leave four openings in the outer silicone. Use an independently verified anti-lift fixture during silicone pouring and plan the sealing of the openings before final casting. The posts do not hold the master against buoyancy.


### Tapered pour funnel

Choose Two-part negative, then Tapered funnel in Pour inlet shape. Enter the throat radius in Pour radius, and set the outlet radius and funnel depth. Increase top cover if needed; the funnel must not reach the model or overlap a vent or registration pin. Generate and check the report. Straight channel remains the default. This option is not a casting flow simulation.


### Edit the base and confirm the design

Choose Profile, Adapted, Vessel or Morph, then open Component editing and enable the external base mounting tab. Select the side, dimensions and Y position. Generate the mold; the added tab is real STL geometry, not an inspection offset. Use Inspect edited base to isolate it and Confirm edited design to enable downloads. Invalid attachment or overlap fails generation. Any subsequent design change clears the reviewed output. The original model and other assembly parts are not modified; fastener strength and printability still need physical testing.


### SVG import

Open SVG import dimensions before selecting the SVG. Enter the desired width and thickness; the shape is extruded into a millimetre mesh and the height follows the drawing's actual bounds. Use simple filled closed paths or supported primitives, flatten transforms and styles and convert text, strokes and arcs to cubic outlines in your vector editor. SVG curves are approximated; check small details and dimensions. Multiple filled islands may be unsuitable for workflows requiring one connected master. Import creates a new mesh; changing import dimensions does not alter an already imported model, so reimport the original SVG if necessary. The saved project contains the resulting triangle mesh.


### Logo and outlined text marking

Confirm the unit and reset rotation angles to zero. Open SVG logo / outlined text marking in Mesh health & repair. Select raised or engraved marking, width, depth and center offsets. Choose an SVG containing filled outlines; text must already be converted to paths. The selected footprint must sit on a flat top with sufficient solid backing. Preview the candidate, then Apply marked model to replace the working mesh. Generate again to obtain the updated mold. Restore original STL returns to the unmarked original source mesh; it also discards other mesh edits. Save project retains the applied mesh, not the logo vector or marking settings. For side or curved surfaces, use an external CAD editor for now.


### Multi-cavity grid

Choose Basic silicone casting box and Rectangular, confirm units, then enable Multiple identical masters. Set rows, columns and bounding-box gap. Generate to see the complete layout and total/per-product silicone estimate. The master-layout.stl download is a reference for positioning all physical masters; print the mold-box.stl as tooling. Grid geometry is generated from the single source and does not replace it. Changing settings clears the generated grid and exports. Secure each master and validate silicone thickness, release and physical pouring.


### Reuse a rectangular casting box

Choose Basic silicone casting box and Rectangular, enable Use fixed internal dimensions, and enter the actual internal width, length and height. Keep wall and floor settings unchanged to reproduce the same box. Generate with each new master or grid: if the master and required margins fit, the same tool geometry is produced. Check the box specification and measure the physical box before reusing it. Pour only to the fill depth measured from the inside floor; gross capacity includes unfilled headspace. Reuse is not physically certified; inspect the tool, seal and secure the masters.


### Measure in 3D

Confirm units, show the model or mold part to measure, and turn off Section view and Separate parts. Reset preview offsets and exit candidate preview. Select Measure distance, click point A and point B on visible surfaces, then read the distance, signed axis differences and point coordinates in mm. Hide obstructing tooling even in X-ray view: the closest visible surface is picked. A third click starts a fresh measurement. Clear measurement removes markers, and selecting Measure distance again exits the tool. Measurements are not saved or exported and are cleared when the assembly changes. This is a point-to-point measurement, not an automatic thickness or closest-distance calculation.


### Mother mold support shell

Load the existing cured silicone mold geometry (not the product master), orient its intended casting opening upward, confirm units and set both shrinkage rates to zero. Select Existing silicone mold support, set the fit allowance, band spacing, wall and base thickness, and generate. Print mother-shell-left.stl, mother-shell-right.stl and mother-base.stl. The reference silicone is not a printing tool. The shell follows a conservative convex height envelope and may leave extra gaps on concave areas. Use external clamps, check actual contact and bottom support, ensure unobstructed access and verify physical release before pouring. The software does not certify deformation resistance or strength.


### Custom seam fixtures for Mother Mold

Enable Add custom seam bolt fixtures. Choose the number per seam, nominal bolt diameter, radial fit and thickness per ear. Generate and review both shell halves and the hardware dimensions in the report. The hole diameter equals nominal diameter plus twice radial clearance; grip length equals twice ear thickness, before washers and nuts. The geometry rejects blocked access and unsuitable dimensions. Print the two modified shells and separate base; obtain compatible external hardware and independently validate the fastening strength and preload. The ears hold the wall halves together, not the master or base. No physical load rating is supplied.


### Ceramic / plaster mold planning

Load a closed product master and select Ceramic / plaster mold. Set side/bottom stock, top stock, frame wall and base, inlet radius and Y center, and your measured mixed plaster density. Generate and inspect both plaster references using All plaster references. Print the two frame walls and base only. The plaster halves describe intended geometry, not printable slip-casting molds. Prepare a parting bed, inlet former, registration keys, supports, release and seals separately for sequential pours with appropriate porous casting plaster. The mass report is based on mixed slurry density and is not a recipe. Confirm rigid extraction, actual shrinkage, drainage and firing behavior before production.


### Thin silicone skin

Choose Thin silicone skin for a flat-based closed master. The current 3D offset engine is limited to 1,200 triangles; use validated simplification of a copy if needed. Set nominal skin thickness, inlet radius (at most half thickness), wall and base thickness. Generate and inspect the two shell halves, base and skin silicone reference. Print only the three tools and seal/clamp around the physical master. The report compares silicone including the inlet with a rectangular box using the same nominal margin; it does not promise material savings or uniform wall thickness. Verify filling, trapped air, release and tear resistance; use a separately validated support for the cured flexible skin during casting.


### Calculate section contours

Confirm units, enable Section view, hide all but the part you want to inspect, and reset preview offsets. Choose an axis and plane position, then Calculate section contour. The pink overlay shows the intersected triangle edges; closed oriented loops report net section area, total perimeter including holes, and loop count. If the plane passes through a mesh vertex or the contour is open/inconsistent, the area is withheld; move the plane slightly or check mesh health. Changing the view plane or visible geometry clears the result. This is inspection only; it neither cuts the STL nor certifies wall thickness or physical fit.


### Screen material thickness

Confirm units and show only one closed model or generated part. Disable section, separated parts, preview movement and candidate comparison. Choose a thickness axis, thin threshold in mm and sampling resolution, then Screen material thickness. The report lists sampled minimum, median and maximum material chords; red segments show intervals below the threshold. Compare axes and increase sampling density where needed. Empty and ambiguous rays are counted separately. The tool does not guarantee that all thin regions are detected, nor does it calculate the shortest local thickness. Changes invalidate the overlay; no STL is modified.


### Inspect part fit and clearance

Generate a mold, open Part fit and clearance, choose two different components and set a clearance threshold. The report displays solid intersection volume and a lower/upper bound on the minimum surface distance. A lower bound at least the threshold establishes separation; a sampled upper bound below it shows a near point; other cases are unresolved. Positive solid overlap is reported independently. Turn off section, separate parts and preview movement before analysis. This tool does not guarantee physical fit, extractability, or complete minimum-clearance detection and does not change downloads.

### Morph removable base alignment

In Base mounting & sealing, enable Add four removable base alignment dowels. Two pins per half seat in paired blind sockets in the base and shell. Start with 0.6 mm pin radius, 1.5 mm socket depth and 0.15 mm radial clearance; at least 0.5 mm backing is required. Increase wall or base thickness if safe placement fails. Print the four loose pins separately, insert them in the base, and seat the shell halves before applying separate clamps/bolts and seals. Inspect actual fit and assembly access. The pins align the parts, but do not lock the shell, exert clamping pressure or certify leakage. Existing hardware and cavity intersections are rejected; automatic cutting of oversized registered shells is disabled.

### Morph removable horizontal base locks

Enable Add removable horizontal base locks in Base mounting & sealing. Two external fork-and-lug joints connect the removable base to the two shell halves using separately printed horizontal headed pins. Seat shells first, insert pins from +Y, and remove pins before lifting the shells. Start with 1.5 mm radius and 0.25 mm radial clearance. Geometry checks verify the pin travel and nominal vertical lift blocking, not physical clamping strength, preload, lateral restraint or leakage. Supply separate sealing and clamping as needed. Failed placements are rejected.

### Angled and multiple pour inlets, spread vent planning

In Two-part negative, select Angled channel to move the roof exit relative to the cavity contact X/Y. Keep offset length within 75% of the top cover; the round throat is tilted, and side/split interference or channel intersections are rejected. Optionally add a second independent straight inlet, with its own X/Y and radius. Automatic vents can prioritize height or spread across sampled peaks, at 17–65 grid samples per axis. The nearby-high-point count is only a proximity screen, not proof of air evacuation. All channels remain subject to solid contact and exported STL obstruction checks. These are direct-negative features, not flexible silicone vent tooling or fluid simulation.

### Simple workspace (default)

Import a model, confirm its source unit, select a mold type, set its basic dimensions and choose Generate mold. Inspect the preview and download individual STLs or the assembly package. Show advanced settings reveals existing repair, expert geometry, purpose cards, assembly options and inspection tools without resetting the model, settings or exports. Hidden expert values still apply. The session remembers the selected view; new sessions start simple. On narrow screens the input panel precedes the preview. Advanced features retain their documented limitations.
