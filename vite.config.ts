/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import type { Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { assetBase } from "./config/cdn.ts";

/** Deep links under /admin/ belong to the staff portal, everything else to the employee portal. `/admin` with no slash goes to `/admin/`. */
type Res = { statusCode: number; setHeader: (name: string, value: string) => void; end: () => void };
type Server = { middlewares: { use: (fn: (req: { url?: string }, res: Res, next: () => void) => void) => unknown } };
const adminFallback = (): Plugin => {
  const rewrite = (server: Server) =>
    void server.middlewares.use((req, res, next) => {
      const [path, ...query] = (req.url ?? "").split("?");
      if (path === "/admin") {
        res.statusCode = 302;
        res.setHeader("Location", "/admin/" + (query.length ? "?" + query.join("?") : ""));
        res.end();
        return;
      }
      if (path.startsWith("/admin/") && !path.startsWith("/admin/@") && !/\.[a-z0-9]+$/i.test(path)) req.url = "/admin/index.html";
      next();
    });
  return { name: "admin-spa-fallback", configureServer(server) { rewrite(server); }, configurePreviewServer(server) { rewrite(server); } };
};

export default defineConfig(({ command }) => ({
  // Set CDN_URL when building for production to load the static files from a CDN (see README).
  base: command === "build" ? assetBase(process.env.CDN_URL) : "/",
  plugins: [react(), adminFallback()],
  server: { proxy: { "/api": "http://localhost:8000" } },
  build: {
    rolldownOptions: {
      input: { employee: resolve(import.meta.dirname, "index.html"), admin: resolve(import.meta.dirname, "admin/index.html") },
      // React changes far less often than the portals, so browsers can keep it from one release to the next.
      output: { codeSplitting: { groups: [{ name: "react", test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/ }] } },
    },
  },
  test: { environment: "jsdom", globals: true, setupFiles: ["./src/test-setup.ts"], css: false },
}));
