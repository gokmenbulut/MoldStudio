# MoldStudio Web deployment

The browser application is in `web/`; the existing Python desktop application remains intact. Web is the primary product direction. All model processing is client-side, with a Web Worker for geometry operations and WebAssembly for solid booleans. Use a modern WebGL 2 browser.

## Local development

Node.js 22, then:
```bash
cd web
npm install
npm run dev
```

## Production build
```bash
npm run build
npm run preview
```
The build produces static HTML, JS, CSS and WASM files in `web/dist/`. GitHub Actions also produces the `MoldStudio-Web-Publish` artifact after tests pass. Extract the full artifact and upload its contents into the site document root. Do not upload node_modules or source files to production.

## IIS / Plesk

Create a static website or subdomain, set its document root, and upload all compiled files. Enable HTTPS and the default document index.html. If IIS refuses .wasm, register MIME type application/wasm for .wasm (only if not already registered). No server-side Node or Python, database, API keys, or ASP.NET runtime are required. The Vite relative base supports subfolder hosting. Use HTTP(S), not file://.

## Limitations

The initial web preview includes silicone casting boxes, open-face negatives and experimental two-part rigid negatives. It does not yet include all desktop tools, automatic centering/support for separated hollow-container cores, arbitrary parting curves, repair, vent networks, or a physical release guarantee. GPU rendering does not repair malformed STL topology. Open meshes are viewable and can generate a box in envelope-only mode without a silicone estimate.

## Verification

Run `npm test`, `npm run build`, then `npx playwright install chromium` and `npm run test:browser`. Browser tests exercise the actual WebGL viewer and worker-generated mold download. Final production acceptance still requires testing real user STL files, checking the printed parts in a slicer, and physical casting tests.

Open-face negative mode separates disconnected interior components (such as a hollow jar's inner core) into individual STL files. They are experimental negative reference shapes, not a fully engineered casting fixture. Inspect interior components to distinguish intended cores from trapped pockets.

## Public preview

The maintainer hosts MoldStudio at https://moldstudio.vitagratia.com/. Upload the tested artifact to the existing document root; keep the versioned assets and index.html together. Use a hard refresh after updating. Source units are explicit; choose cm for a source dimension of 7.5 representing 75 mm. Limited local mesh repair is opt-in and does not reconstruct missing surfaces.
