# PowerShell 7.4+ preserves the binary pipe between native programs.
# Requires Zig 0.14.1 on PATH (or under _tools/ziglang), and FFmpeg.
param([switch]$Resume, [switch]$VideoOnly)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if ($PSVersionTable.PSVersion -lt [version]'7.4') { throw 'Use PowerShell 7.4 or newer' }
if (!$Resume) {
    $zig = if(Test-Path '_tools/ziglang/zig.exe') { '.\_tools\ziglang\zig.exe' } else {'zig'}
    & $zig cc -O3 -ffast-math -target x86_64-windows-gnu -mcpu=x86_64_v3 lagoon.c -o lagoon.exe
    if ($LASTEXITCODE) { throw 'Build failed' }
}
New-Item -ItemType Directory -Path frames -Force | Out-Null
$playlist = foreach ($i in 0..21) {
    $name = 'part{0:D2}.mp4' -f $i
    $path = "frames/$name"
    if (!$Resume -or !(Test-Path $path)) {
        .\lagoon.exe 1920 4 ($i*24) ($i*24+23) | ffmpeg -nostdin -hide_banner -loglevel error -y -f rawvideo -pix_fmt rgb24 -s 1920x1080 -framerate 24 -i - -vf "scale=out_color_matrix=bt709,format=yuv420p" -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:v libx264 -preset fast -crf 15 -threads 3 frames/current.mp4
        if ($LASTEXITCODE) {throw "Encoder failed at $i"}
        $count = ffprobe -v error -select_streams v -show_entries stream=nb_frames -of csv=p=0 frames/current.mp4
        if ($count -ne '24') {throw "Incomplete segment $i"}
        Move-Item -Force frames/current.mp4 $path
    }
    "file '$name'"
}
$playlist | Set-Content -Encoding ascii frames/list.txt
if ($VideoOnly) {exit}
python foley.py
if ($LASTEXITCODE) {throw 'Audio failed'}
ffmpeg -y -loglevel error -f concat -safe 0 -i frames/list.txt -i frames/sound.wav -c:v copy -c:a aac -b:a 256k -af volume=-1.5dB -movflags +faststart ../Wasteland.mp4
if ($LASTEXITCODE) {throw 'Mux failed'}

python notes.py
