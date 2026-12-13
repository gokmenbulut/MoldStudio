# MoldStudio 1.0 — owner acceptance checklist

Candidate: 1.0.0-rc.1. This checklist is for the intentionally simple web application, with the existing advanced features retained. The candidate is not a stable public release until the applicable acceptance gates pass.

## Automated release gate

- [ ] Latest candidate commit: Linux Node geometry tests and complete Chromium browser suite PASS.
- [ ] Same commit: Windows Node 24, MVC publish and Chromium suite PASS.
- [ ] Actual MVC status version, health, document security policy and WASM delivery PASS.
- [ ] Verified publish-only artifact with SHA-256 manifest, source commit and version.
- [ ] Simple default view: import and explicit units, mold type, dimensions, Generate, 3D preview, printable STL download; desktop/mobile and Turkish/English toggle checks.
- [ ] Common workflow suite: basic silicone box, flat tray, shape-following mold, two-part direct negative and uploaded synthetic hollow vessel. Verify exports and reference roles.
- [ ] Existing expert regression suite unchanged in scope; no geometry validation weakened.

Record actual run IDs and outcomes after the candidate CI completes. A pending or failed run is not acceptance.

## Owner deployment and practical test

1. Download the publish artifact from the successful candidate GitHub Actions run, or generate the publish directory locally using the Windows update script with browser tests. Use only its contents in Plesk. Check the manifest version/source commit, and keep a backup outside the document root.
2. Open the hosted site in a current desktop Chromium browser. Confirm /health and /api/status version 1.0.0-rc.1. No app installation or account required.
3. In the simple workspace, import your actual STL, choose mm/cm correctly, check model size, choose the intended mold type, set dimensions and Generate mold. Inspect all generated tools. Download STL or the assembly package.
4. Repeat for the intended Vita Gratia jar, lid, flat decorative object and irregular object. Check slicer dimensions and closed meshes; do not print files labeled reference-only. Try an invalid or unsupported source and verify the app explains the rejection rather than exporting misleading geometry.
5. Check Turkish/English and mobile layout. Confirm that advanced settings are optional and existing saved projects reopen.
6. Print suitable tooling, verify fit, seal and secure the physical master, pour compatible room-temperature silicone, cure and demold; measure dimensions and material consumption. For vessels validate inner/outer reproduction, separate silicone seating and repeat casting. Do not treat geometric fit as a physical safety or leak guarantee.
7. Record PASS/FAIL with version, model, intended mode, dimensions and actual outcome. Report any issue with a private model or reproducible synthetic file; do not publish customer STLs without permission.

## Known limitations

No universal automatic demolding, exact certified constant-thickness or arbitrary solid repair. Adapted/skin 3D offset has a declared closed-master triangle cap; Morph is a bounded approximation. Hollow vessels require an upright supported single mouth and physical master restraint, sealing and release checks. Direct negatives are a separate process, not flexible silicone tooling. Advanced workflows are experimental and documented in the user guide. No material-specific hot casting or food-contact approval. Source redistribution license approval remains the owner's decision. Physical and live acceptance cannot be marked PASS without owner evidence.
