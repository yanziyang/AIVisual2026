param(
    [string]$Work = (Join-Path $PSScriptRoot '../.render')
)

$ErrorActionPreference = 'Stop'
$Score = Join-Path $Work 'score.wav'
$Ambience = Join-Path $Work 'ambience.wav'
$Dew = Join-Path $Work 'dew.wav'
$Output = Join-Path $PSScriptRoot 'Soundtrack.m4a'
$Filter = @'
[0:a]highpass=f=34,volume=16dB,acompressor=threshold=0.085:ratio=3.4:attack=28:release=240:makeup=1.22[score];
[1:a]highpass=f=93,lowpass=f=10300,volume=33dB,acompressor=threshold=0.115:ratio=2.3:attack=8:release=195[wind];
[2:a]highpass=f=175,lowpass=f=9300,volume=-9dB,adelay=5245:all=1[dew];
[score][wind][dew]amix=inputs=3:normalize=0,afade=t=in:st=0:d=0.4,afade=t=out:st=39.50:d=2.50,alimiter=limit=0.80:level=false:latency=true[master]
'@

ffmpeg -v error -y -i $Score -i $Ambience -i $Dew -filter_complex $Filter -map '[master]' -t 42 -c:a aac -ar 48000 -b:a 256k $Output
if ($LASTEXITCODE -ne 0) { throw 'FFmpeg failed to render the stereo soundtrack.' }
