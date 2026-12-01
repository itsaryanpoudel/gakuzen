#!/usr/bin/env python3
"""
Makes the website's logo files from the owner's logo (docs/brand/logo-original.png,
a picture on a white background):

  public/brand/logo-mark.png   emblem (book, blossom, rays), transparent — header/footer
  public/brand/logo-full.png   whole logo, transparent — home page
  src/app/favicon.ico          cherry blossom — browser tab
  src/app/apple-icon.png       emblem + 学善 on white — iPhone home screen
  src/app/opengraph-image.png  whole logo on white, 1200×630 — link previews
  public/icons/*.png           installed-app icons (192, 512, maskable 512)

Run from the repository root: python3 scripts/brand-assets.py
Needs: pip install pillow numpy. The parts of the logo are found by position
(emblem = parts starting above y=470 in the 1536×1024 original; the blossom =
the five petals and centre), so a new logo with another layout needs new
numbers below.
"""
from collections import deque
import numpy as np
from PIL import Image, ImageFilter

SRC = 'docs/brand/logo-original.png'
im = np.asarray(Image.open(SRC).convert('RGB')).astype(np.float64)
H, W, _ = im.shape

# White → transparent, keeping soft edges ("colour to alpha").
d = 255 - im
a = d.max(axis=2) / 255.0
a[im.min(axis=2) > 246] = 0
a = np.clip((a - 0.02) / 0.98, 0, 1)
rgb = 255 - d / np.where(a > 0, a, 1)[..., None]
rgba = np.dstack([np.clip(rgb, 0, 255), a * 255]).astype(np.uint8)

# Separate parts of the picture (8-neighbour connected areas).
mask = a > 0.08
lab = np.zeros(mask.shape, np.int32)
parts = []  # (label, top, left, bottom, right, pixels)
n = 0
for y0, x0 in zip(*np.nonzero(mask)):
    if lab[y0, x0]:
        continue
    n += 1
    q = deque([(y0, x0)])
    lab[y0, x0] = n
    top, left, bottom, right, cnt = y0, x0, y0, x0, 0
    while q:
        y, x = q.popleft()
        cnt += 1
        top, bottom, left, right = min(top, y), max(bottom, y), min(left, x), max(right, x)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                yy, xx = y + dy, x + dx
                if 0 <= yy < H and 0 <= xx < W and mask[yy, xx] and not lab[yy, xx]:
                    lab[yy, xx] = n
                    q.append((yy, xx))
    parts.append((n, top, left, bottom, right, cnt))
parts = [p for p in parts if p[5] > 30]
emblem = [p[0] for p in parts if p[1] < 470]
kanji = [p[0] for p in parts if 470 <= p[1] < 840]
blossom = [p[0] for p in parts if p[1] < 470 and p[2] > 630 and p[4] < 910 and p[3] > 240]


def cut(ids, pad):
    keep = np.isin(lab, ids)
    grown = np.asarray(Image.fromarray((keep * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))) > 0
    out = rgba.copy()
    out[~grown] = 0
    ys, xs = np.nonzero(out[..., 3] > 0)
    return Image.fromarray(out).crop((xs.min() - pad, ys.min() - pad, xs.max() + pad + 1, ys.max() + pad + 1))


def width(img, w):
    return img.resize((w, round(img.size[1] * w / img.size[0])), Image.LANCZOS)


def square(img, size, frac, bg):
    c = Image.new('RGBA', (size, size), bg)
    s = img.copy()
    s.thumbnail((round(size * frac), round(size * frac)), Image.LANCZOS)
    c.alpha_composite(s, ((size - s.size[0]) // 2, (size - s.size[1]) // 2))
    return c


mark, full = cut(emblem, 6), cut([p[0] for p in parts], 10)
width(mark, 384).save('public/brand/logo-mark.png', optimize=True)
width(full, 960).save('public/brand/logo-full.png', optimize=True)
square(cut(blossom, 2), 256, 1.0, (0, 0, 0, 0)).save('src/app/favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
square(cut(emblem + kanji, 8), 180, 0.8, (255, 255, 255, 255)).convert('RGB').save('src/app/apple-icon.png', optimize=True)
og = Image.new('RGBA', (1200, 630), (255, 255, 255, 255))
f = full.copy()
f.thumbnail((900, 540), Image.LANCZOS)
og.alpha_composite(f, ((1200 - f.size[0]) // 2, (630 - f.size[1]) // 2))
og.convert('RGB').save('src/app/opengraph-image.png', optimize=True)
# App icons (installed app on Android / home screen): "any" = logo on white
# with a small margin; "maskable" = the logo inside the middle 60% so phone
# launchers can cut it into a circle or rounded square.
import os
os.makedirs('public/icons', exist_ok=True)
stack = cut(emblem + kanji, 8)
for size in (192, 512):
    square(stack, size, 0.8, (255, 255, 255, 255)).convert('RGB').save(f'public/icons/icon-{size}.png', optimize=True)
square(stack, 512, 0.6, (255, 255, 255, 255)).convert('RGB').save('public/icons/maskable-512.png', optimize=True)
print('emblem parts', len(emblem), '· blossom parts', len(blossom), '· done')
