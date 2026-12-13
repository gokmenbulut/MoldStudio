# Using MoldStudio

1. Choose the STL source unit and import files, or try the sample.
2. Select a model in the list or on the 3D canvas. Move, Rotate and Resize use the 3D handles or numeric X/Y/Z values. Resize values are percentages of the original size. Reset restores the imported placement, rotation and scale. Remove removes the selected model.
3. If defects are detected, try Repair mesh. Review the result; Restore original is available after a repair. When local cleanup cannot close the mesh, a bounded volumetric reconstruction may be offered. This is approximate and can alter logos, thin walls and dimensions; approve it explicitly and inspect the result. Large or ambiguous defects may not be safely repairable.
4. Click Create mold. The system analyzes each model in its edited orientation, automatically sets thicknesses and selects an appropriate mold-making tool. A basic container fallback is labeled. Hollow-vessel recognition requires an upward-facing, sufficiently deep accessible cavity. If a valid result cannot be created, the application reports the problem rather than exporting invalid geometry.
5. Switch between Model and Mold, inspect the generated parts and download the printable STL files. Multiple models get independent mold sets. STL outputs preserve the edited model position in assembly coordinates; moves, rotation and resize are actual design edits. Reference-only silicone geometry is not downloaded as a print tool.

Use the actual physical model to check dimensions, release and sealing. Printed tools are for making silicone molds, not final silicone negatives. Secure the master and clamp/seal split walls. For vessels fill inside and outside separately up to the rim. No universal repair or demolding guarantee.
