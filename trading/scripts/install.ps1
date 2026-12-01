# Installation Variante A (lokal, ohne Docker) - Windows PowerShell
#   powershell -ExecutionPolicy Bypass -File scripts\install.ps1 [-Tests]
param([switch]$Tests)
$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")
if (Get-Command py -ErrorAction SilentlyContinue) { $py = "py" } else { $py = "python" }
& $py -c "import sys; sys.exit(0 if sys.version_info >= (3,12) else 1)"
if ($LASTEXITCODE -ne 0) { Write-Error "Python >= 3.12 erforderlich (https://www.python.org/downloads/windows/)"; exit 1 }
if (-not (Test-Path .venv)) { & $py -m venv .venv }
$vpy = ".\.venv\Scripts\python.exe"
& $vpy -m pip install --quiet --upgrade pip
& $vpy -m pip install --quiet -r requirements.txt
if ($Tests) { & $vpy -m pip install --quiet -r requirements-dev.txt }
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
& $vpy -m ats.cli init-db
& $vpy -m ats.cli data download
if ($LASTEXITCODE -ne 0) { Write-Warning "Datendownload fehlgeschlagen - spaeter: python -m ats.cli data download" }
& $vpy -m ats.cli validate | Out-File -Encoding utf8 data\validation.log
if ([Environment]::UserInteractive -and -not $env:CI) { & $vpy -m ats.cli setup }
& $vpy -m ats.cli doctor
if ($Tests) { & $vpy -m pytest }
Write-Host "Fertig. Starten: scripts\start.ps1   Stoppen: scripts\stop.ps1"
