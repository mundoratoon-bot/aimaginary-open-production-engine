"""Print "seconds<TAB>sound" for each sound heard. Usage: phonemes.py voice.wav"""
import json, sys
from pathlib import Path
import numpy as np, onnxruntime, soundfile
from scipy.signal import resample_poly

models = Path(__file__).resolve().parent / 'phonemes'
x, sr = soundfile.read(sys.argv[1], always_2d=True)
x = resample_poly(x.mean(1), 16000, sr).astype('float32')
x = (x - x.mean()) / (x.std() + 1e-7)
net = onnxruntime.InferenceSession(str(models / 'model.onnx'))
ids = net.run(None, {net.get_inputs()[0].name: x[None]})[0][0].argmax(-1)
names = {v: k for k, v in json.loads((models / 'vocab.json').read_text(encoding='utf-8')).items()}
step = len(x) / 16000 / len(ids)
for i, c in enumerate(ids):
    if (i == 0 or c != ids[i - 1]) and not names[c].startswith('<'):
        print(f'{i * step:.2f}\t{names[c]}')
