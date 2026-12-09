/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          950: "#0A1120",
          900: "#0F172A",
          800: "#1E293B",
          700: "#334155",
        },
        gold: {
          400: "#E5C158",
          500: "#C9A227",
          600: "#A88318",
        },
      },
    },
  },
  plugins: [],
};
