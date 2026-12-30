$ErrorActionPreference = 'Stop'
$mix = "[0:a]volume=6dB,afade=t=out:st=57.6:d=2.4[orchestra];[1:a]volume=17.5dB,afade=t=in:st=0:d=2,afade=t=out:st=55.5:d=4.5[forest];[2:a]volume=4.6dB,afade=t=in:st=0:d=6,afade=t=out:st=10.4:d=5.6,adelay=1480:all=1[stream];[orchestra][forest][stream]amix=inputs=3:duration=first:normalize=0,alimiter=limit=0.85:attack=5:release=130:level=0:latency=1[a]"
ffmpeg -hide_banner -loglevel error -y -i music-60s-051887dadddb.wav -i music-60s-7d2967e06413.wav -i music-16s-a3afcf668c36.wav -filter_complex $mix -map "[a]" -ar 48000 -c:a pcm_s24le mix.wav
if ($LASTEXITCODE) {throw "Mix failed"}
ffmpeg -hide_banner -nostats -i mix.wav -af ebur128=peak=true -f null - 2>&1 | Select-Object -Last 14
