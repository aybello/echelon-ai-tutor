import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { afterAll, beforeAll, expect, it } from "vitest";
import { createServer, type ViteDevServer } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import superjson from "superjson";
import { IDENTITY_CHANGE_EVENT_KEY, publishIdentityChange } from "../../../../shared/identityChange";
import { ceuCourse, publicCeuCourse } from "../../../../server/ceu/catalogue";

// Real application, router, query cache and Academy views. Only the HTTP RPC peer
// is synthetic. There is no application server, database, login or customer write.
let vite: ViteDevServer, browser: Browser, origin: string, html: string, cacheDir: string;
beforeAll(async () => {
  cacheDir = await mkdtemp(join(tmpdir(), "academy-identity-client-"));
  vite = await createServer({ configFile: false, root: join(process.cwd(), "client"),
    resolve: { alias: { "@": join(process.cwd(), "client/src"), "@shared": join(process.cwd(), "shared") } },
    define: { "import.meta.env.VITE_OAUTH_PORTAL_URL": JSON.stringify("https://auth.echelon.test"), "import.meta.env.VITE_APP_ID": JSON.stringify("academy-fixture") },
    plugins: [react(), tailwindcss()], envFile: false, cacheDir, clearScreen: false,
    server: { host: "127.0.0.1", port: 0, open: false, hmr: false } });
  await vite.listen();
  const address = vite.httpServer!.address();
  if (!address || typeof address === "string") throw Error("Missing isolated browser fixture port");
  origin = `http://127.0.0.1:${address.port}`;
  html = await vite.transformIndexHtml("/", '<!doctype html><html><body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>');
  browser = await chromium.launch({ executablePath: existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined, headless: true, args: ["--no-sandbox", "--disable-webgl"] });
}, 120000);
afterAll(async () => { await browser?.close(); await vite?.close(); if (cacheDir) await rm(cacheDir, { recursive: true, force: true }); });

function deferred() { let release!: () => void; const promise = new Promise<void>(resolve => { release = resolve; }); return { promise, release }; }
const entry = (owner: string, certificate = false) => ({
  courseKey: certificate ? "ceu-basic-safety" : "ceu-sampling-data-quality",
  state: certificate ? "certificate" : "lesson", completed: certificate ? 5 : 1, total: 5,
  moduleTitle: `PRIVATE-${owner}`, slide: 2, updatedAt: "2026-12-17T12:00:00.000Z",
  ...(certificate ? { certificate: { date: "2026-12-17", score: owner === "a" ? 19 : 17, total: 20 } } : {}),
});
class Rpc {
  calls: { path: string; owner: string }[] = [];
  waits = new Map<string, ReturnType<typeof deferred>>();
  hold(path: string, owner: string) {
    const key = `${path}/${owner}`, wait = deferred(), before = this.calls.length;
    this.waits.set(key, wait);
    return { reached: () => expect.poll(() => this.calls.slice(before).some(c => c.path === path && c.owner === owner), { timeout: 10000 }).toBe(true), release: () => { this.waits.delete(key); wait.release(); } };
  }
  async read(path: string, cookie: string) {
    const owner = /fixture_academy=([ab])\b/.exec(cookie)?.[1] ?? "guest";
    this.calls.push({ path, owner });
    const value = path === "ceu.identity" ? { signedIn: owner !== "guest" }
      : path === "ceu.myLearning" ? (owner === "guest" ? [] : [entry(owner), entry(owner, true)])
      : path === "auth.me" || path === "dashboardAuth.me" ? null
      : path === "ceu.course" ? publicCeuCourse(ceuCourse("ceu-basic-safety")!)
      : path === "ceu.myRecord" ? null
      : path === "stripe.getCommercialAvailability" ? { products: [], courses: [] }
      : path === "stripe.checkAccess" ? { hasAccess: false }
      : path === "commercialAvailability.get" ? { courses: [] } : [];
    const wait = this.waits.get(`${path}/${owner}`);
    if (wait) await wait.promise;
    return { result: { data: superjson.serialize(value) } };
  }
}
async function fixture(view: string, run: (page: Page, other: Page, rpc: Rpc, context: BrowserContext) => Promise<void>) {
  const context = await browser.newContext({ viewport: { width: 1100, height: 850 } });
  const rpc = new Rpc(), errors: string[] = [];
  await context.route("**/*", async route => {
    const req = route.request(), url = new URL(req.url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname.startsWith("/api/trpc/")) {
      const paths = decodeURIComponent(url.pathname.slice("/api/trpc/".length)).split(",");
      const cookie = await req.headerValue("cookie") ?? "";
      const responses = await Promise.all(paths.map(path => rpc.read(path, cookie)));
      try { await route.fulfill({ json: url.searchParams.get("batch") === "1" ? responses : responses[0] }); } catch { /* cancelled old-owner request */ }
      return;
    }
    if (req.method() !== "GET" || url.pathname.startsWith("/api/")) return route.abort();
    if (req.isNavigationRequest()) return route.fulfill({ contentType: "text/html", body: url.pathname === "/__blank" ? "<!doctype html>" : html });
    return route.continue();
  });
  const page = await context.newPage(), other = await context.newPage();
  page.on("pageerror", error => errors.push(error.message));
  page.setDefaultTimeout(20000);
  try {
    await context.addCookies([{ name: "fixture_academy", value: "a", url: origin }]);
    await other.goto(origin + "/__blank");
    await page.goto(origin + "/continuing-education" + view);
    await run(page, other, rpc, context);
    expect(errors).toEqual([]);
  } finally { for (const wait of rpc.waits.values()) wait.release(); await context.close(); }
}
async function switchOwner(other: Page, context: BrowserContext, owner: string) {
  await context.addCookies([{ name: "fixture_academy", value: owner, url: origin }]);
  await other.evaluate(publishIdentityChange, IDENTITY_CHANGE_EVENT_KEY);
}

for (const view of ["?view=learning", ""]) {
  it(`hides previous learner records and actions during cross-tab reauthorization in ${view || "catalogue"}`, async () => {
    await fixture(view, async (page, other, rpc, context) => {
      await expect.poll(() => page.locator(".academy-record").first().textContent(), { timeout: 20000 }).toContain("PRIVATE-a");
      if (view) await page.getByRole("button", { name: "Print record", exact: true }).waitFor();
      const identity = rpc.hold("ceu.identity", "b");
      await switchOwner(other, context, "b");
      await identity.reached();
      expect(await page.locator(".academy-record").count()).toBe(0);
      expect(await page.getByRole("button", { name: "Print record", exact: true }).count()).toBe(0);
      const next = rpc.hold("ceu.myLearning", "b");
      identity.release(); await next.reached();
      expect(await page.locator(".academy-record").count()).toBe(0);
      next.release();
      await expect.poll(() => page.locator(".academy-record").first().textContent(), { timeout: 20000 }).toContain("PRIVATE-b");
      expect(await page.locator("body").textContent()).not.toContain("PRIVATE-a");
      if (view) expect(await page.locator(".academy-transcript").textContent()).toContain("17/20");
    });
  }, 90000);
}
it("discards a late previous-owner summary after another tab replaces the session", async () => {
  await fixture("?view=learning", async (page, other, rpc, context) => {
    await expect.poll(() => page.locator(".academy-record").first().textContent(), { timeout: 20000 }).toContain("PRIVATE-a");
    const late = rpc.hold("ceu.myLearning", "a");
    await page.evaluate(() => dispatchEvent(new Event("focus")));
    await late.reached();
    await switchOwner(other, context, "b");
    await expect.poll(() => page.locator(".academy-record").first().textContent(), { timeout: 20000 }).toContain("PRIVATE-b");
    late.release();
    await page.waitForTimeout(150);
    expect(await page.locator("body").textContent()).not.toContain("PRIVATE-a");
    expect(await page.locator(".academy-transcript").textContent()).toContain("17/20");
  });
}, 90000);
it("removes signed-in records when another tab changes to a guest", async () => {
  await fixture("?view=learning", async (page, other, rpc, context) => {
    await expect.poll(() => page.locator(".academy-record").first().textContent(), { timeout: 20000 }).toContain("PRIVATE-a");
    await switchOwner(other, context, "guest");
    await page.getByRole("heading", { name: "Your learning record", exact: true }).waitFor();
    expect(await page.locator(".academy-record").count()).toBe(0);
    expect(await page.getByRole("button", { name: "Print record", exact: true }).count()).toBe(0);
    expect(rpc.calls.filter(c => c.path === "ceu.myLearning" && c.owner === "guest")).toHaveLength(0);
  });
}, 90000);

it.each([
  ["/about", ".echelon-brand", "/"],
  ["/teams", ".echelon-brand", "/"],
  ["/continuing-education", ".echelon-brand", "/"],
  ["/continuing-education/ceu-basic-safety", ".echelon-brand", "/"],
  ["/about", ".site-footer-brand", "/"],
  ["/us/courses", ".echelon-brand", "/us"],
  ["/us/teams", ".site-footer-brand", "/us"],
  ["/interactive-learning", ".interactive-learning__brand", "/"],
  ["/courses/oit/interactive", ".interactive-learning__brand", "/"],
  ["/quebec", ".echelon-brand", "/"],
])("returns home after clicking %s %s", async (path, selector, expected) => {
  await fixture("", async page => {
    if (path === "/teams") await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(origin + path);
    const logo = page.locator(selector).first();
    await logo.waitFor();
    expect(await logo.getAttribute("href")).toBe(expected);
    await logo.click();
    await page.waitForURL(url => url.pathname === expected);
    expect(new URL(page.url()).pathname).toBe(expected);
    if (path === "/quebec") {
      expect(await page.evaluate(() => localStorage.getItem("echelon-site-language"))).toBe("fr");
      await page.getByRole("group", { name: "Langue du site" }).first().waitFor();
    }
  });
}, 90000);
