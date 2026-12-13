# MoldStudio 1.0 delivery plan — scope baseline proposed 2026-12-13

This is the execution plan for a complete owner-test handoff, not an announcement of completion or approval to drop promised features. The engineering specification and reference gap review remain authoritative input. Owner approval is required for any proposed deferral of a previously agreed capability. Until then, the deferred items are proposed, not closed. No unrelated feature additions: finish the packages in order, close failures before moving on, and update this ledger with evidence. All changes on main only; owner deploys only the verified publish directory.

## Owner direction — simplicity first (2026-12-13)

The owner explicitly clarified that MoldStudio must be a simple, attractive, easy-to-use mold-making application, not a general-purpose CAD system. Stop feature expansion now. Prioritize the existing end-to-end workflow over adding new geometry features.

The default experience must be: import model → select purpose/mold type → set dimensions and thickness → generate → inspect → download STL or complete assembly. Provide sensible defaults, clear Turkish/English labels, and concise actionable errors. Keep the 3D view prominent. Existing specialist controls should be progressively disclosed under Advanced settings, rather than crowding the default workflow. Do not remove existing supported capabilities or silently defer previously agreed requirements.

Immediate execution order:
1. Stabilize the latest existing implementation and simplify the primary workflow. Audit the UI and fix actual blockers to first successful mold creation; do not introduce new CAD features.
2. Run an end-to-end acceptance matrix for ordinary silicone boxes, model-following tooling, trays, split molds and hollow vessels. Preserve existing specialist modes behind advanced controls. Fix reproducible blockers, verify all exports, and clearly label supported geometry limits. Review the R2–R6 gates against the owner's intended workflows rather than treating every research backlog item as an automatic release requirement.
3. Produce the final reproducible publish and owner test instructions. Obtain explicit owner agreement for any material scope deferrals; do not start a new feature package just because a backlog item exists.

The R1–R7 ledger below remains a traceability inventory until scope reconciliation; this owner direction controls priority. Physical validation remains separate. No more feature expansion without owner request.

## Release candidate scope

The owner confirmed a simple web-based mold-making application only. Freeze new features and retain existing functions behind advanced settings. Research-level CAD, universal geometry guarantees, new specialized workflows and unimplemented mechanical/flow features are not required for this bounded owner-test candidate; they remain documented limitations/backlog, not completed features. No existing implemented capability is deleted. This scope reconciliation follows the owner's express request for simplicity, and is not a claim of full reference-product parity. The final owner checklist defines the practical software and physical acceptance boundary.

## Starting evidence

- Simple workspace implementation: default progressive disclosure, compact mold names, mobile input-first layout, separate expert mode and new simple-workspace browser acceptance tests. Full CI required before marking this complete.

- Source baseline: 07cd25eae7049f01c7c6f8a80105d333de27e74f (development preview 0.35.0-dev).
- Last fully green code baseline observed: 692082134dc9c7c173d56949a13ba7fe04f8b3cf, CI 49073516423, Linux and Windows successful; Linux log: 185/185 Node and 60/60 browser tests.
- CI 49073718221 for code baseline 07cd25e: full Linux and Windows jobs verified successful. This is automated acceptance, not live or physical casting acceptance.
- Existing live evidence is for v0.14.0-dev only. No physical casting acceptance or owner production-model evidence is claimed.

## Verified handoff — 1.0.0-rc.1 (2026-12-13)

The owner's confirmed simple web-only product scope has passed the software handoff gate: [final owner checklist and exact evidence](FINAL-OWNER-TEST.md). The release candidate source commit is `1de096d36467b1b4255b5e82e88403d1d5db314f`, CI run 49074843183 PASS on Linux and Windows, 189 Node and 66 Chromium tests on Linux; 66 Chromium tests and maintainer publish PASS on Windows. The verified publish inventory contains 20 files. Existing advanced capabilities remain accessible; no additional research or feature expansion is necessary for this owner-test candidate. Public stable release, real-model/physical fit, material, license and live acceptance are NOT TESTED / owner decisions.

## Historical engineering delivery sequence

Status is OPEN, IN PROGRESS, CODE COMPLETE, VERIFIED, or OWNER TEST REQUIRED. VERIFIED requires evidence at the package commit and no remaining software blocker. Do not call a package done merely because code was committed. This original expanded engineering ledger is retained for traceability. The later owner-confirmed simple release scope and final owner checklist supersede it as the candidate handoff gate; unresolved research/physical requirements are not marked completed.

| ID | Package | Status | Exit evidence |
|---|---|---|---|
| R1 | Consolidate current features and stabilize baseline | IN PROGRESS | Latest Linux and Windows full CI green; audit supported modes and known failures; reconcile README, roadmap and mode capabilities. |
| R2 | Complete model-following silicone geometry and dense-model handling | OPEN | Existing adapted/Morph workflows accept declared supported detail/density; quantify local fidelity and thickness with explicit tolerances/bounds; reject unsupported inputs. Verify irregular, concave, thin-detail and logo fixtures, resource bounds, STL reimport and material comparisons. |
| R3 | Complete hollow-vessel workflow and master restraint | OPEN | Shape-following inner filler, seated and positively restrained master or explicitly modeled fixture, final two-region silicone seating/support and declared extraction direction. Separate printed tools, silicone and casting roles; test square/round vessels, bottoms, lids and collision/clearance. |
| R4 | Complete multipart, filling, ventilation and assembly | OPEN | Finish bounded silicone-specific fill/vent and temporary-divider workflow, independently editable parting, registration, base/seam lock and seal integration; verify access, nominal fit, intentional overlaps, staged assembly and release screening. Existing direct-negative channels alone do not satisfy this gate. |
| R5 | Complete design/edit/review and production workflows | OPEN | Explicit build/edit/confirm/export; supported persistent component edits, branding, master preparation, arrays and printer splitting, plus existing basic boxes/trays/direct negatives/mother/skin/ceramic modes: verify each supported path and expose restrictions. No silent geometry changes. |
| R6 | Product usability and release candidate | OPEN | Guided first-use workflow, EN/TR critical paths and warnings, keyboard/responsive usability, browser and resource tests, privacy/dependency/license review. Real owner files: test privately if supplied; otherwise mark OWNER TEST REQUIRED, do not claim real-model acceptance. Fix all release-blocking defects. |
| R7 | Final reproducible publish and owner test handoff | OPEN | Clean final commit, Linux and Windows full CI, publish-only artifact, manifest/checksums, version, changelog, per-mode acceptance matrix, no open software blocker, owner-approved scope decisions and step-by-step final test checklist. |

R2–R5 are bounded by the agreed practical workflows; exact general-purpose CAD capabilities are not silently assumed or dropped. A specific unsupported geometry is rejected with a clear reason and an alternative when available. Physical experiments cannot be replaced with synthetic tests. Any material change in scope must be recorded with the owner's explicit approval, rather than inventing new packages at every turn.

## Proposed post-1.0 backlog — NOT approved deferrals

Candidates for owner scope approval: arbitrary intersecting or fully tilted plane networks, universal exact concave offsets on arbitrary meshes, certified global distances/thickness or general automatic demolding, full freeform CAD editing, arbitrary curved-surface text, mixed-master optimized nesting, modular reusable inventory, accounts/cloud storage, material-specific fluid simulation and universal repair. Existing implemented workflows must not regress. For any of these capabilities previously explicitly promised for first delivery, retain the agreed requirement unless owner approves the deferral. No claim of full Moldboxer parity based on features or published descriptions alone.

## Verification and change control

- Work in complete related packages; implementation + unit/geometry tests + browser regression + docs in the same package.
- Keep the ledger current with commit/run identifiers, PASS/FAIL/NOT TESTED, blockers, and the next open gate. A pending CI run is pending, not PASS; fix failures before the next package.
- Recheck the supported mode matrix, project backward compatibility, STL round trips, resource budgets and absence of unexpected overlap; never weaken tolerances simply to pass CI.
- Preserve the original source mesh; do not publish private owner files. No server PowerShell requirement for owner deployment, no feature branches/PRs, no deployment by the assistant.
- No percentage or delivery date without a defensible estimate. Count closed gates instead.

## Owner acceptance boundary

Software completion and physical acceptance are separate. The owner performs real printing, fit, leak, release, material and casting checks after handoff. Their real models should be used privately for software regression where available. Owner approval of distribution license and any scope deferral is explicit; it is not inferred from silence. Live status and physical results remain NOT TESTED until actual evidence exists.

Only after the confirmed simple scope and final owner checklist software gates are verified, issue **TÜM PROJE BİTTİ — FİNAL TESTE HAZIR**. This means owner acceptance can begin, not that physical tests or live deployment have passed. Stable public release requires applicable owner, physical and live acceptance.

See [engineering specification](MOLD-SYSTEM-DESIGN.md), [roadmap](ROADMAP.md), [reference gap review](COMPETITIVE-GAP-REVIEW.md) and [release acceptance](RELEASE-ACCEPTANCE.md).
