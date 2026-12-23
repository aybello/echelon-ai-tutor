import { build } from "esbuild";
import { basename, resolve } from "node:path";
import { createHash } from "node:crypto";
import type { Plugin } from "vite";

// Isolate the public workbook from the authenticated SPA, analytics, remote
// fonts, and API client. Its worker cannot control any other page.
export async function offlineAssets(root: string) {
  const prefix = "offline-practice/";
  const compiled = await build({
    absWorkingDir: root, entryPoints: ["client/src/offline/workbook.tsx"],
    bundle: true, minify: true, write: false, outdir: prefix, entryNames: "[name]-[hash]",
    jsx: "automatic", target: "es2020", format: "iife",
    alias: { "@": resolve(root, "client/src"), "@shared": resolve(root, "shared") },
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const files = new Map(compiled.outputFiles.map(file => [prefix + basename(file.path), file.text]));
  const js = [...files.keys()].find(name => name.endsWith(".js"));
  const css = [...files.keys()].find(name => name.endsWith(".css"));
  if (!js || !css || files.size !== 2) throw new Error("Incomplete offline practice bundle");
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer">
    <title>Offline practice · Echelon Institute</title>
    <link rel="stylesheet" href="/${css}"><script defer src="/${js}"></script></head>
    <body><main id="root"><p>Loading offline practice…</p></main></body></html>`;
  const version = createHash("sha256").update(html).digest("hex").slice(0, 20);
  files.set(prefix + "index.html", html);
  files.set(prefix + "worker.js", `
    const prefix = "echelon-public-workbook-";
    const cacheName = prefix + "${version}";
    const assets = new Map([
      ["/${prefix}index.html", "text/html"],
      ["/${js}", "javascript"],
      ["/${css}", "text/css"]
    ]);
    self.addEventListener("install", event => event.waitUntil((async () => {
      const rows = await Promise.all(Array.from(assets, async ([path, type]) => {
        const res = await fetch(path, { credentials: "omit", redirect: "error", cache: "no-store" });
        if (!res.ok || !res.headers.get("content-type")?.includes(type)) throw new Error("Invalid workbook asset");
        return [path, res];
      }));
      const cache = await caches.open(cacheName);
      await Promise.all(rows.map(([path,res]) => cache.put(path,res)));
    })()));
    self.addEventListener("activate", event => event.waitUntil((async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
      }
      await self.clients.claim();
    })()));
    self.addEventListener("fetch", event => {
      const url = new URL(event.request.url);
      if (url.origin !== self.location.origin || event.request.method !== "GET" ||
          url.search || !assets.has(url.pathname)) return;
      event.respondWith((async () => {
        const cached = await (await caches.open(cacheName)).match(url.pathname);
        return cached || fetch(event.request);
      })());
    });
  `);
  return files;
}

export function offlinePractice(): Plugin {
  const root = process.cwd();
  return {
    name: "echelon-public-workbook",
    async generateBundle() {
      for (const [fileName, source] of await offlineAssets(root)) this.emitFile({ type: "asset", fileName, source });
    },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith("/offline-practice/")) return next();
        const path = req.url.slice(1).split("?")[0];
        try {
          const source = (await offlineAssets(root)).get(path);
          if (!source) return next();
          res.setHeader("Content-Type", path.endsWith(".html") ? "text/html" : path.endsWith(".js") ? "text/javascript" : "text/css");
          res.end(source);
        } catch (error) { next(error); }
      });
    },
  };
}
