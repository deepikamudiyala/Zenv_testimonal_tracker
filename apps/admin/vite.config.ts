import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Client-side-rendered SPA. `vite build` → dist/, served as Workers static assets.
export default defineConfig({
  plugins: [react()],
});
