"""Bake 25 Hz jaw guides for the six pilot close-ups from the shipped dialogue."""
import array
import json
import math
from pathlib import Path
import subprocess

src = Path(__file__).resolve().parents[1] / 'src'
tracks = {}
for name in ['launch', 'end']:
    for pilot in range(3):
        key = f'{name}{pilot}'
        path = src / 'voice' / (key + '.mp3')
        data = subprocess.check_output([
            'ffmpeg', '-v', 'error', '-i', str(path), '-af', 'highpass=f=100,lowpass=f=1350',
            '-ac', '1', '-ar', '8000', '-f', 's16le', '-',
        ])
        pcm = array.array('h', data)
        energy = []
        for i in range(0, len(pcm), 320):
            block = pcm[i:i+320]
            energy.append(math.sqrt(sum(x*x for x in block)/len(block)))
        peak = sorted(energy)[int(.94 * len(energy))]
        weights = [min(1, max(0, (x/peak - .065)*1.07))**.68 for x in energy]
        weights = [0, *weights, 0]
        tracks[key] = ''.join(format(round(15*(.2*a+.6*b+.2*c)), 'x')
                              for a,b,c in zip(weights, weights[1:], weights[2:]))
(src / 'dialogue.json').write_text(json.dumps(tracks, indent=2) + '\n')
