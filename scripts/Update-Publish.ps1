[CmdletBinding()]
param([switch]$BrowserTests)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Push-Location $root
try {
    $branch = & git branch --show-current
    if ($LASTEXITCODE -ne 0 -or $branch -ne 'main') { throw 'main branch must be active.' }
    $changes = & git status --porcelain --untracked-files=no
    if ($LASTEXITCODE -ne 0) { throw 'git status failed.' }
    if ($changes) { throw 'Uncommitted tracked changes found. No files were reset.' }
    & git pull --ff-only origin main
    if ($LASTEXITCODE -ne 0) { throw 'git pull failed.' }
    & git log -1 --oneline
    if ($LASTEXITCODE -ne 0) { throw 'git log failed.' }
    $argsForPublish = @('-NoProfile','-ExecutionPolicy','Bypass','-File',(Join-Path $root 'scripts\Prepare-Publish.ps1'))
    if ($BrowserTests) { $argsForPublish += '-BrowserTests' }
    & powershell.exe @argsForPublish
    if ($LASTEXITCODE -ne 0) { throw 'Publish failed. Do not deploy the existing publish directory.' }
    $publish = Join-Path $root 'publish'
    if (-not (Test-Path (Join-Path $publish 'MoldStudio.Web.dll') -PathType Leaf)) { throw 'Publish DLL missing.' }
    Write-Host "READY TO DEPLOY: $publish" -ForegroundColor Green
} finally {
    Pop-Location
}
