import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#0F172A",
        body: "#334155",
        muted: "#64748B",
        paper: "#F8FAFC",
        "paper-deep": "#F4F5F7",
        line: "#E2E8F0",
        "line-strong": "#CBD5E1",
        accent: "#1D4ED8",
        cobalt: "#0F4C81",
        verified: "#047857",
        warn: "#B45309",
      },
      fontFamily: {
        sans: [
          "Inter",
          "IBM Plex Sans",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "sans-serif",
        ],
        mono: [
          "IBM Plex Mono",
          "JetBrains Mono",
          "Cascadia Code",
          "Consolas",
          "monospace",
        ],
      },
      fontSize: {
        micro: ["11px", { lineHeight: "16px", letterSpacing: "0.08em" }],
      },
      maxWidth: {
        site: "1180px",
        prose: "72ch",
      },
      boxShadow: {
        panel: "0 1px 2px rgba(15, 23, 42, 0.04)",
      },
    },
  },
  plugins: [],
};

export default config;
