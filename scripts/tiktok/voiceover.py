"""Cut the owner's voice recording (one file, e.g. from ElevenLabs) into the video's lines.

  python3 scripts/tiktok/voiceover.py <video-id> <audio file>
  python3 scripts/tiktok/voiceover.py auto <audio file>    (finds which waiting video it is)

Needs voiceover/<id>/script.json (written by `make.mjs <id> --plan --voicescript`). Copies the
audio to voiceover/<id>/voice.<ext>, finds the speech pieces between pauses, and groups them
into the script's lines: pauses become line breaks where the line lengths fit best (each line's
length compared with the computer voice's length for the same text). Writes clips.json, which
make.mjs then plays in place of the computer voices. Check the printed grouping.
"""
import json, math, re, shutil, subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent


def speech_pieces(audio):
    out = subprocess.run(['ffmpeg', '-hide_banner', '-i', str(audio), '-af', 'silencedetect=noise=-40dB:d=0.3', '-f', 'null', '-'],
                         capture_output=True, text=True).stderr
    total = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(audio)],
                                 capture_output=True, text=True).stdout)
    starts = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', out)]
    ends = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', out)]
    pieces, t = [], 0.0
    for s, e in zip(starts, ends + [total] * (len(starts) - len(ends))):
        if s - t > 0.08:
            pieces.append((t, s))
        t = e
    if total - t > 0.08:
        pieces.append((t, total))
    return pieces, total


def group(pieces, expected):
    """Split pieces into len(expected) consecutive lines: line lengths should match the expected
    lengths (after one overall speed factor), and line breaks prefer the longer pauses."""
    M, N = len(pieces), len(expected)
    if M < N:
        raise SystemExit(f'only {M} speech pieces for {N} lines: make the pauses between lines longer (an empty line between each)')
    speed = (pieces[-1][1] - pieces[0][0]) / (sum(expected) + 0.5 * (N - 1))
    gap = [pieces[i + 1][0] - pieces[i][1] for i in range(M - 1)] + [0]
    INF = float('inf')
    best = [[INF] * (M + 1) for _ in range(N + 1)]
    back = [[0] * (M + 1) for _ in range(N + 1)]
    best[0][0] = 0
    for i in range(1, N + 1):
        for j in range(i, M - (N - i) + 1):
            for k in range(i - 1, j):
                if best[i - 1][k] == INF:
                    continue
                span = pieces[j - 1][1] - pieces[k][0]
                c = math.log(span / max(0.25, expected[i - 1] * speed)) ** 2 - (3.0 * gap[j - 1] if j < M else 0)
                if best[i - 1][k] + c < best[i][j]:
                    best[i][j], back[i][j] = best[i - 1][k] + c, k
    cuts, j = [], M
    for i in range(N, 0, -1):
        k = back[i][j]
        cuts.append((k, j))
        j = k
    return cuts[::-1]


def identify(audio):
    """The waiting video (script.json, no clips.json yet) whose line lengths fit this recording best."""
    pieces, _ = speech_pieces(Path(audio))
    best = None
    for f in sorted((HERE / 'voiceover').glob('*/script.json')):
        if (f.parent / 'clips.json').exists():
            continue
        lines = json.loads(f.read_text())['lines']
        if len(pieces) < len(lines):
            continue
        exp = [l['dur'] for l in lines]
        cuts = group(pieces, exp)
        speed = (pieces[-1][1] - pieces[0][0]) / (sum(exp) + 0.5 * (len(exp) - 1))
        err = sum(math.log((pieces[j - 1][1] - pieces[k][0]) / max(0.25, e * speed)) ** 2 for (k, j), e in zip(cuts, exp)) / len(exp)
        err += abs(math.log(speed))  # Roger-like voices run near the computer voice's speed
        print(f'  {f.parent.name}: fit {err:.2f}')
        if best is None or err < best[0]:
            best = (err, f.parent.name)
    if not best:
        raise SystemExit('no waiting video fits this recording')
    print(f'→ {best[1]}')
    return best[1]


def main(vid, audio):
    vdir = HERE / 'voiceover' / vid
    lines = json.loads((vdir / 'script.json').read_text())['lines']
    src = Path(audio)
    dst = vdir / f'voice{src.suffix.lower()}'
    if src.resolve() != dst.resolve():
        shutil.copyfile(src, dst)
    pieces, total = speech_pieces(dst)
    cuts = group(pieces, [l['dur'] for l in lines])
    clips = []
    for (k, j), line in zip(cuts, lines):
        a, b = max(0.0, pieces[k][0] - 0.05), min(total, pieces[j - 1][1] + 0.10)
        clips.append({'from': round(a, 3), 'to': round(b, 3), 'text': line['text']})
        print(f'{len(clips):2d}  {a:6.2f}–{b:6.2f} s  ({b - a:4.2f} s, {j - k} piece{"s" if j - k > 1 else ""})  {line["text"]}')
    (vdir / 'clips.json').write_text(json.dumps({'file': dst.name, 'source': f'owner recording ({src.name})', 'clips': clips},
                                                ensure_ascii=False, indent=1) + '\n')
    print(f'→ {vdir / "clips.json"}')


if __name__ == '__main__':
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    main(identify(sys.argv[2]) if sys.argv[1] == 'auto' else sys.argv[1], sys.argv[2])
