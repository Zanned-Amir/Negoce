<#
  Negoce - build an update package for a client PC (run this on the DEV PC).

  Produces:  release\negoce-update-<date>.zip
  Contents:  backend\dist, frontend\build, both package.json/package-lock.json,
             update-client.ps1 / update-client.bat, VERSION.txt

  Usage (from the repo root or anywhere):
    powershell -ExecutionPolicy Bypass -File scripts\windows\make-update-package.ps1
    powershell -ExecutionPolicy Bypass -File scripts\windows\make-update-package.ps1 -ApiUrl http://localhost:3000/api
    powershell -ExecutionPolicy Bypass -File scripts\windows\make-update-package.ps1 -SkipBuild
#>
param(
  # Value baked into the frontend build (VITE_API_URL).
  # Default: frontend\.env* if present, else http://localhost:3000/api
  [string]$ApiUrl = "",
  # Re-use the existing backend\dist and frontend\build instead of rebuilding.
  [switch]$SkipBuild
)

$ErrorActionPreference = "Stop"

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$Backend  = Join-Path $RepoRoot "backend"
$Frontend = Join-Path $RepoRoot "frontend"

function Step($msg) { Write-Host ""; Write-Host "==> $msg" -ForegroundColor Cyan }

function Invoke-Npm([string]$dir, [string[]]$npmArgs) {
  Push-Location $dir
  try {
    & npm.cmd @npmArgs
    if ($LASTEXITCODE -ne 0) { throw "npm $($npmArgs -join ' ') failed in $dir" }
  } finally { Pop-Location }
}

# ---------------------------------------------------------------- build
if (-not $SkipBuild) {
  Step "Building backend"
  Invoke-Npm $Backend @("run", "build")

  Step "Building frontend"
  # The API URL is baked into the frontend bundle at build time.
  if ($ApiUrl) {
    $env:VITE_API_URL = $ApiUrl
  } elseif (-not $env:VITE_API_URL -and -not (Get-ChildItem $Frontend -Filter ".env*" -ErrorAction SilentlyContinue)) {
    $env:VITE_API_URL = "http://localhost:3000/api"
  }
  if ($env:VITE_API_URL) { Write-Host "VITE_API_URL = $env:VITE_API_URL" }
  Invoke-Npm $Frontend @("run", "build")
}

foreach ($p in @("$Backend\dist\main.js", "$Frontend\build\server\index.js")) {
  if (-not (Test-Path $p)) { throw "Missing build output: $p" }
}

# ---------------------------------------------------------------- stage
$Stamp   = Get-Date -Format "yyyyMMdd-HHmm"
$Release = Join-Path $RepoRoot "release"
$Stage   = Join-Path $Release "negoce-update-$Stamp"
$Zip     = "$Stage.zip"

Step "Staging files in $Stage"
if (Test-Path $Stage) { Remove-Item $Stage -Recurse -Force }
New-Item -ItemType Directory -Force "$Stage\backend", "$Stage\frontend" | Out-Null

Copy-Item "$Backend\dist" "$Stage\backend\dist" -Recurse
Copy-Item "$Backend\package.json", "$Backend\package-lock.json" "$Stage\backend\"
Copy-Item "$Frontend\build" "$Stage\frontend\build" -Recurse
Copy-Item "$Frontend\package.json", "$Frontend\package-lock.json" "$Stage\frontend\"
Copy-Item "$PSScriptRoot\update-client.ps1", "$PSScriptRoot\update-client.bat" $Stage

$commit = ""
try { $commit = (& git -C $RepoRoot rev-parse --short HEAD 2>$null) } catch {}
$dirty = ""
try { if (& git -C $RepoRoot status --porcelain 2>$null) { $dirty = " (+ uncommitted changes)" } } catch {}
@(
  "Negoce update package",
  "Built : $(Get-Date -Format 'yyyy-MM-dd HH:mm')",
  "Commit: $commit$dirty"
) | Set-Content -Encoding ASCII "$Stage\VERSION.txt"

Step "Creating $Zip"
if (Test-Path $Zip) { Remove-Item $Zip -Force }
Compress-Archive -Path "$Stage\*" -DestinationPath $Zip
Remove-Item $Stage -Recurse -Force

Write-Host ""
Write-Host "Done: $Zip" -ForegroundColor Green
Write-Host "Send this zip to the client, extract it, and double-click update-client.bat"
