/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          bg: '#FAF8F5',
          card: '#FFFFFF',
          border: '#EEE9DF',
          yellow: '#FACC15',
          gold: '#F59E0B',
          amberBg: '#FEF9C3',
          amberSoft: '#FFFBEB',
          pillBg: '#FFFDF6',
          navy: '#10264B',
          textDark: '#0F172A',
          muted: '#64748B',
        }
      },
      fontFamily: {
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'],
        script: ['"Caveat"', 'cursive']
      }
    },
  },
  plugins: [],
}
