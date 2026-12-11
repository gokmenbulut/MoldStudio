# MoldStudio — Mold-system engineering specification

Research and design baseline: 2026-12-11. This document replaces feature-count-driven development with physical workflow acceptance. It is an independent design specification, not a reconstruction of another product's implementation.

## Reference observations and limits

Public Moldboxer documentation distinguishes model-adapted silicone tooling, flat tray tooling, multipart flexible silicone tooling, hollow-vessel cavity fillers, direct printed negatives, and specialized fixtures. It emphasizes removable structures, flow, seals, alignment, extraction and material efficiency. Its documented advanced workflow separates component preparation from final generation. Public inner-core announcements distinguish fillers near the pour zone from lower cavity fillers and describe positioning connectors and extraction aids.

Sources reviewed:
- https://moldboxer.com/
- https://www.moldboxer.com/why-moldboxer
- https://www.moldboxer.com/download/mac (first-mold and advanced-mode instructions)
- https://www.moldboxer.com/guides
- https://www.youtube.com/@MoldBoxer (indexed channel listing and accessible descriptions)
- https://www.youtube.com/watch?v=LaZ0dxHmJOQ (Core Tools description)
- https://www.youtube.com/watch?v=uh7i_gjegIs (custom-channel description)
- https://www.patreon.com/MoldBoxer/posts/moldboxer-v1-3-0-153986519 (inner cores)
- https://www.patreon.com/MoldBoxer/posts/inner-core-154157932 (core connectors and removal)
- https://www.patreon.com/MoldBoxer/posts/new-pro-feature-154344164 (two-part silicone)

Video playback and full transcripts were unavailable in this review. Do not claim that individual video scenes or proprietary algorithms were inspected. No reference code, artwork, meshes or branding is copied into MoldStudio.

## Product rule

The intended output is a usable molding system, not just a mesh surrounded by stock. A conventional rectangular container remains a basic utility, not an adapted mold. Distinguish:
- Master: the positive source shape of the desired product.
- Printed tooling: rigid box/shell, base, removable supports, cavity displacement inserts, dividers and closures used to manufacture a flexible mold.
- Silicone mold: cured negative derived from the tooling and master. It is a separately previewed geometry/material phase, not a printed rigid negative by default.
- Casting: the finished product made in that flexible mold.
- Direct negative: an independent alternative process for appropriate materials and releasable shapes.

## P0 — Adapted silicone box system (next implementation target)

1. Import source; confirm units and orientation; preserve original and validated candidate separately. Inspect open boundaries, disconnected shells and non-manifold geometry. No silent unit changes or invented closed volume.
2. Select master extraction direction and intended opening/base. Plan a seal at the opening. A flat base may be explicitly generated/trimmed with a dimensional change report; do not silently flatten detail.
3. Build a model-following silicone domain using a validated offset or bounded distance-field reconstruction. Distinguish a 2D silhouette extrusion from a real 3D offset. Candidate SDF/voxel method is an independent engineering proposal, not known competitor internals. Choose resolution from detail, memory and runtime budgets; quantify approximation error; no unbounded dense volume grids.
4. Subtract the master, displacement inserts and intentional channels from the silicone domain; ensure the usable silicone cavity is connected to its inlet, and screen trapped regions. Maintain target minimum silicone thickness except at intentionally declared openings/interfaces.
5. Produce rigid removable shell sections outside the silicone domain, with configurable printed wall thickness, a separate base and suitable mating features. Prefer initial straight split planes; arbitrary plane positions/rotations later. Add flanges, registration, selectable closure and seal allowance. Do not call a plain split watertight without evidence.
6. Plan silicone fill path, ventilation and removal sequence. Distinguish channels used to manufacture silicone tooling from channels used for final material casting. Initial manual placement with geometric contact/collision tests; automatic air-trap screening later.
7. Preview master, printed parts, silicone domain and final casting as separate roles. Provide build/inspect/edit/confirm/export steps. Export named printable parts, assembly-space manifest, quantity and estimates. Distinguish reference meshes from print-ready parts.

Acceptance: for a synthetic concave/irregular fixture show measured silicone volume reduction against a same-clearance conventional box; preserve the required contact detail and wall thickness within declared tolerances; check all print parts closed, no unintended overlaps/gaps, assembly interfaces, access and export/reimport. Include section and assembled/exploded views. Reject invalid or ambiguous geometry rather than making false production claims.

## P1 — Hollow-vessel silicone tooling

A jar's silicone mold must reproduce the outer surface AND its inside/base geometry. A rigid cavity filler may displace excess silicone but must leave a controlled silicone layer where the vessel interior is to be reproduced. Its attachment must not block fill or trap the cured silicone. Distinguish a silicone-core-producing displacement insert from the already implemented direct-negative core bridge.

For an upright single-mouth vessel, choose a documented mold-making orientation (including mouth-down/base-sealed variant if appropriate), identify mouth and cavity, derive an interior filler inset from its walls by the specified silicone thickness, provide mechanical centering and axial stop, check extraction and pouring paths. Offer separate outer-shell segments and a base, and appropriate removable filler/support. The finished silicone geometry must reproduce both vessel surfaces and be supported during repeated final casts. If the geometry requires a separate silicone core, explicitly model how it seats and how the final casting gap is retained.

Acceptance: synthetic square/round vessel with recessed detail, then privately supplied real jar. Check intended silicone thickness, inner/outer product dimensional fidelity, filler interference, alignment, connected fill space, and measured material saving. Physical test: print, assemble, pour silicone, cure, remove tooling/master/filler, assemble cured mold if required, cast at least two room-temperature samples, measure wall and bottom thickness, logo transfer, release and repeatability.

## P2 — Complex figurines and multipart silicone

Use a user-selected parting strategy, separate mold-making stages and keyed silicone mating faces. Define pouring access and vents in the chosen orientation. A complex winged model is not a suitable default one-piece rigid negative. Screen thin features, disconnected islands and undercuts; prompt for alternate orientation, splits or manual intervention. Do not promise universal automatic release or remove product detail without permission.

Acceptance: synthetic branching/thin-feature mesh, then privately supplied figurine. Verify printable components, intended parting surfaces, gate/vent contact and absence of accidental overlap. Physically validate release and detail transfer.

## Subsequent milestones

- Flat tray workflow, master preparation/foundation and optional array production.
- User-editable splits, channels, base keys, seals and clamping options.
- Accurate volume reports by stage, silicone support shells, reuse and material optimization.
- Additional direct-print modes and fixtures, then specialist ceramic/skin workflows only after their process requirements are understood.

## Validation policy

CI geometry and browser tests are necessary but not physical acceptance. Never describe a generated tool as production-ready on the basis of manifoldness alone. Maintain a per-workflow status (proposed, implemented experimental, automated accepted, physical accepted). Never publish user STL models without explicit permission; use anonymized synthetic regression fixtures in public CI. Keep the web-only ASP.NET Core MVC/.NET 10 host and browser-local geometry processing, free guest use, main branch, English README and publish-only deployment. No deployment for documentation-only changes is required.
