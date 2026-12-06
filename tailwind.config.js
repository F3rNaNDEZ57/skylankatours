/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{njk,html,js}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'sans-serif'],
        sinhala: ['Noto Sans Sinhala', 'sans-serif'],
      },
      colors: {
        brand: {
          red: '#E11D48',     // Vibrant Crimson inspired by the business card
          darkRed: '#BE123C',
          sky: '#0284C7',     // Sky Blue from the globe emblem
          navy: '#0F172A',    // Deep Slate/Navy from the bottom of the card
          gold: '#F59E0B',
        },
      },
    },
  },
  plugins: [],
};
