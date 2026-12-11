# MoldStudio web user guide

## Import and prepare a master
Open https://moldstudio.vitagratia.com/, select or drop an STL, and confirm its source unit. STL does not store units: a raw width of 7.5 may mean 75 mm if the source uses centimetres. Use orientation and scale controls to verify physical dimensions. Files stay in the browser.

Inspect the topology report. Limited repair can weld nearby vertices and correct duplicate, degenerate and inconsistently oriented faces. It cannot reconstruct arbitrary missing geometry. Restore the original if details change. A visually complete surface is not necessarily a valid closed solid.

## Create a mold
- Silicone casting box: a printable container around a physical master. Rectangular, round and convex outline shapes are supported. An open STL can use box-only mode, without a silicone estimate.
- Open-face negative: experimental direct negative geometry. Separate interior components may be cores or trapped pockets; they do not have automatic supports.
- Two-part negative: experimental rigid halves with alignment pins, pour channel and optional manually placed vent. Requires a valid closed master. Check release, tolerances and channel placement.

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
Enable Add removable sliding clips in Morph mode. Start with 0.3 mm clearance and 28 mm target spacing. Short split T rails and separate channel clips are generated at matching heights. Slide each clip down from above along Z until its bottom stop; remove upward. Inspect clearance and sweep; failure means change orientation/spacing or disable clips. Print the individual clip STLs and tools from the assembly ZIP. This is a geometric fit prototype, not a spring clamp; choose material and physically test actual printed fit, retention, shell seam sealing, and repeated use. The base still needs independent securing and sealing.
