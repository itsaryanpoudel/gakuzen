/**
 * Aquarium decorations (migration 0040), drawn as small SVG pictures.
 * Each one sits on the sand (viewBox 0 0 100 100, bottom = sand line).
 * Gentle movement comes from CSS classes in globals.css (decor-*); with
 * "reduce motion" on they stand still.
 */
export function DecorArt({ k, word }: { k: string; word?: string | null }) {
  switch (k) {
    case 'torii':
      return (
        <svg viewBox="0 0 100 100" aria-hidden>
          <rect x="8" y="14" width="84" height="8" rx="3" fill="#c92a2a" />
          <rect x="4" y="10" width="92" height="5" rx="2.5" fill="#212529" />
          <rect x="16" y="30" width="68" height="6" fill="#c92a2a" />
          <rect x="22" y="20" width="9" height="78" fill="#e03131" />
          <rect x="69" y="20" width="9" height="78" fill="#e03131" />
          <rect x="45" y="22" width="10" height="9" fill="#e03131" />
          <rect x="20" y="92" width="13" height="6" fill="#343a40" />
          <rect x="67" y="92" width="13" height="6" fill="#343a40" />
        </svg>
      )
    case 'lantern':
      return (
        <svg viewBox="0 0 100 100" aria-hidden>
          <rect x="30" y="88" width="40" height="10" rx="2" fill="#868e96" />
          <rect x="44" y="62" width="12" height="27" fill="#adb5bd" />
          <rect x="34" y="56" width="32" height="7" rx="2" fill="#868e96" />
          <rect x="36" y="36" width="28" height="21" rx="2" fill="#ced4da" />
          <rect x="42" y="41" width="16" height="11" rx="1" fill="#ffd43b" className="decor-glow" />
          <path d="M26 37 L50 20 L74 37 Z" fill="#868e96" />
          <circle cx="50" cy="17" r="4" fill="#868e96" />
        </svg>
      )
    case 'bonsai':
      return (
        <svg viewBox="0 0 100 100" aria-hidden>
          <path d="M12 98 Q14 70 34 66 Q52 58 70 66 Q90 70 90 98 Z" fill="#6c757d" />
          <path d="M22 80 Q40 74 56 78" stroke="#495057" strokeWidth="2" fill="none" />
          <path d="M52 66 Q48 52 54 44 Q60 36 52 28" stroke="#5c3d2e" strokeWidth="6" fill="none" strokeLinecap="round" />
          <path d="M53 44 Q66 40 72 34" stroke="#5c3d2e" strokeWidth="4" fill="none" strokeLinecap="round" />
          <ellipse cx="50" cy="24" rx="20" ry="10" fill="#2b8a3e" />
          <ellipse cx="74" cy="31" rx="14" ry="7" fill="#37b24d" />
          <ellipse cx="34" cy="36" rx="12" ry="6" fill="#37b24d" />
        </svg>
      )
    case 'chest':
      return (
        <svg viewBox="0 0 100 100" aria-hidden>
          <g className="decor-lid">
            <path d="M18 56 Q50 30 82 56 Z" fill="#8d5524" />
            <rect x="46" y="44" width="8" height="12" fill="#f59f00" />
          </g>
          <rect x="18" y="56" width="64" height="40" rx="3" fill="#a0522d" />
          <rect x="18" y="56" width="64" height="6" fill="#f59f00" />
          <rect x="46" y="62" width="8" height="12" rx="1" fill="#f59f00" />
          <circle cx="36" cy="58" r="4" fill="#ffd43b" />
          <circle cx="58" cy="57" r="3" fill="#ffe066" />
          <circle cx="66" cy="59" r="3.5" fill="#ffd43b" />
          <circle className="decor-bubble" cx="50" cy="44" r="3" fill="#e7f5ff" opacity=".8" />
          <circle className="decor-bubble decor-delay" cx="58" cy="40" r="2" fill="#e7f5ff" opacity=".8" />
        </svg>
      )
    case 'bridge':
      return (
        <svg viewBox="0 0 100 100" aria-hidden>
          <path d="M2 98 Q50 30 98 98" stroke="#c92a2a" strokeWidth="9" fill="none" />
          <path d="M6 82 Q50 22 94 82" stroke="#e03131" strokeWidth="3" fill="none" />
          {[16, 30, 44, 56, 70, 84].map((x) => {
            const top = 98 - (1 - Math.pow((x - 50) / 48, 2)) * 34
            return <rect key={x} x={x - 1.5} y={top - 12} width="3" height="13" fill="#e03131" />
          })}
        </svg>
      )
    case 'bamboo':
      return (
        <svg viewBox="0 0 100 100" aria-hidden>
          <rect x="16" y="28" width="9" height="70" fill="#5c940d" />
          <rect x="16" y="50" width="9" height="2" fill="#2b8a3e" />
          <rect x="16" y="72" width="9" height="2" fill="#2b8a3e" />
          <path d="M22 40 L36 38" stroke="#82c91e" strokeWidth="3" />
          <rect x="62" y="70" width="6" height="28" fill="#5c940d" />
          <g className="decor-tip" style={{ transformOrigin: '65px 70px' }}>
            <path d="M34 54 L92 78 L90 84 L32 60 Z" fill="#74b816" />
            <ellipse cx="34" cy="57" rx="2.5" ry="4" fill="#2b8a3e" />
          </g>
          <ellipse cx="80" cy="96" rx="14" ry="3" fill="#868e96" />
        </svg>
      )
    case 'sakura':
      return (
        <svg viewBox="0 0 100 100" aria-hidden>
          <path d="M6 98 Q10 60 28 44 Q44 30 70 24" stroke="#5c3d2e" strokeWidth="5" fill="none" strokeLinecap="round" />
          <path d="M28 44 Q34 26 30 12" stroke="#5c3d2e" strokeWidth="3" fill="none" strokeLinecap="round" />
          {[[70, 22], [58, 26], [30, 12], [40, 34], [22, 50], [80, 28], [34, 22]].map(([x, y], i) => (
            <g key={i}>
              <circle cx={x} cy={y} r="6" fill="#ffc9de" />
              <circle cx={x} cy={y} r="2" fill="#f06595" />
            </g>
          ))}
          <ellipse className="decor-petal" cx="60" cy="40" rx="2.5" ry="1.6" fill="#ffa8c5" />
          <ellipse className="decor-petal decor-delay" cx="44" cy="46" rx="2.5" ry="1.6" fill="#ffa8c5" />
          <ellipse className="decor-petal decor-delay2" cx="74" cy="36" rx="2.5" ry="1.6" fill="#ffa8c5" />
        </svg>
      )
    case 'kanji_stone':
      return (
        <svg viewBox="0 0 100 100" aria-hidden>
          <path d="M18 98 Q14 52 34 34 Q52 22 70 34 Q88 50 84 98 Z" fill="#868e96" />
          <path d="M26 92 Q24 58 38 44" stroke="#adb5bd" strokeWidth="3" fill="none" />
          <text x="51" y="78" textAnchor="middle" fontSize="30" fontWeight="700" fill="#212529" fontFamily="serif">
            {(word ?? '魚').slice(0, 2)}
          </text>
        </svg>
      )
    case 'daruma':
      return (
        <svg viewBox="0 0 100 100" aria-hidden>
          <ellipse cx="50" cy="66" rx="30" ry="32" fill="#e03131" />
          <ellipse cx="50" cy="56" rx="17" ry="15" fill="#fff4e6" />
          <circle cx="43" cy="54" r="4" fill="#fff" stroke="#212529" strokeWidth="1.5" />
          <circle cx="43" cy="54" r="2" fill="#212529" />
          <circle cx="57" cy="54" r="4" fill="#fff" stroke="#212529" strokeWidth="1.5" />
          <path d="M44 63 Q50 66 56 63" stroke="#212529" strokeWidth="1.5" fill="none" />
          <path d="M34 82 Q50 90 66 82" stroke="#ffd43b" strokeWidth="3" fill="none" />
        </svg>
      )
    case 'castle':
      return (
        <svg viewBox="0 0 100 100" aria-hidden>
          <path d="M14 98 L22 74 L78 74 L86 98 Z" fill="#868e96" />
          <rect x="26" y="56" width="48" height="19" fill="#f8f9fa" />
          <path d="M18 58 Q50 44 82 58 Z" fill="#364fc7" />
          <rect x="34" y="36" width="32" height="14" fill="#f8f9fa" />
          <path d="M26 38 Q50 24 74 38 Z" fill="#364fc7" />
          <rect x="40" y="20" width="20" height="11" fill="#f8f9fa" />
          <path d="M34 22 Q50 10 66 22 Z" fill="#364fc7" />
          {[32, 44, 56, 68].map((x) => <rect key={x} x={x - 2} y="62" width="4" height="6" fill="#495057" />)}
          {[42, 52].map((x) => <rect key={x} x={x} y="40" width="4" height="5" fill="#495057" />)}
          <circle cx="50" cy="12" r="2" fill="#fcc419" />
        </svg>
      )
    case 'seaweed':
      return (
        <svg viewBox="0 0 100 100" aria-hidden>
          <path className="decor-sway" d="M30 98 Q20 76 32 58 Q42 40 30 18" stroke="#2f9e44" strokeWidth="7" fill="none" strokeLinecap="round" />
          <path className="decor-sway decor-delay" d="M50 98 Q60 72 48 50 Q40 32 52 8" stroke="#37b24d" strokeWidth="8" fill="none" strokeLinecap="round" />
          <path className="decor-sway decor-delay2" d="M70 98 Q78 80 68 64 Q60 50 72 36" stroke="#40c057" strokeWidth="6" fill="none" strokeLinecap="round" />
        </svg>
      )
    case 'volcano':
      return (
        <svg viewBox="0 0 100 100" aria-hidden>
          <path d="M8 98 L38 40 L62 40 L92 98 Z" fill="#5c3d2e" />
          <path d="M38 40 L62 40 L56 50 L44 50 Z" fill="#e8590c" />
          <path d="M44 50 L40 64 L48 58 L52 70 L56 50 Z" fill="#f76707" opacity=".85" />
          <circle className="decor-bubble" cx="48" cy="34" r="4" fill="#e7f5ff" opacity=".8" />
          <circle className="decor-bubble decor-delay" cx="54" cy="30" r="3" fill="#e7f5ff" opacity=".8" />
          <circle className="decor-bubble decor-delay2" cx="50" cy="28" r="2.5" fill="#e7f5ff" opacity=".8" />
        </svg>
      )
    case 'diver':
      return <Diver />
    case 'bubbler':
      return (
        <svg viewBox="0 0 100 100" aria-hidden>
          <ellipse cx="50" cy="90" rx="22" ry="7" fill="#868e96" />
          <rect x="47" y="20" width="6" height="68" rx="3" fill="#adb5bd" opacity=".7" />
          {[70, 55, 40, 26, 14].map((y, i) => <circle key={y} cx={50 + (i % 2 ? 6 : -5)} cy={y} r={4 + (i % 3)} fill="#e7f5ff" opacity=".8" className="decor-bubble" />)}
        </svg>
      )
    case 'auto_feeder':
      return (
        <svg viewBox="0 0 100 100" aria-hidden>
          <rect x="22" y="14" width="56" height="34" rx="8" fill="#f1f3f5" stroke="#495057" strokeWidth="3" />
          <rect x="30" y="22" width="40" height="12" rx="3" fill="#74c0fc" />
          <text x="50" y="32" textAnchor="middle" fontSize="10" fill="#1c3d5a" fontWeight="bold">8:00</text>
          <rect x="44" y="48" width="12" height="10" fill="#495057" />
          {[64, 74, 86].map((y, i) => <circle key={y} cx={46 + i * 4} cy={y} r="3" fill="#e67700" />)}
        </svg>
      )
    case 'filter':
      return (
        <svg viewBox="0 0 100 100" aria-hidden>
          <rect x="30" y="10" width="40" height="80" rx="6" fill="#343a40" />
          {[22, 34, 46, 58, 70].map((y) => <rect key={y} x="36" y={y} width="28" height="5" rx="2" fill="#495057" />)}
          <rect x="44" y="86" width="12" height="10" fill="#495057" />
        </svg>
      )
    case 'thermometer':
      return (
        <svg viewBox="0 0 100 100" aria-hidden>
          <rect x="42" y="8" width="16" height="72" rx="8" fill="#f8f9fa" stroke="#868e96" strokeWidth="3" />
          <rect x="47" y="36" width="6" height="46" rx="3" fill="#e03131" />
          <circle cx="50" cy="84" r="11" fill="#e03131" stroke="#868e96" strokeWidth="3" />
          {[20, 30, 40, 50, 60].map((y) => <rect key={y} x="58" y={y} width="8" height="2" fill="#495057" />)}
        </svg>
      )
    case 'feeding_ring':
      return (
        <svg viewBox="0 0 100 100" aria-hidden>
          <ellipse cx="50" cy="50" rx="36" ry="14" fill="none" stroke="#ff922b" strokeWidth="9" />
          <ellipse cx="50" cy="50" rx="36" ry="14" fill="none" stroke="#ffd8a8" strokeWidth="3" />
          {[42, 50, 58].map((x) => <circle key={x} cx={x} cy={50} r="3" fill="#a0522d" />)}
        </svg>
      )
    case 'snail':
      return (
        <svg viewBox="0 0 100 100" aria-hidden>
          <path d="M14 86 Q50 76 88 86 Q90 92 80 92 L20 92 Q12 92 14 86 Z" fill="#e8c39e" />
          <circle cx="52" cy="66" r="22" fill="#b5651d" />
          <path d="M52 66 m-14 0 a14 14 0 1 1 14 14 a9 9 0 1 1 -9 -9 a4 4 0 1 1 4 4" fill="none" stroke="#fcd9a8" strokeWidth="3" />
          <path d="M80 84 L84 64 M86 84 L92 66" stroke="#e8c39e" strokeWidth="3" strokeLinecap="round" />
          <circle cx="84" cy="63" r="2.5" fill="#212529" /><circle cx="92" cy="65" r="2.5" fill="#212529" />
        </svg>
      )
    default:
      return null
  }
}

/** The diver: orange suit, round glass helmet, air tank (original design). */
export function Diver() {
  return (
    <svg viewBox="0 0 120 80" aria-hidden>
      <rect x="40" y="16" width="34" height="14" rx="7" fill="#868e96" />
      <path d="M30 42 Q50 30 80 36 L92 40 Q96 44 92 48 L80 52 Q50 58 30 48 Z" fill="#fd7e14" />
      <path d="M30 44 L10 38 L4 42 L10 46 L30 48 Z" fill="#fd7e14" />
      <path d="M2 34 L10 40 L2 48 Z" fill="#212529" />
      <path d="M44 52 L38 66 L46 66 L52 54 Z" fill="#e8590c" />
      <circle cx="98" cy="38" r="13" fill="#a5d8ff" stroke="#adb5bd" strokeWidth="3" opacity=".95" />
      <circle cx="100" cy="38" r="6" fill="#ffd8a8" />
      <circle cx="102" cy="36" r="1.2" fill="#212529" />
      <path d="M92 32 Q96 28 102 29" stroke="#fff" strokeWidth="2" fill="none" opacity=".8" />
      <circle className="decor-bubble" cx="108" cy="22" r="3" fill="#e7f5ff" opacity=".85" />
      <circle className="decor-bubble decor-delay" cx="112" cy="16" r="2" fill="#e7f5ff" opacity=".85" />
    </svg>
  )
}

/** Background themes and sand colours (used by the 3D and the simple water). */
export const BG_THEMES: Record<string, { top: string; mid: string; bottom: string; fog: number }> = {
  bg_fuji: { top: '#ffd6a5', mid: '#4dabf7', bottom: '#0b3d5c', fog: 0x2f7fa8 },
  bg_festival: { top: '#1c1446', mid: '#3b2a7a', bottom: '#0b1430', fog: 0x2a2160 },
  bg_deep: { top: '#1864ab', mid: '#0b3d91', bottom: '#020b2e', fog: 0x0a2a6b },
}
export const SAND_COLORS: Record<string, string> = { sand_white: '#f1ede4', sand_black: '#3b3b3f', sand_pink: '#f4c2c9' }
