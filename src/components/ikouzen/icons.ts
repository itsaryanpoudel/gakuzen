// Ikouzen's own drawings (inline SVG, original art).

export type WxKind = 'clear' | 'partly' | 'cloudy' | 'fog' | 'drizzle' | 'rain' | 'snow' | 'storm'

/** WMO weather code (Open-Meteo) → a simple kind. */
export function wxKind(code: number | null | undefined): WxKind {
  const c = code ?? 0
  if (c <= 1) return 'clear'
  if (c === 2) return 'partly'
  if (c === 3) return 'cloudy'
  if (c === 45 || c === 48) return 'fog'
  if (c >= 51 && c <= 57) return 'drizzle'
  if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return 'rain'
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return 'snow'
  if (c >= 95) return 'storm'
  return 'cloudy'
}

const sun = '<circle cx="32" cy="32" r="13" fill="#ffc53d"/><g stroke="#ffc53d" stroke-width="5" stroke-linecap="round"><path d="M32 6v6M32 52v6M6 32h6M52 32h6M13 13l4 4M47 47l4 4M13 51l4-4M47 17l4-4"/></g>'
const cloud = (fill: string) => `<path d="M18 46a11 11 0 0 1 2-22 15 15 0 0 1 28 4 9 9 0 0 1-2 18z" fill="${fill}"/>`
const drops = (n: number) =>
  `<g stroke="#4a90e2" stroke-width="4" stroke-linecap="round">${[22, 34, 46].slice(0, n).map((x) => `<path d="M${x} 50l-3 8"/>`).join('')}</g>`

export const WX: Record<WxKind, string> = {
  clear: `<svg viewBox="0 0 64 64">${sun}</svg>`,
  partly: `<svg viewBox="0 0 64 64"><circle cx="24" cy="24" r="11" fill="#ffc53d"/>${cloud('#c4d3e3')}</svg>`,
  cloudy: `<svg viewBox="0 0 64 64">${cloud('#a9bacb')}</svg>`,
  fog: `<svg viewBox="0 0 64 64">${cloud('#c4d3e3')}<g stroke="#9db3cc" stroke-width="4" stroke-linecap="round"><path d="M12 52h40M18 58h28"/></g></svg>`,
  drizzle: `<svg viewBox="0 0 64 64">${cloud('#a9bacb')}${drops(2)}</svg>`,
  rain: `<svg viewBox="0 0 64 64">${cloud('#8fa3b8')}${drops(3)}</svg>`,
  snow: `<svg viewBox="0 0 64 64">${cloud('#c4d3e3')}<g fill="#8cc4ff"><circle cx="22" cy="54" r="3.5"/><circle cx="34" cy="58" r="3.5"/><circle cx="46" cy="54" r="3.5"/></g></svg>`,
  storm: `<svg viewBox="0 0 64 64">${cloud('#7d8fa3')}<path d="M34 44l-8 12h7l-4 8 11-13h-7l4-7z" fill="#ffc53d"/></svg>`,
}

export const WARN_ICON =
  '<svg viewBox="0 0 64 64"><path d="M32 6l28 50H4z" fill="currentColor"/><path d="M32 24v16" stroke="#fff" stroke-width="6" stroke-linecap="round"/><circle cx="32" cy="48" r="3.5" fill="#fff"/></svg>'
