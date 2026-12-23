# Run in PowerShell 7 with .NET 10, FFmpeg and Python with NumPy available.
param([string]$Python = 'python')
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    New-Item -ItemType Directory -Force -Path work | Out-Null
    foreach ($i in 0..2) {
        ffmpeg -v error -y -i "source/plate$i.png" -pix_fmt rgb24 -f rawvideo "work/plate$i.raw"
    }
    dotnet build source -c Release -p:NuGetAudit=false
    dotnet source\bin\Release\net10.0\Colony.dll
    & $Python source/soundtrack.py
    ffmpeg -y -v error -i work\picture.mp4 -i work\Score.wav -c:v copy -c:a aac -b:a 256k -metadata 'title=Below the Moss' -movflags +faststart 'Below the Moss.mp4'
    ffmpeg -y -v error -xerror -i 'Below the Moss.mp4' -vf scale=1280:720:flags=lanczos -c:v libx264 -preset veryfast -crf 20 -c:a copy -movflags +faststart work\viewer.mp4
    & $Python source/package.py
} finally {
    Pop-Location
}
