import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#04030a',
        night: '#0a0814',
        line: 'rgba(255,255,255,0.10)',
        soft: '#b9b4c9',
        muted: '#7d7893',
        aura: { violet: '#a855f7', cyan: '#22d3ee', pink: '#f472b6', gold: '#fbbf24', lime: '#a3e635' },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        display: ['var(--font-display)', 'var(--font-inter)', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        drift1: { '0%,100%': { transform: 'translate(0,0) scale(1)' }, '50%': { transform: 'translate(8vw,6vh) scale(1.15)' } },
        drift2: { '0%,100%': { transform: 'translate(0,0) scale(1.1)' }, '50%': { transform: 'translate(-10vw,4vh) scale(0.9)' } },
        drift3: { '0%,100%': { transform: 'translate(0,0) scale(0.95)' }, '50%': { transform: 'translate(6vw,-8vh) scale(1.2)' } },
        shimmer: { '0%': { backgroundPosition: '-400px 0' }, '100%': { backgroundPosition: '400px 0' } },
        spinSlow: { to: { transform: 'rotate(360deg)' } },
        rise: { '0%': { transform: 'translateY(0) scale(.6)', opacity: '0' }, '15%': { opacity: '1' }, '100%': { transform: 'translateY(-60vh) scale(1.3)', opacity: '0' } },
        eq: { '0%,100%': { transform: 'scaleY(.3)' }, '50%': { transform: 'scaleY(1)' } },
        sheen: { '0%': { transform: 'translateX(-120%) skewX(-20deg)' }, '100%': { transform: 'translateX(220%) skewX(-20deg)' } },
      },
      animation: {
        drift1: 'drift1 22s ease-in-out infinite',
        drift2: 'drift2 28s ease-in-out infinite',
        drift3: 'drift3 34s ease-in-out infinite',
        shimmer: 'shimmer 1.4s linear infinite',
        spinSlow: 'spinSlow 18s linear infinite',
        rise: 'rise 3.2s ease-out forwards',
        eq: 'eq 0.9s ease-in-out infinite',
        sheen: 'sheen 3.5s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
export default config;
