# Contributing to MoldStudio

Report reproducible issues with version, browser/OS, steps and expected/actual results. Share only models you have permission to publish.

## Development
The maintainer works on main. Discuss proposed changes before submitting code. The source redistribution license is pending; public visibility alone does not grant redistribution rights.

Use Node.js 22.x or 24.x and .NET 10 SDK:
```bash
cd web
npm install
npm test
npm run build:mvc
cd ..
dotnet publish server/MoldStudio.Web -c Release -o publish --no-self-contained
```
For local Windows acceptance use `powershell -NoProfile -File .\scripts\Prepare-Publish.ps1 -BrowserTests`. Keep source models local, preserve original meshes, reject invalid solid computations, and label experimental outputs. Update README, changelog and relevant guides in the same commit.

Keep discussion respectful and avoid confidential or copyrighted material without permission.
