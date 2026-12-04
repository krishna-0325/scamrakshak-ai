/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          950: "#071329",
          900: "#0B1E3D",
          800: "#122C57",
          700: "#1B3E78",
        },
        electric: {
          500: "#2563EB",
          600: "#1D4ED8",
          400: "#3B82F6",
        },
      },
      fontFamily: {
        sans: ["Inter", "Noto Sans Devanagari", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
