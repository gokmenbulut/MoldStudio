# Reference workflow gap review — 2026-12-13

Scope: independent product capability review, not a proprietary implementation audit or physical performance comparison. Moldboxer Windows documentation identifies v2.3.2; its website describes features across editions. The exact Moldmaker repository supplied by the owner is iphonetikpr/Moldmaker (README blob bbef6ada59e326b6a965572c30de167161ef8c5e). Neither external application was installed or run in this review. Claims below are documented capabilities, not verified acceptance. No competitor code, assets or algorithms copied.

Sources:
- https://www.moldboxer.com/ (systems, production capabilities, auxiliary tools)
- https://moldboxer.com/download/windows (v2.3.2, two-step advanced workflow)
- https://moldboxer.com/buy (edition and upcoming-feature distinction)
- https://github.com/iphonetikpr/Moldmaker/blob/main/README.md (MVP scope and exclusions)

| Capability | Moldboxer documented | Moldmaker documented | MoldStudio / gap |
|---|---|---|---|
| Local processing | Desktop | Browser | Browser, free guest |
| Import | STL, OBJ, other formats | STL/OBJ/SVG | STL, bounded geometry-only OBJ and restricted local filled SVG extrusion; broad SVG compatibility remains |
| Adapted tooling | Model-adapted | 2D silhouette | Silhouette, bounded 3D offset, approximate Morph; dense exact clearance not certified |
| Tray | Dedicated mode | Dedicated mode | Experimental dedicated integral silhouette tray now implemented; flat contact and solid checks; physical seating/release acceptance outstanding |
| Multipart silicone | Custom planes, curved lines described as upcoming on plan page | Horizontal two-part | 2–4 ordered vertical stages and keys with bounded independent angle offsets; arbitrary tilt, intersecting planes and final support missing |
| Hollow vessels | Shape-adapted cores | Explicitly out of MVP | Cylindrical and experimental stepped shape-adapted filler with registered bridge; smooth adaptation and final casting alignment outstanding |
| Direct negatives | Open base, top funnel, extraction assistance | Out of MVP | Open/split/core, high-point vents; configurable funnels and verified extraction missing |
| Base and closure | Seals, keys, clamps | Keys, clamps, pins | Bolts, grooves, clips and keepers; integral four-post vessel base implemented experimentally; positive master fixation, compression, physical leakage and fit outstanding |
| Channels | Custom flow/support channels | Funnel/channel parameters | Manual straight/tapered pour inlet, manual/heuristic automatic vents for split direct negative; flexible silicone paths and general support pillars outstanding |
| Master preparation | Repair, hollowing, foundation, extraction tools | Basic repair | Repair, remesh, optimization, directional screening; foundation, hollowing, controlled extraction edits missing |
| Advanced editing | Build editable components then confirm | Out of MVP | Settings, plane dragging, preview-only object offsets; actual external base tab edit and review-before-export implemented experimentally; general component editing outstanding |
| Material/shrinkage | Volume calculator | Volume and scale compensation | Volume/mass reporting, generic scale and compound linear silicone/casting shrinkage compensation implemented; measured material calibration remains |
| Branding | Text/logo emboss/engrave | Not documented | Experimental flat top SVG emboss/engrave and outlined text; built-in text and curved placement outstanding |
| Batch production | Grid utility | Not documented | Experimental identical-master rectangular grid and layout export implemented; mixed masters and packing outstanding |
| Print-bed splitting | Not established by reviewed sources | Optional split with pins | Bounded split and multi-cut loose dowels with final-leaf joint graph checks; hardware-aware cuts and packing missing |
| Special systems | Ceramic slip, skin, fixture, protective shell | Not documented | Missing; separate geometry and physical acceptance criteria required |
| Export | Separate STL | Binary STL | Binary STL, local projects, assembly ZIP and role manifest |
| User experience | Desktop guided workflow | Browser CAD settings | Responsive, Turkish/English, quick guide and Undo/Redo; novice acceptance pending |

## Priority order for remaining development

P0 — current reference workflows: dedicated flat tray implemented experimentally (physical acceptance remains); explicit casting shrinkage compensation implemented (physical calibration remains); stepped shape-following cavity filler implemented experimentally; smooth adaptation and final casting registration; integral vessel seating posts implemented experimentally; positive fixation and general foundation outstanding; configurable fill/vent paths; independent ordered vertical plane angle offsets implemented experimentally; arbitrary tilt and intersecting seams outstanding; explicit build/edit/confirm; quantified geometric checks, actual-model and physical acceptance.

P1 — productivity: restricted SVG import implemented (broader compatibility remains); flat-top SVG branding implemented experimentally; built-in text and arbitrary surfaces outstanding; identical-master grid implemented experimentally; mixed master packing; support box reuse; hardware-aware cuts and printer orientation; measurement and section contours.

P2 — specialized systems: protective shell and fixtures; hollowing; skin and ceramic-specific workflows. Separate process constraints and test matrices. Do not equate marketed upcoming features with released features, or promise parity based on a feature count.

All priorities remain subject to owner approval and documented acceptance. No final completion notice until agreed scope is reconciled, CI and release gates are satisfied, and owner handoff is ready. Physical or live tests not performed remain NOT TESTED.

Reusable tooling update: fixed-size rectangular box with deterministic dimension specification and compatible single/grid masters is implemented; modular walls, inserts and physical reuse remain outstanding.

Inspection update: physical two-point surface distance and signed XYZ deltas implemented; snapping, section contours and certified thickness/clearance remain outstanding.

Mother mold update: independent existing-cured-silicone support workflow with two convex height-following rigid halves and separate base implemented experimentally. Exact concave fit, hardware, physical load and release acceptance remain outstanding.

Custom fixtures update: adjustable paired external seam bolt ears for Mother Mold implemented experimentally, with checked attachment and straight hardware access. Arbitrary fixture placement, positive master restraint and mechanical load validation remain outstanding.

Ceramic workflow update: experimental two-part plaster reference and printable external frame/base, with separate inlet and mixed plaster volume/mass estimation. Automated parting beds, rigid release certification, registration and physical slip casting remain outstanding.

Skin workflow update: dedicated experimental thin poured silicone layer using existing bounded 3D dilation (1,200 triangle limit), with separate casting tools/reference and same-margin volume comparison. Brush-on workflow, dense 3D offsets, venting and physical flexible release/support remain outstanding.

Inspection gap update: explicit single-part X/Y/Z section contours, oriented loop area and perimeter are implemented. Vertex-coincident planes, self-intersection certification, minimum thickness, snapping and persistent measurement annotations remain outstanding.

Thickness inspection update: directional sampled material chords and thin interval overlays implemented. Certified minimum thickness, complete surface coverage and exact clearance analysis remain outstanding.

Fit inspection update: pairwise closed-solid intersection and AABB/sampled surface clearance bounds implemented; exact global distance, physical fit and extraction verification remain outstanding.
