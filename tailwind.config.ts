import type { Config } from "tailwindcss";
import typography from "@tailwindcss/typography";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#18120E",
        paper: "#F9F5EF",
        amber: "#C07B1A",
        "amber-dark": "#8C5510",
        "amber-glow": "rgba(192,123,26,0.15)",
        teal: "#1A6B5A",
        vermilion: "#9F3E2F",
        muted: "#7A6E64",
        heritage: {
          primary: "#C8102E",
          secondary: "#FFD700",
          dark: "#1A1A1A",
          light: "#F5F5F5",
        },
      },
    },
  },
  plugins: [typography],
};
export default config;
