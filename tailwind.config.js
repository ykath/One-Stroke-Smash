/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        serif: [
          'Iowan Old Style',
          'Palatino Linotype',
          'Palatino',
          'Songti SC',
          'Noto Serif SC',
          'Georgia',
          'serif',
        ],
        sans: [
          'Avenir Next',
          'Segoe UI',
          'PingFang SC',
          'Noto Sans SC',
          'sans-serif',
        ],
      },
      colors: {
        paper: '#F6F0E7',
        desk: '#E7DFD4',
        ink: '#243036',
        cinnabar: '#C6453C',
        moss: '#5E8B7E',
      },
    },
  },
  plugins: [],
};
