/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        primary: "#e8b84b", // Gold
        teal: "#0ddba8",
        "brand-green": "#16a34a",
        "brand-orange": "#F97316",
        "brand-light": "#f0fdf4",
        "brand-dark": "#14532d",
        "background-light": "#f8f9fa",
        "background-dark": "#060709",
        accent: "#1a1c20",
      },
      fontFamily: {
        display: ["Plus Jakarta Sans", "sans-serif"],
        sans: ["Plus Jakarta Sans", "sans-serif"],
      },
      borderRadius: {
        DEFAULT: "12px",
        'xl': '24px',
      },
      boxShadow: {
        'glow': '0 0 20px rgba(232, 184, 75, 0.2)',
      }
    },
  },
  plugins: [],
}
