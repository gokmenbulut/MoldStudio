# MoldStudio Web — ASP.NET Core MVC deployment

The primary application is now ASP.NET Core MVC on .NET 10, with Vite/Three.js/Manifold WASM assets. All STL processing stays in the browser. The supported production deployment is the MVC publish directory.

## Build locally

Install Node.js 22.x or 24.x and the .NET 10 SDK. From the repository root:

```bash
cd web
npm install
npm test
npm run build:mvc
cd ..
dotnet publish server/MoldStudio.Web -c Release -o publish --no-self-contained
```

The frontend build generates the Razor workspace and hashed static assets from the canonical HTML. Repeat it after frontend changes. The MVC publish contains the application DLL, runtime configuration, web.config, appsettings and wwwroot/studio/assets.

## IIS / Plesk deployment

1. Confirm that the Windows host has the .NET 10 ASP.NET Core Hosting Bundle (ASP.NET Core Module V2) and the hosting provider allows in-process ASP.NET Core applications. A .NET SDK on the hosting server is not required.
2. Back up the current document root and configuration before changing anything.
3. Configure the domain as an IIS application, with a dedicated application pool, No Managed Code, and matching process/runtime architecture (normally x64). In shared Plesk hosting, ask the provider if these settings are unavailable.
4. Stop the application or use a temporary app_offline.htm during replacement. Replace the application files with the **contents of the tested MVC publish directory**, including its web.config. Keep backups outside the public document root. Do not overwrite unrelated hosting configuration without checking it.
5. Remove app_offline.htm after upload, start the app, and use HTTPS. The application serves .wasm as application/wasm. No separate IIS WASM mapping is needed for files served through MVC.
6. Open https://moldstudio.vitagratia.com/ and verify the version. Check /api/status (JSON) and /health (Healthy). Import the sample and generate/download a mold, then test a real STL.
7. If IIS reports 500.31, check the installed ASP.NET Core runtime and architecture; if 500.19, check configuration/module availability. For startup failures, use the hosting provider's application logs. Do not expose diagnostic logs publicly or leave stdout logging enabled indefinitely.
8. Roll back to the last backed-up working publish if startup or verification fails.

CI publishes the framework-dependent application as MoldStudio-IIS-Publish. It is tested on Kestrel with the actual production publish output, not on the live IIS host. The maintainer verified live IIS `/api/status` and `/health` for v0.14.0-dev on 2026-12-11. Only the maintainer deploys to the public site.

## Current limitations

No database or account requirement. Conservative repair cannot reconstruct arbitrary missing geometry. Negative molds remain experimental and require physical release, fit and material checks. Separated interior components are not yet automatically supported or centered.

## Browser security policy

The MVC host serves a restrictive document CSP. Manifold's current Emscripten/Embind bindings require JavaScript string evaluation inside the dedicated geometry worker. The server permits it only on the generated geometry worker script response, not the document or other assets. If an external proxy or IIS adds another restrictive CSP to the worker, the browser may refuse mold generation; check developer tools before changing the policy. Do not broadly enable unsafe-eval on the document.

## Local Windows publish

From the repository root run `powershell -NoProfile -File .\scripts\Prepare-Publish.ps1`. The script requires Node.js 22.x or 24.x and .NET 10 SDK locally, tests geometry, builds the frontend, publishes to a staging directory and validates the expected output before replacing the repository's publish folder. Add `-BrowserTests` to execute Chromium tests against the staged publish before finalizing. Upload only publish contents to Plesk. Section view is visual only, and the optional vent in split mode is user-positioned, not automatic air-flow analysis.

For subsequent updates use `powershell -NoProfile -File .\scripts\Update-Publish.ps1 -BrowserTests` from the repository root. It refuses dirty tracked changes and non-main branches, uses a fast-forward pull, and only signals deployment readiness after the child publish succeeds. A failed build can leave an older publish folder intact; never deploy that folder as the new version. MVC browser tests must start the requested publish host rather than reusing an existing server on port 5187.

The repository selects .NET 10 through `global.json`; installed newer major SDKs need not be removed. Browser acceptance uses a single worker and a 20-second default assertion timeout (explicit longer operation limits remain). This is intended to reduce timing failures on software-rendered WebGL hosts; failed tests still block publish.

## Publish identity

The tested publish directory includes `publish-manifest.json`, which records version, source commit, relative file paths, byte counts and SHA-256 checksums. The manifest excludes itself and is verified against the files when generated. GitHub CI supplies the publish directory as its standard artifact; local Windows generation creates the directory without a separate ZIP. Deploy only the directory contents, not source files.
