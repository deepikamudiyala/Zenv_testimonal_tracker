// @ts-check
import { defineConfig } from "astro/config";

// Fully static marketing site: `astro build` → dist/, served as Workers static assets.
export default defineConfig({
  output: "static",
  site: "https://example.com",
});
