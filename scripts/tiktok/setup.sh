#!/usr/bin/env bash
# One-time setup for the TikTok video maker: Python packages + offline voices.
# Needs network access to pypi.org, github.com (Japanese dictionary) and
# huggingface.co + us.aws.cdn.hf.co (Nepali/English voice files).
set -euo pipefail
cd "$(dirname "$0")"
pip install -q numpy pyopenjtalk piper-tts
python3 -c "import pyopenjtalk; pyopenjtalk.g2p('テスト')" >/dev/null   # downloads the Japanese dictionary once
mkdir -p voices
B=https://huggingface.co/rhasspy/piper-voices/resolve/main
get() { [ -s "voices/$(basename "$1")" ] || curl -fsSL -o "voices/$(basename "$1")" "$B/$1"; }
for f in ne/ne_NP/google/medium/ne_NP-google-medium en/en_US/ljspeech/high/en_US-ljspeech-high; do
  get "$f.onnx"; get "$f.onnx.json"
done
command -v ffmpeg >/dev/null || { echo "ffmpeg is missing: apt-get install -y ffmpeg"; exit 1; }
echo "TikTok video maker ready."
