#!/usr/bin/env python3
"""Audio for Gakuzen TikTok videos: Japanese voice (offline, pyopenjtalk),
Nepali and English narration (offline Piper voices),
original background music and sound effects, all generated here, so every
sound is ours to post. Two commands, called by make.mjs:

  audio.py voices <lines.json> <outdir>   -> prints {"key": seconds, ...}
  audio.py mix <timeline.json> <out.wav>  -> writes the final 48 kHz stereo mix
"""
import json
import os, math, re, sys, wave
from pathlib import Path
import numpy as np

SR = 48000


def write_wav(path, x):
    x = np.asarray(x, dtype=np.float64)
    if x.ndim == 1:
        x = np.stack([x, x], axis=1)
    y = (np.clip(x, -1, 1) * 32767).astype(np.int16)
    with wave.open(str(path), 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(y.tobytes())


def read_wav(path):
    with wave.open(str(path), 'rb') as w:
        n, ch, sr = w.getnframes(), w.getnchannels(), w.getframerate()
        y = np.frombuffer(w.readframes(n), dtype=np.int16).astype(np.float64) / 32767
    y = y.reshape(-1, ch)
    if ch == 1:
        y = np.repeat(y, 2, axis=1)
    if sr != SR:  # simple resample (only used if a voice comes in at another rate)
        t = np.linspace(0, len(y) - 1, int(len(y) * SR / sr))
        y = np.stack([np.interp(t, np.arange(len(y)), y[:, c]) for c in range(2)], axis=1)
    return y


# ---------- voice ----------
# Japanese: pyopenjtalk (offline, BSD). Nepali and English: Piper voices
# (offline neural voices). The Piper model files live in VOICE_DIR; see
# README.md for where they come from.
VOICE_DIR = Path(__file__).resolve().parent / 'voices'
# Owner's chosen あ (2026-12-25): a clear, open "Aaa" (like Nepali आ), 0.55 s.
# Used whenever あ (or ア, あー) is spoken on its own; computer voices made
# it sound like "aw/uh?". Keep FIXED_JA in step with make.mjs.
FIXED_JA = re.compile(r'^[あア][ー〜。、！!？?\s]*$')
FIXED_A = Path(__file__).resolve().parent / 'sounds' / 'ja_a.wav'
PIPER_MODELS = {'ne': 'ne_NP-google-medium.onnx', 'en': 'en_US-ljspeech-high.onnx'}
# The Nepali model has 18 speakers; 9 measured cleanest (least hiss, normal pace).
PIPER_SPEAKER = {'ne': 9}
_piper = {}


def piper_voice(lang):
    if lang not in _piper:
        from piper_tts import PiperVoice
        model = VOICE_DIR / PIPER_MODELS[lang]
        if not model.exists():
            raise SystemExit(f'missing voice model {model} (see scripts/tiktok/README.md)')
        _piper[lang] = PiperVoice.load(str(model))
    return _piper[lang]


# Nepali, default: Microsoft Azure neural voice (natural; free tier 500k chars/month).
# The key is never in this code: the cloud session's network proxy adds the
# Ocp-Apim-Subscription-Key header for AZURE_HOST. Elsewhere set AZURE_SPEECH_KEY.
AZURE_HOST = os.environ.get('AZURE_SPEECH_HOST', 'japaneast.tts.speech.microsoft.com')
AZURE_VOICES = {'ne': os.environ.get('GAKUZEN_NE_AZURE_VOICE', 'ne-NP-HemkalaNeural')}


def azure_tts(lang, text, speed):
    import subprocess
    from xml.sax.saxutils import escape
    rate = f'{round((speed - 1) * 100):+d}%'
    ssml = (f"<speak version='1.0' xml:lang='{AZURE_VOICES[lang][:5]}'><voice name='{AZURE_VOICES[lang]}'>"
            f"<prosody rate='{rate}'>{escape(text)}</prosody></voice></speak>")
    key = os.environ.get('AZURE_SPEECH_KEY', 'set-by-network-proxy')
    r = subprocess.run(['curl', '-sS', '-f', '-X', 'POST', f'https://{AZURE_HOST}/cognitiveservices/v1',
                        '-H', f'Ocp-Apim-Subscription-Key: {key}', '-H', 'Content-Type: application/ssml+xml',
                        '-H', 'X-Microsoft-OutputFormat: riff-24khz-16bit-mono-pcm', '-H', 'User-Agent: gakuzen-video',
                        '--data-binary', '@-'], input=ssml.encode(), capture_output=True)
    if r.returncode != 0:
        raise SystemExit(f'Azure voice failed ({r.stderr.decode().strip()}). Is the Azure Speech key saved? See README.')
    import io
    with wave.open(io.BytesIO(r.stdout), 'rb') as w:
        sr = w.getframerate()
        x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float64) / 32768.0
    return x, sr


def synth(lang, text, speed, engine=None):
    if lang in AZURE_VOICES and engine == 'azure':
        return azure_tts(lang, text, speed)
    if lang == 'ja' and FIXED_JA.match(text.strip()):
        return read_wav(FIXED_A)[:, 0], SR
    if lang == 'ja':
        import pyopenjtalk
        x, sr = pyopenjtalk.tts(text, speed=speed)
        return x / 32768.0, sr
    v = piper_voice(lang)
    import io
    buf = io.BytesIO()
    with wave.open(buf, 'wb') as w:
        from piper_tts import SynthesisConfig
        v.synthesize_wav(text, w, syn_config=SynthesisConfig(speaker_id=PIPER_SPEAKER.get(lang), length_scale=1.0 / speed))
    buf.seek(0)
    with wave.open(buf, 'rb') as w:
        sr = w.getframerate()
        x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float64) / 32768.0
    return x, sr


def voices(lines_path, outdir):
    out = Path(outdir); out.mkdir(parents=True, exist_ok=True)
    durs = {}
    for line in json.loads(Path(lines_path).read_text()):
        f = out / f"{line['key']}.wav"
        if not f.exists():
            lang = line['lang']
            x, sr = synth(lang, line['text'], line.get('speed', 0.92 if lang == 'ja' else 1.0), line.get('engine'))
            idx = np.where(np.abs(x) > 0.01)[0]  # trim silence, then normalise
            if len(idx):
                x = x[max(0, idx[0] - int(0.02 * sr)): idx[-1] + int(0.06 * sr)]
            x = x / (np.abs(x).max() + 1e-9) * 0.9
            if sr != SR:
                t = np.linspace(0, len(x) - 1, int(len(x) * SR / sr))
                x = np.interp(t, np.arange(len(x)), x)
            tmp = f.with_name(f'{f.stem}.{os.getpid()}.tmp')  # atomic: two renders may share the cache
            write_wav(tmp, x)
            os.replace(tmp, f)
        with wave.open(str(f), 'rb') as w:
            durs[line['key']] = w.getnframes() / w.getframerate()
    print(json.dumps(durs))


# ---------- sound effects ----------
def env_exp(n, tau):
    return np.exp(-np.arange(n) / (tau * SR))


def sfx(name):
    rng = np.random.default_rng(7)
    if name == 'whoosh':
        n = int(0.55 * SR); t = np.arange(n) / SR
        noise = rng.standard_normal(n)
        y = np.zeros(n); a = 0.0
        for i in range(n):  # one-pole low-pass that opens and closes
            c = 0.02 + 0.25 * math.sin(math.pi * t[i] / 0.55) ** 2
            a += c * (noise[i] - a); y[i] = a
        y *= np.sin(np.pi * t / 0.55) ** 2
        return 0.9 * y / np.abs(y).max()
    if name == 'impact':  # deep "boom" + short hit for the first frame
        n = int(0.7 * SR); t = np.arange(n) / SR
        f = 45 + 95 * np.exp(-t / 0.08)
        boom = np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(n, 0.22)
        hit = rng.standard_normal(n) * env_exp(n, 0.02)
        return 0.95 * (boom + 0.35 * hit) / 1.2
    if name == 'buzz':  # soft "wrong answer" two-note
        n = int(0.42 * SR); t = np.arange(n) / SR
        f = np.where(t < 0.19, 233.0, 185.0)
        ph = 2 * np.pi * np.cumsum(f) / SR
        y = np.sin(ph) + 0.35 * np.sin(2 * ph) + 0.2 * np.sin(3 * ph)
        env = np.minimum(1, (t % 0.21) / 0.008) * np.exp(-(t % 0.21) / 0.09)
        return 0.55 * y / 1.55 * env
    if name == 'pop':
        n = int(0.14 * SR); t = np.arange(n) / SR
        f = 950 - 450 * t / 0.14
        return 0.8 * np.sin(2 * np.pi * np.cumsum(f) / SR) * env_exp(n, 0.035)
    if name == 'tick':
        n = int(0.07 * SR); t = np.arange(n) / SR
        return 0.7 * (np.sin(2 * np.pi * 2100 * t) + 0.4 * rng.standard_normal(n) * (t < 0.004)) * env_exp(n, 0.012)
    if name == 'ding':
        n = int(1.4 * SR); t = np.arange(n) / SR
        y = np.sin(2 * np.pi * 1046.5 * t) + 0.5 * np.sin(2 * np.pi * 1568 * t) + 0.25 * np.sin(2 * np.pi * 2093 * t)
        return 0.6 * y / 1.75 * env_exp(n, 0.35)
    if name == 'chime':
        n = int(1.6 * SR); y = np.zeros(n)
        for k, f in enumerate([1046.5, 1318.5, 1568, 2093]):
            s = int(k * 0.09 * SR); m = n - s; t = np.arange(m) / SR
            y[s:] += np.sin(2 * np.pi * f * t) * env_exp(m, 0.3)
        return 0.5 * y / np.abs(y).max()
    raise SystemExit(f'unknown sfx {name}')


# ---------- original background music ----------
def note(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def music(T, seed=1):
    """A gentle original loop: 96 bpm, C-G-Am-F, soft pad, plucked
    pentatonic arpeggio, light kick and hat. Same seed = same tune."""
    rng = np.random.default_rng(seed)
    n = int(T * SR); out = np.zeros((n, 2))
    beat = 60 / 96; bar = 4 * beat
    chords = [[48, 52, 55], [43, 47, 50], [45, 48, 52], [41, 45, 48]]  # C G Am F
    penta = {0: [72, 74, 76, 79, 81], 1: [71, 74, 76, 79, 83], 2: [69, 72, 76, 79, 81], 3: [69, 72, 74, 77, 81]}
    t_all = np.arange(n) / SR
    nbars = int(math.ceil(T / bar)) + 1
    for b in range(nbars):
        c = b % 4; s0 = int(b * bar * SR)
        if s0 >= n: break
        m = min(n - s0, int(bar * SR) + int(0.5 * SR)); t = np.arange(m) / SR
        envp = np.minimum(1, t / 0.4) * np.exp(-np.maximum(0, t - bar) / 0.25)
        pad = sum(np.sin(2 * np.pi * note(k + 12) * t) + 0.3 * np.sin(2 * np.pi * 2 * note(k + 12) * t) for k in chords[c])
        out[s0:s0 + m, 0] += 0.05 * pad * envp
        out[s0:s0 + m, 1] += 0.05 * pad * envp
        bass = np.sin(2 * np.pi * note(chords[c][0] - 12) * t) * np.exp(-t / 0.9)
        out[s0:s0 + m, :] += 0.12 * bass[:, None]
        for e in range(8):  # eighth-note plucks, some rests
            if rng.random() < 0.25: continue
            ps = s0 + int(e * beat / 2 * SR)
            if ps >= n: break
            pm = min(n - ps, int(0.6 * SR)); pt = np.arange(pm) / SR
            f = note(int(rng.choice(penta[c])))
            pl = (np.sin(2 * np.pi * f * pt) + 0.3 * np.sin(4 * np.pi * f * pt)) * np.exp(-pt / 0.18)
            pan = 0.5 + 0.3 * math.sin(e)
            out[ps:ps + pm, 0] += 0.06 * pl * (1 - pan)
            out[ps:ps + pm, 1] += 0.06 * pl * pan
        for k in range(4):  # kick on 1 and 3, hat on the off-beats
            ks = s0 + int(k * beat * SR)
            if ks >= n: break
            if k % 2 == 0:
                km = min(n - ks, int(0.25 * SR)); kt = np.arange(km) / SR
                kick = np.sin(2 * np.pi * np.cumsum(55 + 70 * np.exp(-kt / 0.03)) / SR) * np.exp(-kt / 0.09)
                out[ks:ks + km, :] += 0.18 * kick[:, None]
            hs = ks + int(beat / 2 * SR)
            if hs < n:
                hm = min(n - hs, int(0.05 * SR))
                hat = rng.standard_normal(hm) * np.exp(-np.arange(hm) / (0.008 * SR))
                hat = np.diff(hat, prepend=0)
                out[hs:hs + hm, :] += 0.025 * hat[:, None]
    fade = np.minimum(1, t_all / 0.6) * np.minimum(1, (T - t_all) / 1.5)
    out *= np.clip(fade, 0, 1)[:, None]
    return out / (np.abs(out).max() + 1e-9)


def mix(timeline_path, out_path):
    tl = json.loads(Path(timeline_path).read_text())
    T = tl['duration']; n = int(T * SR)
    voice = np.zeros((n, 2)); fx = np.zeros((n, 2))
    duck = np.zeros(n)
    for ev in tl['events']:
        s = int(ev['t'] * SR)
        if s >= n: continue
        if ev['kind'] == 'voice':
            y = read_wav(ev['file']); m = min(n - s, len(y))
            voice[s:s + m] += y[:m]
            duck[max(0, s - int(0.1 * SR)): s + m + int(0.15 * SR)] = 1
        else:
            y = sfx(ev['name']) * ev.get('gain', 1.0); m = min(n - s, len(y))
            fx[s:s + m] += y[:m, None]
    # smooth the ducking curve so the music dips gently under the voice
    k = int(0.12 * SR); duck = np.convolve(duck, np.ones(k) / k, mode='same')
    bed = music(T, tl.get('musicSeed', 1)) * (0.26 - 0.15 * duck)[:, None]
    y = voice * 1.0 + fx * 0.45 + bed
    y = y / max(1.0, np.abs(y).max() / 0.95)
    write_wav(out_path, y)


if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'voices': voices(sys.argv[2], sys.argv[3])
    elif cmd == 'mix': mix(sys.argv[2], sys.argv[3])
    else: raise SystemExit(__doc__)
