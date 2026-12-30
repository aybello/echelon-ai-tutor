import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";
const repo = path.resolve(import.meta.dirname, "../..");
const appLinks = path.join(repo, "client/src/lib/trpcLinks");
const previewLinks = path.join(import.meta.dirname, "trpcLinksFixture.ts");
const port = Number(process.env.UI_PREVIEW_PORT || 4178);
if (!Number.isInteger(port) || port < 1 || port > 65_535) {
  throw new Error("UI_PREVIEW_PORT must be an integer between 1 and 65535.");
}
export default defineConfig({
  root: import.meta.dirname, base: "./", publicDir: path.join(repo, "client/public"), define: { "import.meta.env.VITE_OAUTH_PORTAL_URL": JSON.stringify("https://preview.example.test"), "import.meta.env.VITE_APP_ID": JSON.stringify("ui-preview") }, plugins: [{
    name: "preview-only-trpc-links", enforce: "pre",
    resolveId(source, importer) {
      const resolved = source.startsWith(".") && importer
        ? path.resolve(path.dirname(importer.split("?")[0]), source) : source;
      if (resolved === appLinks || resolved === appLinks + ".ts") return previewLinks;
    },
  }, react(), tailwindcss()],
  resolve: { alias: [
    { find: /^@\/lib\/trpcLinks(?:\.ts)?$/, replacement: previewLinks },
    { find: "@", replacement: path.join(repo,"client/src") },
    { find: "@shared", replacement: path.join(repo,"shared") },
    { find: "@assets", replacement: path.join(repo,"attached_assets") },
  ] },
  server: { host: "127.0.0.1", port, strictPort: true, fs: { allow: [repo] } },
  // The standalone review inlines one script, including the on-demand pump scene.
  build: { rollupOptions: { output: { inlineDynamicImports: true } }, outDir: path.join(repo,".ui-preview-build"), emptyOutDir: true },
});
