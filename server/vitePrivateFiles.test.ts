import { afterAll, beforeAll, expect, it } from "vitest";
import { mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createServer, type ViteDevServer } from "vite";

let server: ViteDevServer;
let origin: string;

beforeAll(async () => {
  server = await createServer({
    configFile: resolve("vite.config.ts"),
    server: { host: "127.0.0.1", port: 0, strictPort: false, watch: null, hmr: false },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  await server.listen();
  const address = server.httpServer?.address();
  if (!address || typeof address === "string") throw new Error("Missing isolated Vite HTTP listener");
  origin = `http://127.0.0.1:${address.port}`;
}, 30000);

afterAll(async () => { await server?.close(); });

it.each(["content/us-banks", "content/us-banks-addenda", "content/us-banks-v2", "content/ca-mock-review-2026-12"])(
  "rejects actual staged files under %s through /@fs/", async directory => {
    const file = readdirSync(directory, { recursive: true })
      .map(name => resolve(directory, String(name)))
      .find(path => path.endsWith(".json") && statSync(path).isFile());
    expect(file, `Missing staged fixture in ${directory}`).toBeDefined();
    const response = await fetch(`${origin}/@fs/${file}`);
    expect(response.status).toBe(403);
  },
);

it("rejects private environment files", async () => {
  const directory = mkdtempSync(resolve("vite-private-fixture-"));
  try {
    const file = resolve(directory, ".env");
    writeFileSync(file, "TEST_ONLY_PRIVATE_MARKER=synthetic\n", { flag: "wx" });
    const response = await fetch(`${origin}/@fs/${file}`);
    expect(response.status).toBe(403);
  } finally {
    rmSync(directory, { recursive: true });
  }
});

it("still serves legitimate shared application modules", async () => {
  const response = await fetch(`${origin}/@fs/${resolve("shared/usStateNames.ts")}`);
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("javascript");
  expect(await response.text()).toContain("US_STATE_NAMES");
});

it.each(["ow1", "ow2"])("keeps the %s draft and keys private while serving its practice profile", async id => {
  const base = origin + "/@fs/" + resolve("content/qc-banks", id);
  for (const file of ["questions/bank-250.json", "source/conceptual.txt", "source/calculations.txt",
    "REVIEW.md", "config.json", "manifest.json", "overviews.json"]) {
    const response = await fetch(base + "/" + file);
    await response.body?.cancel();
    expect(response.status, id + "/" + file).toBe(403);
  }
  const profile = await fetch(base + "/practice-profiles.json");
  expect(profile.status).toBe(200);
  expect((await profile.json()).domains.length).toBeGreaterThan(0);
});

it.each(readdirSync("content/qc-banks", { withFileTypes: true })
  .filter(entry => entry.isDirectory())
  .map(entry => entry.name))("rejects private %s expansion sources", async id => {
  const review = resolve("content/qc-banks", id, "source/technical-review.json");
  expect(statSync(review).isFile()).toBe(true);
  const denied = await fetch(origin + "/@fs/" + review);
  await denied.body?.cancel();
  expect(denied.status, id + "/source/technical-review.json").toBe(403);
  for (const file of ["conceptual.txt", "calculations.txt"]) {
    const path = resolve("content/qc-banks", id, "expansion", file);
    expect(statSync(path).isFile()).toBe(true);
    const response = await fetch(origin + "/@fs/" + path);
    await response.body?.cancel();
    expect(response.status, id + "/expansion/" + file).toBe(403);
  }
});

it("keeps the held Québec supplement inventory off the Vite file surface", async () => {
  const response = await fetch(origin + "/@fs/" + resolve("content/qc-banks/qc-500.json"));
  expect(response.status).toBe(403);
});
