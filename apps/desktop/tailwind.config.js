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
          700: '#2d3583', // Exact Nepal Police Logo Deep Navy Blue
          800: '#232a6b', // Deep Navy
          900: '#1a1f4e', // Darkest Navy
          950: '#101332',
        },
        gold: {
          50: '#fffdf0',
          100: '#fff9cc',
          200: '#fff399',
          300: '#ffeb5c',
          400: '#ffe12e',
          500: '#ffcb08', // Exact Logo Gold
          600: '#e5b000',
          700: '#b88600',
          800: '#946608',
          900: '#7a520c',
        },
        crimson: {
          50: '#fef2f2',
          100: '#fee2e2',
          200: '#fecaca',
          300: '#fca5a5',
          400: '#f87171',
          500: '#ed1c24', // Exact Logo Ribbon Red
          600: '#dc2626',
          700: '#b91c1c',
          800: '#991b1b',
          900: '#7f1d1d',
        }
      },
      fontFamily: {
        sans: ['Mukta', 'Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      }
    },
  },
  plugins: [],
}
