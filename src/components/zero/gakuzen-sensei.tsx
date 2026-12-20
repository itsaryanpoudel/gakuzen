'use client'

// Gakuzen Sensei (学善先生): the Zero Course guide and Gakuzen's mascot.
// A panda teacher in a black graduation gown with a gold "GAKU / ZEN" stole,
// the Gakuzen logo on the chest, a graduation cap and square glasses
// (owner picked style 11 of 20 on 2026-12-20).
//
// Drawn in code as smooth vector art, following docs/GAKUZEN_ART_BIBLE.md:
// rounded shapes, 2-3 tones per material, soft darker outlines, light from
// the top left, a soft contact shadow, gentle idle motion (none when the
// phone asks for reduced motion).
//
// Swappable art (owner's choice "C"): every screen uses <GakuzenSensei pose>.
// To use an illustrator's pictures later, put them in public/zero/sensei/
// (<pose>.webp, transparent, at least 2x the shown size) and set
// SENSEI_IMAGE_ART = true. Nothing else needs to change.

import { useId } from 'react'

export type SenseiPose = 'wave' | 'teach' | 'cheer' | 'think' | 'bow' | 'sleepy'

export const SENSEI_POSES: SenseiPose[] = ['wave', 'teach', 'cheer', 'think', 'bow', 'sleepy']

export const SENSEI_IMAGE_ART = false

type Props = {
  pose?: SenseiPose
  /** Width in CSS pixels; the height follows (the picture is square). */
  size?: number
  /** Turn the idle animation off (e.g. in a list of many). */
  still?: boolean
  className?: string
  /** Read out by screen readers. */
  label?: string
}

const C = {
  fur: ['#ffffff', '#f4f4f4', '#d9d9d9'],
  furLine: '#5a5a5a',
  dark: ['#4d4d4d', '#2c2c2c', '#161616'],
  darkLine: '#0b0b0b',
  pad: '#5c5c5c',
  gown: ['#4b5470', '#2d3449', '#1a1f2e'],
  gownLine: '#0c0e12',
  cap: ['#33467a', '#1f2f5c', '#0b1430'],
  gold: ['#ffe08a', '#f2b632', '#c48a17'],
  blush: '#f59a9a',
}
const MINCHO = "'Hiragino Mincho ProN','Yu Mincho','Noto Serif JP',serif"
const ROUNDED = "ui-rounded,'Nunito','Arial Rounded MT Bold',system-ui,sans-serif"

export function GakuzenSensei({ pose = 'wave', size = 160, still = false, className, label }: Props) {
  const raw = useId()
  const id = raw.replace(/[^a-zA-Z0-9]/g, '')
  const u = (name: string) => `url(#${name}${id})`

  if (SENSEI_IMAGE_ART) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={`/zero/sensei/${pose}.webp`} width={size} height={size} alt={label ?? ''} className={className} />
  }

  const eyes = pose === 'cheer' || pose === 'bow' ? 'happy' : pose === 'sleepy' ? 'closed' : pose === 'think' ? 'up' : 'open'
  const mouth = pose === 'cheer' ? 'open' : pose === 'sleepy' ? 'o' : pose === 'think' ? 'hmm' : 'smile'
  const headTf =
    pose === 'bow' ? 'translate(0 24) scale(0.97) translate(3.7 4)'
    : pose === 'sleepy' ? 'rotate(-9 120 140)'
    : pose === 'think' ? 'rotate(6 120 140)'
    : pose === 'cheer' ? 'translate(0 -2)'
    : ''

  // Arms: [shoulder angle in degrees (0 = hanging straight down), length].
  const arms: Record<SenseiPose, { l: [number, number]; r: [number, number] }> = {
    wave: { l: [18, 46], r: [-148, 46] },
    teach: { l: [16, 46], r: [-118, 48] },
    cheer: { l: [152, 48], r: [-152, 48] },
    think: { l: [-28, 44], r: [116, 34] },
    bow: { l: [-34, 50], r: [34, 50] },
    sleepy: { l: [-30, 42], r: [30, 42] },
  }
  const a = arms[pose]

  return (
    <svg
      viewBox="-20 -14 280 284"
      width={size}
      height={size}
      role="img"
      aria-label={label ?? 'Gakuzen Sensei'}
      className={className}
      data-pose={pose}
      style={{ overflow: 'visible' }}
    >
      <style>{css}</style>
      <defs>
        <Radial id={`fur${id}`} s={C.fur} />
        <Radial id={`dark${id}`} s={C.dark} />
        <Linear id={`gown${id}`} s={C.gown} />
        <Linear id={`cap${id}`} s={C.cap} />
        <Linear id={`gold${id}`} s={C.gold} vertical />
        <Linear id={`paper${id}`} s={['#f3e6c8', '#fffaf0', '#efdfbd']} horizontal />
        <linearGradient id={`lens${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="0.45" stopColor="#dff1ff" stopOpacity="0.12" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.05" />
        </linearGradient>
        <radialGradient id={`shadow${id}`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#1b2433" stopOpacity="0.28" />
          <stop offset="1" stopColor="#1b2433" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`blush${id}`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={C.blush} stopOpacity="0.75" />
          <stop offset="1" stopColor={C.blush} stopOpacity="0" />
        </radialGradient>
        <clipPath id={`body${id}`}>
          <path d={BODY} />
        </clipPath>
      </defs>

      {/* soft contact shadow */}
      <ellipse cx="120" cy="252" rx="78" ry="12" fill={u('shadow')} className={still ? '' : pose === 'cheer' ? 'tnk-shadow-jump' : ''} />

      <g className={still ? '' : pose === 'cheer' ? 'tnk-jump' : 'tnk-breathe'}>
        {/* little black tail */}
        <ellipse cx="180" cy="216" rx="15" ry="13" fill={u('dark')} stroke={C.darkLine} strokeWidth="3" />

        {/* feet */}
        <ellipse cx="96" cy="242" rx="21" ry="11" fill={u('dark')} stroke={C.darkLine} strokeWidth="3" />
        <ellipse cx="144" cy="242" rx="21" ry="11" fill={u('dark')} stroke={C.darkLine} strokeWidth="3" />
        <ellipse cx="92" cy="239" rx="8" ry="3.5" fill="#fff" opacity="0.14" />
        <ellipse cx="140" cy="239" rx="8" ry="3.5" fill="#fff" opacity="0.14" />

        {/* black graduation gown with a gold stole */}
        <path d={BODY} fill={u('gown')} />
        <g clipPath={u('body')}>
          <path d="M104 118 L136 118 L120 142 Z" fill="#ffffff" />
          <path d="M92 124 L104 124 L106 262 L90 262 Z" fill={u('gold')} />
          <path d="M136 124 L148 124 L150 262 L134 262 Z" fill={u('gold')} />
          <path d="M94 128 L95 258 M138 128 L139 258" stroke="#fff" strokeOpacity="0.35" strokeWidth="2" />
          <path d="M40 228 C70 252 170 252 200 228 L200 262 L40 262 Z" fill={C.gown[2]} opacity="0.5" />
          <path d="M66 162 C70 146 80 136 92 130" fill="none" stroke="#fff" strokeOpacity="0.18" strokeWidth="5" strokeLinecap="round" />
        </g>
        <g fontFamily={ROUNDED} fontWeight="800" fontSize="9.5" fill={C.gownLine} textAnchor="middle">
          {['G', 'A', 'K', 'U'].map((ch, i) => (
            <text key={ch} x="98" y={184 + i * 12}>
              {ch}
            </text>
          ))}
          {['Z', 'E', 'N'].map((ch, i) => (
            <text key={ch} x="142" y={190 + i * 12}>
              {ch}
            </text>
          ))}
        </g>
        <path d={BODY} fill="none" stroke={C.gownLine} strokeWidth="3" strokeLinejoin="round" />
        {/* the Gakuzen logo on the chest */}
        <Logo cx={120} cy={160} r={14} u={u} />

        {/* props held low, drawn behind the arms */}
        {pose === 'wave' && <Scroll x={50} y={178} angle={-28} u={u} />}
        {pose === 'bow' && <Scroll x={120} y={194} angle={90} u={u} long />}
        {pose === 'teach' && (
          <g transform="translate(-6 36)">
            <HangingScroll u={u} />
          </g>
        )}

        {/* head */}
        <g className={still || pose !== 'think' ? '' : 'tnk-tilt'}>
          <g transform={headTf}>
            <Head u={u} eyes={eyes} mouth={mouth} pose={pose} still={still} />
          </g>
        </g>

        {/* arms (in front of the body) */}
        <Arm sx={72} sy={146} angle={a.l[0]} len={a.l[1]} u={u} />
        {pose === 'wave' ? (
          <g className={still ? '' : 'tnk-wave'}>
            <Arm sx={168} sy={146} angle={a.r[0]} len={a.r[1]} u={u} />
          </g>
        ) : (
          <Arm sx={168} sy={146} angle={a.r[0]} len={a.r[1]} u={u} />
        )}

        {/* props in front of the paws */}
        {pose === 'bow' && <Scroll x={120} y={194} angle={90} u={u} long front />}
      </g>

      {/* floating extras */}
      {pose === 'cheer' && (
        <g className={still ? '' : 'tnk-twinkle'}>
          <Sparkle x={24} y={40} r={13} u={u} />
          <Sparkle x={218} y={36} r={11} u={u} />
          <Sparkle x={6} y={118} r={8} u={u} />
          <Sparkle x={238} y={112} r={9} u={u} />
          <circle cx="54" cy="8" r="4" fill="#f76b5b" />
          <circle cx="192" cy="2" r="4" fill="#3b9eff" />
          <circle cx="228" cy="74" r="3.5" fill="#16a673" />
          <circle cx="12" cy="80" r="3.5" fill="#7048e8" />
        </g>
      )}
      {pose === 'think' && (
        <g className={still ? '' : 'tnk-float'}>
          <circle cx="190" cy="56" r="5" fill="#fff" stroke="#b8c4d8" strokeWidth="2" />
          <circle cx="202" cy="38" r="8" fill="#fff" stroke="#b8c4d8" strokeWidth="2" />
          <path
            d="M204 20 C202 4 222 -4 232 6 C242 -4 262 4 258 20 C268 26 264 44 252 44 L216 44 C202 46 196 28 204 20 Z"
            fill="#fff"
            stroke="#b8c4d8"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <text x="232" y="37" textAnchor="middle" fontSize="26" fontWeight="800" fill="#2f5bd3" fontFamily={ROUNDED}>
            ?
          </text>
        </g>
      )}
      {pose === 'sleepy' && (
        <g fontWeight="800" fill="#5f88ee" fontFamily={ROUNDED}>
          <text x="184" y="40" fontSize="16" className={still ? '' : 'tnk-z tnk-z1'}>
            z
          </text>
          <text x="200" y="24" fontSize="21" className={still ? '' : 'tnk-z tnk-z2'}>
            z
          </text>
          <text x="220" y="4" fontSize="27" className={still ? '' : 'tnk-z tnk-z3'}>
            Z
          </text>
        </g>
      )}
    </svg>
  )
}

type U = (name: string) => string

// Shapes shared by every pose (viewBox units; the picture is drawn big, so it
// stays sharp at any size).
const BODY = 'M120 120 C162 120 188 150 188 194 C188 230 160 248 120 248 C80 248 52 230 52 194 C52 150 78 120 120 120 Z'
const HEAD = 'M120 34 C164 34 188 60 188 92 C188 124 158 143 120 143 C82 143 52 124 52 92 C52 60 76 34 120 34 Z'

function Radial({ id, s }: { id: string; s: string[] }) {
  return (
    <radialGradient id={id} cx="0.36" cy="0.3" r="0.8">
      <stop offset="0" stopColor={s[0]} />
      <stop offset="0.55" stopColor={s[1]} />
      <stop offset="1" stopColor={s[2]} />
    </radialGradient>
  )
}

function Linear({ id, s, vertical, horizontal }: { id: string; s: string[]; vertical?: boolean; horizontal?: boolean }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2={horizontal ? 1 : vertical ? 0 : 1} y2={horizontal ? 0 : 1}>
      <stop offset="0" stopColor={s[0]} />
      <stop offset="0.5" stopColor={s[1]} />
      <stop offset="1" stopColor={s[2]} />
    </linearGradient>
  )
}

function Head({ u, eyes, mouth, pose, still }: { u: U; eyes: string; mouth: string; pose: SenseiPose; still: boolean }) {
  return (
    <g>
      {/* round black ears */}
      <ellipse cx="76" cy="48" rx="19" ry="21" transform="rotate(-24 76 48)" fill={u('dark')} stroke={C.darkLine} strokeWidth="3" />
      <ellipse cx="164" cy="48" rx="19" ry="21" transform="rotate(24 164 48)" fill={u('dark')} stroke={C.darkLine} strokeWidth="3" />
      <ellipse cx="72" cy="44" rx="6" ry="4" transform="rotate(-24 72 44)" fill="#fff" opacity="0.18" />
      <ellipse cx="160" cy="44" rx="6" ry="4" transform="rotate(24 160 44)" fill="#fff" opacity="0.18" />

      <path d={HEAD} fill={u('fur')} stroke={C.furLine} strokeWidth="3" strokeLinejoin="round" />
      {/* black eye patches */}
      <ellipse cx="92" cy="96" rx="17" ry="21" transform="rotate(28 92 96)" fill="#2b2b2b" />
      <ellipse cx="148" cy="96" rx="17" ry="21" transform="rotate(-28 148 96)" fill="#2b2b2b" />
      {/* soft head highlight (top-left light) */}
      <path d="M78 58 C86 46 100 40 112 39" fill="none" stroke="#fff" strokeOpacity="0.8" strokeWidth="5" strokeLinecap="round" />

      <Eyes kind={eyes} still={still} />
      {/* brows */}
      {pose === 'think' ? (
        <>
          <path d="M82 68 C88 62 98 62 104 66" fill="none" stroke="#3a3a3a" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M136 70 C142 68 152 68 158 72" fill="none" stroke="#3a3a3a" strokeWidth="3.5" strokeLinecap="round" />
        </>
      ) : pose === 'sleepy' ? null : (
        <>
          <path d="M84 70 C90 66 98 66 104 69" fill="none" stroke="#3a3a3a" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M136 69 C142 66 150 66 156 70" fill="none" stroke="#3a3a3a" strokeWidth="3.5" strokeLinecap="round" />
        </>
      )}

      {/* square glasses */}
      <g>
        <rect x="76" y="80" width="36" height="28" rx="7" fill={u('lens')} stroke="#1f2430" strokeWidth="4.5" />
        <rect x="128" y="80" width="36" height="28" rx="7" fill={u('lens')} stroke="#1f2430" strokeWidth="4.5" />
        <path d="M112 90 C116 87 124 87 128 90" fill="none" stroke="#1f2430" strokeWidth="4" strokeLinecap="round" />
        <path d="M76 88 L62 85 M164 88 L178 85" stroke="#1f2430" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M82 88 L90 84 M134 88 L142 84" stroke="#fff" strokeOpacity="0.85" strokeWidth="2.5" strokeLinecap="round" />
      </g>

      {/* blush */}
      <ellipse cx="72" cy="122" rx="11" ry="7" fill={u('blush')} />
      <ellipse cx="168" cy="122" rx="11" ry="7" fill={u('blush')} />

      {/* nose */}
      <path d="M112 112 C112 107 128 107 128 112 C128 118 122 121 120 121 C118 121 112 118 112 112 Z" fill="#1f1f1f" />
      <ellipse cx="117" cy="111" rx="3" ry="1.8" fill="#fff" opacity="0.55" />
      {pose === 'sleepy' && (
        <circle cx="133" cy="119" r="7" fill="#bfe6ff" fillOpacity="0.6" stroke="#8ccaf0" strokeWidth="1.5" className={still ? '' : 'tnk-bubble'} />
      )}

      {/* mouth */}
      {mouth === 'smile' && (
        <path d="M108 125 C112 131 118 131 120 125 C122 131 128 131 132 125" fill="none" stroke="#1f1f1f" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {mouth === 'open' && (
        <g>
          <path d="M106 124 C108 141 132 141 134 124 C126 127 114 127 106 124 Z" fill="#7a2e2a" stroke="#1f1f1f" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M112 134 C116 129 124 129 128 134 C124 138 116 138 112 134 Z" fill="#f27b7b" />
        </g>
      )}
      {mouth === 'o' && <ellipse cx="120" cy="129" rx="4" ry="4.5" fill="#7a2e2a" stroke="#1f1f1f" strokeWidth="2" />}
      {mouth === 'hmm' && (
        <path d="M110 128 C114 125 118 131 122 128 C125 126 128 127 130 129" fill="none" stroke="#1f1f1f" strokeWidth="3" strokeLinecap="round" />
      )}

      {/* graduation cap with a gold tassel */}
      <g strokeLinejoin="round">
        <path d="M88 36 L88 54 C104 62 136 62 152 54 L152 36 Z" fill={C.cap[1]} stroke={C.cap[2]} strokeWidth="2.5" />
        <path d="M60 30 L120 10 L180 30 L120 50 Z" fill={u('cap')} stroke={C.cap[2]} strokeWidth="2.5" />
        <path d="M70 30 L120 14" stroke="#fff" strokeOpacity="0.25" strokeWidth="2" />
        <circle cx="120" cy="30" r="4" fill={u('gold')} />
        <g className={still ? '' : 'tnk-tassel'}>
          <path d="M120 30 L172 40 L172 62" fill="none" stroke={u('gold')} strokeWidth="3" />
          <path d="M168 60 L176 60 L178 76 L166 76 Z" fill={u('gold')} stroke={C.gold[2]} strokeWidth="1.5" />
        </g>
      </g>
    </g>
  )
}

function Eyes({ kind, still }: { kind: string; still: boolean }) {
  // The eyes sit on black patches, so closed eyes are drawn as light arcs.
  if (kind === 'happy') {
    return (
      <g fill="none" stroke="#ffffff" strokeWidth="4" strokeLinecap="round">
        <path d="M86 98 C89 90 99 90 102 98" />
        <path d="M138 98 C141 90 151 90 154 98" />
      </g>
    )
  }
  if (kind === 'closed') {
    return (
      <g fill="none" stroke="#e8e8e8" strokeWidth="4" strokeLinecap="round">
        <path d="M86 95 C90 101 98 101 102 95" />
        <path d="M138 95 C142 101 150 101 154 95" />
      </g>
    )
  }
  const dy = kind === 'up' ? -4 : 0
  const dx = kind === 'up' ? 2 : 0
  return (
    <g className={still ? '' : 'tnk-blink'}>
      <ellipse cx={94 + dx} cy={95 + dy} rx="8" ry="9" fill="#0a0a0a" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="1.5" />
      <ellipse cx={146 + dx} cy={95 + dy} rx="8" ry="9" fill="#0a0a0a" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="1.5" />
      <circle cx={91 + dx} cy={91 + dy} r="3.2" fill="#fff" />
      <circle cx={143 + dx} cy={91 + dy} r="3.2" fill="#fff" />
      <circle cx={97 + dx} cy={99 + dy} r="1.5" fill="#fff" opacity="0.8" />
      <circle cx={149 + dx} cy={99 + dy} r="1.5" fill="#fff" opacity="0.8" />
    </g>
  )
}

/** A black panda arm in a wide gown sleeve, hanging from (sx, sy), turned by `angle` degrees. */
function Arm({ sx, sy, angle, len, u }: { sx: number; sy: number; angle: number; len: number; u: U }) {
  const w = 12
  const sl = len * 0.58
  return (
    <g transform={`rotate(${angle} ${sx} ${sy})`}>
      <path
        d={`M${sx - w} ${sy} C${sx - w - 2} ${sy + len * 0.5} ${sx - w} ${sy + len} ${sx} ${sy + len + 2} C${sx + w} ${sy + len} ${sx + w + 2} ${sy + len * 0.5} ${sx + w} ${sy} C${sx + w} ${sy - 8} ${sx - w} ${sy - 8} ${sx - w} ${sy} Z`}
        fill={u('dark')}
        stroke={C.darkLine}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* wide gown sleeve with a gold cuff */}
      <path
        d={`M${sx - 16} ${sy - 4} C${sx - 18} ${sy + sl * 0.5} ${sx - 17} ${sy + sl * 0.85} ${sx - 15} ${sy + sl} L${sx + 15} ${sy + sl} C${sx + 17} ${sy + sl * 0.85} ${sx + 18} ${sy + sl * 0.5} ${sx + 16} ${sy - 4} C${sx + 10} ${sy - 12} ${sx - 10} ${sy - 12} ${sx - 16} ${sy - 4} Z`}
        fill={u('gown')}
        stroke={C.gownLine}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d={`M${sx - 11} ${sy} C${sx - 13} ${sy + sl * 0.4} ${sx - 12} ${sy + sl * 0.7} ${sx - 11} ${sy + sl - 3}`} fill="none" stroke="#fff" strokeOpacity="0.22" strokeWidth="3" strokeLinecap="round" />
      <path d={`M${sx - 15} ${sy + sl} L${sx + 15} ${sy + sl}`} stroke={u('gold')} strokeWidth="4" strokeLinecap="round" />
      {/* paw */}
      <circle cx={sx} cy={sy + len} r="13" fill={u('dark')} stroke={C.darkLine} strokeWidth="3" />
      <ellipse cx={sx} cy={sy + len + 3} rx="5" ry="4" fill={C.pad} />
      <circle cx={sx - 6} cy={sy + len - 3} r="2.2" fill={C.pad} />
      <circle cx={sx} cy={sy + len - 6} r="2.2" fill={C.pad} />
      <circle cx={sx + 6} cy={sy + len - 3} r="2.2" fill={C.pad} />
    </g>
  )
}

/** The Gakuzen logo emblem (rays, cherry blossom, open book) in a cream
 *  circle, centred on (cx, cy). Matches public/brand/logo-mark.png. */
function Logo({ cx, cy, r, u }: { cx: number; cy: number; r: number; u: U }) {
  const k = (r * 1.6) / 100
  const petal = 'M0 0 C-9 -5 -11 -18 -5 -24 L0 -20 L5 -24 C11 -18 9 -5 0 0 Z'
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="#fffaf0" stroke={u('gold')} strokeWidth={Math.max(2, r * 0.15)} />
      <g transform={`translate(${cx - 50 * k} ${cy + 1 - 34 * k}) scale(${k})`}>
        <g stroke={u('gold')} strokeWidth="6" strokeLinecap="round">
          <path d="M50 2 L50 12" />
          <path d="M26 10 L33 18" />
          <path d="M74 10 L67 18" />
          <path d="M12 24 L22 28" />
          <path d="M88 24 L78 28" />
        </g>
        <g transform="translate(50 33)">
          {[0, 72, 144, 216, 288].map((a) => (
            <path key={a} d={petal} transform={`rotate(${a})`} fill="#f58ba3" stroke="#d9587a" strokeWidth="1.6" strokeLinejoin="round" />
          ))}
          <circle r="4.5" fill="#fff" />
          <circle r="2" fill="#f2b632" />
        </g>
        <path d="M50 68 C40 56 22 52 4 58 L14 38 C30 34 42 40 50 52 Z" fill="#1f4fae" stroke="#0f2e6e" strokeWidth="2" strokeLinejoin="round" />
        <path d="M50 68 C60 56 78 52 96 58 L86 38 C70 34 58 40 50 52 Z" fill="#1f4fae" stroke="#0f2e6e" strokeWidth="2" strokeLinejoin="round" />
        <path d="M48 60 C40 52 28 48 16 50 L20 43 C32 41 42 46 48 54 Z" fill="#9cc3f5" />
        <path d="M52 60 C60 52 72 48 84 50 L80 43 C68 41 58 46 52 54 Z" fill="#9cc3f5" />
      </g>
    </g>
  )
}

/** A rolled-up scroll with red ends and wooden knobs. */
function Scroll({ x, y, angle, u, long, front }: { x: number; y: number; angle: number; u: U; long?: boolean; front?: boolean }) {
  const h = long ? 116 : 70
  const ends = (
    <>
      <rect x={-9.5} y={-h / 2} width="19" height="10" rx="4" fill="#d9443a" stroke="#9e2a22" strokeWidth="2" />
      <rect x={-9.5} y={h / 2 - 10} width="19" height="10" rx="4" fill="#d9443a" stroke="#9e2a22" strokeWidth="2" />
      <rect x={-4} y={-h / 2 - 7} width="8" height="7" rx="3" fill="#8a5a2b" />
      <rect x={-4} y={h / 2} width="8" height="7" rx="3" fill="#8a5a2b" />
    </>
  )
  // For the bow pose the scroll is drawn behind the paws, then its ends
  // again in front, so the paws look like they hold it.
  if (front) return <g transform={`translate(${x} ${y}) rotate(${angle})`}>{ends}</g>
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      <rect x={-9} y={-h / 2} width="18" height={h} rx="7" fill={u('paper')} stroke="#c9a77b" strokeWidth="2.5" />
      {ends}
      <path d={`M-4 ${-h / 2 + 14} L-4 ${h / 2 - 14}`} stroke="#fff" strokeOpacity="0.8" strokeWidth="3" strokeLinecap="round" />
      <path d="M-9 0 L9 0" stroke={C.gold[1]} strokeWidth="3" />
    </g>
  )
}

/** An open hanging scroll (kakejiku) with あ, held up while teaching. */
function HangingScroll({ u }: { u: U }) {
  return (
    <g className="tnk-sway">
      <rect x="184" y="86" width="64" height="94" rx="4" fill={u('paper')} stroke="#c9a77b" strokeWidth="2.5" />
      <rect x="184" y="86" width="64" height="12" fill="#2f5bd3" opacity="0.9" />
      <rect x="184" y="168" width="64" height="12" fill="#2f5bd3" opacity="0.9" />
      <text x="216" y="153" textAnchor="middle" fontSize="50" fill="#1b1b1b" fontFamily={MINCHO} fontWeight="700">
        あ
      </text>
      <rect x="178" y="80" width="76" height="8" rx="4" fill="#8a5a2b" stroke="#5e3b1a" strokeWidth="1.5" />
      <rect x="180" y="178" width="72" height="8" rx="4" fill="#8a5a2b" stroke="#5e3b1a" strokeWidth="1.5" />
      <circle cx="178" cy="84" r="4.5" fill="#d9443a" />
      <circle cx="254" cy="84" r="4.5" fill="#d9443a" />
    </g>
  )
}

function Sparkle({ x, y, r, u }: { x: number; y: number; r: number; u: U }) {
  const k = r * 0.28
  return (
    <path
      d={`M${x} ${y - r} C${x + k} ${y - k} ${x + k} ${y - k} ${x + r} ${y} C${x + k} ${y + k} ${x + k} ${y + k} ${x} ${y + r} C${x - k} ${y + k} ${x - k} ${y + k} ${x - r} ${y} C${x - k} ${y - k} ${x - k} ${y - k} ${x} ${y - r} Z`}
      fill={u('gold')}
      stroke={C.gold[2]}
      strokeWidth="1.2"
    />
  )
}

const css = `
.tnk-breathe{animation:tnk-breathe 3.2s ease-in-out infinite;transform-box:view-box;transform-origin:120px 250px}
.tnk-jump{animation:tnk-jump 1.1s cubic-bezier(.3,0,.4,1) infinite;transform-box:view-box;transform-origin:120px 250px}
.tnk-shadow-jump{animation:tnk-shadow 1.1s cubic-bezier(.3,0,.4,1) infinite;transform-box:fill-box;transform-origin:center}
.tnk-wave{animation:tnk-wave 1s ease-in-out infinite;transform-box:view-box;transform-origin:168px 146px}
.tnk-blink{animation:tnk-blink 4.2s infinite;transform-box:view-box;transform-origin:120px 95px}
.tnk-tilt{animation:tnk-tilt 3.6s ease-in-out infinite;transform-box:view-box;transform-origin:120px 140px}
.tnk-tassel{animation:tnk-tassel 2.4s ease-in-out infinite;transform-box:view-box;transform-origin:172px 40px}
.tnk-sway{animation:tnk-sway 3s ease-in-out infinite;transform-box:view-box;transform-origin:216px 80px}
.tnk-twinkle{animation:tnk-twinkle 1.1s ease-in-out infinite}
.tnk-float{animation:tnk-float 2.6s ease-in-out infinite}
.tnk-bubble{animation:tnk-bubble 2.4s ease-in-out infinite;transform-box:fill-box;transform-origin:20% 30%}
.tnk-z{animation:tnk-z 3s ease-in-out infinite;opacity:0}
.tnk-z2{animation-delay:.6s}.tnk-z3{animation-delay:1.2s}
@keyframes tnk-breathe{0%,100%{transform:scale(1,1)}50%{transform:scale(1.018,.982)}}
@keyframes tnk-jump{0%,100%{transform:translateY(0) scale(1.03,.97)}15%{transform:translateY(0) scale(1,1)}45%{transform:translateY(-14px) scale(.98,1.03)}75%{transform:translateY(0) scale(1,1)}}
@keyframes tnk-shadow{0%,15%,75%,100%{transform:scale(1)}45%{transform:scale(.82)}}
@keyframes tnk-wave{0%,100%{transform:rotate(0)}50%{transform:rotate(-20deg)}}
@keyframes tnk-blink{0%,93%,100%{transform:scaleY(1)}96%{transform:scaleY(.1)}}
@keyframes tnk-tilt{0%,100%{transform:rotate(0)}50%{transform:rotate(3deg)}}
@keyframes tnk-tassel{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(6deg)}}
@keyframes tnk-sway{0%,100%{transform:rotate(-2deg)}50%{transform:rotate(2deg)}}
@keyframes tnk-twinkle{0%,100%{opacity:1}50%{opacity:.55}}
@keyframes tnk-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
@keyframes tnk-bubble{0%,100%{transform:scale(.6)}50%{transform:scale(1.25)}}
@keyframes tnk-z{0%{opacity:0;transform:translate(0,8px)}30%{opacity:1}100%{opacity:0;transform:translate(8px,-14px)}}
@media (prefers-reduced-motion:reduce){.tnk-breathe,.tnk-jump,.tnk-shadow-jump,.tnk-wave,.tnk-blink,.tnk-tilt,.tnk-tassel,.tnk-sway,.tnk-twinkle,.tnk-float,.tnk-bubble{animation:none}.tnk-z{animation:none;opacity:1}}
`
