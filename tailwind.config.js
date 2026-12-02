/** @type {import('tailwindcss').Config} */
export default {
  content: ['./live/index.html', './src/*.{ts,tsx}', './src/{three,ui,state}/**/*.{ts,tsx}'],
  theme: { extend: {
    colors: { ground: '#EFF2EB', teal: '#006A62', ink: '#173219', sage: '#789160', lime: '#A8C16F' },
    fontFamily: { sans: ['Poppins', 'sans-serif'] },
  } },
  plugins: [],
}
