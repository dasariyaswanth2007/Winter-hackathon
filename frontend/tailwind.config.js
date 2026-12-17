/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#07111F',
          900: '#0B192E',
          800: '#122643',
          700: '#1A365D',
        },
        ice: {
          50: '#F2F8FD',
          100: '#E3F0FB',
          200: '#C4E0F7',
          300: '#92C7F2',
          400: '#5AA8E8',
          500: '#2E86DE',
        },
        arctic: {
          400: '#2DD4BF',
          500: '#14B8A6',
          600: '#0D9488',
          700: '#0F766E',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(11, 25, 46, 0.06), 0 1px 2px -1px rgba(11, 25, 46, 0.04)',
        elevated: '0 10px 30px -10px rgba(11, 25, 46, 0.14)',
      },
    },
  },
  plugins: [],
};

