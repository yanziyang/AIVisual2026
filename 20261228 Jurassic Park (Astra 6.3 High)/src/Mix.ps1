# Inputs are unmodified stereo masters. All edits and levels are applied here.
$bus = @'
[0:a]asplit=2[opening][sting];
[opening]atrim=end=12.6,afade=t=out:st=11.52:d=1,volume=1dB[o];
[sting]atrim=start=16.82,asetpts=PTS-STARTPTS,adelay=24685:all=1,volume=3dB[s];
[1:a]volume=15dB,afade=t=in:d=0.48,afade=t=out:st=9.38:d=1.6[w];
[2:a]asplit=2[wing][air];
[wing]volume=-2dB,adelay=3270:all=1[p];
[air]atrim=end=1.6,asetrate=38000,aresample=48000,adelay=20490:all=1,volume=1dB[j];
[3:a]asplit=3[fire][step][roll];
[fire]volume=-4dB,afade=t=out:st=2.6:d=4.3,adelay=11750:all=1[b];
[step]atrim=end=0.8,afade=t=out:st=0.14:d=0.65,asetrate=33000,aresample=48000,lowpass=f=580,volume=-2dB,adelay=13515:all=1[h];
[roll]atrim=start=5:end=9.7,asetpts=PTS-STARTPTS,lowpass=f=200,volume=-9dB,afade=t=in:d=2,afade=t=out:st=4:d=0.66,adelay=7880:all=1[r];
[4:a]volume=-4.7dB,afade=t=in:d=0.21,afade=t=out:st=7.12:d=0.8,adelay=13910:all=1[m];
[5:a]asplit=2[menace][attack];
[menace]atrim=end=2,asetrate=36000,aresample=48000,lowpass=f=380,volume=-6dB,afade=t=out:st=2:d=0.65,adelay=15300:all=1[g];
[attack]volume=-1dB,afade=t=out:st=3.16:d=0.57,adelay=18010:all=1[a];
[6:a]asplit=2[water][spray];
[water]atrim=start=0.225,asetpts=PTS-STARTPTS,afade=t=in:d=0.06,volume=3dB,adelay=21530:all=1[d];
[spray]atrim=start=0.23:end=2.32,asetpts=PTS-STARTPTS,afade=t=in:d=0.05,afade=t=out:st=1.3:d=0.77,volume=-4dB,adelay=13459:all=1[v];
[o][s][w][p][j][b][h][r][m][g][a][d][v]amix=inputs=13:normalize=0:duration=longest,apad,atrim=end=30,volume=2dB,alimiter=limit=0.84:attack=5:release=110:level=0:latency=1,afade=t=out:st=28.65:d=1.35[mix]
'@
ffmpeg -hide_banner -v error -y -i src/audio/music-26s-e81f04e39b39.wav -i src/audio/music-12s-cb60016d4df8.wav -i src/audio/music-4s-eecc9716ec7c.wav -i src/audio/music-10s-66bf60a25e71.wav -i src/audio/music-10s-18095c6cbef1.wav -i src/audio/music-6s-7e2b7bd791bc.wav -i src/audio/music-5s-61c46466a9d4.wav -filter_complex $bus -map "[mix]" -ar 48000 -c:a pcm_s24le work/mix.wav
