import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        blood: {
          50: "#fff4f6",
          100: "#ffe4e9",
          200: "#ffc9d3",
          300: "#ffa1b4",
          400: "#f46c8c",
          500: "#d93d66",
          600: "#bd2450",
          700: "#a51d42",
          800: "#8b1538",
          900: "#70132f",
          950: "#450817",
        },
        charcoal: {
          700: "#3f4650",
          800: "#2b3037",
          900: "#1c2026",
          950: "#12151a",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(16,24,40,.04), 0 8px 24px rgba(16,24,40,.06)",
        lift: "0 12px 40px rgba(140, 21, 56, .12)",
      },
      borderRadius: {
        xl: "1rem",
        "2xl": "1.25rem",
      },
      keyframes: {
        fadeUp: {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-up": "fadeUp .35s ease-out both",
      },
    },
  },
  plugins: [],
};

export default config;
