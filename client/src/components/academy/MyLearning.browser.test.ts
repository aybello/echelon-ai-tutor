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
import { newCeuRecord } from "../../../../server/ceu/learningState";
import type { CeuLearningRecord } from "../../../../shared/ceuLearning";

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
  course = ceuCourse("ceu-basic-safety")!;
  record: CeuLearningRecord | null = null;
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
      : path === "ceu.course" ? publicCeuCourse(this.course)
      : path === "ceu.myRecord" ? this.record
      : path === "ceu.assessment" || path === "ceu.finalPreview"
        ? publicCeuCourse(this.course).modules.map(module => module.checks[0])
      : path === "ceu.results" ? { ...this.record?.attempts.at(-1), review: [] }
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

it("keeps the course tools visible and the lesson drawer clear of the sticky header", async () => {
  await fixture("", async (page, _other, rpc) => {
    rpc.course = ceuCourse("ceu-water-treatment-process-control")!;
    await page.goto(origin + "/continuing-education/" + rpc.course.key);
    const header = page.getByRole("region", { name: "Continuing education course workspace" });
    const nav = header.getByRole("navigation", { name: "Course workspace navigation" });
    const active = nav.locator('[aria-current="page"]');
    await nav.waitFor();
    expect(await active.innerText()).toBe("Overview");
    expect(await nav.getByRole("button", { name: "Certificate" }).isDisabled()).toBe(true);
    expect(await header.locator(".echelon-course-identity").getAttribute("href")).toBe("/continuing-education");
    expect(await header.innerText()).toMatch(/non-credit pilot/i);
    await nav.getByRole("button", { name: "Lessons" }).press("Enter");
    await page.locator(".ceu-lesson-stage").waitFor();
    expect(await active.innerText()).toBe("Lessons");
    expect(await active.evaluate(el => el.matches(":focus-visible"))).toBe(true);
    for (const width of [1440, 1160, 900, 760, 720, 390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      expect(await nav.locator(".echelon-course-tab").evaluateAll(buttons => buttons.map(button => {
        const rect = button.getBoundingClientRect();
        return rect.left >= 0 && rect.right <= innerWidth && rect.height >= 44 &&
          button.scrollWidth <= button.clientWidth;
      }))).toEqual([true, true, true, true]);
    }
    const drawer = page.getByRole("complementary", { name: "Course progress" });
    const modules = page.getByRole("button", { name: "Course modules", exact: true });
    await modules.press("Tab");
    expect(await drawer.evaluate(el => el.contains(document.activeElement))).toBe(false);
    await modules.click();
    await expect.poll(async () => Math.abs((await drawer.boundingBox())!.y - (await header.boundingBox())!.height)).toBeLessThan(1);
    await nav.getByRole("button", { name: "Final exam" }).click();
    await page.getByText("Read-only inspection", { exact: true }).waitFor();
    expect(await active.innerText()).toBe("Final exam");
    await page.evaluate(() => scrollTo(0, 360));
    expect((await header.boundingBox())!.y).toBe(0);
    await nav.getByRole("button", { name: "Lessons" }).click();
    expect(await modules.getAttribute("aria-expanded")).toBe("false");
    await header.getByRole("button", { name: "Course overview" }).press("Enter");
    await page.getByRole("navigation", { name: "Global navigation" }).waitFor();
    expect(await active.innerText()).toBe("Overview");
    expect(await active.evaluate(el => el.matches(":focus-visible"))).toBe(true);
  });
}, 90000);

function completedLessons(rpc: Rpc) {
  const record = newCeuRecord(rpc.course, "Example Learner", "10000001");
  for (const module of Object.values(record.modules)) module.completedAt = record.startedAt;
  rpc.record = record;
  return record;
}

it("shows failed exam saves on a phone and lets learners cancel leaving the course", async () => {
  await fixture("", async (page, _other, rpc) => {
    const record = completedLessons(rpc);
    record.assessmentDraft = { attemptId: crypto.randomUUID(), answers: rpc.course.modules.map(() => null) };
    await page.setViewportSize({ width: 320, height: 844 });
    await page.route("**/api/trpc/ceu.save**", route => route.abort("failed"));
    await page.goto(origin + "/continuing-education/" + rpc.course.key + "?resume=1");
    const choice = page.getByRole("radio").first();
    await choice.click();
    const warning = page.getByRole("status").filter({ hasText: "did not save" });
    await warning.waitFor();
    const header = page.getByRole("region", { name: "Continuing education course workspace" });
    expect(await header.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    for (const action of [header.getByRole("link"), header.getByRole("button", { name: "Lessons" })]) {
      const dialog = page.waitForEvent("dialog").then(async prompt => {
        await prompt.dismiss();
        return prompt.message();
      });
      await action.click();
      expect(await dialog).toContain("Leave and discard");
      expect(await choice.isChecked()).toBe(true);
    }
  });
}, 90000);

it("marks results under Final exam and keeps course navigation off the printed certificate", async () => {
  await fixture("", async (page, _other, rpc) => {
    const record = completedLessons(rpc);
    const at = record.startedAt;
    record.attempts.push({ id: crypto.randomUUID(), at, answers: [0], score: 0, total: 1, passed: false });
    await page.goto(origin + "/continuing-education/" + rpc.course.key + "?resume=1");
    const nav = page.getByRole("navigation", { name: "Course workspace navigation" });
    const active = nav.locator('[aria-current="page"]');
    await page.getByRole("button", { name: "Retake final exam" }).waitFor();
    expect(await active.innerText()).toBe("Final exam");
    const certificate = nav.getByRole("button", { name: "Certificate" });
    expect(await certificate.isDisabled()).toBe(true);

    record.completion = {
      id: crypto.randomUUID(), at, name: record.learnerName, operatorNumber: record.operatorNumber,
      courseId: rpc.course.key, recordedMinutes: 0, finalScore: 1, finalTotal: 1, statement: "Non-credit pilot",
    };
    record.audit.push({ at, actor: "learner@example.test", action: "certificateViewed" });
    await page.goto(origin + "/continuing-education/" + rpc.course.key);
    await certificate.click();
    await page.getByRole("button", { name: "Print certificate" }).waitFor();
    expect(await active.innerText()).toBe("Certificate");
    await page.emulateMedia({ media: "print" });
    expect(await nav.isVisible()).toBe(false);
    expect(await page.locator("#ceu-certificate").isVisible()).toBe(true);
  });
}, 90000);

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
  ["/courses/oit/interactive", ".echelon-brand", "/"],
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
