// @ts-check
import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";

// The site is served from the root of www.streetlight.nu (Cloudflare Workers, ADR 0005). CI sets SITE_URL; locally the
// site runs at "/". BASE_PATH is only kept for serving the site from a sub-path.
export default defineConfig({
  site: process.env.SITE_URL || "http://localhost:4321",
  base: process.env.BASE_PATH || "/",
  trailingSlash: "ignore",
  integrations: [react()],
  vite: { plugins: [tailwindcss()] },
});
