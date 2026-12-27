import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import config from "./site.config.js";

const isImage = /\.(svg|png|ico|jpe?g|webp)$/i;
const emojiIcon = (emoji) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">${emoji}</text></svg>`)}`;

const pageHead = {
  name: "page-head",
  transformIndexHtml() {
    const meta = (key, name, content) => content && { tag: "meta", attrs: { [key]: name, content } };
    return [
      { tag: "title", children: config.title },
      { tag: "link", attrs: { rel: "icon", href: isImage.test(config.favicon) ? config.favicon : emojiIcon(config.favicon) } },
      meta("name", "description", config.description),
      meta("property", "og:type", "website"),
      meta("property", "og:title", config.title),
      meta("property", "og:description", config.description),
      meta("property", "og:url", config.url),
    ].filter(Boolean);
  },
};

export default defineConfig({
  base: "./",
  build: { chunkSizeWarningLimit: 800 },
  plugins: [react(), tailwindcss(), pageHead],
});
