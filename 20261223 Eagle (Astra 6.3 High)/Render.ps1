# Run with PowerShell 7.4 or newer to preserve binary pipelines.
# Requires .NET SDK 10 and FFmpeg with libx264 on PATH.
#Requires -Version 7.4
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
Set-Location -LiteralPath $PSScriptRoot
New-Item -Type Directory -Force -Path work | Out-Null
$env:DOTNET_CLI_HOME = "$PWD\work"
$env:DOTNET_CLI_TELEMETRY_OPTOUT = '1'
ffmpeg -v error -y -i src/sky.png -pix_fmt bgra -f rawvideo work/sky.bin
dotnet build src -c Release --nologo -o work/bin
dotnet work/bin/Flight.dll 2560 0 780 1 2>work/render.log | ffmpeg -v error -y -f rawvideo -pix_fmt bgra -s 2560x1440 -framerate 30 -i - -i src/music-26s-064b3445074b.wav -vf "scale=1920:1080:flags=bicubic:out_color_matrix=bt709,format=yuv420p,fade=t=out:st=24.86:d=1.1" -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:v libx264 -preset veryfast -threads 4 -crf 16 -c:a aac -b:a 224k -af "volume=2dB,afade=t=out:st=24.3:d=1.65" -movflags +faststart -metadata title="On the Wing | Through an Eagle's Eyes" Eagle.mp4
if ($LASTEXITCODE -ne 0) { throw 'Encoding failed.' }
ffprobe -v error -show_entries stream=codec_name,width,height,duration,nb_frames -of compact Eagle.mp4
