/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#152239",
        muted: "#708096",
        canvas: "#f4f7fb",
        brand: { 50: "#eef5ff", 100: "#dceaff", 500: "#3478f6", 600: "#2465df", 700: "#1d4fb8" }
      },
      boxShadow: {
        card: "0 8px 28px rgba(20, 42, 75, 0.06)"
      }
    }
  },
  plugins: []
};
