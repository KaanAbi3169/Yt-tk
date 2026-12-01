# Stoppt Engine und Dashboard (Windows). Hinweis: Windows kennt kein SIGTERM; Stop-Process beendet sofort.
# Die Engine ist crash-sicher (Zustand liegt in der Datenbank, Abgleich beim naechsten Start).
Set-Location (Join-Path $PSScriptRoot "..")
foreach ($f in @("data\ats.pid","data\dashboard.pid")) {
  if (Test-Path $f) { $id = Get-Content $f; Stop-Process -Id $id -ErrorAction SilentlyContinue; Remove-Item $f; Write-Host "gestoppt: $f" }
  else { Write-Host "nicht aktiv: $f" } }
