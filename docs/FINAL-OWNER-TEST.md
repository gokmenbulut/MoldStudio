# MoldStudio 1.0.0-rc.11 owner acceptance

This candidate covers the [simple browser workflow](V1-DELIVERY-PLAN.md). Earlier builds used different controls. Use the same commit for the application, test results and publish manifest.

## Software checks

1. On [GitHub Actions](https://github.com/gokmenbulut/MoldStudio/actions/workflows/web.yml), select the run with the candidate commit. Verify both the Linux MVC job and the Windows PowerShell job.
2. On the Windows development computer, run the following command at the repository root to update main, run the tests and create the publish directory.

   ```powershell
   powershell -NoProfile -File .\scripts\Update-Publish.ps1 -BrowserTests
   ```

3. Confirm that the script succeeded and that `publish/publish-manifest.json` identifies the intended version and commit. A failed build can leave an older publish directory in place.
4. Back up the existing deployment separately. For the hosted test, upload only the contents of the verified publish directory. The IIS host needs the .NET 10 Hosting Bundle.
5. Check `/health` and `/api/status` after deployment. Confirm version `1.0.0-rc.11`, browser-local processing and no database or accounts.

## Model checks

Choose the source unit before each import. Confirm dimensions against the original design. The examples below use the units selected for local checks. STL does not reliably encode units.

| Example | Unit | Expected dimensions in mm | Printable tooling |
| --- | --- | --- | --- |
| Upright jar | cm | 75 × 75 × 70 | Two walls, base and filler bridge |
| Lid | cm | 75 × 75 × 10, rounded | Two walls and base |
| Irregular sculpture | mm | 151.4 × 98.5 × 32.3 | Two shells and base |

- Import each example separately. Check the preview from above and in front. Try both solid and X-ray views. Inspect the parting line, base seating, logo detail, clearance and access for filling.
- Import the jar and lid using cm. Switch to mm before adding the sculpture. Create molds once. Check that the combined ZIP has ten printable STL files and the same geometry as the individual downloads.
- Move an individual mold part and reassemble it. The download stays in assembly coordinates. Editing a source model clears previous downloads until regeneration.
- For an open source, inspect the surface-only warning. A closed printable tool can surround an open source. Gross cavity volume includes the space occupied by the master. Net silicone consumption remains unknown.
- Confirm dimensions and closed meshes in the intended slicer. Keep customer models local.

## Physical acceptance

Record the build, material, printer, model orientation and measured dimensions. Check fit, clamp the shell, secure the master and verify the seals. Test filling, venting, cure and release with a compatible room-temperature silicone. For a jar, test both inside and outside regions and the bridge clearance. Record actual consumption and any surface defects. The software checks cannot establish physical release, leak resistance or material compatibility.

Live deployment, physical trials and a stable public release require separate confirmation. The owner retains control of deployment.
