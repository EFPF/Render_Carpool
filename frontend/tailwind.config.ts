import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Luogo di partenza – usati come classi dinamiche
        vb:  { bg: "#ede9fe", text: "#5b21b6", border: "#c4b5fd" },
        tr:  { bg: "#fff7ed", text: "#c2410c", border: "#fdba74" },
        is:  { bg: "#eff6ff", text: "#1d4ed8", border: "#93c5fd" },
        arc: { bg: "#f0fdf4", text: "#166534", border: "#86efac" },
        tri: { bg: "#fdf4ff", text: "#7e22ce", border: "#d8b4fe" },
      },
    },
  },
  safelist: [
    "bg-purple-100","text-purple-800","border-purple-300",   // VB
    "bg-orange-100","text-orange-700","border-orange-300",   // TR
    "bg-blue-100","text-blue-800","border-blue-300",         // IS
    "bg-green-100","text-green-800","border-green-300",      // ARC
    "bg-fuchsia-100","text-fuchsia-800","border-fuchsia-300",// TRI
  ],
  plugins: [],
};
export default config;
