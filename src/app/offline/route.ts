import { getDictionary, LANGS, LANG_LABELS } from '@/lib/i18n'

/**
 * "You're offline" — kept by the installed app (public/sw.js) and shown when
 * a page is opened without internet. One small page with its own styles, in
 * all three languages (it is saved once, before anyone knows the language).
 */
export function GET() {
  const blocks = LANGS.map((l) => {
    const d = getDictionary(l)
    return `<section lang="${l}"><h1>${d['offline.title']}</h1><p>${d['offline.body']}</p><small>${LANG_LABELS[l]}</small></section>`
  }).join('')
  const retry = LANGS.map((l) => getDictionary(l)['offline.retry']).join(' · ')
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#ffffff"><title>Gakuzen</title>
<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f3f6fb;color:#18212f;font-family:system-ui,-apple-system,'Noto Sans','Noto Sans JP',sans-serif}
main{max-width:22rem;margin:1.5rem;padding:1.5rem;background:#fff;border-radius:1.5rem;box-shadow:0 1px 3px rgba(0,0,0,.08);text-align:center}
img{height:3rem}section{margin-top:1rem}h1{font-size:1.1rem;margin:0}p{margin:.3rem 0 0;color:#5b6575;font-size:.9rem}small{display:block;margin-top:.2rem;color:#9aa3b2;font-size:.7rem}
button{margin-top:1.25rem;width:100%;border:0;border-radius:.8rem;background:#2f5bd3;color:#fff;font-weight:700;font-size:.95rem;padding:.8rem}</style></head>
<body><main><img src="/brand/logo-mark.png" alt="Gakuzen">${blocks}<button onclick="location.reload()">${retry}</button></main></body></html>`
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } })
}
