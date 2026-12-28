import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

export default defineConfig({
  site: "https://come-unity.us",
  output: "static",
  trailingSlash: "never",
  integrations: [sitemap()],
});
