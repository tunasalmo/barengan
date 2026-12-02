import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: "#16A34A", dark: "#15803D", soft: "#F0FDF4" },
        background: "#F8FAFC",
        surface: "#FFFFFF",
        ink: { DEFAULT: "#172033", soft: "#64748B" },
        line: "#E2E8F0",
        warning: { DEFAULT: "#F59E0B", soft: "#FFFBEB" },
        danger: { DEFAULT: "#EF4444", soft: "#FEF2F2" },
      },
      fontFamily: {
        sans: ["var(--font-jakarta)", "system-ui", "sans-serif"],
      },
      borderRadius: { card: "0.75rem" },
      boxShadow: {
        card: "0 1px 2px 0 rgb(23 32 51 / 0.04)",
        pop: "0 8px 24px -8px rgb(23 32 51 / 0.16)",
      },
      maxWidth: { app: "72rem" },
      keyframes: {
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
      },
      animation: {
        shimmer: "shimmer 1.6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
export default config;
