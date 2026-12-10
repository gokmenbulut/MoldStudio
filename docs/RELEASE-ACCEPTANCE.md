# MoldStudio v1.0 release acceptance checklist

This is a public, free project. Development artifacts are not production-approved builds.

## Automated gate
- [ ] All Windows/Linux Python 3.11/3.12 unit tests pass on the release commit.
- [ ] All CLI export smoke tests pass.
- [ ] GUI smoke imports a dense 80k-triangle model, verifies full viewport geometry, generates a mold box, checks open-STL envelope behavior and switches language.
- [ ] Portable EXE and installer built from the same commit, checksums recorded.

## Manual Windows gate (project owner)
- [ ] Clean Windows machine: install without Python, launch from Start menu, uninstall without removing user projects.
- [ ] English/Turkish controls and labels; 100%, 125%, 150% display scaling.
- [ ] STL import, preview/orbit/zoom, round/rect/hull export and project reopen.
- [ ] 2x2 array, rotation, model dimensions and slicer reimport.
- [ ] Inspect valid/open/inverted STL, repair creates separate file.
- [ ] Logo round lid/rectangular soap master: raised and engraved SVG, hole preservation.
- [ ] Split mold: two halves, two pins, pour and vent; undercut screening is visible.
- [ ] Jar tooling: four printable parts and four reference solids, report.

## Physical gate (project owner)
- [ ] Print a small box and confirm bottom/wall dimensions and sealing.
- [ ] Print cylindrical jar tooling at agreed dimensions, check alignment bridge fit/rigidity and core centering.
- [ ] Test silicone cure, release and measured consumption with chosen material and print profile.
- [ ] Test lid fit and logo transfer after casting, with measured tolerances.
- [ ] Test two-part prototype release and venting using suitable room-temperature materials; no hot wax, candle burning or food contact without separate material-specific validation.

## Public release gate
- [ ] Owner approves source/distribution license; review dependency and bundled runtime notices.
- [ ] Review accessibility, privacy, known limitations and bilingual instructions.
- [ ] Publish stable GitHub Release only after documented acceptance.
- [ ] Provide installer, portable ZIP, checksums, release notes and issue links.
- [ ] Do not present an unsigned build as signed or claim production safety.

Record PASS / FAIL / NOT TESTED separately. Never replace manual or physical evidence with automated test results.
