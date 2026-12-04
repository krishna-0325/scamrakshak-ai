/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          950: "#061024",
          900: "#0A1B3B",
          800: "#122B59",
          700: "#1B3E78",
        },
        electric: {
          400: "#3B82F6",
          500: "#2563EB",
          600: "#1D4ED8",
          700: "#1E40AF",
        },
        surface: {
          canvas: "#F3F6FB",
          card: "#FFFFFF",
          subtle: "#EEF3FA",
        },
      },
      fontFamily: {
        sans: ["Inter", "Noto Sans Devanagari", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 3px rgba(10, 27, 59, 0.05), 0 8px 24px -4px rgba(10, 27, 59, 0.06)",
        elevated: "0 12px 36px -8px rgba(10, 27, 59, 0.14), 0 2px 6px rgba(10, 27, 59, 0.06)",
        mic: "0 18px 40px -10px rgba(37, 99, 235, 0.45)",
        "mic-live": "0 18px 40px -10px rgba(220, 38, 38, 0.5)",
      },
    },
  },
  plugins: [],
};
