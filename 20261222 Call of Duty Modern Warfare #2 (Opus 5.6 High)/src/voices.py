# Spoken lines. Needs Piper (https://github.com/rhasspy/piper) and the voice en_US-libritts_r-medium (LibriTTS-R, CC BY 4.0).
#   python voices.py PIPER_EXE VOICE.onnx      writes voices/SS-n.wav (already in this folder; only needed to change a line)
import subprocess, sys, os
LEAD, SPOT, OP_A, OP_B, LIND = 31, 23, 72, 200, 58
LINES = [  # shot, second in the shot, speaker, pace (higher is slower), text, manner
 ('05', .85, SPOT, .95, 'Heron. Two on the deck, one below.', 'radio'), ('05', 3.45, LEAD, 1.0, 'Seen. Stay under the plates.', 'radio'),
 ('06', .55, LEAD, 1.15, 'Hold.', 'radio'), ('06', 4.95, LEAD, .95, 'Move.', 'radio'),
 ('07', 1.05, OP_B, 1.05, 'They never sank her.', 'radio'), ('07', 3.95, LEAD, 1.1, 'They kept her. Eleven years.', 'radio'),
 ('08', .65, OP_B, .95, 'Still transmitting. End of the passage.', 'radio'),
 ('10', .95, LEAD, 1.1, 'Mister Lind?', 'room'), ('10', 3.55, LIND, 1.4, 'You heard it.', 'old'), ('10', 5.95, LEAD, 1.1, "Every word. We're taking you home.", 'room'),
 ('11', .55, LEAD, 1.0, 'How many of the crew are left?', 'room'), ('11', 3.5, LIND, 1.4, "You're looking at them.", 'old'),
 ('12', .75, SPOT, .85, 'They know! All of them know!', 'radio'), ('13', .75, OP_A, .8, 'Contact front!', 'shout'),
 ('17', 1.25, SPOT, .8, 'Gunship! Over the hull!', 'shout'), ('19', 1.45, OP_A, .8, 'Truck! Left side!', 'shout'),
 ('20', .55, OP_B, .9, "We're not getting past that.", 'shout'), ('20', 2.75, LEAD, .95, 'Not past it. Mallet, the chains!', 'shout'),
 ('23', 2.25, LEAD, 1.15, 'Count.', 'radio'), ('23', 4.15, OP_A, 1.1, 'Three.', 'radio'), ('23', 5.75, OP_B, 1.1, 'Four. And one.', 'radio'),
 ('25', .85, LEAD, 1.1, 'What were you sending, all that time?', 'air'), ('25', 4.5, LIND, 1.4, 'Names.', 'oldair'),
 ('25', 7.25, LIND, 1.08, 'Thirty-one names. Every night. In case someone was listening.', 'oldair')]
def name(i): return f'{LINES[i][0]}-{i:02d}.wav'
if __name__ == '__main__':
    d = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'voices'); os.makedirs(d, exist_ok=True)
    for i, (s, t, who, pace, text, how) in enumerate(LINES):
        subprocess.run([sys.argv[1], '-q', '-m', sys.argv[2], '-c', sys.argv[2] + '.json', '-s', str(who), '--length_scale', str(round(pace * (1.32 if who == LEAD else 1.14), 2)), '--noise_scale', '.7', '--noise_w', '.7', '--sentence_silence', '.18', '-f', os.path.join(d, name(i))], input=text.encode(), check=True)
        print(name(i), text)
