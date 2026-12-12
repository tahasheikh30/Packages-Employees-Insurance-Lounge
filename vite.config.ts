/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import type { Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

/** Deep links under /admin/ belong to the staff portal, everything else to the employee portal. */
const adminFallback = (): Plugin => {
  const rewrite = (server: { middlewares: { use: (fn: (req: { url?: string }, res: unknown, next: () => void) => void) => unknown } }) =>
    void server.middlewares.use((req, _res, next) => {
      const path = (req.url ?? "").split("?")[0];
      if (path.startsWith("/admin/") && !path.startsWith("/admin/@") && !/\.[a-z0-9]+$/i.test(path)) req.url = "/admin/index.html";
      next();
    });
  return { name: "admin-spa-fallback", configureServer(server) { rewrite(server); }, configurePreviewServer(server) { rewrite(server); } };
};

export default defineConfig({
  plugins: [react(), adminFallback()],
  server: { proxy: { "/api": "http://localhost:8000" } },
  build: {
    rollupOptions: {
      input: { employee: resolve(import.meta.dirname, "index.html"), admin: resolve(import.meta.dirname, "admin/index.html") },
    },
  },
  test: { environment: "jsdom", globals: true, setupFiles: ["./src/test-setup.ts"], css: false },
});
