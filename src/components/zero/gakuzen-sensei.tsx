'use client'

// Gakuzen Sensei (学善先生): a tanuki teacher, the Zero Course guide and
// Gakuzen's mascot (owner named him 2026-12-20).
//
// Drawn in code as smooth vector art, following docs/GAKUZEN_ART_BIBLE.md:
// rounded shapes, 2-3 tones per material, soft darker outlines (never black),
// light from the top left, a soft contact shadow, gentle idle motion.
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
  fur: ['#d9ab78', '#b9875a', '#8c603b'],
  furLine: '#6a4528',
  dark: ['#76523b', '#553a29', '#3d291d'],
  darkLine: '#2e1f16',
  cream: ['#fffaf0', '#f6e7cc', '#e4cca5'],
  creamLine: '#c9a77b',
  mask: ['#5b4031', '#3f2b20'],
  coat: ['#5f88ee', '#2f5bd3', '#1f419f'],
  coatLine: '#17337a',
  gold: ['#ffe08a', '#f2b632', '#c48a17'],
  blush: '#f59a9a',
  leaf: ['#8fd16a', '#4aa04a', '#2f7a3b'],
}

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
      viewBox="-20 -10 280 280"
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
        <radialGradient id={`fur${id}`} cx="0.36" cy="0.3" r="0.8">
          <stop offset="0" stopColor={C.fur[0]} />
          <stop offset="0.55" stopColor={C.fur[1]} />
          <stop offset="1" stopColor={C.fur[2]} />
        </radialGradient>
        <radialGradient id={`dark${id}`} cx="0.35" cy="0.25" r="0.9">
          <stop offset="0" stopColor={C.dark[0]} />
          <stop offset="0.6" stopColor={C.dark[1]} />
          <stop offset="1" stopColor={C.dark[2]} />
        </radialGradient>
        <radialGradient id={`cream${id}`} cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor={C.cream[0]} />
          <stop offset="0.65" stopColor={C.cream[1]} />
          <stop offset="1" stopColor={C.cream[2]} />
        </radialGradient>
        <linearGradient id={`coat${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={C.coat[0]} />
          <stop offset="0.5" stopColor={C.coat[1]} />
          <stop offset="1" stopColor={C.coat[2]} />
        </linearGradient>
        <linearGradient id={`mask${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={C.mask[0]} />
          <stop offset="1" stopColor={C.mask[1]} />
        </linearGradient>
        <linearGradient id={`gold${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={C.gold[0]} />
          <stop offset="0.6" stopColor={C.gold[1]} />
          <stop offset="1" stopColor={C.gold[2]} />
        </linearGradient>
        <linearGradient id={`lens${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="0.45" stopColor="#dff1ff" stopOpacity="0.12" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.05" />
        </linearGradient>
        <linearGradient id={`paper${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#f3e6c8" />
          <stop offset="0.2" stopColor="#fffaf0" />
          <stop offset="1" stopColor="#efdfbd" />
        </linearGradient>
        <linearGradient id={`leaf${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={C.leaf[0]} />
          <stop offset="0.6" stopColor={C.leaf[1]} />
          <stop offset="1" stopColor={C.leaf[2]} />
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
        <clipPath id={`tail${id}`}>
          <path d={TAIL} />
        </clipPath>
      </defs>

      {/* soft contact shadow */}
      <ellipse cx="120" cy="252" rx="78" ry="12" fill={u('shadow')} className={still ? '' : pose === 'cheer' ? 'tnk-shadow-jump' : ''} />

      <g className={still ? '' : pose === 'cheer' ? 'tnk-jump' : 'tnk-breathe'}>
        {/* fluffy striped tail, behind the body */}
        <g className={still ? '' : pose === 'sleepy' ? 'tnk-tail-slow' : 'tnk-tail'}>
          <path d={TAIL} fill={u('fur')} stroke={C.furLine} strokeWidth="3" strokeLinejoin="round" />
          <g clipPath={u('tail')} fill="none" stroke={C.dark[1]} strokeLinecap="round">
            <path d="M178 214 C190 206 200 194 204 180" strokeWidth="9" />
            <path d="M196 220 C210 206 218 188 220 170" strokeWidth="9" />
            <path d="M190 150 C204 146 216 150 226 158" strokeWidth="11" />
            <path d="M180 132 C196 126 212 130 224 140" strokeWidth="16" stroke={C.dark[2]} />
          </g>
          <path d="M186 196 C196 186 202 172 202 160" fill="none" stroke="#fff" strokeOpacity="0.25" strokeWidth="4" strokeLinecap="round" />
        </g>

        {/* feet */}
        <ellipse cx="96" cy="242" rx="21" ry="11" fill={u('dark')} stroke={C.darkLine} strokeWidth="3" />
        <ellipse cx="144" cy="242" rx="21" ry="11" fill={u('dark')} stroke={C.darkLine} strokeWidth="3" />
        <ellipse cx="92" cy="239" rx="8" ry="3.5" fill="#fff" opacity="0.14" />
        <ellipse cx="140" cy="239" rx="8" ry="3.5" fill="#fff" opacity="0.14" />

        {/* round body in an indigo sensei robe */}
        <path d={BODY} fill={u('coat')} />
        <g clipPath={u('body')}>
          {/* white under-collar and gold-trimmed V neck */}
          <path d="M96 118 L144 118 L120 160 Z" fill={u('cream')} />
          <path d="M96 120 L120 162 L144 120" fill="none" stroke={u('gold')} strokeWidth="6" strokeLinejoin="round" />
          {/* white obi belt with the name */}
          <path d="M40 202 C80 209 160 209 200 202 L200 222 C160 229 80 229 40 222 Z" fill={u('cream')} />
          <path d="M40 202 C80 209 160 209 200 202" fill="none" stroke={u('gold')} strokeWidth="3" />
          <path d="M40 222 C80 229 160 229 200 222" fill="none" stroke={u('gold')} strokeWidth="3" />
          {/* shading at the bottom of the robe */}
          <path d="M40 228 C70 252 170 252 200 228 L200 260 L40 260 Z" fill={C.coat[2]} opacity="0.35" />
        </g>
        <text
          x="120"
          y="221"
          textAnchor="middle"
          fontSize="13.5"
          fontWeight="800"
          letterSpacing="2.2"
          fill={C.coatLine}
          fontFamily="ui-rounded,'Nunito','Arial Rounded MT Bold',system-ui,sans-serif"
        >
          GAKUZEN
        </text>
        <path d={BODY} fill="none" stroke={C.coatLine} strokeWidth="3" strokeLinejoin="round" />
        {/* the Gakuzen logo on the chest */}
        <circle cx="120" cy="180" r="20" fill={u('cream')} stroke={u('gold')} strokeWidth="3" />
        <Emblem cx={120} cy={181} w={32} u={u} />
        {/* soft light on the upper left of the body */}
        <path d="M66 162 C70 146 80 136 92 130" fill="none" stroke="#fff" strokeOpacity="0.25" strokeWidth="5" strokeLinecap="round" />

        {/* props held low, drawn behind the arms */}
        {pose === 'wave' && <Scroll x={50} y={178} angle={-28} u={u} />}
        {pose === 'bow' && <Scroll x={120} y={194} angle={90} u={u} long />}

        {pose === 'teach' && (
          <g transform="translate(-6 36)">
            <HangingScroll u={u} />
          </g>
        )}

        {/* head */}
        <g className={still || pose === 'cheer' ? '' : pose === 'think' ? 'tnk-tilt' : ''}>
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
          <Sparkle x={28} y={40} r={13} u={u} />
          <Sparkle x={214} y={36} r={11} u={u} />
          <Sparkle x={8} y={118} r={8} u={u} />
          <Sparkle x={236} y={112} r={9} u={u} />
          <circle cx="54" cy="12" r="4" fill="#f76b5b" />
          <circle cx="190" cy="6" r="4" fill="#3b9eff" />
          <circle cx="226" cy="74" r="3.5" fill="#16a673" />
          <circle cx="14" cy="80" r="3.5" fill="#7048e8" />
        </g>
      )}
      {pose === 'think' && (
        <g className={still ? '' : 'tnk-float'}>
          <circle cx="186" cy="54" r="5" fill="#fff" stroke="#b8c4d8" strokeWidth="2" />
          <circle cx="198" cy="36" r="8" fill="#fff" stroke="#b8c4d8" strokeWidth="2" />
          <path
            d="M200 18 C198 2 218 -6 228 4 C238 -6 258 2 254 18 C264 24 260 42 248 42 L212 42 C198 44 192 26 200 18 Z"
            fill="#fff"
            stroke="#b8c4d8"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <text x="228" y="35" textAnchor="middle" fontSize="26" fontWeight="800" fill={C.coat[1]} fontFamily="ui-rounded,'Nunito','Arial Rounded MT Bold',system-ui,sans-serif">?</text>
        </g>
      )}
      {pose === 'sleepy' && (
        <g fontWeight="800" fill={C.coat[0]} fontFamily="ui-rounded,'Nunito','Arial Rounded MT Bold',system-ui,sans-serif">
          <text x="176" y="40" fontSize="16" className={still ? '' : 'tnk-z tnk-z1'}>z</text>
          <text x="192" y="24" fontSize="21" className={still ? '' : 'tnk-z tnk-z2'}>z</text>
          <text x="212" y="4" fontSize="27" className={still ? '' : 'tnk-z tnk-z3'}>Z</text>
        </g>
      )}
    </svg>
  )
}

type U = (name: string) => string

// Shapes shared by every pose (viewBox units; the picture is drawn big, so it
// stays sharp at any size).
const BODY = 'M120 120 C162 120 188 150 188 194 C188 230 160 248 120 248 C80 248 52 230 52 194 C52 150 78 120 120 120 Z'
const TAIL = 'M156 226 C196 236 232 208 228 168 C225 138 204 122 184 128 C178 130 176 136 182 140 C196 152 198 190 156 204 Z'
const HEAD =
  'M120 32 C162 32 184 56 187 82 C196 88 199 100 190 106 C195 113 189 124 177 123 C164 137 144 143 120 143 C96 143 76 137 63 123 C51 124 45 113 50 106 C41 100 44 88 53 82 C56 56 78 32 120 32 Z'

function Head({ u, eyes, mouth, pose, still }: { u: U; eyes: string; mouth: string; pose: SenseiPose; still: boolean }) {
  return (
    <g>
      {/* ears */}
      <g>
        <ellipse cx="76" cy="48" rx="19" ry="21" transform="rotate(-24 76 48)" fill={u('dark')} stroke={C.darkLine} strokeWidth="3" />
        <ellipse cx="78" cy="51" rx="10" ry="12" transform="rotate(-24 78 51)" fill="#c98f6b" />
        <ellipse cx="164" cy="48" rx="19" ry="21" transform="rotate(24 164 48)" fill={u('dark')} stroke={C.darkLine} strokeWidth="3" />
        <ellipse cx="162" cy="51" rx="10" ry="12" transform="rotate(24 162 51)" fill="#c98f6b" />
      </g>
      <path d={HEAD} fill={u('fur')} stroke={C.furLine} strokeWidth="3" strokeLinejoin="round" />
      {/* light forehead stripe and cream cheeks/muzzle */}
      <path d="M120 50 C115 58 115 68 120 76 C125 68 125 58 120 50 Z" fill={C.cream[1]} opacity="0.4" />
      <path
        d="M120 92 C98 92 80 104 78 118 C88 132 104 138 120 138 C136 138 152 132 162 118 C160 104 142 92 120 92 Z"
        fill={u('cream')}
      />
      {/* dark tanuki eye mask */}
      <path d="M108 80 C100 72 80 74 72 88 C66 100 70 116 84 116 C98 116 110 100 108 80 Z" fill={u('mask')} />
      <path d="M132 80 C140 72 160 74 168 88 C174 100 170 116 156 116 C142 116 130 100 132 80 Z" fill={u('mask')} />
      {/* soft head highlight (top-left light) */}
      <path d="M78 58 C86 46 100 40 112 39" fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="5" strokeLinecap="round" />
      {/* leaf on the head (the tanuki's magic leaf) */}
      <g transform="rotate(18 132 34)">
        <path d="M132 34 C118 26 118 8 132 -2 C146 8 146 26 132 34 Z" fill={u('leaf')} stroke={C.leaf[2]} strokeWidth="2" strokeLinejoin="round" />
        <path d="M132 32 L132 4" stroke={C.leaf[2]} strokeWidth="1.6" strokeLinecap="round" />
        <path d="M132 24 L125 17 M132 16 L139 10" stroke={C.leaf[2]} strokeWidth="1.2" strokeLinecap="round" />
      </g>

      {/* eyes */}
      <Eyes kind={eyes} still={still} />
      {/* brows */}
      {pose === 'think' ? (
        <>
          <path d="M82 70 C88 64 98 64 104 68" fill="none" stroke={C.furLine} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M136 72 C142 70 152 70 158 74" fill="none" stroke={C.furLine} strokeWidth="3.5" strokeLinecap="round" />
        </>
      ) : pose === 'sleepy' ? null : (
        <>
          <path d="M84 72 C90 68 98 68 104 71" fill="none" stroke={C.furLine} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M136 71 C142 68 150 68 156 72" fill="none" stroke={C.furLine} strokeWidth="3.5" strokeLinecap="round" />
        </>
      )}

      {/* round gold glasses */}
      <g>
        <circle cx="94" cy="94" r="17" fill={u('lens')} stroke={u('gold')} strokeWidth="4" />
        <circle cx="146" cy="94" r="17" fill={u('lens')} stroke={u('gold')} strokeWidth="4" />
        <path d="M111 92 C116 88 124 88 129 92" fill="none" stroke={u('gold')} strokeWidth="3.5" strokeLinecap="round" />
        <path d="M77 92 L64 88 M163 92 L176 88" stroke={C.gold[2]} strokeWidth="3" strokeLinecap="round" />
        <path d="M84 86 C87 82 91 80 95 80" fill="none" stroke="#fff" strokeOpacity="0.85" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M136 86 C139 82 143 80 147 80" fill="none" stroke="#fff" strokeOpacity="0.85" strokeWidth="2.5" strokeLinecap="round" />
      </g>

      {/* blush */}
      <ellipse cx="74" cy="120" rx="11" ry="7" fill={u('blush')} />
      <ellipse cx="166" cy="120" rx="11" ry="7" fill={u('blush')} />

      {/* nose */}
      <path d="M112 109 C112 104 128 104 128 109 C128 115 122 118 120 118 C118 118 112 115 112 109 Z" fill={C.darkLine} />
      <ellipse cx="117" cy="108" rx="3" ry="1.8" fill="#fff" opacity="0.55" />
      {pose === 'sleepy' && (
        <circle cx="132" cy="116" r="7" fill="#bfe6ff" fillOpacity="0.6" stroke="#8ccaf0" strokeWidth="1.5" className={still ? '' : 'tnk-bubble'} />
      )}

      {/* mouth */}
      {mouth === 'smile' && (
        <path d="M108 122 C112 128 118 128 120 122 C122 128 128 128 132 122" fill="none" stroke={C.darkLine} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {mouth === 'open' && (
        <g>
          <path d="M106 121 C108 138 132 138 134 121 C126 124 114 124 106 121 Z" fill="#7a2e2a" stroke={C.darkLine} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M112 131 C116 126 124 126 128 131 C124 135 116 135 112 131 Z" fill="#f27b7b" />
        </g>
      )}
      {mouth === 'o' && <ellipse cx="120" cy="126" rx="4" ry="4.5" fill="#7a2e2a" stroke={C.darkLine} strokeWidth="2" />}
      {mouth === 'hmm' && (
        <path d="M110 125 C114 122 118 128 122 125 C125 123 128 124 130 126" fill="none" stroke={C.darkLine} strokeWidth="3" strokeLinecap="round" />
      )}
    </g>
  )
}

function Eyes({ kind, still }: { kind: string; still: boolean }) {
  if (kind === 'happy') {
    return (
      <g fill="none" stroke="#1f140e" strokeWidth="4" strokeLinecap="round">
        <path d="M86 97 C89 89 99 89 102 97" />
        <path d="M138 97 C141 89 151 89 154 97" />
      </g>
    )
  }
  if (kind === 'closed') {
    return (
      <g fill="none" stroke="#1f140e" strokeWidth="4" strokeLinecap="round">
        <path d="M86 94 C90 100 98 100 102 94" />
        <path d="M138 94 C142 100 150 100 154 94" />
      </g>
    )
  }
  const dy = kind === 'up' ? -4 : 0
  const dx = kind === 'up' ? 2 : 0
  return (
    <g className={still ? '' : 'tnk-blink'}>
      <ellipse cx={94 + dx} cy={95 + dy} rx="8" ry="9" fill="#1f140e" />
      <ellipse cx={146 + dx} cy={95 + dy} rx="8" ry="9" fill="#1f140e" />
      <circle cx={91 + dx} cy={91 + dy} r="3.2" fill="#fff" />
      <circle cx={143 + dx} cy={91 + dy} r="3.2" fill="#fff" />
      <circle cx={97 + dx} cy={99 + dy} r="1.5" fill="#fff" opacity="0.8" />
      <circle cx={149 + dx} cy={99 + dy} r="1.5" fill="#fff" opacity="0.8" />
    </g>
  )
}

/** A dark tanuki arm hanging from (sx, sy), turned by `angle` degrees. */
function Arm({ sx, sy, angle, len, u }: { sx: number; sy: number; angle: number; len: number; u: U }) {
  const w = 12
  return (
    <g transform={`rotate(${angle} ${sx} ${sy})`}>
      <path
        d={`M${sx - w} ${sy} C${sx - w - 2} ${sy + len * 0.5} ${sx - w} ${sy + len} ${sx} ${sy + len + 2} C${sx + w} ${sy + len} ${sx + w + 2} ${sy + len * 0.5} ${sx + w} ${sy} C${sx + w} ${sy - 8} ${sx - w} ${sy - 8} ${sx - w} ${sy} Z`}
        fill={u('dark')}
        stroke={C.darkLine}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* wide robe sleeve with a gold cuff */}
      <path
        d={`M${sx - 16} ${sy - 4} C${sx - 18} ${sy + len * 0.3} ${sx - 17} ${sy + len * 0.5} ${sx - 15} ${sy + len * 0.58} L${sx + 15} ${sy + len * 0.58} C${sx + 17} ${sy + len * 0.5} ${sx + 18} ${sy + len * 0.3} ${sx + 16} ${sy - 4} C${sx + 10} ${sy - 12} ${sx - 10} ${sy - 12} ${sx - 16} ${sy - 4} Z`}
        fill={u('coat')}
        stroke={C.coatLine}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d={`M${sx - 15} ${sy + len * 0.58} L${sx + 15} ${sy + len * 0.58}`} stroke={u('gold')} strokeWidth="4" strokeLinecap="round" />
      {/* paw */}
      <circle cx={sx} cy={sy + len} r="13" fill={u('dark')} stroke={C.darkLine} strokeWidth="3" />
      <ellipse cx={sx} cy={sy + len + 3} rx="5" ry="4" fill="#8a6650" />
      <circle cx={sx - 6} cy={sy + len - 3} r="2.2" fill="#8a6650" />
      <circle cx={sx} cy={sy + len - 6} r="2.2" fill="#8a6650" />
      <circle cx={sx + 6} cy={sy + len - 3} r="2.2" fill="#8a6650" />
      <path d={`M${sx - 7} ${sy + 4} C${sx - 8} ${sy + len * 0.4} ${sx - 7} ${sy + len * 0.6} ${sx - 6} ${sy + len * 0.7}`} fill="none" stroke="#fff" strokeOpacity="0.16" strokeWidth="3" strokeLinecap="round" />
    </g>
  )
}

/** The Gakuzen logo emblem (rays, cherry blossom, open book) in vector,
 *  `w` wide, centred on (cx, cy). Matches public/brand/logo-mark.png. */
function Emblem({ cx, cy, w, u }: { cx: number; cy: number; w: number; u: U }) {
  const k = w / 100
  const petal = 'M0 0 C-9 -5 -11 -18 -5 -24 L0 -20 L5 -24 C11 -18 9 -5 0 0 Z'
  return (
    <g transform={`translate(${cx - 50 * k} ${cy - 34 * k}) scale(${k})`}>
      {/* rays */}
      <g stroke={u('gold')} strokeWidth="6" strokeLinecap="round">
        <path d="M50 2 L50 12" />
        <path d="M26 10 L33 18" />
        <path d="M74 10 L67 18" />
        <path d="M12 24 L22 28" />
        <path d="M88 24 L78 28" />
      </g>
      {/* cherry blossom */}
      <g transform="translate(50 33)">
        {[0, 72, 144, 216, 288].map((r) => (
          <path key={r} d={petal} transform={`rotate(${r})`} fill="#f58ba3" stroke="#d9587a" strokeWidth="1.6" strokeLinejoin="round" />
        ))}
        <circle r="4.5" fill="#fff" />
        <circle r="2" fill="#f2b632" />
      </g>
      {/* open book */}
      <path d="M50 68 C40 56 22 52 4 58 L14 38 C30 34 42 40 50 52 Z" fill="#1f4fae" stroke="#0f2e6e" strokeWidth="2" strokeLinejoin="round" />
      <path d="M50 68 C60 56 78 52 96 58 L86 38 C70 34 58 40 50 52 Z" fill="#1f4fae" stroke="#0f2e6e" strokeWidth="2" strokeLinejoin="round" />
      <path d="M48 60 C40 52 28 48 16 50 L20 43 C32 41 42 46 48 54 Z" fill="#9cc3f5" />
      <path d="M52 60 C60 52 72 48 84 50 L80 43 C68 41 58 46 52 54 Z" fill="#9cc3f5" />
    </g>
  )
}

/** A rolled-up scroll with red ends and wooden knobs. */
function Scroll({ x, y, angle, u, long, front }: { x: number; y: number; angle: number; u: U; long?: boolean; front?: boolean }) {
  const h = long ? 116 : 70
  const body = (
    <>
      <rect x={-9} y={-h / 2} width="18" height={h} rx="7" fill={u('paper')} stroke={C.creamLine} strokeWidth="2.5" />
      <rect x={-9.5} y={-h / 2} width="19" height="10" rx="4" fill="#d9443a" stroke="#9e2a22" strokeWidth="2" />
      <rect x={-9.5} y={h / 2 - 10} width="19" height="10" rx="4" fill="#d9443a" stroke="#9e2a22" strokeWidth="2" />
      <rect x={-4} y={-h / 2 - 7} width="8" height="7" rx="3" fill="#8a5a2b" />
      <rect x={-4} y={h / 2} width="8" height="7" rx="3" fill="#8a5a2b" />
      <path d={`M-4 ${-h / 2 + 14} L-4 ${h / 2 - 14}`} stroke="#fff" strokeOpacity="0.8" strokeWidth="3" strokeLinecap="round" />
      <path d={`M-9 0 L9 0`} stroke={C.gold[1]} strokeWidth="3" />
    </>
  )
  // For the bow pose the scroll is drawn twice: the back half behind the paws
  // would hide nothing, so only the visible ends are drawn in front.
  if (front) {
    return (
      <g transform={`translate(${x} ${y}) rotate(${angle})`}>
        <rect x={-9.5} y={-h / 2} width="19" height="10" rx="4" fill="#d9443a" stroke="#9e2a22" strokeWidth="2" />
        <rect x={-9.5} y={h / 2 - 10} width="19" height="10" rx="4" fill="#d9443a" stroke="#9e2a22" strokeWidth="2" />
        <rect x={-4} y={-h / 2 - 7} width="8" height="7" rx="3" fill="#8a5a2b" />
        <rect x={-4} y={h / 2} width="8" height="7" rx="3" fill="#8a5a2b" />
      </g>
    )
  }
  return <g transform={`translate(${x} ${y}) rotate(${angle})`}>{body}</g>
}

/** An open hanging scroll (kakejiku) with あ, held up while teaching. */
function HangingScroll({ u }: { u: U }) {
  return (
    <g className="tnk-sway">
      <rect x="184" y="86" width="64" height="94" rx="4" fill={u('paper')} stroke={C.creamLine} strokeWidth="2.5" />
      <rect x="184" y="86" width="64" height="12" fill="#2f5bd3" opacity="0.9" />
      <rect x="184" y="168" width="64" height="12" fill="#2f5bd3" opacity="0.9" />
      <text
        x="216"
        y="153"
        textAnchor="middle"
        fontSize="50"
        fill="#1b1b1b"
        fontFamily="'Hiragino Mincho ProN','Yu Mincho','Noto Serif JP',serif"
        fontWeight="700"
      >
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
.tnk-tail{animation:tnk-tail 1.6s ease-in-out infinite;transform-box:view-box;transform-origin:166px 214px}
.tnk-tail-slow{animation:tnk-tail 4s ease-in-out infinite;transform-box:view-box;transform-origin:166px 214px}
.tnk-wave{animation:tnk-wave 1s ease-in-out infinite;transform-box:view-box;transform-origin:168px 146px}
.tnk-blink{animation:tnk-blink 4.2s infinite;transform-box:view-box;transform-origin:120px 95px}
.tnk-tilt{animation:tnk-tilt 3.6s ease-in-out infinite;transform-box:view-box;transform-origin:120px 140px}
.tnk-sway{animation:tnk-sway 3s ease-in-out infinite;transform-box:view-box;transform-origin:216px 80px}
.tnk-twinkle{animation:tnk-twinkle 1.1s ease-in-out infinite}
.tnk-float{animation:tnk-float 2.6s ease-in-out infinite}
.tnk-bubble{animation:tnk-bubble 2.4s ease-in-out infinite;transform-box:fill-box;transform-origin:20% 30%}
.tnk-z{animation:tnk-z 3s ease-in-out infinite;opacity:0}
.tnk-z2{animation-delay:.6s}.tnk-z3{animation-delay:1.2s}
@keyframes tnk-breathe{0%,100%{transform:scale(1,1)}50%{transform:scale(1.018,.982)}}
@keyframes tnk-jump{0%,100%{transform:translateY(0) scale(1.03,.97)}15%{transform:translateY(0) scale(1,1)}45%{transform:translateY(-14px) scale(.98,1.03)}75%{transform:translateY(0) scale(1,1)}}
@keyframes tnk-shadow{0%,15%,75%,100%{transform:scale(1)}45%{transform:scale(.82)}}
@keyframes tnk-tail{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(7deg)}}
@keyframes tnk-wave{0%,100%{transform:rotate(0)}50%{transform:rotate(-20deg)}}
@keyframes tnk-blink{0%,93%,100%{transform:scaleY(1)}96%{transform:scaleY(.1)}}
@keyframes tnk-tilt{0%,100%{transform:rotate(0)}50%{transform:rotate(3deg)}}
@keyframes tnk-sway{0%,100%{transform:rotate(-2deg)}50%{transform:rotate(2deg)}}
@keyframes tnk-twinkle{0%,100%{opacity:1}50%{opacity:.55}}
@keyframes tnk-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
@keyframes tnk-bubble{0%,100%{transform:scale(.6)}50%{transform:scale(1.25)}}
@keyframes tnk-z{0%{opacity:0;transform:translate(0,8px)}30%{opacity:1}100%{opacity:0;transform:translate(8px,-14px)}}
@media (prefers-reduced-motion:reduce){.tnk-breathe,.tnk-jump,.tnk-shadow-jump,.tnk-tail,.tnk-tail-slow,.tnk-wave,.tnk-blink,.tnk-tilt,.tnk-sway,.tnk-twinkle,.tnk-float,.tnk-bubble{animation:none}.tnk-z{animation:none;opacity:1}}
`
