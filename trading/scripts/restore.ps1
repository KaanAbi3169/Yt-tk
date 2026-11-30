param([Parameter(Mandatory=$true)][string]$File)
Set-Location (Join-Path $PSScriptRoot ".."); & .\.venv\Scripts\python.exe -m ats.cli restore $File
