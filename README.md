# MoldStudio

**Design your molds. Create without subscriptions.**

MoldStudio is a free, local-first mold design application for designing 3D-printable silicone casting tools, mold boxes, and experimental negative molds. It is being developed by Vita Gratia for makers, artists, small manufacturers, and the 3D printing community.

[![CI](https://github.com/gokmenbulut/MoldStudio/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/gokmenbulut/MoldStudio/actions/workflows/ci.yml)
![Windows](https://img.shields.io/badge/platform-Windows-blue)
![Development preview](https://img.shields.io/badge/status-development%20preview-orange)
![Price](https://img.shields.io/badge/price-free-brightgreen)

[Downloads](#downloads) · [Features](#features) · [Quick start](#quick-start) · [Documentation](#documentation) · [Roadmap](#roadmap) · [Report a bug](https://github.com/gokmenbulut/MoldStudio/issues/new?template=bug.yml)

> **Desktop preview (0.10.0-dev) · Web development (0.12.0-dev).** MoldStudio is not yet a production-validated CAD/CAM system. Always inspect generated geometry in a slicer and validate mold fit, release, material compatibility and casting with physical samples. Experimental tooling is labeled as such.

## Why MoldStudio?

- Free to use: no paid tiers, subscriptions, accounts, or paid APIs are planned.
- Local-first: models are processed on your own computer, not uploaded to a cloud service.
- Built for real casting workflows: import a master, inspect geometry, generate a mold box, estimate silicone usage, and export STL files.
- Public development: feedback and reproducible bug reports help shape future releases.

## Features

| Feature | Availability |
| --- | --- |
| STL import and inspection | Available |
| Shaded 3D viewport with depth buffering, orbit, pan, zoom and orthographic views | Available |
| Rectangular, round and convex-outline mold boxes | Available |
| Model scale, XYZ rotation and repeated master arrays | Available |
| Silicone volume, weight and 10% reserve estimates for closed masters | Available |
| Envelope-only box generation for unvalidated/open STL models | Available; no silicone estimate |
| Save and reopen STL project settings | Available |
| STL topology diagnostics, component selection and limited repair | Available |
| SVG-based embossed or engraved masters, including round lid spigots | Experimental |
| Cylindrical jar tooling with a separate silicone core and support bridge | Experimental |
| Two-part rigid negatives, alignment pins, pour and vent channels | Experimental |
| Sampled axial undercut screening | Experimental; not a release guarantee |
| Turkish and English interface | Available |
| Windows portable executable and per-user installer build | Development preview |

## Browser application — primary product

**[Open MoldStudio Web](https://moldstudio.vitagratia.com/)** — hosted development preview. The deployed version may lag behind the source repository.

MoldStudio Web uses Three.js for hardware-accelerated STL rendering, a local geometry worker, and the Manifold WebAssembly kernel for solid operations. STL files are read locally; no upload endpoint, account or database is required. This is a mold design workspace, not just a mesh viewer.

Web workflows: import an STL, explicitly select source units (mm/cm/in/m), check the physical size, inspect mesh health, optionally weld nearby vertices and repair winding/duplicate faces while preserving the original, orient/scale it, generate a rectangular/round/adapted silicone casting box, or create an experimental open-face/two-part negative with alignment pins and a pour channel. Inspect the result, download printable binary STL files and a material report. Open-face negatives separate disconnected interior components such as a jar core for inspection and export; automatic core centering/support tooling and logo workflows remain to be ported and validated.

```bash
cd web
npm install
npm run dev
# production static files:
npm run build
```

Open the URL printed by Vite. Deploy the contents of `web/dist/` to any static HTTPS web host (including IIS/Plesk). See [Web deployment guide](docs/WEB-DEPLOYMENT.md). No server-side Python is required. Web CI: [build and test results](https://github.com/gokmenbulut/MoldStudio/actions/workflows/web.yml).

## Downloads

- **[GitHub Releases](https://github.com/gokmenbulut/MoldStudio/releases)** — stable releases will appear here after acceptance testing and license review.
- **[GitHub Actions](https://github.com/gokmenbulut/MoldStudio/actions/workflows/ci.yml)** — development builds. Choose a successful run for the commit you want, then download `MoldStudio-Windows-preview` (portable) or `MoldStudio-Windows-Setup-preview` (installer, when present). GitHub may require sign-in for artifact downloads; artifacts expire.
- **[Source code](https://github.com/gokmenbulut/MoldStudio/archive/refs/heads/main.zip)** — latest development source.

The portable Windows build does not need a separate Python installation. Extract the complete archive and run `MoldStudio.exe` without moving it away from its bundled files. The unsigned installer is a preview and may trigger Windows reputation warnings. Only download builds you can identify and trust.

## Quick start

1. Open MoldStudio and select an STL master on the **Box** tab.
2. The model loads into the shaded viewport automatically. Rotate with the left mouse button, pan with the right mouse button, and zoom using the mouse wheel.
3. Review the mesh status and dimensions. An open or non-manifold STL can be viewed but is not a validated solid.
4. Choose a mold-box shape, silicone clearance, wall, floor and top/bottom gaps. Use the rotation, scale and array settings if needed.
5. Click **Generate mold**. Inspect the translucent box and master; use the view controls and object visibility toggles.
6. Click **Export STL** and choose a new output directory. Import the generated box into your slicer.
7. Check print dimensions, seals, supports and actual material consumption before casting.

For open meshes, explicitly enable **Envelope only** to create a box around the available geometry. The master is exported as unvalidated reference geometry and silicone volume is omitted. Do not treat this mode as mesh repair.

## Install from source

Requires Python 3.11 or 3.12. On Windows, double-click `start-windows.bat`. The first run installs dependencies; subsequent runs can work offline unless dependencies change.

Alternatively:

```powershell
git clone https://github.com/gokmenbulut/MoldStudio.git
cd MoldStudio
py -3 -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe app.py
```

On Linux, use `python3 -m venv .venv` and `.venv/bin/python`; Tkinter may require the distribution's `python3-tk` package. Linux source builds are tested in CI but the public installer targets Windows.

## Command-line usage

```bash
python moldstudio.py examples/sample-master.stl --shape hull --clearance 10 --output box-output
python jar_tooling.py --diameter 80 --height 90 --output jar-output
python split_mold.py examples/sample-master.stl --vent-radius 1 --vent-x 10 --output split-output
python logo.py examples/sample-logo.svg --logo-size 30 --output logo-output
python mesh_quality.py examples/sample-master.stl
python -m unittest discover -s tests -v
```

All dimensions are millimetres unless otherwise specified. STL files have no intrinsic unit information; set the correct scale.

## Documentation

- [User guide](docs/USER-GUIDE.md) — workflows, outputs, limitations and troubleshooting.
- [Roadmap](docs/ROADMAP.md) — priorities before public stable release.
- [Release acceptance checklist](docs/RELEASE-ACCEPTANCE.md) — automated, Windows and physical validation gates.
- [Changelog](CHANGELOG.md) — development milestones.
- [Contributing](CONTRIBUTING.md) — issue reporting and development guidelines.

## Roadmap

The current priority is reliable model handling, a responsive 3D workspace and production validation. Upcoming work includes more advanced mesh repair and component editing, solid modeling and section inspection tools, more mold types, improved project files, physical testing, and a polished Windows release.

See the [detailed roadmap](docs/ROADMAP.md). No stable version or full parity with commercial mold-design software is claimed.

## Feedback and support

Please use [GitHub Issues](https://github.com/gokmenbulut/MoldStudio/issues) to report bugs or propose features. Include the commit/version, OS, steps to reproduce, and expected versus actual output. If possible, attach a small non-confidential sample STL or SVG. Never post private designs or customer data without permission.

## License

MoldStudio is intended to remain free for everyone. The source repository is public; the project owner has not yet selected a source-code redistribution license. Until an explicit license is added, public source visibility does not grant general permission to redistribute or modify the code. Third-party dependencies retain their own licenses. See the bundled dependency notices in Windows preview packages.

---

Developed by **Vita Gratia** · Local-first · Made for the maker community

### Documentation policy

Keep this English README, CHANGELOG.md and relevant user/deployment guides synchronized with every feature change. Update version, availability and limitations with the code; distinguish CI verification from manual hosting and physical casting acceptance. The public web deployment is updated by the maintainer from the tested static publish artifact.
