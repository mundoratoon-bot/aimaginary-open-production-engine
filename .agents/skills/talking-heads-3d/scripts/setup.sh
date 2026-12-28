#!/usr/bin/env bash
# Installs GNM Head, Demucs and a phoneme model in one folder, then tests them.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; dir="${1:-$HOME/talking-heads-3d}"
command -v ffmpeg >/dev/null || { echo "ffmpeg is missing: install it first"; exit 1; }
command -v uv >/dev/null || python3 -m pip install -q uv
mkdir -p "$dir/phonemes"; cd "$dir"
[ -d venv ] || uv venv -q --python 3.12 venv
[ -d GNM ] || git clone -q --depth 1 https://github.com/google/GNM
[ -d demucs ] || git clone -q --depth 1 https://github.com/adefossez/demucs
uv pip install -q --python venv ./GNM ./demucs onnxruntime soundfile
hf=https://huggingface.co/onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX/resolve/main
[ -f phonemes/vocab.json ] || curl -fsSL -o phonemes/vocab.json "$hf/vocab.json"
[ -f phonemes/model.onnx ] || { curl -fsSL -o phonemes/model.part "$hf/onnx/model_int8.onnx"; mv phonemes/model.part phonemes/model.onnx; }
cp "$here/phonemes.py" .
venv/bin/python - <<'P'
from gnm.shape import gnm_numpy as g
import onnxruntime
from demucs.pretrained import get_model
h = g.GNM.from_remote(version=g.GNMMajorVersion.V4, variant=g.GNMVariant.HEAD)
assert h.template_vertex_positions.shape == (17821, 3)
get_model('htdemucs'); onnxruntime.InferenceSession('phonemes/model.onnx')
print('OK: GNM Head, Demucs and the phoneme model load')
P
echo "Activate with: source $dir/venv/bin/activate"
