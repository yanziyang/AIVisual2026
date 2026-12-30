"""Encode a fast-start, Rec. 709 master and verify the complete file before publishing it."""
from pathlib import Path
import sys,subprocess,json
def main():
    base=Path('frames')
    for i in range(576):
        f=base/('%04d.png'%i)
        assert f.is_file() and f.stat().st_size>100000,f
    src=Path('export.mp4')
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-framerate','24','-i','frames/%04d.png','-i','mix.wav',
        '-map','0:v:0','-map','1:a:0','-t','24','-vf','scale=out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p',
        '-c:v','libx264','-preset','medium','-crf','14','-profile:v','high','-pix_fmt','yuv420p','-g','24','-bf','3',
        '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv',
        '-af','volume=1.4dB','-ar','48000','-c:a','aac','-b:a','320k','-metadata','title=Rail Run / PIP 07',
        '-metadata','comment=Future World 02 | A continuous 3D short','-movflags','+faststart',str(src)],check=True)
    probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-count_frames','-show_streams','-show_format','-of','json',str(src)]))
    v,a=probe['streams']
    print(v['codec_name'],v['width'],v['height'],v['r_frame_rate'],v['nb_read_frames'],v['duration'],a['codec_name'],a['duration'],a['sample_rate'],a['channels'],probe['format']['size'])
    assert (v['width'],v['height'],v['r_frame_rate'],v['nb_read_frames'])==(1920,1080,'24/1','576')
    assert v['codec_name']=='h264' and a['codec_name']=='aac' and a['channels']==2 and a['sample_rate']=='48000'
    for stream in v,a:assert abs(float(stream['duration'])-24)<.002 and float(stream['start_time'])==0
    subprocess.run(['ffmpeg','-xerror','-v','error','-i',str(src),'-f','null','-'],check=True)
    Path('master.json').write_text(json.dumps(probe,indent=2))
    src.replace('../Rail Run.mp4')
if __name__=='__main__':main()

