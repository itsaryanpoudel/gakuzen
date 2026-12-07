import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      // Palette refreshed Nov 2026 ("A + B mix"): brighter but professional.
      colors: {
        ink: '#18212F',
        indigo: '#2F5BD3',
        paper: '#F3F6FB',
        vermillion: '#EF6C33',
        sand: '#DCE3EF',
        correct: '#1F9D55',
        incorrect: '#E5484D',
        // playful accents (mainly used on student screens)
        sun: '#F5A524',
        mint: '#16A673',
        sky: '#3B9EFF',
        coral: '#F76B5B',
        grape: '#7048E8',
        // the MENU button: bright orange, still readable with white text
        menu: { DEFAULT: '#EA580C', dark: '#C2410C' },
        // the red "Start quiz" button in the header (Japan-flag red)
        quiz: { DEFAULT: '#C8102E', dark: '#A00D25' },
        // the logo's dark blue
        navy: '#00224D',
      },
      keyframes: {
        pop: { '0%': { transform: 'scale(1)' }, '40%': { transform: 'scale(1.06)' }, '100%': { transform: 'scale(1)' } },
        shake: {
          '0%, 100%': { transform: 'translateX(0)' },
          '20%, 60%': { transform: 'translateX(-6px)' },
          '40%, 80%': { transform: 'translateX(6px)' },
        },
        rise: { '0%': { transform: 'translateY(10px)', opacity: '0' }, '100%': { transform: 'translateY(0)', opacity: '1' } },
        'fade-in': { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        // a quick squash-and-bounce when a card is picked
        'bounce-in': {
          '0%': { transform: 'scale(1)' },
          '30%': { transform: 'scale(0.92)' },
          '60%': { transform: 'scale(1.06)' },
          '100%': { transform: 'scale(1.03)' },
        },
        'slide-in': { '0%': { opacity: '0', transform: 'translateX(28px)' }, '100%': { opacity: '1', transform: 'none' } },
        'float-up': {
          '0%': { opacity: '0', transform: 'translateY(6px) scale(0.8)' },
          '20%': { opacity: '1', transform: 'translateY(0) scale(1.1)' },
          '100%': { opacity: '0', transform: 'translateY(-46px) scale(1)' },
        },
        'star-in': { '0%': { opacity: '0', transform: 'scale(0.2) rotate(-40deg)' }, '70%': { opacity: '1', transform: 'scale(1.25) rotate(8deg)' }, '100%': { opacity: '1', transform: 'none' } },
        'menu-in': { '0%': { opacity: '0', transform: 'translateY(-10px) scale(0.96)' }, '100%': { opacity: '1', transform: 'none' } },
        'tile-in': { '0%': { opacity: '0', transform: 'translateY(8px) scale(0.9)' }, '100%': { opacity: '1', transform: 'none' } },
        wiggle: { '0%, 100%': { transform: 'rotate(0deg)' }, '25%': { transform: 'rotate(-8deg)' }, '75%': { transform: 'rotate(8deg)' } },
        // gentle floating (Contact page decorations)
        drift: { '0%, 100%': { transform: 'translateY(0) rotate(0deg)' }, '50%': { transform: 'translateY(-10px) rotate(-6deg)' } },
        // level ring on My Page fills from empty (uses the --ring-c CSS variable)
        'ring-fill': { '0%': { strokeDashoffset: 'var(--ring-c)' } },
        // "press one of these next": a hop plus a glowing ring in the card's colour (--halo = "r g b")
        nudge: {
          '0%, 55%, 100%': { transform: 'translateY(0) scale(1)', boxShadow: '0 0 0 0 rgb(var(--halo) / 0)' },
          '18%': { transform: 'translateY(-6px) scale(1.06)', boxShadow: '0 0 0 3px rgb(var(--halo) / 0.55)' },
          '34%': { transform: 'translateY(0) scale(0.98)', boxShadow: '0 0 0 9px rgb(var(--halo) / 0)' },
        },
        // daily "Welcome to Gakuzen" (under 2 seconds)
        'welcome-logo': {
          '0%': { opacity: '0', transform: 'scale(0.2) rotate(-200deg)' },
          '70%': { opacity: '1', transform: 'scale(1.15) rotate(10deg)' },
          '100%': { opacity: '1', transform: 'none' },
        },
        'welcome-ring': { '0%': { opacity: '0.8', transform: 'scale(0.3)' }, '100%': { opacity: '0', transform: 'scale(3.2)' } },
        'welcome-up': { '0%': { opacity: '0', transform: 'translateY(14px)' }, '100%': { opacity: '1', transform: 'none' } },
        'welcome-letter': {
          '0%': { opacity: '0', transform: 'translateY(-40px) scale(0.6) rotate(-12deg)' },
          '60%': { opacity: '1', transform: 'translateY(6px) scale(1.12) rotate(3deg)' },
          '100%': { opacity: '1', transform: 'none' },
        },
        'welcome-shine': { '0%': { transform: 'translateX(-120%) skewX(-20deg)' }, '100%': { transform: 'translateX(220%) skewX(-20deg)' } },
        'welcome-petal': {
          '0%': { opacity: '0', transform: 'translate(0, 0) scale(0.3) rotate(0deg)' },
          '15%': { opacity: '1' },
          '100%': { opacity: '0', transform: 'translate(var(--dx), var(--dy)) scale(1) rotate(var(--rot))' },
        },
        'welcome-float': { '0%, 100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-8px)' } },
        bob: { '0%, 100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-6px)' } },
        'minus-up': { '0%': { opacity: '0', transform: 'translateY(4px) scale(0.8)' }, '20%': { opacity: '1', transform: 'translateY(-6px) scale(1.15)' }, '100%': { opacity: '0', transform: 'translateY(-36px) scale(1)' } },
        bubble: { '0%': { opacity: '0', transform: 'translateY(0) scale(0.6)' }, '20%': { opacity: '0.7' }, '100%': { opacity: '0', transform: 'translateY(-180px) scale(1.1)' } },
        'welcome-fall': {
          '0%': { opacity: '0', transform: 'translate3d(0, 0, 0) rotate(0deg)' },
          '12%': { opacity: '0.85' },
          '85%': { opacity: '0.85' },
          '100%': { opacity: '0', transform: 'translate3d(var(--sway), 112vh, 0) rotate(var(--rot))' },
        },
      },
      animation: {
        pop: 'pop 320ms ease-out',
        shake: 'shake 360ms ease-in-out',
        rise: 'rise 260ms ease-out both',
        'fade-in': 'fade-in 200ms ease-out both',
        'ring-fill': 'ring-fill 900ms ease-out both',
        'bounce-in': 'bounce-in 420ms ease-out both',
        wiggle: 'wiggle 400ms ease-in-out',
        drift: 'drift 6s ease-in-out infinite',
        'drift-slow': 'drift 9s ease-in-out infinite',
        'slide-in': 'slide-in 280ms ease-out both',
        'float-up': 'float-up 1300ms ease-out both',
        'star-in': 'star-in 500ms cubic-bezier(0.2, 0.9, 0.3, 1.3) both',
        'menu-in': 'menu-in 220ms cubic-bezier(0.2, 0.9, 0.3, 1.2) both',
        'tile-in': 'tile-in 260ms ease-out both',
        nudge: 'nudge 1.8s ease-in-out infinite',
        'welcome-logo': 'welcome-logo 650ms cubic-bezier(0.2, 0.9, 0.3, 1.2) both',
        'welcome-ring': 'welcome-ring 1100ms ease-out both',
        'welcome-up': 'welcome-up 450ms ease-out both',
        'welcome-letter': 'welcome-letter 520ms cubic-bezier(0.2, 0.9, 0.3, 1.2) both',
        'welcome-shine': 'welcome-shine 700ms ease-in-out both',
        'welcome-petal': 'welcome-petal 1400ms cubic-bezier(0.1, 0.7, 0.3, 1) both',
        'welcome-float': 'welcome-float 2.4s ease-in-out infinite both',
        bob: 'bob 2.6s ease-in-out infinite',
        'minus-up': 'minus-up 1.1s ease-out both',
        bubble: 'bubble 5s ease-in infinite',
        'welcome-fall': 'welcome-fall 4s linear infinite both',
      },
      fontFamily: {
        body: ['var(--font-body)', 'sans-serif'],
        heading: ['var(--font-heading)', 'serif'],
      },
    },
  },
  plugins: [],
}

export default config
