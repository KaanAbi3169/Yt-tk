# Startet Engine und Dashboard im Hintergrund (Windows). Logs: data\logs\
Set-Location (Join-Path $PSScriptRoot "..")
$vpy = ".\.venv\Scripts\python.exe"
New-Item -ItemType Directory -Force -Path data\logs | Out-Null
$port = if ($env:ATS_PORT) { $env:ATS_PORT } else { "8080" }
if (-not ((Test-Path data\ats.pid) -and (Get-Process -Id (Get-Content data\ats.pid) -ErrorAction SilentlyContinue))) {
  Start-Process -FilePath $vpy -ArgumentList "-m","ats.cli","run","--log-file","data/logs/engine.log" -WindowStyle Hidden `
    -RedirectStandardOutput data\logs\engine.stdout -RedirectStandardError data\logs\engine.stderr
  Write-Host "Engine gestartet" }
if (-not ((Test-Path data\dashboard.pid) -and (Get-Process -Id (Get-Content data\dashboard.pid) -ErrorAction SilentlyContinue))) {
  $p = Start-Process -FilePath $vpy -ArgumentList "-m","ats.cli","dashboard","--host","127.0.0.1","--port",$port -WindowStyle Hidden -PassThru `
    -RedirectStandardOutput data\logs\dashboard.log -RedirectStandardError data\logs\dashboard.err
  $p.Id | Out-File -Encoding ascii data\dashboard.pid
  Write-Host "Dashboard: http://127.0.0.1:$port" }
Start-Sleep -Seconds 3
& $vpy -m ats.cli health
