# MoldStudio web release acceptance

The [1.0 delivery plan](V1-DELIVERY-PLAN.md) tracks the fixed software handoff gates and proposed scope decisions. Do not infer owner approval or physical acceptance from green CI.

Record PASS, FAIL or NOT TESTED for each version.

## Automated gate — 1.0.0-rc.1 (verified code commit 1de096d)
- [x] All 189 Node tests pass on Linux; Windows maintainer script passes its Node tests.
- [x] Vite frontend and .NET 10 MVC publish succeed on Linux and Windows.
- [x] 66/66 Chromium tests pass against actual MVC publish on each runner, including STL download, security policy and WASM delivery.
- [x] IIS publish contains all required files and verified SHA-256 manifest for 20 files.

Evidence: [CI 49074843183](https://github.com/gokmenbulut/MoldStudio/actions/runs/49074843183). See [final owner-test handoff](FINAL-OWNER-TEST.md) for the later owner-confirmed simple scope and publish artifact.

## Live hosting and browser gate
- [x] v0.14.0-dev: maintainer verified live /api/status version and /health HTTP 200 on 2026-12-11.
- [ ] Repeat live status/health check for every new deployed version.
- [ ] Validate actual model import and generation in supported browsers, including real user STL models.
- [ ] Verify units, repair/restore, clipping, part isolation and STL export.

## Production-style regression evidence
- [x] CI 49053072598 succeeded for four generated CAD fixtures and open-jar regression (commit a4eb7aa0eb580d840e172138ed94e3e64a28f6d3). This is synthetic geometry evidence only.
- [ ] Verify optimized topology and STL export regression CI, then profile actual dense models in supported browsers; record runtime and peak memory where available.
- [ ] Test actual owner-supplied production STL files, including intended logo details, thin features and vessel geometry. Record source units, intended workflow, output geometry and known limitations.
- [ ] Compare measured print and silicone consumption against generated reports during owner acceptance. Synthetic regression results are not physical evidence.

## Physical gate
- [ ] Print a casting box and confirm bottom/wall dimensions and sealing.
- [ ] Test silicone cure, release and consumption using chosen materials.
- [ ] Validate experimental open-face and split-negative tooling with suitable room-temperature materials.
- [ ] Verify core support and fit before claiming hollow-vessel production readiness.
- [ ] No hot-material casting, burning candles or food contact without separate material-specific validation.

## Public release gate
- [ ] Owner approves source/distribution license; review dependencies.
- [ ] Review accessibility, privacy, limitations and documentation.
- [ ] Publish stable web build only after documented acceptance.

Automated tests do not replace physical evidence.

## Owner final-test handoff

- [x] Reconcile the owner-confirmed simple web-only scope for the candidate handoff; retain the expanded engineering backlog and limitations rather than claim them complete.
- [ ] Complete real-model regression, UX review and performance/resource checks; record build/version, commit, test outcomes and remaining limitations.
- [x] Produce the verified publish directory and checksums for owner deployment, with reproducible final test steps. Live and physical gates remain NOT TESTED.
- [ ] When implementation and automated release gates are complete and the agreed scope is ready for owner testing, notify the owner explicitly: **TÜM PROJE BİTTİ — FİNAL TESTE HAZIR**. This is a handoff for owner acceptance, not a claim that unperformed live or physical tests passed. Stable release follows owner acceptance and the applicable live/physical gates.

A successful intermediate CI run is not final project completion. Keep the final-test handoff open until the agreed scope has been reconciled and verified.
