# MoldStudio web release acceptance

The [1.0 delivery plan](V1-DELIVERY-PLAN.md) tracks the fixed software handoff gates and proposed scope decisions. Do not infer owner approval or physical acceptance from green CI.

Record PASS, FAIL or NOT TESTED for each version.

## Automated gate
- [ ] All Node geometry tests pass.
- [ ] Vite frontend and .NET 10 MVC publish succeed.
- [ ] Chromium acceptance against the actual MVC publish passes, including STL download, security policy and WASM delivery.
- [ ] IIS publish contains all required files, with no obsolete application files.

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

- [ ] Reconcile the agreed reference-workflow scope and roadmap; explicitly document every deferred or unsupported feature and obtain owner approval before declaring scope complete.
- [ ] Complete real-model regression, UX review and performance/resource checks; record build/version, commit, test outcomes and remaining limitations.
- [ ] Produce the verified publish directory and checksums for owner deployment, with reproducible final test steps. Do not mark the live or physical gates PASS without evidence.
- [ ] When implementation and automated release gates are complete and the agreed scope is ready for owner testing, notify the owner explicitly: **TÜM PROJE BİTTİ — FİNAL TESTE HAZIR**. This is a handoff for owner acceptance, not a claim that unperformed live or physical tests passed. Stable release follows owner acceptance and the applicable live/physical gates.

A successful intermediate CI run is not final project completion. Keep the final-test handoff open until the agreed scope has been reconciled and verified.
