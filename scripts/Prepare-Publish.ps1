[CmdletBinding()]
param([switch]$BrowserTests)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$publish = Join-Path $root 'publish'
$stage = Join-Path $root ('publish-stage-' + [Guid]::NewGuid().ToString('N'))
$backup = Join-Path $root ('publish-backup-' + [Guid]::NewGuid().ToString('N'))
function Invoke-Checked {
    param([string]$Command, [string[]]$Arguments)
    & $Command @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Command failed (exit $LASTEXITCODE)." }
}
$previousMvc = $env:MOLDSTUDIO_MVC
$previousPublish = $env:MOLDSTUDIO_PUBLISH_DIR
Push-Location $root
try {
    foreach ($cmd in @('node','npm.cmd','dotnet')) { Get-Command $cmd -ErrorAction Stop | Out-Null }
    $nodeVersion = (& node --version)
    if ($LASTEXITCODE -ne 0 -or $nodeVersion -notmatch '^v(22|24)\.') { throw "Node.js 22.x or 24.x required; found $nodeVersion." }
    Write-Host "Node.js: $nodeVersion"
    $sdks = & dotnet --list-sdks
    if ($LASTEXITCODE -ne 0 -or -not ($sdks -match '^10\.')) { throw '.NET 10 SDK is required.' }
    $selectedSdk = & dotnet --version
    if ($LASTEXITCODE -ne 0 -or $selectedSdk -notmatch '^10\.') { throw 'The repository must resolve a .NET 10 SDK. Check global.json and dotnet --list-sdks.' }
    Write-Host "Selected .NET SDK: $selectedSdk"
    Push-Location (Join-Path $root 'web')
    try {
        Invoke-Checked 'npm.cmd' @('install','--no-audit','--no-fund')
        Invoke-Checked 'npm.cmd' @('test')
        Invoke-Checked 'npm.cmd' @('run','build:mvc')
    } finally { Pop-Location }
    Invoke-Checked 'dotnet' @('publish','server/MoldStudio.Web/MoldStudio.Web.csproj','-c','Release','-o',$stage,'--no-self-contained')
    foreach ($file in @('web.config','MoldStudio.Web.dll','MoldStudio.Web.runtimeconfig.json','appsettings.json')) {
        if (-not (Test-Path (Join-Path $stage $file) -PathType Leaf)) { throw "Missing $file" }
    }
    $assets = Join-Path $stage 'wwwroot/studio/assets'
    if (-not (Get-ChildItem $assets -Filter '*.wasm' -File)) { throw 'WASM asset missing.' }
    if (Test-Path (Join-Path $stage 'index.html')) { throw 'Unexpected root static index.' }
    if ($BrowserTests) {
        Push-Location (Join-Path $root 'web')
        try {
            Invoke-Checked 'npx.cmd' @('playwright','install','chromium')
            $env:MOLDSTUDIO_MVC = '1'
            $env:MOLDSTUDIO_PUBLISH_DIR = $stage
            Invoke-Checked 'npm.cmd' @('run','test:browser')
        } finally { Pop-Location }
    }
    Invoke-Checked 'node' @('web/scripts/publish-manifest.mjs',$stage)
    if (Test-Path $publish) { Move-Item -LiteralPath $publish -Destination $backup }
    try { Move-Item -LiteralPath $stage -Destination $publish }
    catch {
        if ((Test-Path $backup) -and -not (Test-Path $publish)) { Move-Item -LiteralPath $backup -Destination $publish }
        throw
    }
    if (Test-Path $backup) { Remove-Item -LiteralPath $backup -Recurse -Force }
    Write-Host "PUBLISH PASS: $publish" -ForegroundColor Green
    if (-not $BrowserTests) { Write-Host 'Browser tests were not requested; use -BrowserTests for full local acceptance.' }
} finally {
    $env:MOLDSTUDIO_MVC = $previousMvc
    $env:MOLDSTUDIO_PUBLISH_DIR = $previousPublish
    if (Test-Path $stage) { Remove-Item -LiteralPath $stage -Recurse -Force }
    Pop-Location
}
