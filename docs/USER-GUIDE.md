# MoldStudio user guide

## 1. STL import and mesh quality

Browse for an ASCII or binary STL. The viewport draws filled triangles using a per-pixel depth buffer; all faces are considered. Rendering resolution may decrease during navigation, but the model itself is not simplified. Closed solid validation is independent of preview quality.

The inspection report includes triangle count, bounding dimensions, boundary edges, non-manifold edges, duplicate/degenerate faces and connected components. Multiple components are not necessarily an error, but open or inconsistently oriented shells do not reliably represent a casting volume. Self-intersections are not comprehensively detected.

**Mesh components** lists edge-connected groups, ordered by triangle count, and lets you preview a selection or export it to a new STL. Non-manifold edges can fragment groups; do not assume each group is a real separate object. No components are discarded automatically.

Repair supports an optional grid weld (0 disables it). Nearby vertices in the same grid cell are merged; nearby vertices in different cells can remain separate. The operation can alter thin walls or details and is explicitly opt-in. The report records merged vertices and maximum displacement.

Repair creates a separate `repaired-master.stl` and a JSON before/after report. Duplicate and degenerate faces are removed, normals are corrected, and small holes can optionally be filled. Major holes and complex non-manifold topology may remain unrepairable. In that case, re-export a watertight solid from the original CAD or use a dedicated mesh repair tool. Do not overwrite or discard the original.

## 2. Mold boxes

Round, rectangular and convex-outline boxes support silicone clearance, wall and floor thickness, top/bottom space, rotation, scaling and arrays of identical masters. Convex outline is a conservative planar convex hull, not a fully conformal concave offset. A bottom gap above zero requires a physical master support.

Outputs: `mold-box.stl`, `master-positioned.stl`, `report.json`, `preview.scad`. The positioned master is not joined to the box. In envelope-only mode, the master is named `master-reference-unvalidated.stl`, and the report omits silicone volume and mass. Empty or planar meshes cannot create a valid 3D envelope.

Silicone estimates assume the accessible internal cavity is filled, minus the master volume. Inaccessible cavities, supports, leakage and material shrinkage are not accounted for. Use the material manufacturer's density and mixing instructions.

## 3. Experimental jar tooling

The Jar tab generates cylindrical silicone reference geometry and can separately export four printable tools: outer casting box, outer master, core box and core bridge. Reference STLs represent intended geometry, not printable silicone tools.

Seal and secure the outer master to the outer box floor before casting the outer silicone. After curing, remove and invert the silicone. Cast the core in its own stepped cup. Test the core flange and bridge fit, rigidity and centering. The bridge has open pour windows. These parts lack validated draft and printer/material-specific shrinkage allowances.

## 4. Experimental split negatives

Select a closed STL in the Box tab, then open Split. Set the horizontal split fraction, margin, pin dimensions, clearance, pour coordinates and optional vent. Coordinates are relative to the centered master in mm. A vent radius of zero disables the vent. The boolean engine rejects disconnected halves and channels that fail to reach the cavity.

The sampled undercut screen compares XY cross sections toward the split plane. A clean result is not proof of release; narrow features, friction and flexible deformation can be missed. Inspect release direction manually.

## 5. Experimental SVG logo masters

Import filled vector paths and choose a round or rectangular base. Set logo size, relief and emboss/engrave. A round lid can have an optional cylindrical spigot. Convert text, strokes-only art, images, gradients, clipping and external references to filled paths before import. Complex curves are approximated; check details in a slicer. Re-import the generated master in the Box tab.

## 6. Viewport controls

| Control | Action |
| --- | --- |
| Left drag | Orbit |
| Right or middle drag | Pan |
| Wheel | Zoom |
| Double click / Reset view | Fit scene |
| ISO / Top / Front / Right | Standard view |
| xray | Translucent container |
| solid | Opaque surfaces |
| Visibility checkboxes | Show/hide individual scene parts |

## 7. Troubleshooting and safety

- An invalid STL may still be displayed accurately. Use Inspect STL to identify the actual topology issue.
- If the model contains distant disconnected fragments, its bounding box may be much larger than expected. Inspect the source model before generating a mold.
- If a repaired STL is not watertight, no reliable solid volume should be reported.
- Generated parts are prototypes. Check slicer orientation, dimensions, seal, release and printer tolerances.
- Do not use prototype molds or vessels with hot materials, burning candles or food contact without separate material-specific validation.
