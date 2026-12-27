/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      screens: {
        desktop: '900px',
      },
      fontFamily: {
        sans: ['"IBM Plex Sans"', 'system-ui', 'sans-serif'],
        display: ['"Bricolage Grotesque"', '"IBM Plex Sans"', 'system-ui', 'sans-serif'],
      },
      colors: {
        bg: 'var(--bg)',
        surface: 'var(--surface)',
        ink: 'var(--ink)',
        muted: 'var(--muted)',
        line: 'var(--line)',
        accent: 'var(--accent)',
        'accent-ink': 'var(--accent-ink)',
        'brand-blue': 'var(--blue)',
        'brand-red': 'var(--red)',
        'brand-green': 'var(--green)',
        'side-bg': 'var(--side-bg)',
        'side-ink': 'var(--side-ink)',
        'side-muted': 'var(--side-muted)',
      },
    },
  },
  plugins: [],
};
