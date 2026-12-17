// Ikouzen's own vegetable drawings (original inline SVG, 64×64, soft flat
// style with a light highlight). One per built-in vegetable, plus "sprout"
// for anything else. Used on the garden list, detail pages and "my" vegetables.

const G = '#3f9d4b' // leaf green
const GD = '#2b7a37' // dark green
const GL = '#78c46a' // light green

const svg = (body: string) => `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">${body}</svg>`
const shine = (cx: number, cy: number, rx: number, ry: number, rot = -30) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${cx} ${cy})" fill="#fff" opacity=".35"/>`

/** A pointed leaf from (x,y) pointing up, turned by rot degrees. */
const leaf = (x: number, y: number, rot: number, len: number, w: number, fill: string, vein = true) =>
  `<g transform="translate(${x} ${y}) rotate(${rot})"><path d="M0 0C${w} ${-len * 0.25} ${w} ${-len * 0.75} 0 ${-len}C${-w} ${-len * 0.75} ${-w} ${-len * 0.25} 0 0Z" fill="${fill}"/>${
    vein ? `<path d="M0 -1V${-len * 0.85}" stroke="#fff" stroke-opacity=".45" stroke-width="1.2" stroke-linecap="round"/>` : ''
  }</g>`

/** A round leaf (spinach, komatsuna) on a stalk. */
const paddle = (x: number, y: number, rot: number, len: number, w: number, fill: string, stalk = '#9fd88a') =>
  `<g transform="translate(${x} ${y}) rotate(${rot})"><path d="M0 0V${-len * 0.45}" stroke="${stalk}" stroke-width="3" stroke-linecap="round"/><path d="M0 ${-len * 0.35}C${w} ${-len * 0.4} ${w} ${-len} 0 ${-len}C${-w} ${-len} ${-w} ${-len * 0.4} 0 ${-len * 0.35}Z" fill="${fill}"/><path d="M0 ${-len * 0.4}V${-len * 0.9}" stroke="#fff" stroke-opacity=".4" stroke-width="1.2"/></g>`

/** Leafy top for roots. */
const tops = (x: number, y: number, fill = G) =>
  leaf(x - 2, y, -28, 18, 4, fill, false) + leaf(x, y, 0, 21, 4, GL, false) + leaf(x + 2, y, 28, 18, 4, fill, false)

const calyx = (x: number, y: number, r = 7, fill = G) => {
  const pts: string[] = []
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI * 2 * i) / 10 - Math.PI / 2
    const rr = i % 2 ? r * 0.35 : r
    pts.push(`${(x + Math.cos(a) * rr).toFixed(1)},${(y + Math.sin(a) * rr * 0.7).toFixed(1)}`)
  }
  return `<polygon points="${pts.join(' ')}" fill="${fill}"/>`
}

const dots = (pts: [number, number][], fill: string, r = 0.9) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`).join('')

export const VEG_PIC: Record<string, string> = {
  komatsuna: svg(
    paddle(32, 58, -28, 40, 9, G) + paddle(32, 58, 26, 38, 9, GD) + paddle(32, 58, -8, 46, 10, GL) + paddle(32, 58, 10, 44, 10, G),
  ),
  spinach: svg(
    `<path d="M26 58h12" stroke="#d9466b" stroke-width="4" stroke-linecap="round"/>` +
      paddle(32, 58, -34, 36, 10, GD, '#e07a95') + paddle(32, 58, 32, 36, 10, GD, '#e07a95') + paddle(32, 58, -12, 44, 11, G, '#e07a95') + paddle(32, 58, 12, 42, 11, '#4fae58', '#e07a95'),
  ),
  mizuna: svg(
    [-36, -22, -8, 6, 20, 34].map((r, i) => `<g transform="translate(32 60) rotate(${r})"><path d="M0 0V-44" stroke="#e8f5df" stroke-width="2.4"/>${[10, 18, 26, 34].map((y) => `<path d="M0 -${y}l${i % 2 ? 6 : -6} -5M0 -${y + 3}l${i % 2 ? -6 : 6} -5" stroke="${i % 2 ? G : GL}" stroke-width="3" stroke-linecap="round"/>`).join('')}</g>`).join(''),
  ),
  lettuce: svg(
    `<path d="M10 40c-2-12 8-16 10-10 0-10 10-14 13-6 3-9 14-6 13 3 6-6 14 0 9 9 4 4 2 14-6 16H18C11 52 9 46 10 40Z" fill="${GL}"/>` +
      `<path d="M14 46c2-8 8-10 10-5 2-7 9-8 11-2 3-6 10-4 10 2 4-2 8 2 5 7l-3 8H18Z" fill="#a6dd7a"/>` +
      `<path d="M22 58c2-6 6-8 10-6 4-3 9-1 10 6Z" fill="#d9f2b4"/><path d="M32 56V30M32 46l-8-8M32 46l8-8" stroke="#fff" stroke-opacity=".5" stroke-width="1.4" fill="none"/>`,
  ),
  cabbage: svg(
    `<circle cx="32" cy="36" r="22" fill="#8fd07a"/><path d="M12 32c4-14 18-20 30-14 8 4 12 12 12 18" fill="none" stroke="#6fbf5b" stroke-width="5"/>` +
      `<circle cx="32" cy="38" r="14" fill="#b8e59a"/><path d="M24 38c0-6 6-9 10-7M32 52V30M32 42l-7-6M32 46l8-7" stroke="#e9f8d8" stroke-width="1.6" fill="none" stroke-linecap="round"/>` +
      shine(24, 26, 6, 3),
  ),
  hakusai: svg(
    `<path d="M20 58C12 44 14 18 32 6c18 12 20 38 12 52Z" fill="#f4f6e6"/><path d="M18 50c-4-14 0-30 10-38-4 14-4 30 2 46Z" fill="${GL}"/><path d="M46 50c4-14 0-30-10-38 4 14 4 30-2 46Z" fill="${G}"/>` +
      `<path d="M32 58V12" stroke="#dfe5c6" stroke-width="3"/><path d="M26 10c4-4 8-4 12 0-4 2-8 2-12 0Z" fill="#b8e59a"/>`,
  ),
  shungiku: svg(
    [-30, -12, 8, 26].map((r, i) => `<g transform="translate(32 60) rotate(${r})"><path d="M0 0V-46" stroke="${GL}" stroke-width="2.6"/>${[14, 24, 34, 44].map((y) => `<circle cx="${i % 2 ? 5 : -5}" cy="-${y}" r="5" fill="${i % 2 ? G : GD}"/><circle cx="${i % 2 ? -5 : 5}" cy="-${y - 4}" r="4.5" fill="${G}"/>`).join('')}</g>`).join(''),
  ),
  chingensai: svg(
    `<path d="M22 58c-4-10-2-22 4-30M42 58c4-10 2-22-4-30M32 58V26" stroke="#c9eba6" stroke-width="8" stroke-linecap="round" fill="none"/>` +
      `<ellipse cx="22" cy="20" rx="9" ry="13" fill="${G}" transform="rotate(-18 22 20)"/><ellipse cx="42" cy="20" rx="9" ry="13" fill="${G}" transform="rotate(18 42 20)"/><ellipse cx="32" cy="16" rx="9" ry="13" fill="${GL}"/>` +
      `<path d="M24 58h16" stroke="#a6dd7a" stroke-width="6" stroke-linecap="round"/>`,
  ),
  negi: svg(
    `<path d="M24 60V34M30 60V30M36 60V32" stroke="#f6f4ea" stroke-width="5" stroke-linecap="round"/><path d="M24 34L16 4M30 30L30 2M36 32L46 6" stroke="${G}" stroke-width="5" stroke-linecap="round"/>` +
      `<path d="M24 36V48M30 32V46M36 34V46" stroke="#cfe9b8" stroke-width="5" stroke-linecap="round" opacity=".7"/><path d="M22 62h16" stroke="#d6c7a6" stroke-width="2"/>`,
  ),
  nira: svg(
    [-26, -16, -6, 4, 14, 24].map((r, i) => `<path d="M32 60Q${32 + r * 0.6} 34 ${32 + r * 1.1} 6" stroke="${i % 2 ? G : GL}" stroke-width="3.4" stroke-linecap="round" fill="none"/>`).join('') +
      `<path d="M32 60Q34 30 38 14" stroke="${GD}" stroke-width="1.6" fill="none"/><circle cx="38" cy="12" r="4" fill="#fff"/><circle cx="35" cy="10" r="2" fill="#fff"/><circle cx="41" cy="9" r="2" fill="#fff"/>`,
  ),
  tomato: svg(
    `<path d="M30 6C28 14 20 18 16 24M30 6c4 10 10 16 18 18" stroke="${GD}" stroke-width="2.4" fill="none"/>` +
      [[18, 34, 10], [40, 30, 10], [28, 50, 10], [48, 50, 8]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#e8423a"/>${shine(x - 3, y - 4, r * 0.35, r * 0.2)}${calyx(x, y - r + 2, 5)}`).join(''),
  ),
  eggplant: svg(
    `<path d="M40 14c10 6 14 20 8 34s-22 16-30 8 0-18 6-26c4-6 8-14 16-16Z" fill="#5b2a86"/><path d="M42 16c6 6 8 16 4 26" stroke="#8a55b8" stroke-width="3" fill="none" stroke-linecap="round"/>` +
      `<path d="M34 16c4-6 12-6 16 0-2 4-6 4-8 2-2 4-6 4-8-2Z" fill="${GD}"/><path d="M44 12l4-8" stroke="${GD}" stroke-width="3" stroke-linecap="round"/>`,
  ),
  cucumber: svg(
    `<path d="M12 50C20 30 36 14 52 10c2 4-2 8-6 14C38 38 28 50 16 56c-3 0-5-3-4-6Z" fill="#2f8a3a"/><path d="M18 48C26 34 38 22 48 16" stroke="#6fbf5b" stroke-width="2.4" fill="none"/>` +
      dots([[22, 44], [28, 36], [34, 30], [40, 24], [26, 46], [32, 40], [38, 32], [44, 22]], '#cfe9b8', 1) + `<path d="M50 10l6-4" stroke="#f4d03f" stroke-width="3" stroke-linecap="round"/>`,
  ),
  piman: svg(
    `<path d="M16 22c4-6 28-6 32 0 4 8 2 20-2 28-4 8-10 8-14 4-4 4-10 4-14-4-4-8-6-20-2-28Z" fill="#2e9a3e"/><path d="M32 24v30" stroke="#1f7a2e" stroke-width="2"/>` +
      shine(22, 32, 3, 8, 0) + `<path d="M26 20c2-4 10-4 12 0Z" fill="${GD}"/><path d="M32 18c0-6 2-10 6-12" stroke="${GD}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  ),
  shishito: svg(
    [[16, 0], [30, 6], [44, -4]].map(([x, rot]) => `<g transform="translate(${x} 8) rotate(${rot})"><path d="M4 8c6 0 7 10 6 24-1 12-4 18-6 20-2-2-5-8-6-20-1-14 0-24 6-24Z" fill="#3aa84b"/><path d="M2 14c0 10 0 20 2 30" stroke="#8fd07a" stroke-width="1.6" fill="none"/><path d="M4 8V0" stroke="${GD}" stroke-width="2.4" stroke-linecap="round"/></g>`).join(''),
  ),
  okra: svg(
    [[20, -12], [40, 12]].map(([x, rot]) => `<g transform="translate(${x} 10) rotate(${rot})"><path d="M0 4l7 4-1 34-6 12-6-12-1-34Z" fill="#5fb04d"/><path d="M0 6v46M-4 8l-1 34M4 8l1 34" stroke="#3f8f37" stroke-width="1.2"/><path d="M-6 6c2-6 10-6 12 0Z" fill="${GD}"/></g>`).join('') +
      `<circle cx="32" cy="10" r="7" fill="#f7e27a"/><circle cx="32" cy="10" r="2.5" fill="#8a3b6b"/>`,
  ),
  zucchini: svg(
    `<path d="M10 46c8-12 30-30 44-34 3 1 3 5 0 8C42 32 26 50 16 54c-4 1-7-4-6-8Z" fill="#2c6e2f"/><path d="M14 46c10-10 26-24 38-30" stroke="#5aa54f" stroke-width="2" fill="none" stroke-dasharray="4 3"/>` +
      `<path d="M52 12c2-4 6-6 8-4-1 3-4 5-8 4Z" fill="#7a5a2a"/><path d="M10 50l-6 4 4-8" fill="#f2c94c"/>`,
  ),
  kabocha: svg(
    `<ellipse cx="32" cy="38" rx="24" ry="18" fill="#2f5d34"/><path d="M20 22c-6 8-6 24 0 32M32 20v36M44 22c6 8 6 24 0 32" stroke="#4d8a4f" stroke-width="3" fill="none"/>` +
      dots([[24, 32], [38, 30], [30, 44], [44, 42], [18, 40]], '#a8c27a', 1.4) + `<path d="M32 20c0-6 2-10 8-12" stroke="#8a6a3a" stroke-width="4" fill="none" stroke-linecap="round"/>` + shine(22, 30, 5, 3),
  ),
  goya: svg(
    `<path d="M18 52C14 38 22 16 40 8c6 2 8 8 6 14-2 14-10 26-20 32-4 2-7 0-8-2Z" fill="#4caf50"/>` +
      dots([[24, 44], [28, 36], [32, 28], [36, 20], [40, 14], [22, 38], [26, 30], [30, 22], [34, 16], [30, 42], [34, 34], [38, 26], [42, 20]], '#8fd07a', 1.6) +
      `<path d="M40 8l4-6" stroke="${GD}" stroke-width="3" stroke-linecap="round"/>`,
  ),
  strawberry: svg(
    `<path d="M32 58C18 50 10 36 14 26c4-8 14-8 18-4 4-4 14-4 18 4 4 10-4 24-18 32Z" fill="#e53950"/>` +
      dots([[22, 32], [30, 30], [38, 30], [44, 34], [26, 40], [34, 38], [40, 42], [30, 48], [36, 50], [20, 38]], '#ffe58a', 1.1) +
      shine(22, 30, 4, 2) + calyx(32, 20, 11) + `<path d="M32 16V8" stroke="${GD}" stroke-width="3" stroke-linecap="round"/>`,
  ),
  corn: svg(
    `<path d="M32 6c8 0 12 10 12 24s-4 24-12 28c-8-4-12-14-12-28s4-24 12-24Z" fill="#f7c948"/>` +
      Array.from({ length: 6 }, (_, r) => Array.from({ length: 4 }, (_, c) => `<circle cx="${25 + c * 4.6}" cy="${14 + r * 7}" r="2" fill="#ffe28a"/>`).join('')).join('') +
      `<path d="M30 58C18 54 12 40 16 24c4 12 10 24 18 30Z" fill="${G}"/><path d="M34 58c12-4 18-18 14-34-4 12-10 24-18 30Z" fill="${GL}"/><path d="M32 6c-2-4-6-4-8-2M32 6c2-4 6-4 8-2" stroke="#c98b4a" stroke-width="1.6" fill="none"/>`,
  ),
  edamame: svg(
    [[20, -24], [32, 0], [44, 24]].map(([x, rot]) => `<g transform="translate(${x} 34) rotate(${rot})"><path d="M-6 -22c6-4 12 0 12 8 0 6-4 8-4 14 0 6 4 8 4 14 0 8-6 12-12 8Z" fill="#7cc85a"/>${[-14, 0, 14].map((y) => `<circle cx="0" cy="${y}" r="4" fill="#a6dd7a"/>`).join('')}</g>`).join(''),
  ),
  ingen: svg(
    [[18, -16], [28, -4], [38, 8], [48, 20]].map(([x, rot], i) => `<path d="M${x} 6c4 14 4 32 -2 50" transform="rotate(${rot} ${x} 30)" stroke="${i % 2 ? G : '#5fbf55'}" stroke-width="5" stroke-linecap="round" fill="none"/>`).join(''),
  ),
  snappea: svg(
    `<path d="M10 40C18 24 40 14 54 18c-2 10-12 22-26 28-8 3-14 2-18-6Z" fill="#7ac74f"/>` +
      [[20, 36], [28, 31], [36, 27], [44, 23]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.4" fill="#a6dd7a"/>`).join('') +
      `<path d="M10 40C20 30 40 20 54 18" stroke="#4e9a39" stroke-width="1.6" fill="none"/><path d="M54 18c4-4 6-10 4-14" stroke="${G}" stroke-width="2" fill="none"/>`,
  ),
  peanut: svg(
    `<path d="M26 10c8-2 14 4 12 12-1 4-4 6-4 10s3 6 4 10c2 10-6 16-14 14-8-2-12-10-8-18 2-4 4-6 4-8s-2-4-2-8c0-6 2-10 8-12Z" fill="#d8b07a"/>` +
      `<path d="M20 16l14 4M18 24l16 2M18 40l16 2M18 48l14 2" stroke="#b88c55" stroke-width="1.2"/>` +
      `<path d="M40 30c6-2 12 2 12 8s-6 10-12 8" fill="#d8b07a"/><path d="M42 34h8M42 40h8" stroke="#b88c55" stroke-width="1.2"/>`,
  ),
  daikon: svg(
    tops(32, 22) + `<path d="M24 22h16c2 14 0 28-6 38-1 2-3 2-4 0-6-10-8-24-6-38Z" fill="#f8f7f0"/><path d="M24 22h16c0 4 0 6-1 8H25c-1-2-1-4-1-8Z" fill="#cfe9b8"/>` +
      `<path d="M28 36h3M33 44h3M29 50h3" stroke="#d9d6c4" stroke-width="1.2"/>`,
  ),
  radish: svg(
    tops(32, 26) + `<circle cx="32" cy="40" r="14" fill="#e0315a"/><path d="M32 54v8" stroke="#f3d6dc" stroke-width="2" stroke-linecap="round"/>` + shine(26, 34, 4, 2.4) +
      `<path d="M24 50c4 4 12 4 16 0" stroke="#fff" stroke-opacity=".5" stroke-width="2" fill="none"/>`,
  ),
  carrot: svg(
    tops(32, 20) + `<path d="M22 20h20c0 10-4 26-9 40-1 2-2 2-3 0-4-14-8-30-8-40Z" fill="#f2841f"/><path d="M26 28h5M34 36h4M28 42h4M33 50h3" stroke="#c9620d" stroke-width="1.4" stroke-linecap="round"/>` + shine(27, 28, 2, 6, 0),
  ),
  kabu: svg(
    tops(32, 24) + `<path d="M32 24c12 0 18 8 16 18-2 8-8 12-16 12s-14-4-16-12c-2-10 4-18 16-18Z" fill="#fbfaf3"/><path d="M32 54v8" stroke="#ded9c2" stroke-width="2" stroke-linecap="round"/>` +
      shine(25, 34, 4, 2.5) + `<path d="M22 28c6-2 14-2 20 0" stroke="#d6efc0" stroke-width="2" fill="none"/>`,
  ),
  potato: svg(
    `<path d="M12 36c0-12 12-20 26-18 10 2 16 8 14 18-2 12-14 20-26 18-10-2-14-8-14-18Z" fill="#c9a06a"/><path d="M40 22c-6 4-16 6-24 6" stroke="#e0bf8c" stroke-width="2" fill="none"/>` +
      dots([[22, 34], [34, 30], [42, 40], [28, 44], [18, 42]], '#8f6a3c', 1.4) + `<path d="M46 22c2-4 6-4 6-6" stroke="${G}" stroke-width="2.4" stroke-linecap="round"/>`,
  ),
  sweetpotato: svg(
    `<path d="M8 40c6-16 28-26 44-22 6 2 6 6 2 10-8 10-24 20-38 20-6 0-10-4-8-8Z" fill="#b5375a"/><path d="M16 38c10-8 22-14 34-16" stroke="#d76a87" stroke-width="2" fill="none"/>` +
      `<path d="M54 26l6-4M8 42l-4 4" stroke="#8a2a46" stroke-width="2" stroke-linecap="round"/>` + dots([[26, 36], [38, 30], [32, 40]], '#8a2a46', 1),
  ),
  satoimo: svg(
    [[22, 40, 12], [42, 42, 10], [32, 24, 9]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.15}" fill="#8a6a4a"/>${[-0.5, 0, 0.5].map((k) => `<path d="M${x - r * 0.8} ${y + k * r}c${r * 0.5} ${r * 0.2} ${r * 1.1} ${r * 0.2} ${r * 1.6} 0" stroke="#5e4630" stroke-width="1.4" fill="none"/>`).join('')}`).join('') +
      `<path d="M32 15c0-4 2-8 6-10" stroke="#d26a8a" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
  ),
  onion: svg(
    `<path d="M32 12c14 10 22 20 20 32-2 10-10 14-20 14s-18-4-20-14c-2-12 6-22 20-32Z" fill="#d99a3a"/><path d="M32 14c-6 10-8 24-4 42M32 14c6 10 8 24 4 42" stroke="#b5762a" stroke-width="1.6" fill="none"/>` +
      shine(22, 34, 4, 8, 10) + `<path d="M32 12c0-4-2-8-4-10M32 12c2-4 2-8 6-10" stroke="#9a7a4a" stroke-width="1.6" fill="none"/><path d="M26 58h12" stroke="#d6c7a6" stroke-width="2"/>`,
  ),
  garlic: svg(
    `<path d="M32 10c4 8 20 14 20 30 0 12-10 18-20 18s-20-6-20-18c0-16 16-22 20-30Z" fill="#f6f1e4"/><path d="M32 14c-8 10-10 26-4 44M32 14c8 10 10 26 4 44M32 14v44" stroke="#ddd3bb" stroke-width="1.6" fill="none"/>` +
      `<path d="M32 10c0-4 1-6 0-8" stroke="#c4b48f" stroke-width="2"/><path d="M24 58c4 2 12 2 16 0" stroke="#c9b48a" stroke-width="2" fill="none"/>` + shine(22, 36, 3, 7, 10),
  ),
  ginger: svg(
    `<path d="M10 40c0-8 8-10 12-6 2-8 12-8 14-2 4-6 14-4 14 4 6 0 8 8 2 12-4 4-12 4-16 2-6 4-16 4-20 0-4 0-6-6-6-10Z" fill="#e0b56a"/>` +
      `<path d="M16 42h6M28 40h6M40 42h6" stroke="#b88a3f" stroke-width="1.4" stroke-linecap="round"/><path d="M26 34c0-10 2-18 6-24M38 36c0-8 2-14 4-18" stroke="${G}" stroke-width="3" fill="none" stroke-linecap="round"/>` +
      `<path d="M32 10l-6 2M42 18l6 0" stroke="${GL}" stroke-width="3" stroke-linecap="round"/>`,
  ),
  broccoli: svg(
    `<path d="M28 60V40l-8-8M36 60V40l8-8M32 60V36" stroke="#8fcf6a" stroke-width="6" stroke-linecap="round" fill="none"/>` +
      [[18, 28, 10], [46, 28, 10], [32, 20, 12], [24, 14, 8], [40, 14, 8]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#2f7d3a"/>${dots([[x - r / 3, y - r / 3], [x + r / 3, y], [x, y + r / 3]], '#4fa055', r / 4)}`).join(''),
  ),
  shiso: svg(
    leaf(32, 60, -36, 30, 10, '#3f9d4b') + leaf(32, 60, 36, 30, 10, '#3f9d4b') +
      `<g transform="translate(32 58)"><path d="M0 0C16 -10 16 -36 0 -50C-16 -36 -16 -10 0 0Z" fill="#4caf50"/><path d="M0 0C16 -10 16 -36 0 -50C-16 -36 -16 -10 0 0Z" fill="none" stroke="#2b7a37" stroke-width="1.6" stroke-dasharray="3 2"/><path d="M0 -2V-46M0 -14l8-6M0 -14l-8-6M0 -26l7-6M0 -26l-7-6M0 -36l5-5M0 -36l-5-5" stroke="#d6efc0" stroke-width="1.2"/></g>`,
  ),
  basil: svg(
    `<path d="M32 60V20" stroke="#5a9a3e" stroke-width="3"/>` +
      [[32, 50, -50, 18], [32, 50, 50, 18], [32, 36, -40, 16], [32, 36, 40, 16], [32, 24, -20, 14], [32, 24, 20, 14]].map(([x, y, rot, len], i) =>
        `<g transform="translate(${x} ${y}) rotate(${rot})"><path d="M0 0C9 -4 9 ${-len} 0 ${-len - 2}C-9 ${-len} -9 -4 0 0Z" fill="${i < 2 ? '#2f8f3a' : '#43a94b'}"/><path d="M0 -2V${-len}" stroke="#bfe6a8" stroke-width="1"/></g>`).join('') +
      shine(26, 40, 2, 4),
  ),
  parsley: svg(
    `<path d="M32 60V36M32 60l-10-20M32 60l10-20" stroke="#5a9a3e" stroke-width="2.4" fill="none"/>` +
      [[20, 30], [32, 22], [44, 30], [26, 16], [38, 14], [16, 22], [48, 20]].map(([x, y], i) => `<g fill="${i % 2 ? '#2f8f3a' : '#3fa548'}">${[0, 72, 144, 216, 288].map((a) => `<circle cx="${(x + Math.cos((a * Math.PI) / 180) * 4).toFixed(1)}" cy="${(y + Math.sin((a * Math.PI) / 180) * 4).toFixed(1)}" r="3.6"/>`).join('')}<circle cx="${x}" cy="${y}" r="3"/></g>`).join(''),
  ),
  mitsuba: svg(
    [[-24, 46], [0, 52], [24, 44]].map(([rot, len]) => `<g transform="translate(32 60) rotate(${rot})"><path d="M0 0V${-len + 10}" stroke="#a6dd7a" stroke-width="2.4"/>${[-50, 0, 50].map((a) => `<g transform="translate(0 ${-len + 10}) rotate(${a})"><path d="M0 0C6 -3 7 -12 0 -14C-7 -12 -6 -3 0 0Z" fill="${a ? G : GL}"/></g>`).join('')}</g>`).join(''),
  ),
  sprout: svg(
    `<path d="M14 58c4-6 32-6 36 0Z" fill="#a47a52"/><path d="M32 56V30" stroke="#5a9a3e" stroke-width="3"/>` +
      `<path d="M32 36C30 24 18 20 12 24c2 10 12 14 20 12Z" fill="${GL}"/><path d="M32 30C34 16 46 12 54 16c-2 12-14 16-22 14Z" fill="${G}"/>`,
  ),
}

/** Drawing for a vegetable id (built-in) or a chosen picture name; sprout when unknown. */
export const vegPic = (id: string | null | undefined) => VEG_PIC[id ?? ''] ?? VEG_PIC.sprout

// Small step pictures for "How to grow" (soil, seed, seedling, water, thin, feed, harvest, frost cover).
export const STEP_PIC: Record<string, string> = {
  soil: svg(`<path d="M6 46c8-8 44-8 52 0v8H6Z" fill="#a47a52"/><path d="M38 12l10 26" stroke="#8a8f99" stroke-width="4" stroke-linecap="round"/><path d="M42 34l12-4 4 10-12 4Z" fill="#b8bec8"/>` + dots([[16, 48], [26, 46], [34, 50], [46, 48]], '#7a5636', 1.4)),
  sow: svg(`<path d="M6 46c8-8 44-8 52 0v8H6Z" fill="#a47a52"/><path d="M14 40h36" stroke="#7a5636" stroke-width="2" stroke-dasharray="2 4"/><path d="M22 10h20l-4 16H26Z" fill="#f2c94c"/>` + dots([[28, 30], [34, 34], [30, 38]], '#5e4630', 1.6)),
  plant: svg(`<path d="M6 46c8-8 44-8 52 0v8H6Z" fill="#a47a52"/><path d="M24 44h16l-2-10H26Z" fill="#6b4a2f"/><path d="M32 34V18" stroke="#5a9a3e" stroke-width="3"/><path d="M32 24c-2-8-10-10-14-6 2 6 8 8 14 6ZM32 20c2-8 10-10 14-6-2 6-8 8-14 6Z" fill="${G}"/>`),
  tuber: svg(`<path d="M6 46c8-8 44-8 52 0v8H6Z" fill="#a47a52"/><ellipse cx="32" cy="44" rx="10" ry="7" fill="#c9a06a"/>` + dots([[28, 42], [36, 46]], '#8f6a3c', 1.4) + `<path d="M32 38V24" stroke="#5a9a3e" stroke-width="3"/><path d="M32 28c-2-6-8-8-12-4 2 4 6 6 12 4Z" fill="${G}"/>`),
  water: svg(`<path d="M10 24h26l-4 20H14Z" fill="#5aa9e6"/><path d="M36 28l16-10" stroke="#5aa9e6" stroke-width="4" stroke-linecap="round"/><path d="M10 26c-6 0-6 12 2 12" stroke="#5aa9e6" stroke-width="3" fill="none"/>` + [[50, 30], [54, 38], [46, 40]].map(([x, y]) => `<path d="M${x} ${y}l-2 5" stroke="#5aa9e6" stroke-width="2.4" stroke-linecap="round"/>`).join('')),
  thin: svg(`<path d="M6 50c8-6 44-6 52 0v6H6Z" fill="#a47a52"/>` + [14, 24, 34, 44, 54].map((x, i) => `<path d="M${x} 48V${i === 1 || i === 3 ? 30 : 36}" stroke="#5a9a3e" stroke-width="2.4"/><circle cx="${x - 2}" cy="${i === 1 || i === 3 ? 28 : 34}" r="3" fill="${i === 1 || i === 3 ? G : '#b8c4a8'}"/>`).join('') + `<path d="M8 16l10 10M18 16L8 26" stroke="#e5534b" stroke-width="3" stroke-linecap="round"/>`),
  feed: svg(`<path d="M18 14h28l4 36H14Z" fill="#e8d8b0"/><path d="M18 14h28v8H18Z" fill="#c9a66a"/><circle cx="32" cy="36" r="8" fill="${G}"/><path d="M32 30v12M26 36h12" stroke="#fff" stroke-width="2.4"/>`),
  net: svg(`<path d="M8 50C8 20 56 20 56 50" fill="#e6f4ff" stroke="#8ab8d8" stroke-width="2"/><path d="M16 50C16 30 48 30 48 50M24 50C24 36 40 36 40 50M8 40h48M12 30h40" stroke="#8ab8d8" stroke-width="1.2" fill="none"/><path d="M4 52h56" stroke="#a47a52" stroke-width="4"/>`),
  stake: svg(`<path d="M40 6v52" stroke="#c9a06a" stroke-width="4" stroke-linecap="round"/><path d="M30 58c0-16 4-30 10-40" stroke="#5a9a3e" stroke-width="3" fill="none"/><path d="M36 26h8M34 40h8" stroke="#e8d8b0" stroke-width="2"/><circle cx="30" cy="34" r="4" fill="#e8423a"/><path d="M34 24c-6-2-10 2-10 6 6 0 8-2 10-6Z" fill="${G}"/>`),
  harvest: svg(`<path d="M10 34h44l-6 22H16Z" fill="#c9965a"/><path d="M10 34c0-14 44-14 44 0" stroke="#a87a42" stroke-width="3" fill="none"/><circle cx="24" cy="32" r="6" fill="#e8423a"/><circle cx="36" cy="30" r="6" fill="#f2841f"/><path d="M44 34c0-8 6-10 8-6" stroke="${G}" stroke-width="4" stroke-linecap="round" fill="none"/>`),
}
