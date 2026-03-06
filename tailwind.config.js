/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        lavender: '#E5D9F2',
        'soft-purple': '#C4B5FD',
        'rose-pink': '#FB7185',
        'midnight-slate': '#0B1020',
      },
      fontFamily: {
        sans: ['system-ui', 'SF Pro Text', 'ui-sans-serif', 'sans-serif'],
      },
    },
  },
  plugins: [],
}

