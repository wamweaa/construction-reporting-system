/** Palette and type scale from the design system (Part 13). Semantic colours are always paired with text/icons. */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: "#243B53", dark: "#172B3A" },
        secondary: "#486581",
        accent: "#D97736",
        canvas: "#F5F7FA",
        line: "#D9E2EC",
        ink: "#243B53",
        muted: "#627D98",
        success: "#238636",
        warning: "#D69E2E",
        danger: "#C53030",
        info: "#2878B5",
      },
      fontFamily: { sans: ["Inter", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"] },
      boxShadow: { card: "0 1px 2px rgba(36,59,83,0.06), 0 1px 3px rgba(36,59,83,0.08)" },
    },
  },
  plugins: [],
};
