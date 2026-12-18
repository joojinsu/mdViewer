$ErrorActionPreference = 'Stop'

$RepoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $RepoRoot

$Pkg = Get-Content (Join-Path $RepoRoot 'package.json') -Raw | ConvertFrom-Json
$Version = $Pkg.version

$VsCandidates = @(
  'C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools\VC\Auxiliary\Build\vcvars64.bat',
  'C:\Program Files\Microsoft Visual Studio\2022\Community\VC\Auxiliary\Build\vcvars64.bat',
  'C:\Program Files\Microsoft Visual Studio\2022\Professional\VC\Auxiliary\Build\vcvars64.bat',
  'C:\Program Files\Microsoft Visual Studio\2022\Enterprise\VC\Auxiliary\Build\vcvars64.bat',
  'C:\Program Files (x86)\Microsoft Visual Studio\2019\BuildTools\VC\Auxiliary\Build\vcvars64.bat'
)

$VcvarsPath = $VsCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1

Write-Host "[mdViewer] Packaging Windows installers & portable archive (v$Version)..."

if ($VcvarsPath) {
  Write-Host "[mdViewer] Using MSVC environment: $VcvarsPath"
  cmd /c "`"$VcvarsPath`" && npm run tauri build -- --bundles nsis,msi"
  if ($LASTEXITCODE -ne 0) {
    throw "Tauri Windows build failed with exit code $LASTEXITCODE"
  }
} else {
  Write-Host "[mdViewer] Warning: vcvars64.bat not found, invoking npm run tauri build directly."
  npm run tauri build -- --bundles nsis,msi
  if ($LASTEXITCODE -ne 0) {
    throw "Tauri Windows build failed with exit code $LASTEXITCODE"
  }
}

$ReleaseWinDir = Join-Path $RepoRoot 'release\windows'
if (Test-Path $ReleaseWinDir) {
  Remove-Item -Path $ReleaseWinDir -Recurse -Force
}
New-Item -ItemType Directory -Path $ReleaseWinDir -Force | Out-Null

$BundleRoot = Join-Path $RepoRoot 'src-tauri\target\release\bundle'
$NsisDir = Join-Path $BundleRoot 'nsis'
$MsiDir = Join-Path $BundleRoot 'msi'

if (Test-Path $NsisDir) {
  Get-ChildItem -Path $NsisDir -Filter "*$Version*.exe" | ForEach-Object {
    Copy-Item $_.FullName -Destination $ReleaseWinDir -Force
  }
}

if (Test-Path $MsiDir) {
  Get-ChildItem -Path $MsiDir -Filter "*$Version*.msi" | ForEach-Object {
    Copy-Item $_.FullName -Destination $ReleaseWinDir -Force
  }
}

# Create portable ZIP archive
$ExePath = Join-Path $RepoRoot 'src-tauri\target\release\mdviewer.exe'
if (-not (Test-Path $ExePath)) {
  throw "Expected release executable not found at $ExePath"
}

$PortableStage = Join-Path $env:TEMP "mdviewer-portable-$PID"
if (Test-Path $PortableStage) {
  Remove-Item -Path $PortableStage -Recurse -Force
}
New-Item -ItemType Directory -Path $PortableStage -Force | Out-Null

Copy-Item $ExePath -Destination (Join-Path $PortableStage 'mdviewer.exe') -Force
Copy-Item (Join-Path $RepoRoot 'README.md') -Destination (Join-Path $PortableStage 'README.md') -Force

$PortableZip = Join-Path $ReleaseWinDir "mdViewer-$Version-win-x64-portable.zip"
Compress-Archive -Path (Join-Path $PortableStage '*') -DestinationPath $PortableZip -Force
Remove-Item -Path $PortableStage -Recurse -Force

# Generate SHA-256 checksums
$ChecksumFile = Join-Path $ReleaseWinDir 'SHA256SUMS.txt'
$Lines = Get-ChildItem -Path $ReleaseWinDir -File |
  Where-Object { $_.Name -ne 'SHA256SUMS.txt' } |
  Sort-Object Name |
  ForEach-Object {
    $Hash = (Get-FileHash -Path $_.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
    "$Hash  $($_.Name)"
  }
Set-Content -Path $ChecksumFile -Value $Lines -Encoding UTF8

Write-Host ""
Write-Host "[mdViewer] Windows packaging complete! Artifacts in $ReleaseWinDir :"
Get-ChildItem -Path $ReleaseWinDir -File | Format-Table Name, Length -AutoSize
