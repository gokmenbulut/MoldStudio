# MoldStudio web release acceptance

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
