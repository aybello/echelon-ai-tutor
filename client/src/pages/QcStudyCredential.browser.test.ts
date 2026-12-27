import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "@playwright/test";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer, type ViteDevServer } from "vite";
import superjson from "superjson";
import { getCourseByKey } from "../../../shared/courseRegistry";
import { IDENTITY_CHANGE_EVENT_KEY, publishIdentityChange } from "../../../shared/identityChange";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Client assets only. Use main.tsx, App's registered routes/providers and the
// actual query cache, hooks, gates and shells. The RPC peer is an HTTP fixture;
// there is no app API server or database. Run against the isolated active candidate.
let vite: ViteDevServer, browser: Browser, origin: string, html: string, cacheDir: string;
beforeAll(async () => {
  cacheDir = await mkdtemp(join(tmpdir(), "qc-study-client-"));
  vite = await createServer({ configFile: false, root: join(process.cwd(), "client"),
    resolve: { alias: { "@": join(process.cwd(), "client/src"), "@shared": join(process.cwd(), "shared") } },
    define: { "import.meta.env.VITE_OAUTH_PORTAL_URL": JSON.stringify("https://auth.example.test"), "import.meta.env.VITE_APP_ID": JSON.stringify("fixture-qc") },
    plugins: [react(), tailwindcss()], envFile: false, cacheDir, clearScreen: false,
    server: { host: "127.0.0.1", port: 0, open: false, hmr: false } });
  await vite.listen();
  const addr = vite.httpServer!.address();
  if (!addr || typeof addr === "string") throw new Error("Missing client asset port");
  origin = `http://127.0.0.1:${addr.port}`;
  html = await vite.transformIndexHtml("/", '<!doctype html><html><head><meta charset="utf-8"></head><body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>');
  browser = await chromium.launch({ executablePath: existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined, headless: true, args: ["--no-sandbox"] });
}, 120000);
afterAll(async () => { await browser?.close(); await vite?.close(); if (cacheDir) await rm(cacheDir, { recursive: true, force: true }); });

const opa = getCourseByKey("qc-opa")!, ord = getCourseByKey("qc-ord")!;
const owner = (tag: string) => tag.repeat(64);
const token = (tag: string) => `fixture-pass-${tag}`;
const storageKey = "echelon_access_token";
const draft = (course: string, suffix: string) => `echelon.mock.v1:${course}:${suffix}`;
const aDraft = draft("qc-opa", owner("a")), foreign = draft("qc-opa", "guest"), other = draft("qc-ord", owner("a"));
const controls = [draft("oit", "guest"), draft("qc-opa-extra", "guest"), "echelon.mock.v1:qc-ord", "theme"];
function deferred() {
  let release!: () => void;
  const promise = new Promise<void>(resolve => { release = resolve; });
  return { promise, release };
}
class Rpc {
  constructor(private readonly firstPaidPageSize?: number) {}
  denied = false;
  pageLocked = false;
  calls: { path: string; input: any; tag: string }[] = [];
  waits = new Map<string, ReturnType<typeof deferred>>();
  hold(path: string, tag: string) {
    const key = `${path}/${tag}`, wait = deferred();
    this.waits.set(key, wait);
    const already = this.calls.length;
    return {
      reached: () => expect.poll(() => this.calls.slice(already).some(c => c.path === path && c.tag === tag), { timeout: 25000 }).toBe(true),
      release: () => { this.waits.delete(key); wait.release(); },
    };
  }
  async read(path: string, input: any, cookie: string, mutation: boolean) {
    const tag: string = /\bfixture_qc=([cd])\b/.exec(cookie)?.[1] ?? /^fixture-pass-([abc])$/.exec(input?.accessToken ?? "")?.[1] ?? "preview";
    this.calls.push({ path, input, tag });
    const paid = tag !== "preview" && !this.denied;
    const locked = !paid || this.pageLocked;
    const label = locked ? "preview" : tag;
    const rows = (kind: string) => Array.from({ length: 15 }, (_, n) => ({
      id: ("abcd".indexOf(label) + 2) * 100 + n + 1, module: "Sécurité", difficulty: "medium", isCalc: false,
      question: `${kind} TEST-${label} numéro ${n + 1}`, options: ["Alpha", "Bravo", "Charlie", "Delta"], correctIndex: 0,
      explanation: `Explication TEST-${label}.`,
    }));
    // Snapshot the answer at issuance, not when a deliberately late reply is released.
    const result = (() => {
      switch (path) {
        case "auth.me": case "dashboardAuth.me": return null;
        case "stripe.checkAccess": return { hasAccess: paid, recoveryOwner: paid ? owner(tag) : null };
        case "quiz.getBankMeta": return { modules: ["Sécurité"], totalQuestions: 250, moduleTargets: null, formulaLinks: null };
        case "quiz.getModuleOverviews": return null;
        case "quiz.getMissedQuestions": return { questions: [], questionIds: [], total: 0 };
        case "quiz.getRandomQuestions": {
          const first = !locked && this.firstPaidPageSize !== undefined && !input.excludeIds?.length;
          // The paid drain regression selects a topic with exactly one eligible row.
          const questions = rows("Pratique").filter((q, i) =>
            (input.topic !== "fixture-single" || i === 0) && !input.excludeIds?.includes(q.id));
          return { questions: first ? questions.slice(0, this.firstPaidPageSize) : questions, locked, total: 250, hasMore: first };
        }
        case "quiz.getQuestions": return { questions: rows("Carte"), locked, total: 250 };
        case "exam.startMock": return { sessionId: "fixture-exam-id", token: "fixture-exam-ticket", examType: input.courseKey, preview: false,
          duration: 10800, deadline: Date.now() + 10800000, questions: [{ id: 1, module: "Sécurité", question: "Simulation TEST privée", options: ["Alpha", "Bravo", "Charlie", "Delta"] }] };
        default: return mutation ? { success: true } : [];
      }
    })();
    const wait = this.waits.get(`${path}/${tag}`);
    if (wait) await wait.promise;
    return { result: { data: superjson.serialize(result) } };
  }
}
async function fixture(path: string, initial: string | null, run: (page: Page, rpc: Rpc) => Promise<void>, firstPaidPageSize?: number) {
  const rpc = new Rpc(firstPaidPageSize), page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
  const errors: string[] = [];
  page.setDefaultTimeout(25000);
  page.on("pageerror", e => { errors.push(e.message); console.error("QC fixture page error:", e.message); });
  await page.route("**/*", async route => {
    const req = route.request(), u = new URL(req.url());
    if (u.origin !== origin) return route.abort();
    if (u.pathname.startsWith("/api/trpc/")) {
      const paths = decodeURIComponent(u.pathname.slice("/api/trpc/".length)).split(",");
      const batched = u.searchParams.get("batch") === "1";
      const raw = JSON.parse(u.searchParams.get("input") || req.postData() || "null");
      const cookie = await req.headerValue("cookie") ?? "";
      const responses = await Promise.all(paths.map((p, i) => {
        const env = batched ? raw?.[i] : raw;
        return rpc.read(p, env ? superjson.deserialize(env) : undefined, cookie, req.method() === "POST");
      }));
      return route.fulfill({ json: batched ? responses : responses[0] });
    }
    if (req.method() !== "GET" || u.pathname.startsWith("/api/")) return route.abort();
    if (req.isNavigationRequest()) return route.fulfill({ contentType: "text/html", body: u.pathname === "/__blank" ? "<!doctype html>" : html });
    return route.continue(); // local client assets only
  });
  try {
    await page.goto(origin + "/__blank");
    await setToken(page, initial);
    await page.goto(origin + path, { waitUntil: "domcontentloaded" });
    await run(page, rpc);
    expect(errors).toEqual([]);
  } finally {
    for (const wait of rpc.waits.values()) wait.release();
    await page.close();
  }
}
const setToken = (page: Page, tag: string | null) => page.evaluate(([k, v]) => {
  if (v === null) localStorage.removeItem(k!); else localStorage.setItem(k!, v);
}, [storageKey, tag === null ? null : token(tag)]);
const hint = (page: Page) => page.evaluate(publishIdentityChange, IDENTITY_CHANGE_EVENT_KEY);
const nav = (page: Page, path: string) => page.evaluate(p => { history.pushState(null, "", p); dispatchEvent(new PopStateEvent("popstate")); }, path);
const keys = (page: Page) => page.evaluate(() => Object.keys(sessionStorage));
const seed = (page: Page, names: string[]) => page.evaluate(ns => { for (const n of ns) sessionStorage.setItem(n, "sentinel"); }, names);
const screen = (page: Page, text: string) => page.getByText(text, { exact: false }).first();
// QuizGate's tryAnotherFree button includes the number of questions answered.
const previewRestart = (page: Page) => page.getByRole("button", { name: /\b15\b/ });
const mockStem = "Simulation TEST privée";
async function startMock(page: Page) {
  await page.locator(".mes-start-button").click();
  await screen(page, mockStem).waitFor();
  await expect.poll(() => keys(page)).toContain(aDraft);
}
// A message must never sit on the button the learner needs next.
async function messageClearsNext(page: Page) {
  const boxes = await Promise.all([page.locator("[data-sonner-toast]").first(),
    page.getByRole("button", { name: /Next Question|Question suivante/ })].map(async item => { await item.waitFor(); return item.boundingBox(); }));
  const [message, button] = boxes.map(box => box!);
  expect(message.y + message.height <= button.y || message.y >= button.y + button.height).toBe(true);
}
async function answer(page: Page, next: boolean) {
  const q = page.locator('[data-testid="practice-question"]');
  await q.waitFor();
  await page.locator(".qs-option").first().click();
  await page.getByRole("button", { name: "Confirmer la réponse", exact: true }).click();
  if (next) await advance(page);
}
async function advance(page: Page) {
  const id = await page.locator('[data-testid="practice-question"]').getAttribute("data-question-id");
  await page.getByRole("button", { name: /Next Question|Question suivante/ }).click();
  await page.waitForFunction(old => { const q = document.querySelector('[data-testid="practice-question"]'); return q && q.getAttribute('data-question-id') !== old; }, id);
}

describe("credential boundaries on the registered Quebec workspaces", { timeout: 120000 }, () => {
  it("retires the paid practice working set, waits for denial, and starts a fresh capped preview", async () => {
    await fixture(opa.quizPath, "a", async (page, rpc) => {
      await screen(page, "Pratique TEST-a").waitFor();
      await answer(page, true);
      await answer(page, false);
      const check = rpc.hold("stripe.checkAccess", "preview");
      await setToken(page, null); // raw, same document; no storage event or remount in the test
      await check.reached();
      await page.locator('[data-testid="practice-question"]').waitFor({ state: "detached" });
      expect(await page.locator("body").textContent()).not.toContain("TEST-a");
      check.release();
      for (let i = 1; i <= 15; ++i) {
        await screen(page, "Pratique TEST-preview").waitFor();
        await answer(page, i < 15);
      }
      await screen(page, "250 questions de pratique avec explications").waitFor();
      const pages = rpc.calls.filter(c => c.path === "quiz.getRandomQuestions");
      expect(pages.some(c => c.input.accessToken === token("a"))).toBe(true);
      expect(pages.some(c => c.input.accessToken === undefined)).toBe(true);
    });
  });
  it("ignores a late paid practice page after replacement; a locked delivery relocks an approved session", async () => {
    await fixture(ord.quizPath, null, async (page, rpc) => {
      await screen(page, "Pratique TEST-preview").waitFor();
      const old = rpc.hold("quiz.getRandomQuestions", "a");
      await setToken(page, "a"); await old.reached();
      rpc.pageLocked = true;
      await setToken(page, "b");
      await expect.poll(() => rpc.calls.some(c => c.path === "quiz.getRandomQuestions" && c.input.accessToken === token("b"))).toBe(true);
      await screen(page, "Pratique TEST-preview").waitFor();
      old.release();
      for (let i = 1; i <= 15; ++i) {
        expect(await page.locator('[data-testid="practice-question"]').textContent()).toContain("TEST-preview");
        if (i === 13) { await answer(page, false); await messageClearsNext(page); await advance(page); }
        else await answer(page, i < 15);
      }
      await screen(page, "250 questions de pratique avec explications").waitFor();
    });
  });
  it("hides practice during a focus check and resumes the same presentation, not the retired queue", async () => {
    await fixture(opa.quizPath, "a", async (page, rpc) => {
      await screen(page, "Pratique TEST-a").waitFor();
      const q = page.getByTestId("practice-question"), id = () => q.getAttribute("data-question-id");
      const progress = page.getByRole("progressbar", { name: /Session progress|Progression de la séance/ });
      const reads = () => rpc.calls.filter(c => c.path === "quiz.getRandomQuestions");
      const starts = () => rpc.calls.filter(c => c.path === "funnelAnalytics.track" && c.input.event === "quiz_started").length;
      const first = await id();
      const late = rpc.hold("quiz.getRandomQuestions", "a");
      rpc.pageLocked = true; // The second take from 11 rows triggers the held fill.
      await answer(page, true); await late.reached();
      rpc.pageLocked = false; // Only that in-flight generation has a locked reply.
      const second = await id();
      await answer(page, true);
      const third = await id();
      await page.locator(".qs-option").nth(1).click();
      await page.getByRole("button", { name: /Back to previous answer|Revenir à la réponse précédente/ }).click();
      expect(await id()).toBe(second);
      const picked = page.locator('.qs-option[aria-pressed="true"]');
      const selection = await picked.textContent();
      expect(await progress.getAttribute("aria-valuenow")).toBe("2");
      await expect.poll(starts).toBe(1);

      const count = reads().length, check = rpc.hold("stripe.checkAccess", "a");
      await page.evaluate(() => window.dispatchEvent(new Event("focus")));
      await check.reached(); await q.waitFor({ state: "detached" });
      expect(await page.locator("body").textContent()).not.toContain("TEST-a");
      expect(reads()).toHaveLength(count);
      check.release(); await q.waitFor();
      expect(await id()).toBe(second);
      expect(await picked.textContent()).toBe(selection);
      expect(await picked.isDisabled()).toBe(true);
      expect(await progress.getAttribute("aria-valuenow")).toBe("2");

      const reply = page.waitForResponse(r => r.url().includes("quiz.getRandomQuestions"));
      late.release(); await (await reply).finished();
      await page.getByRole("button", { name: /Next Question|Question suivante/ }).click();
      expect(await id()).toBe(third);
      expect(await page.locator(".qs-option").nth(1).getAttribute("aria-pressed")).toBe("true");
      expect(reads()).toHaveLength(count); // Forward navigation needed no page.
      await answer(page, true);
      expect(await q.textContent()).toContain("Pratique TEST-a");
      expect(reads()).toHaveLength(count + 1);
      expect(new Set(reads()[count].input.excludeIds)).toEqual(new Set([first, second, third].map(Number)));
      expect(starts()).toBe(1);
    }, 11);
  });
  it("retires paid history and filters on a later locked prefetch with the same token", async () => {
    await fixture(`${ord.quizPath}?module=S%C3%A9curit%C3%A9`, "a", async (page, rpc) => {
      await screen(page, "Pratique TEST-a").waitFor();
      const q = page.getByTestId("practice-question"), paidId = Number(await q.getAttribute("data-question-id"));
      const back = page.getByRole("button", { name: /Back to previous answer|Revenir à la réponse précédente/ });
      const progress = page.getByRole("progressbar", { name: /Session progress|Progression de la séance/ });
      const reads = () => rpc.calls.filter(c => c.path === "quiz.getRandomQuestions");
      const locked = rpc.hold("quiz.getRandomQuestions", "a");
      rpc.pageLocked = true;
      for (let i = 0; i < 5; ++i) await answer(page, true);
      await locked.reached(); // Six takes from the 15-row paid page leave nine buffered.
      expect(await q.textContent()).toContain("Pratique TEST-a");
      expect(await progress.getAttribute("aria-valuenow")).toBe("5");
      expect(await back.count()).toBe(1);
      const count = reads().length;
      expect(reads()[count - 1].input.module).toBe("Sécurité");
      expect(reads()[count - 1].input.excludeIds).toContain(paidId);
      locked.release(); await screen(page, "Pratique TEST-preview").waitFor();
      expect(reads()[count]?.input).toMatchObject({ accessToken: token("a"), excludeIds: [], calcOnly: false, reviewMode: "standard", limit: 15 });
      expect(reads()[count].input.module).toBeUndefined();
      expect(await page.locator("body").textContent()).not.toContain("TEST-a");
      expect(await back.count()).toBe(0);
      const fresh = new Set<string | null>();
      const answerPreview = async (i: number) => {
        expect(await q.textContent()).toContain("Pratique TEST-preview");
        expect(await progress.getAttribute("aria-valuenow")).toBe(String(i));
        fresh.add(await q.getAttribute("data-question-id"));
        await answer(page, i < 14);
      };
      await answerPreview(0);
      const second = await q.getAttribute("data-question-id");
      await answerPreview(1);
      const third = await q.getAttribute("data-question-id");
      const starts = () => rpc.calls.filter(c => c.path === "funnelAnalytics.track" && c.input.event === "quiz_started").length;
      await expect.poll(starts).toBe(2); // One paid start, one forced-preview start.

      const beforeFocus = reads().length, check = rpc.hold("stripe.checkAccess", "a");
      await page.evaluate(() => window.dispatchEvent(new Event("focus")));
      await check.reached(); await q.waitFor({ state: "detached" });
      expect(await page.locator("body").textContent()).not.toContain("Pratique TEST-");
      expect(reads()).toHaveLength(beforeFocus);
      check.release(); await q.waitFor(); // Same approved owner; delivery is still locked.
      expect(await q.getAttribute("data-question-id")).toBe(third);
      expect(await progress.getAttribute("aria-valuenow")).toBe("2");
      await back.click();
      expect(await q.getAttribute("data-question-id")).toBe(second);
      await page.getByRole("button", { name: /Next Question|Question suivante/ }).click();
      expect(await q.getAttribute("data-question-id")).toBe(third);
      await answerPreview(2);
      expect(new Set(reads()[beforeFocus].input.excludeIds)).toEqual(new Set([...fresh].map(Number)));
      for (let i = 3; i < 15; ++i) await answerPreview(i);
      expect(starts()).toBe(2);
      expect(fresh.size).toBe(15);
      await screen(page, "250 questions de pratique avec explications").waitFor();
      expect(await q.count()).toBe(0);

      // An unlocked reply to the preview read permits a new paid session. Neither
      // that reply nor the retired paid buffer is the new session's first page.
      const recoveryAt = reads().length, unlock = rpc.hold("quiz.getRandomQuestions", "a");
      rpc.pageLocked = false;
      await previewRestart(page).click(); await unlock.reached();
      unlock.release();
      const paidRead = rpc.hold("quiz.getRandomQuestions", "a");
      await paidRead.reached();
      expect(reads().slice(recoveryAt).map(c => [c.input.module, c.input.excludeIds])).toEqual([
        [undefined, []], ["Sécurité", []],
      ]);
      expect(await screen(page, "Pratique TEST-a").count()).toBe(0);
      paidRead.release(); await screen(page, "Pratique TEST-a").waitFor();
      expect(await progress.getAttribute("aria-valuenow")).toBe("0");
      expect(await back.count()).toBe(0);
      expect(reads().every(c => c.input.accessToken === token("a"))).toBe(true);
    }, 15);
  });
  it.each(["preview", "paid topic"])("restarts a drained %s after unchanged focus verification", async kind => {
    const paid = kind === "paid topic", tag = paid ? "a" : "preview";
    await fixture(paid ? `${opa.quizPath}?topic=fixture-single` : opa.quizPath, paid ? "a" : null, async (page, rpc) => {
      const stem = `Pratique TEST-${tag}`, size = paid ? 1 : 15;
      const reads = () => rpc.calls.filter(c => c.path === "quiz.getRandomQuestions");
      await screen(page, stem).waitFor();
      for (let i = 0; i < size; ++i) await answer(page, i + 1 < size);
      if (paid) await page.getByRole("button", { name: /Next Question|Question suivante/ }).click();
      else await screen(page, "250 questions de pratique avec explications").waitFor();
      const restart = paid
        ? page.locator("main").getByRole("button", { name: /restart|start over|(?:start|reset).*session|new session|recommenc|réinitialis|nouvelle (?:session|séance)/i })
        : previewRestart(page);
      await restart.waitFor();
      const count = reads().length, check = rpc.hold("stripe.checkAccess", tag);
      await page.evaluate(() => window.dispatchEvent(new Event("focus")));
      await check.reached(); await restart.waitFor({ state: "detached" });
      check.release(); await restart.waitFor();
      expect(reads()).toHaveLength(count);

      const refill = rpc.hold("quiz.getRandomQuestions", tag);
      await restart.click(); await refill.reached();
      expect(reads()[count].input.excludeIds).toEqual([]);
      if (paid) expect(reads()[count].input.topic).toBe("fixture-single");
      refill.release(); await page.getByTestId("practice-question").filter({ hasText: stem }).waitFor();
      expect(await page.getByRole("progressbar", { name: /Session progress|Progression de la séance/ }).getAttribute("aria-valuenow")).toBe("0");
    });
  });
  it("opens the full reader only after verification, including same-tab restore and cookie-only owner changes", async () => {
    await fixture(ord.flashcardPath!, null, async (page, rpc) => {
      await page.getByRole("heading", { name: /Débloquer/ }).waitFor();
      expect(rpc.calls.filter(c => c.path === "quiz.getQuestions")).toHaveLength(0);
      const proof = rpc.hold("stripe.checkAccess", "a");
      await setToken(page, "a"); await proof.reached();
      expect(rpc.calls.filter(c => c.path === "quiz.getQuestions")).toHaveLength(0);
      proof.release();
      await screen(page, "Carte TEST-a").waitFor();
      const old = rpc.hold("quiz.getQuestions", "b");
      await setToken(page, "b"); await old.reached();
      expect(await page.locator("body").textContent()).not.toContain("Carte TEST-a");
      await setToken(page, null);
      await page.getByRole("heading", { name: /Débloquer/ }).waitFor();
      old.release();
      const cookie = async (value: string) => {
        await page.context().addCookies([{ name: "fixture_qc", value, url: origin, httpOnly: true }]);
        await hint(page);
      };
      await cookie("c");
      await screen(page, "Carte TEST-c").waitFor();
      // Same RPC input for both cookie buyers. Leave a C read in flight as well
      // as having already rendered C once, then verify D before C can return.
      const c = rpc.hold("quiz.getQuestions", "c");
      await page.evaluate(() => window.dispatchEvent(new Event("focus"))); await c.reached();
      const d = rpc.hold("quiz.getQuestions", "d");
      await cookie("d"); await d.reached();
      expect(await page.locator("body").textContent()).not.toMatch(/Carte TEST-[abc]/);
      d.release(); await screen(page, "Carte TEST-d").waitFor();
      c.release();
      await page.context().clearCookies(); // The final reader is token-only.
      await setToken(page, "a"); await screen(page, "Carte TEST-a").waitFor();
      expect(await page.locator("body").textContent()).not.toMatch(/Carte TEST-[bcd]/);
      const reads = rpc.calls.filter(x => x.path === "quiz.getQuestions");
      expect(reads.length).toBeGreaterThan(0);
      expect(reads.every(x => x.input.bankKey === ord.courseKey && x.input.previewSurface === "flashcards")).toBe(true);
      for (const path of ["quiz.getBankMeta", "quiz.getModuleOverviews"]) {
        const lookups = rpc.calls.filter(c => c.path === path);
        expect(lookups.length).toBeGreaterThan(0);
        expect(lookups.every(c => c.input.bankKey === ord.questionBankKey)).toBe(true);
      }
      expect(reads.filter(x => x.tag === "c" || x.tag === "d").every(x => x.input.accessToken === undefined)).toBe(true);
    });
  });
  it("preserves pending recovery on refresh, retains only the approved key, and prunes a whole course on fresh denial", async () => {
    await fixture(opa.mockExamPath, "a", async (page, rpc) => {
      await startMock(page);
      await seed(page, [foreign, other, ...controls]);
      const refresh = rpc.hold("stripe.checkAccess", "a");
      await page.reload({ waitUntil: "domcontentloaded" }); await refresh.reached();
      expect(await keys(page)).toEqual(expect.arrayContaining([aDraft, foreign, other, ...controls]));
      expect(await screen(page, mockStem).count()).toBe(0);
      refresh.release(); await screen(page, mockStem).waitFor();
      expect(await keys(page)).not.toContain(foreign);
      expect(rpc.calls.filter(c => c.path === "exam.startMock")).toHaveLength(1);
      await seed(page, [foreign, draft("qc-opa", "example@example.test")]);
      rpc.denied = true; // expiry; unchanged credential, cold shell, no previousKey ref
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.getByRole("heading", { name: /Débloquer/ }).waitFor();
      await expect.poll(async () => (await keys(page)).filter(k => k.startsWith("echelon.mock.v1:qc-opa:"))).toEqual([]);
      expect(await keys(page)).toEqual(expect.arrayContaining([other, ...controls]));
      expect(await screen(page, mockStem).count()).toBe(0);
    });
  });
  it.each(["remove", "replace", "sign-in", "replace at reload"])("purges both exact draft namespaces away from the mock: %s", async change => {
    await fixture(opa.mockExamPath, "a", async (page) => {
      await startMock(page);
      await nav(page, "/quebec/pratique/inconnu");
      await page.getByRole("heading", { name: "Ce cours n'est pas offert" }).waitFor();
      await seed(page, [other, foreign, ...controls]);
      expect(await keys(page)).toContain(aDraft);
      if (change === "sign-in") await hint(page);
      else if (change === "replace at reload") {
        await page.evaluate(([k, v]) => { localStorage.setItem(k, v); location.reload(); }, [storageKey, token("b")]);
        await page.getByRole("heading", { name: "Ce cours n'est pas offert" }).waitFor();
      } else await setToken(page, change === "remove" ? null : "b");
      await expect.poll(async () => (await keys(page)).filter(k => /^echelon\.mock\.v1:qc-(opa|ord):/.test(k))).toEqual([]);
      expect(await keys(page)).toEqual(expect.arrayContaining(controls));
      await setToken(page, "a"); await nav(page, opa.mockExamPath);
      await page.locator(".mes-start-button").waitFor();
      expect(await screen(page, mockStem).count()).toBe(0);
    });
  });
});
