/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Figtree', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Gabarito', 'Figtree', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'Consolas', 'monospace'],
      },
      fontSize: {
        // Un punto más grande que Tailwind por defecto: se lee bien en un video a 1080p
        xs: ['0.8125rem', { lineHeight: '1.2rem' }],
        sm: ['0.9375rem', { lineHeight: '1.4rem' }],
      },
      colors: {
        // Los mismos colores que las ilustraciones 3D
        indigo: {
          50: '#F0F4FF', 100: '#E0E9FF', 200: '#CFE0FF', 300: '#A9C4FF', 400: '#6F8DFF',
          500: '#4364FA', 600: '#2747EE', 700: '#1D37C8', 800: '#1A2E9C', 900: '#172678', 950: '#111A4D',
        },
        emerald: {
          50: '#E9FAF3', 100: '#CFF4E3', 200: '#A3E8CA', 300: '#69D6A9', 400: '#33BF8B',
          500: '#12A878', 600: '#0A8660', 700: '#096B4E', 800: '#0A553F', 900: '#0A4635', 950: '#04271E',
        },
        mango: {
          50: '#FFF8E8', 100: '#FFEFC9', 200: '#FFE09A', 300: '#FFD063', 400: '#FFB52B',
          500: '#F79A0B', 600: '#C97205', 700: '#965108', 800: '#7A420E', 900: '#613510',
        },
        coral: { 100: '#FFE4DD', 500: '#FF5C3D', 600: '#DB3C1E' },
        slate: {
          50: '#F6F8FD', 100: '#EDF1FA', 200: '#DEE5F3', 300: '#C3CDE2', 400: '#8E9ABA',
          500: '#5B678C', 600: '#46517A', 700: '#333E6A', 800: '#212B59', 900: '#111A4D', 950: '#0B1238',
        },
      },
      boxShadow: {
        lift: '0 18px 40px -18px rgb(23 38 120 / 0.28)',
        key: 'inset 0 -3px 0 rgb(11 18 56 / 0.22)',
      },
      keyframes: {
        'pop-in': {
          '0%': { opacity: '0', transform: 'translateY(18px) scale(.94)' },
          '100%': { opacity: '1', transform: 'none' },
        },
        'fade-in': { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        'grow-x': { '0%': { transform: 'scaleX(0)' }, '100%': { transform: 'scaleX(1)' } },
        'bar-slide': { '0%': { transform: 'translateX(-100%)' }, '100%': { transform: 'translateX(350%)' } },
      },
      animation: {
        'pop-in': 'pop-in .42s cubic-bezier(.2,1.35,.4,1) both',
        'fade-in': 'fade-in .25s ease-out both',
        'grow-x': 'grow-x .9s cubic-bezier(.2,.8,.2,1) both',
        'bar-slide': 'bar-slide 1.3s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
