/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        border: "hsl(var(--border, 214 32% 91%))",
        background: "hsl(var(--background, 0 0% 100%))",
        foreground: "hsl(var(--foreground, 222 47% 11%))",
        police: {
          50: '#f2f4fb',
          100: '#e4e7f6',
          200: '#cbd2ed',
          300: '#a3b1df',
          400: '#758bce',
          500: '#5269bf',
          600: '#3e52ad',
          700: '#2d3583',
          800: '#232a6b',
          900: '#1a1f4e',
          950: '#101332',
        },
        gold: {
          50: '#fffdf0',
          100: '#fff9cc',
          200: '#fff399',
          300: '#ffeb5c',
          400: '#ffe12e',
          500: '#ffcb08',
          600: '#e5b000',
          700: '#b88600',
          800: '#946608',
          900: '#7a520c',
          950: '#4a3004',
        },
        crimson: {
          50: '#fef2f2',
          100: '#fee2e2',
          200: '#fecaca',
          300: '#fca5a5',
          400: '#f87171',
          500: '#ed1c24',
          600: '#dc2626',
          700: '#b91c1c',
          800: '#991b1b',
          900: '#7f1d1d',
          950: '#450a0a',
        }
      },
      fontFamily: {
        sans: ['Mukta', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        '2xs': '0 1px 2px 0 rgba(16, 19, 50, 0.04)',
      },
    },
  },
  plugins: [],
};
