<#
  Negoce - update an existing installation on the CLIENT PC.

  Run it from the extracted update package (double-click update-client.bat).

  What it does:
    1. Finds the installed app (packaged "Negoce Launcher" or source folder)
    2. Stops the launcher and the backend/frontend (ports 3000 / 4000)
    3. Backs up the PostgreSQL database (pg_dump from the Docker container)
    4. Backs up the current backend\dist and frontend\build
    5. Installs the new version (rolls back automatically if it fails)
    6. Starts the launcher again and checks the backend health

  The database schema is upgraded automatically when the backend starts
  (new columns are added, existing invoices get an invoice number).
  backend\.env and all data are kept as they are.

  Options:
    -AppDir "C:\...\Negoce Launcher"   install folder (asked if not found)
    -SkipDbBackup                      do not dump the database
    -NoStart                           do not restart the app at the end
#>
param(
  [string]$AppDir = "",
  [switch]$SkipDbBackup,
  [switch]$NoStart,
  # project-folder mode: branch to pull from GitHub before building
  [string]$Branch = "main",
  # project-folder mode: do not run "git pull" (build the code as it is)
  [switch]$NoPull
)

$ErrorActionPreference = "Stop"
$Pkg = $PSScriptRoot

function Step($msg) { Write-Host ""; Write-Host "==> $msg" -ForegroundColor Cyan }
function Ok($msg)   { Write-Host "    $msg" -ForegroundColor Green }
function Warn($msg) { Write-Host "    $msg" -ForegroundColor Yellow }

# Runs a native command and returns its exit code. Its stderr is captured
# instead of thrown: under PowerShell 5.1 a redirected native stderr line
# (git progress, "docker info" when Docker is stopped...) is a terminating
# error when $ErrorActionPreference is "Stop".
function Invoke-Native([string]$exe, [string[]]$exeArgs, [switch]$Quiet) {
  $old = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  try {
    $out = & $exe @exeArgs 2>&1
    $code = $LASTEXITCODE
  } finally { $ErrorActionPreference = $old }
  if (-not $Quiet) { $out | ForEach-Object { Write-Host "    $_" } }
  $script:LastNativeOutput = $out
  return $code
}

function Confirm-Continue($question) {
  $a = Read-Host "$question (y/N)"
  return ($a -match '^(y|yes|o|oui)$')
}

# ------------------------------------------------------------------ package check
# Two ways to run this script:
#   - from an extracted update zip  -> copies the pre-built backend\dist + frontend\build
#   - from inside the project (<project>\scripts\windows, after "git pull")
#                                   -> installs dependencies and builds in place
$RepoRoot = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$HasPackage = (Test-Path "$Pkg\backend\dist\main.js") -and (Test-Path "$Pkg\frontend\build\server\index.js")
$BuildInPlace = (-not $HasPackage) -and (Test-Path "$RepoRoot\backend\package.json") -and (Test-Path "$RepoRoot\frontend\package.json")

if ($BuildInPlace) {
  Write-Host "Running from the project folder: $RepoRoot (will build in place)"
  if (-not $AppDir) { $AppDir = $RepoRoot }
} elseif (-not $HasPackage) {
  throw "This update package is incomplete: backend\dist or frontend\build is missing in $Pkg."
}
if (Test-Path "$Pkg\VERSION.txt") { Get-Content "$Pkg\VERSION.txt" | ForEach-Object { Write-Host $_ } }

# ------------------------------------------------------------------ 0. git pull
if ($BuildInPlace -and -not $NoPull) {
  Step "Getting the latest version from GitHub (branch $Branch)"
  $git = (Get-Command git -ErrorAction SilentlyContinue).Source
  if (-not $git -or -not (Test-Path "$RepoRoot\.git")) {
    Warn "git is not installed or this folder is not a git clone - building the code as it is."
  } else {
    $selfHashBefore = (Get-FileHash $PSCommandPath -Algorithm SHA256).Hash
    $pullOk = $false
    Push-Location $RepoRoot
    try {
      if ((Invoke-Native $git @("fetch", "--prune", "origin") -Quiet) -ne 0) {
        throw "git fetch failed (no internet?): $($script:LastNativeOutput -join ' ')"
      }
      # npm install rewrites the lock files: those are not real local changes
      [void](Invoke-Native $git @("checkout", "--", "package-lock.json", "backend/package-lock.json", "frontend/package-lock.json") -Quiet)
      [void](Invoke-Native $git @("status", "--porcelain", "--untracked-files=no") -Quiet)
      if ($script:LastNativeOutput) {
        $stamp0 = Get-Date -Format "yyyyMMdd-HHmmss"
        [void](Invoke-Native $git @("stash", "push", "-m", "update-client $stamp0") -Quiet)
        Warn "Local code changes were put aside (see: git stash list)."
      }
      [void](Invoke-Native $git @("rev-parse", "--abbrev-ref", "HEAD") -Quiet)
      if ("$($script:LastNativeOutput)".Trim() -ne $Branch) {
        if ((Invoke-Native $git @("checkout", $Branch) -Quiet) -ne 0) {
          throw "cannot switch to branch ${Branch}: $($script:LastNativeOutput -join ' ')"
        }
        Ok "Switched to branch $Branch"
      }
      [void](Invoke-Native $git @("rev-parse", "HEAD") -Quiet); $before = "$($script:LastNativeOutput)".Trim()
      if ((Invoke-Native $git @("pull", "--ff-only", "origin", $Branch) -Quiet) -ne 0) {
        throw "git pull failed: $($script:LastNativeOutput -join ' ')"
      }
      [void](Invoke-Native $git @("rev-parse", "HEAD") -Quiet); $after = "$($script:LastNativeOutput)".Trim()
      if ($before -eq $after) {
        Ok "Already up to date ($($after.Substring(0, 7)))"
      } else {
        Ok "Updated to $($after.Substring(0, 7)). New changes:"
        [void](Invoke-Native $git @("log", "--oneline", "--no-decorate", "$before..$after"))
      }
      $pullOk = $true
    } catch {
      Warn $_.Exception.Message
    } finally { Pop-Location }

    if (-not $pullOk -and -not (Confirm-Continue "Could not get the latest version. Continue with the code already on this PC?")) {
      throw "Update cancelled. Nothing was changed."
    }

    # this script itself was updated by the pull: run the new version
    if ($pullOk -and (Get-FileHash $PSCommandPath -Algorithm SHA256).Hash -ne $selfHashBefore) {
      Ok "The update script itself changed - restarting it..."
      $passArgs = @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", $PSCommandPath, "-NoPull", "-Branch", $Branch)
      if ($AppDir -and $AppDir -ne $RepoRoot) { $passArgs += @("-AppDir", $AppDir) }
      if ($SkipDbBackup) { $passArgs += "-SkipDbBackup" }
      if ($NoStart) { $passArgs += "-NoStart" }
      & powershell.exe @passArgs
      exit $LASTEXITCODE
    }
  }
}

# one-click button: desktop shortcut to this update (project-folder mode)
if ($BuildInPlace) {
  try {
    $desktop = [Environment]::GetFolderPath("Desktop")
    $lnkPath = Join-Path $desktop "Mettre a jour Negoce.lnk"
    if (-not (Test-Path $lnkPath)) {
      $shell = New-Object -ComObject WScript.Shell
      $lnk = $shell.CreateShortcut($lnkPath)
      $lnk.TargetPath = Join-Path $PSScriptRoot "update-client.bat"
      $lnk.WorkingDirectory = $PSScriptRoot
      $icon = Join-Path $RepoRoot "electron\icon.ico"
      if (Test-Path $icon) { $lnk.IconLocation = $icon }
      $lnk.Description = "Mettre a jour Negoce (git pull + build + redemarrage)"
      $lnk.Save()
      Ok "Desktop shortcut created: 'Mettre a jour Negoce'"
    }
  } catch { Warn "Could not create the desktop shortcut: $($_.Exception.Message)" }
}

# ------------------------------------------------------------------ 1. locate install
Step "Locating the installed application"

function Resolve-Install([string]$dir) {
  if (-not $dir -or -not (Test-Path $dir)) { return $null }
  $dir = (Resolve-Path $dir).Path
  # packaged with electron-builder:  <dir>\Negoce Launcher.exe + <dir>\resources\backend
  if (Test-Path "$dir\resources\backend\dist") {
    return @{ Mode = "packaged"; Root = $dir; Runtime = "$dir\resources"; Exe = "$dir\Negoce Launcher.exe" }
  }
  # source folder started with "npm run launcher":  <dir>\backend + <dir>\frontend
  if ((Test-Path "$dir\backend\package.json") -and (Test-Path "$dir\frontend\package.json")) {
    return @{ Mode = "source"; Root = $dir; Runtime = $dir; Exe = $null }
  }
  # user pointed at the resources folder itself
  if ((Split-Path $dir -Leaf) -eq "resources" -and (Test-Path "$dir\backend\dist")) {
    return Resolve-Install (Split-Path $dir -Parent)
  }
  return $null
}

$candidates = @()
if ($AppDir) { $candidates += $AppDir }
$running = Get-Process -Name "Negoce Launcher" -ErrorAction SilentlyContinue | Select-Object -First 1
if ($running -and $running.Path) {
  $script:RunningLauncherDir = Split-Path $running.Path -Parent
  $candidates += $script:RunningLauncherDir
}
$candidates += @(
  "$env:LOCALAPPDATA\Programs\Negoce Launcher",
  "$env:ProgramFiles\Negoce Launcher",
  "$env:USERPROFILE\Desktop\Negoce Launcher",
  "$env:USERPROFILE\Desktop\win-unpacked",
  "$env:USERPROFILE\Desktop\Negoce",
  "C:\Negoce", "D:\Negoce"
)

$Install = $null
foreach ($c in $candidates) { $Install = Resolve-Install $c; if ($Install) { break } }
while (-not $Install) {
  $typed = Read-Host "Install folder not found. Paste the folder that contains 'Negoce Launcher.exe' (or the project folder)"
  if (-not $typed) { throw "No install folder given." }
  $Install = Resolve-Install ($typed.Trim('"', ' '))
  if (-not $Install) { Warn "Not a Negoce install: $typed" }
}

$Runtime     = $Install.Runtime
$BackendDir  = "$Runtime\backend"
$FrontendDir = "$Runtime\frontend"
Ok "Found ($($Install.Mode)): $($Install.Root)"

if (-not (Test-Path "$BackendDir\.env")) { Warn "backend\.env not found - the app may not start. It is NOT touched by this update." }

# ------------------------------------------------------------------ 2. stop app
Step "Stopping the application"

Get-Process -Name "Negoce Launcher" -ErrorAction SilentlyContinue | ForEach-Object {
  Write-Host "    stopping launcher (pid $($_.Id))"
  Stop-Process -Id $_.Id -Force -ErrorAction SilentlyContinue
}
if ($Install.Mode -eq "source") {
  Get-Process -Name "electron" -ErrorAction SilentlyContinue |
    Where-Object { $_.Path -and $_.Path.StartsWith($Install.Root, [StringComparison]::OrdinalIgnoreCase) } |
    ForEach-Object { Stop-Process -Id $_.Id -Force -ErrorAction SilentlyContinue }
}

foreach ($port in 3000, 4000) {
  $conns = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
  foreach ($c in $conns) {
    $proc = Get-Process -Id $c.OwningProcess -ErrorAction SilentlyContinue
    if ($proc -and $proc.ProcessName -eq "node") {
      Write-Host "    stopping node on port $port (pid $($proc.Id))"
      Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
    } elseif ($proc) {
      Warn "port $port is used by '$($proc.ProcessName)' (pid $($proc.Id)) - not stopped"
    }
  }
}
Start-Sleep -Seconds 2
Ok "Stopped"

# ------------------------------------------------------------------ 3. database backup
$Stamp     = Get-Date -Format "yyyyMMdd-HHmmss"
$BackupDir = Join-Path $Install.Root "update-backups\$Stamp"
New-Item -ItemType Directory -Force $BackupDir | Out-Null

function Read-DotEnv([string]$file) {
  $h = @{}
  if (Test-Path $file) {
    foreach ($line in Get-Content $file) {
      if ($line -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$') {
        $h[$Matches[1]] = $Matches[2].Trim('"', "'")
      }
    }
  }
  return $h
}

function Get-DockerExe {
  $cmd = Get-Command docker -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $p = "$env:ProgramFiles\Docker\Docker\resources\bin\docker.exe"
  if (Test-Path $p) { return $p }
  return $null
}

function Test-Docker($docker) {
  return ((Invoke-Native $docker @("info") -Quiet) -eq 0)
}

if ($SkipDbBackup) {
  Warn "Database backup skipped (-SkipDbBackup)"
} else {
  Step "Backing up the database"
  $dbOk = $false
  try {
    $docker = Get-DockerExe
    if (-not $docker) { throw "Docker is not installed or not in PATH." }

    if (-not (Test-Docker $docker)) {
      $desk = "$env:ProgramFiles\Docker\Docker\Docker Desktop.exe"
      if (Test-Path $desk) { Write-Host "    starting Docker Desktop..."; Start-Process $desk }
      for ($i = 0; $i -lt 40 -and -not (Test-Docker $docker); $i++) { Start-Sleep -Seconds 3 }
      if (-not (Test-Docker $docker)) { throw "Docker Desktop is not running." }
    }

    $compose = @("$Runtime\docker-compose.yml", "$BackendDir\docker-compose.yml") |
      Where-Object { Test-Path $_ } | Select-Object -First 1
    if (-not $compose) { throw "docker-compose.yml not found." }

    & $docker compose -f $compose up -d database | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Could not start the database container." }

    $envVars = Read-DotEnv "$BackendDir\.env"
    $dbUser  = $envVars["DATABASE_USER"]
    $dbName  = $envVars["DATABASE_NAME"]
    $userArg = if ($dbUser) { $dbUser } else { '$POSTGRES_USER' }
    $nameArg = if ($dbName) { $dbName } else { '$POSTGRES_DB' }

    $ready = $false
    for ($i = 0; $i -lt 30; $i++) {
      if ((Invoke-Native $docker @("compose", "-f", $compose, "exec", "-T", "database", "sh", "-c", "pg_isready -U $userArg") -Quiet) -eq 0) { $ready = $true; break }
      Start-Sleep -Seconds 2
    }
    if (-not $ready) { throw "The database did not become ready." }

    & $docker compose -f $compose exec -T database sh -c "pg_dump -U $userArg -d $nameArg -Fc -f /tmp/negoce-backup.dump"
    if ($LASTEXITCODE -ne 0) { throw "pg_dump failed." }

    $dumpFile = Join-Path $BackupDir "database.dump"
    & $docker compose -f $compose cp "database:/tmp/negoce-backup.dump" $dumpFile
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path $dumpFile) -or (Get-Item $dumpFile).Length -eq 0) {
      throw "Could not copy the dump out of the container."
    }
    [void](Invoke-Native $docker @("compose", "-f", $compose, "exec", "-T", "database", "rm", "-f", "/tmp/negoce-backup.dump") -Quiet)

    Ok "Saved $dumpFile ($([math]::Round((Get-Item $dumpFile).Length / 1KB)) KB)"
    $dbOk = $true
  } catch {
    Warn "Database backup failed: $($_.Exception.Message)"
  }
  if (-not $dbOk -and -not (Confirm-Continue "Continue the update WITHOUT a database backup?")) {
    throw "Update cancelled. Nothing was changed."
  }
}

# ------------------------------------------------------------------ 4. file backup
Step "Backing up the current version to $BackupDir"
$toBackup = @(
  @{ Src = "$BackendDir\dist";               Dst = "$BackupDir\backend\dist" },
  @{ Src = "$BackendDir\package.json";       Dst = "$BackupDir\backend\package.json" },
  @{ Src = "$BackendDir\package-lock.json";  Dst = "$BackupDir\backend\package-lock.json" },
  @{ Src = "$FrontendDir\build";             Dst = "$BackupDir\frontend\build" },
  @{ Src = "$FrontendDir\package.json";      Dst = "$BackupDir\frontend\package.json" },
  @{ Src = "$FrontendDir\package-lock.json"; Dst = "$BackupDir\frontend\package-lock.json" }
)
foreach ($b in $toBackup) {
  if (Test-Path $b.Src) {
    New-Item -ItemType Directory -Force (Split-Path $b.Dst -Parent) | Out-Null
    Copy-Item $b.Src $b.Dst -Recurse -Force
  }
}
Ok "Done"

# ------------------------------------------------------------------ 5. install
function Restore-Backup {
  Warn "Restoring the previous version..."
  foreach ($b in $toBackup) {
    if (Test-Path $b.Dst) {
      if (Test-Path $b.Src) { Remove-Item $b.Src -Recurse -Force -ErrorAction SilentlyContinue }
      Copy-Item $b.Dst $b.Src -Recurse -Force
    }
  }
  Warn "Previous version restored."
}

function Get-FileHashOrEmpty([string]$f) {
  if (Test-Path $f) { return (Get-FileHash $f -Algorithm SHA256).Hash }
  return ""
}

function Update-Dependencies([string]$target, [string]$source, [string]$label) {
  $old = Get-FileHashOrEmpty "$target\package-lock.json"
  $new = Get-FileHashOrEmpty "$source\package-lock.json"
  if ($new -and $old -eq $new -and (Test-Path "$target\node_modules")) {
    Ok "$label dependencies unchanged"
    return
  }
  Copy-Item "$source\package.json", "$source\package-lock.json" $target -Force
  Write-Host "    installing $label dependencies (needs internet)..."
  Push-Location $target
  try {
    & npm.cmd install --no-audit --no-fund --loglevel=error
    if ($LASTEXITCODE -ne 0) { throw "npm install failed for $label" }
  } finally { Pop-Location }
  Ok "$label dependencies installed"
}

function Invoke-NpmIn([string]$dir, [string[]]$npmArgs) {
  Push-Location $dir
  try {
    & npm.cmd @npmArgs
    if ($LASTEXITCODE -ne 0) { throw "npm $($npmArgs -join ' ') failed in $dir" }
  } finally { Pop-Location }
}

# A packaged "Negoce Launcher.exe" runs its OWN copy of the app in
# <exe folder>\resources\backend|frontend, not the project folder.
# When building in place we must refresh those copies too.
function Find-PackagedLaunchers {
  $dirs = @("$RepoRoot\dist\win-unpacked") + $candidates
  if ($script:RunningLauncherDir) { $dirs = @($script:RunningLauncherDir) + $dirs }
  # desktop / start-menu shortcuts pointing to the launcher
  try {
    $shell = New-Object -ComObject WScript.Shell
    $lnkDirs = @([Environment]::GetFolderPath("Desktop"), [Environment]::GetFolderPath("CommonDesktopDirectory"),
                 "$env:APPDATA\Microsoft\Windows\Start Menu\Programs")
    foreach ($d in $lnkDirs) {
      Get-ChildItem $d -Filter "*.lnk" -Recurse -ErrorAction SilentlyContinue | ForEach-Object {
        $t = $shell.CreateShortcut($_.FullName).TargetPath
        if ($t -and $t -like "*Negoce Launcher.exe") { $dirs += (Split-Path $t -Parent) }
      }
    }
  } catch {}
  $found = @()
  foreach ($d in $dirs) {
    if ($d -and (Test-Path "$d\Negoce Launcher.exe") -and (Test-Path "$d\resources\backend")) {
      $full = (Resolve-Path $d).Path
      if ($found -notcontains $full) { $found += $full }
    }
  }
  return $found
}

function Sync-Folder([string]$src, [string]$dst) {
  & robocopy.exe $src $dst /MIR /MT:8 /R:2 /W:1 /NFL /NDL /NJH /NJS /NP | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "copy failed: $src -> $dst (robocopy $LASTEXITCODE)" }
}

function Sync-NodeModules([string]$src, [string]$dst, [string]$label) {
  $a = Get-FileHashOrEmpty "$src\node_modules\.package-lock.json"
  $b = Get-FileHashOrEmpty "$dst\node_modules\.package-lock.json"
  if ($a -and $a -eq $b) { return }
  Write-Host "    copying $label node_modules (first time can take a few minutes)..."
  Sync-Folder "$src\node_modules" "$dst\node_modules"
}

function Update-PackagedLaunchers {
  $launchers = @(Find-PackagedLaunchers)
  if (-not $launchers.Count) { return @() }
  $i = 0
  foreach ($l in $launchers) {
    $i++
    $res = "$l\resources"
    Write-Host "    updating packaged launcher: $l"
    $bk = "$BackupDir\packaged-$i"
    foreach ($sub in "backend\dist", "frontend\build") {
      if (Test-Path "$res\$sub") {
        New-Item -ItemType Directory -Force (Split-Path "$bk\$sub" -Parent) | Out-Null
        Copy-Item "$res\$sub" "$bk\$sub" -Recurse -Force
      }
    }
    Sync-Folder "$BackendDir\dist"   "$res\backend\dist"
    Sync-Folder "$FrontendDir\build" "$res\frontend\build"
    Sync-NodeModules $BackendDir  "$res\backend"  "backend"
    Sync-NodeModules $FrontendDir "$res\frontend" "frontend"
    # keep the launcher's .env, but give it one if it has none
    if (-not (Test-Path "$res\backend\.env") -and (Test-Path "$BackendDir\.env")) {
      Copy-Item "$BackendDir\.env" "$res\backend\.env"
    }
    Ok "packaged launcher updated (backup: $bk)"
  }
  return $launchers
}

Step "Installing the new version"
try {
  if ($BuildInPlace) {
    if ((Resolve-Path $Install.Root).Path -ne (Resolve-Path $RepoRoot).Path) {
      throw "The script is in $RepoRoot but the install is $($Install.Root). Run update-client.bat from the install's own scripts\windows folder."
    }
    Write-Host "    installing backend dependencies (needs internet)..."
    Invoke-NpmIn $BackendDir @("install", "--no-audit", "--no-fund", "--loglevel=error")
    Write-Host "    building backend..."
    Invoke-NpmIn $BackendDir @("run", "build")
    if (-not (Test-Path "$BackendDir\dist\main.js")) { throw "backend build produced no dist\main.js" }
    Ok "backend built"

    Write-Host "    installing frontend dependencies (needs internet)..."
    Invoke-NpmIn $FrontendDir @("install", "--no-audit", "--no-fund", "--loglevel=error")
    if (-not $env:VITE_API_URL -and -not (Get-ChildItem $FrontendDir -Filter ".env*" -ErrorAction SilentlyContinue)) {
      $env:VITE_API_URL = "http://localhost:3000/api"
    }
    Write-Host "    building frontend (VITE_API_URL = $env:VITE_API_URL)..."
    Invoke-NpmIn $FrontendDir @("run", "build")
    if (-not (Test-Path "$FrontendDir\build\server\index.js")) { throw "frontend build produced no build\server\index.js" }
    Ok "frontend built"

    $script:PackagedLaunchers = @(Update-PackagedLaunchers)
  } else {
    if (Test-Path "$BackendDir\dist") { Remove-Item "$BackendDir\dist" -Recurse -Force }
    Copy-Item "$Pkg\backend\dist" "$BackendDir\dist" -Recurse -Force
    Ok "backend\dist updated"

    if (Test-Path "$FrontendDir\build") { Remove-Item "$FrontendDir\build" -Recurse -Force }
    Copy-Item "$Pkg\frontend\build" "$FrontendDir\build" -Recurse -Force
    Ok "frontend\build updated"

    if (Test-Path "$Pkg\backend\package-lock.json")  { Update-Dependencies $BackendDir  "$Pkg\backend"  "backend" }
    if (Test-Path "$Pkg\frontend\package-lock.json") { Update-Dependencies $FrontendDir "$Pkg\frontend" "frontend" }

    if (Test-Path "$Pkg\VERSION.txt") { Copy-Item "$Pkg\VERSION.txt" "$Runtime\VERSION.txt" -Force }
  }
} catch {
  Write-Host "    ERROR: $($_.Exception.Message)" -ForegroundColor Red
  Restore-Backup
  throw "Update failed - the previous version was restored."
}

# ------------------------------------------------------------------ 6. restart
if ($NoStart) {
  Step "Update installed (not restarted, -NoStart)"
  exit 0
}

Step "Starting the application"
if ($script:PackagedLaunchers -and $script:PackagedLaunchers.Count) {
  $exe = "$($script:PackagedLaunchers[0])\Negoce Launcher.exe"
  Write-Host "    starting $exe"
  Start-Process -FilePath $exe -WorkingDirectory $script:PackagedLaunchers[0]
} elseif ($Install.Mode -eq "packaged" -and (Test-Path $Install.Exe)) {
  Start-Process -FilePath $Install.Exe -WorkingDirectory $Install.Root
} else {
  Start-Process -FilePath "npm.cmd" -ArgumentList "run", "launcher" -WorkingDirectory $Install.Root -WindowStyle Minimized
}

Write-Host "    waiting for the backend (first start upgrades the database)..."
$healthy = $false
for ($i = 0; $i -lt 60; $i++) {
  try {
    $r = Invoke-WebRequest "http://localhost:3000/api/health" -UseBasicParsing -TimeoutSec 3
    if ($r.StatusCode -ge 200 -and $r.StatusCode -lt 400) { $healthy = $true; break }
  } catch {}
  Start-Sleep -Seconds 3
}

Write-Host ""
if ($healthy) {
  Write-Host "Update completed successfully. Open http://localhost:4000" -ForegroundColor Green
} else {
  Write-Host "The app was updated but the backend did not answer yet." -ForegroundColor Yellow
  Write-Host "Check the launcher window logs. To go back to the previous version, copy" -ForegroundColor Yellow
  Write-Host "  $BackupDir\backend\dist  and  $BackupDir\frontend\build" -ForegroundColor Yellow
  Write-Host "back into $Runtime" -ForegroundColor Yellow
}
Write-Host "Backup folder: $BackupDir"
