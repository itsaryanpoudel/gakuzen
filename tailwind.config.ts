import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        ink: '#17232F',
        indigo: '#2D4F6B',
        paper: '#EFF2EF',
        vermillion: '#B43C24',
        sand: '#D8CBAE',
        correct: '#3F7D52',
        incorrect: '#B43C24',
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
