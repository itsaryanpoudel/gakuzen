"""Builds the extra kanji / vocabulary questions and checks them.

Files per level (lv = n5 … n1), any number of files per kind:
  {lv}_kr*.txt  kanji reading:   word|reading|wrong1|wrong2|wrong3|meaning          (+100 per level)
  {lv}_kw*.txt  kanji writing:   reading|kanji|wrong1|wrong2|wrong3|meaning         (250 per level)
  {lv}_vm*.txt  vocab meaning:   word|reading|meaning|wrong1|wrong2|wrong3          (+100 per level)
  {lv}_vc*.txt  vocab sentence:  sentence with {}|answer|w1|w2|w3|English|note      (250 per level)
"""
import csv, glob, io, re, sys
from collections import Counter

LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1']
NEED = {'kr': 100, 'kw': 250, 'vm': 100, 'vc': 250}
HIRA = re.compile(r'^[ぁ-ゖー]+$')
KANJI = re.compile(r'[一-鿿々]')
ROOT = '/home/user/gakuzen/content/'

src = list(csv.DictReader(open(ROOT + 'questions.csv', encoding='utf-8')))
base = [r for r in src if not re.search(r'-(W|C)-\d+$', r['id']) and not (re.search(r'-(K|V)-\d+$', r['id']) and int(r['id'][-3:]) > 150)]
old_k = {r['question'] for r in base if r['category'] == 'kanji'}
old_v = {r['question'] for r in base if r['category'] == 'vocabulary'}
known_words = old_k | old_v
# word -> readings, from explanations like 学校（がっこう）— school, plus the new reading/writing files
readings = {}
for r in base:
    m = re.match(r'^(.+?)（([ぁ-ゖー]+)）', r['explanation_en'] or '')
    if m: readings.setdefault(m.group(1), set()).add(m.group(2))
for f in glob.glob('n?_kr*.txt') + glob.glob('n?_kw*.txt'):
    for line in open(f, encoding='utf-8'):
        if line.strip() and not line.startswith('#'):
            x = line.strip().split('|')
            if len(x) == 6:
                w, rd = (x[0], x[1]) if '_kr' in f else (x[1], x[0])
                readings.setdefault(w, set()).add(rd)

rows, problems = [], []
counts = Counter()
seen = {'kr': {}, 'kw': {}, 'vm': {}, 'vc': {}}

def p(where, msg):
    problems.append(f'{where}: {msg}')

for lv in LEVELS:
    for kind in ['kr', 'kw', 'vm', 'vc']:
        n = 0
        for f in sorted(glob.glob(f'{lv.lower()}_{kind}*.txt')):
            for ln, line in enumerate(open(f, encoding='utf-8'), 1):
                line = line.strip()
                if not line or line.startswith('#'):
                    continue
                where = f'{f}:{ln}'
                parts = [x.strip() for x in line.split('|')]
                want = 7 if kind == 'vc' else 6
                if len(parts) != want:
                    p(where, f'needs {want} fields, has {len(parts)}: {line}'); continue
                if kind == 'kr':
                    word, reading, w1, w2, w3, meaning = parts
                    opts = [reading, w1, w2, w3]
                    if not KANJI.search(word): p(where, f'word has no kanji: {word}')
                    if any(not HIRA.match(o) for o in opts): p(where, f'readings must be hiragana: {opts}')
                    if word in old_k: p(where, f'already in the bank (kanji): {word}')
                    key = word
                    q = dict(id=f'{lv}-K-{150 + n + 1:03d}', category='kanji', question_type='reading', question=word,
                             correct_answer=reading, explanation_en=f'{word}（{reading}）— {meaning}')
                elif kind == 'kw':
                    reading, word, w1, w2, w3, meaning = parts
                    opts = [word, w1, w2, w3]
                    if not HIRA.match(reading): p(where, f'prompt must be hiragana: {reading}')
                    if any(not KANJI.search(o) for o in opts): p(where, f'every choice needs kanji: {opts}')
                    for w in (w1, w2, w3):
                        if reading in readings.get(w, ()): p(where, f'wrong choice {w} is also read {reading} — two right answers')
                    key = reading
                    q = dict(id=f'{lv}-W-{n + 1:03d}', category='kanji', question_type='writing', question=reading,
                             correct_answer=word, explanation_en=f'{word}（{reading}）— {meaning}')
                elif kind == 'vm':
                    word, reading, meaning, w1, w2, w3 = parts
                    opts = [meaning, w1, w2, w3]
                    if word in old_v: p(where, f'already in the bank (vocabulary): {word}')
                    if not HIRA.match(reading): p(where, f'reading must be hiragana: {reading}')
                    if any(re.search(r'[ぁ-ん一-龯]', o) for o in opts): p(where, f'meanings must be English: {opts}')
                    key = word
                    note = f'{word}（{reading}）— {meaning}' if word != reading else f'{word} — {meaning}'
                    q = dict(id=f'{lv}-V-{150 + n + 1:03d}', category='vocabulary', question_type='meaning', question=word,
                             correct_answer=meaning, explanation_en=note)
                else:
                    sent, ans, w1, w2, w3, en, note = parts
                    opts = [ans, w1, w2, w3]
                    if sent.count('{}') != 1: p(where, f'needs exactly one {{}} gap: {sent}')
                    if not sent.endswith(('。', '？', '！', '」')): p(where, f'sentence end: {sent}')
                    if not re.search(r'[A-Za-z]', en): p(where, 'English missing')
                    key = re.sub(r'\s', '', sent)
                    en = en if en.endswith(('.', '?', '!', '"')) else en + '.'
                    q = dict(id=f'{lv}-C-{n + 1:03d}', category='vocabulary', question_type='blank', question=sent.replace('{}', '（　）'),
                             correct_answer=ans, explanation_en=f'{sent.replace("{}", ans)}\n“{en}”\n{note}')
                if len(set(opts)) != 4 or any(not o for o in opts): p(where, f'4 different choices needed: {opts}')
                if key in seen[kind]: p(where, f'repeated (also {seen[kind][key]}): {key}')
                seen[kind][key] = where
                n += 1
                q.update(level=lv, wrong_answer_1=opts[1], wrong_answer_2=opts[2], wrong_answer_3=opts[3], explanation_ne='')
                rows.append(q)
        counts[(lv, kind)] = n

for x in problems:
    print('PROBLEM', x)
print(' '.join(f'{lv}:' + ','.join(f'{k}{counts[(lv, k)]}' for k in NEED) for lv in LEVELS), '| total', len(rows), '| problems', len(problems))
if '--write' in sys.argv:
    if problems or any(counts[(lv, k)] != NEED[k] for lv in LEVELS for k in NEED):
        sys.exit('not writing: fix problems / counts')
    fields = list(src[0].keys())
    out = io.StringIO(); w = csv.DictWriter(out, fieldnames=fields, lineterminator='\n'); w.writeheader(); w.writerows(base + rows)
    open(ROOT + 'questions.csv', 'w', encoding='utf-8').write(out.getvalue())
    out2 = io.StringIO(); w2 = csv.DictWriter(out2, fieldnames=fields, lineterminator='\n'); w2.writerows(rows)
    open(ROOT + 'questions_kanji_vocab_3500_no_header.csv', 'w', encoding='utf-8').write(out2.getvalue())
    print('written', len(base), '+', len(rows))
