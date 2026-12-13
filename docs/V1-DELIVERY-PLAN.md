# Current scope — MoldStudio rewrite

The owner rejected the previous workspace and explicitly requested only:
- STL import, including independent editable parts.
- Mesh defect detection and optional repair.
- Move, rotate and resize in the 3D workspace.
- One Create mold action; automatically determine mold type and shape.
- Preview and printable STL downloads.

No additional CAD tools, specialist settings, accounts or scope expansion. Existing proven geometry algorithms may be reused internally. New application tests replace obsolete UI expectations; internal regression tests remain. Separate models receive separate mold sets. Automatic selection is bounded by geometry and does not infer a material or guarantee physical release. The former expanded roadmap is historical.

Release gate: new automatic-planner tests, browser tests against actual MVC publish (including mesh repair, multiple model edits, automatic STL downloads and mobile), Linux and Windows CI, local publish-only PowerShell workflow. No claim of physical acceptance without real-world tests.
