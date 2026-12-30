param([int]$Begin=0,[int]$End=3600)
Set-Location $PSScriptRoot
New-Item -ItemType Directory -Force -Path shots | Out-Null
./build.ps1 film 1920 movie $Begin $End shots/take
exit $LASTEXITCODE
