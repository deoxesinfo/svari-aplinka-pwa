import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";
import { tanstackRouter } from "@tanstack/router-plugin/vite";

export default defineConfig({
  // V3 branch targets a Cloudflare Pages root URL. The legacy LIVE main remains untouched.
  // An explicit override remains available for isolated local regression builds.
  base: process.env.VITE_PWA_BASE_PATH || "/",
  plugins: [tanstackRouter({ target: "react", autoCodeSplitting: true }), react(), tailwindcss(), tsconfigPaths()],
  build: { outDir: "dist" },
});