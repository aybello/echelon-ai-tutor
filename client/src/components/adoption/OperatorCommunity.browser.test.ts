import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let browser: Browser;
let script: string;
const url = "https://echelon.example.test/community";
const tokenA = "a".repeat(43);
const tokenB = "B_" + "b".repeat(41);
const pending = "echelon.community.join";
type Change = { action: string; token?: string };

beforeAll(async () => {
  const result = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic",
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    loader: { ".css": "empty" },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import { createRoot } from "react-dom/client";
      import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
      import { httpLink } from "@trpc/client";
      import { SiteLanguageProvider } from "@/lib/siteLanguage";
      import { trpc } from "@/lib/trpc";
      import OperatorCommunity from "@/pages/OperatorCommunity";
      const queryClient = new QueryClient();
      const client = trpc.createClient({ links: [httpLink({ url: "/api/trpc" })] });
      createRoot(document.getElementById("root")).render(
        <trpc.Provider client={client} queryClient={queryClient}>
          <QueryClientProvider client={queryClient}>
            <SiteLanguageProvider initial={window.fixtureLanguage || "en"}>
              <OperatorCommunity />
            </SiteLanguageProvider>
          </QueryClientProvider>
        </trpc.Provider>
      );` },
    plugins: [{ name: "community-fixture", setup(builder) {
      // Keep the actual page, session boundary, language/router, and StudyCrew.
      // Unrelated panels must not fetch data or load visual assets in this fixture.
      builder.onResolve({ filter: /^@\/components\/(SiteNav|TeamsWaterworks|adoption\/(ReferralCard|ManagerDraft|EmployerProfile))$/ }, args => ({ path: args.path, namespace: "fixture" }));
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({ loader: "js", contents: `
        export default function Empty() { return null; }
        export const ReferralCard = Empty, ManagerDraft = Empty, EmployerProfile = Empty;` }));
    } }],
  });
  script = result.outputFiles[0].text;
  browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
}, 30000);
afterAll(async () => { await browser?.close(); });

async function open(hash = "", options: { language?: "en" | "fr"; signedIn?: boolean; revoked?: boolean; stored?: string } = {}) {
  const page = await browser.newPage({ serviceWorkers: "block" });
  page.setDefaultTimeout(2500);
  const calls: Change[] = [];
  const unexpected: string[] = [];
  let signedIn = options.signedIn !== false;
  let joined = false;
  page.on("pageerror", error => unexpected.push(error.message));
  await page.route("**/*", async route => {
    const req = route.request();
    const target = new URL(req.url());
    if (req.isNavigationRequest() && ["/community", "/account"].includes(target.pathname)) {
      return route.fulfill({ contentType: "text/html", body: '<!doctype html><div id="root"></div>' });
    }
    if (target.pathname === "/api/trpc/access.auditMyEntitlements" && req.method() === "GET") {
      return route.fulfill({ json: { result: { data: { email: signedIn ? "operator@example.test" : null } } } });
    }
    if (target.pathname === "/api/trpc/studyCrew.status" && req.method() === "GET") {
      return route.fulfill({ json: { result: { data: joined ? {
        crewId: 23, owner: false, members: 2, streak: 0, progress: 0, earned: false,
        done: false, resetAt: Date.now() + 86400000, inviteExpiresAt: null,
      } : null } } });
    }
    if (target.pathname === "/api/trpc/studyCrew.change" && req.method() === "POST") {
      const input = req.postDataJSON() as Change;
      calls.push(input);
      if (options.revoked && input.token === tokenA) {
        return route.fulfill({ status: 404, json: { error: {
          message: "Synthetic revoked invitation", code: -32004,
          data: { code: "NOT_FOUND", httpStatus: 404, path: "studyCrew.change" },
        } } });
      }
      joined = input.action === "join";
      return route.fulfill({ json: { result: { data: {} } } });
    }
    unexpected.push(req.method() + " " + req.url());
    await route.abort("blockedbyclient");
  });
  await page.goto(url + hash);
  if (options.stored) await page.evaluate(({ key, value }) => sessionStorage.setItem(key, value), { key: pending, value: options.stored });
  const mount = () => page.addScriptTag({ content: "window.fixtureLanguage=" + JSON.stringify(options.language || "en") + ";" + script });
  await mount();
  await page.locator("#crew h2").waitFor();
  return { page, calls, unexpected, mount, signIn: () => { signedIn = true; } };
}

const join = (page: Page) => page.getByRole("button", { name: /^(Join this crew|Rejoindre ce groupe)$/ });
const start = (page: Page) => page.getByRole("button", { name: /^(Start a private crew|Créer un groupe privé)$/ });
const navigate = (page: Page, href: string, method: "hash" | "push" | "replace") => page.evaluate(({ href, method }) => {
  if (method === "hash") location.hash = new URL(href).hash;
  else if (method === "push") history.pushState(null, "", href);
  else history.replaceState(history.state, "", href);
}, { href, method });

// Every request is fulfilled above or blocked; no app server, database, or service is used.
describe("OperatorCommunity same-tab invitation changes", () => {
  for (const method of ["hash", "push", "replace"] as const) {
    it("submits replacement B, never stale A, after " + method + " navigation", async () => {
      const { page, calls, unexpected } = await open("#crew=" + tokenA);
      try {
        await join(page).waitFor();
        await navigate(page, url + "#crew=" + tokenB, method);
        expect(calls).toEqual([]);
        await join(page).click();
        await page.getByRole("progressbar").waitFor({ state: "attached" });
        expect(calls).toEqual([{ action: "join", token: tokenB }]);
        expect(page.url()).toBe(url);
        expect(unexpected).toEqual([]);
      } finally { await page.close(); }
    });
  }

  for (const language of ["en", "fr"] as const) {
    it("shows an explicit join when a fragment is added to the plain page in " + language, async () => {
      const { page, calls, unexpected } = await open("", { language });
      try {
        await start(page).waitFor();
        await navigate(page, url + "#crew=" + tokenB, "hash");
        await join(page).waitFor();
        expect(calls).toEqual([]);
        await join(page).click();
        await page.getByRole("progressbar").waitFor({ state: "attached" });
        expect(calls).toEqual([{ action: "join", token: tokenB }]);
        expect(unexpected).toEqual([]);
      } finally { await page.close(); }
    });
  }

  for (const revoked of [false, true]) {
    it((revoked ? "revoked" : "declined") + " A does not prevent joining replacement B", async () => {
      const { page, calls, unexpected } = await open("#crew=" + tokenA, { revoked });
      try {
        await join(page).waitFor();
        if (revoked) {
          await join(page).click();
          await page.getByRole("alert").filter({ hasText: "invalid, expired or revoked" }).waitFor();
          expect(calls).toEqual([{ action: "join", token: tokenA }]);
        } else {
          await page.getByRole("button", { name: "Decline", exact: true }).click();
          await start(page).waitFor();
          expect(calls).toEqual([]);
        }
        await navigate(page, url + "#crew=" + tokenB, "push");
        await join(page).waitFor();
        expect(calls).toHaveLength(revoked ? 1 : 0);
        await join(page).click();
        await page.getByRole("progressbar").waitFor({ state: "attached" });
        expect(calls.at(-1)).toEqual({ action: "join", token: tokenB });
        expect(unexpected).toEqual([]);
      } finally { await page.close(); }
    });
  }

  it("clears invitations for invalid fragments and restores the current one on history traversal", async () => {
    const { page, calls, unexpected } = await open("#crew=" + tokenA);
    try {
      await join(page).waitFor();
      for (const hash of ["#crew=short", "#crew=" + "x".repeat(44), "#crew=" + tokenB + "&extra=1", "#crew=%61" + "a".repeat(42), "#share", ""]) {
        await navigate(page, url + hash, "push");
        await start(page).waitFor();
        expect(await join(page).count()).toBe(0);
        expect(calls).toEqual([]);
      }
      await navigate(page, url + "#crew=" + tokenB, "push");
      await join(page).waitFor();
      await page.goBack();
      await start(page).waitFor();
      await page.goForward();
      await join(page).waitFor();
      await join(page).click();
      await page.getByRole("progressbar").waitFor({ state: "attached" });
      expect(calls).toEqual([{ action: "join", token: tokenB }]);
      expect(unexpected).toEqual([]);
    } finally { await page.close(); }
  });

  it("keeps a 15-minute same-tab sign-in handoff out of the query string", async () => {
    const { page, calls, unexpected, mount, signIn } = await open("#crew=" + tokenA, { signedIn: false, language: "fr" });
    try {
      await page.getByRole("heading", { name: "Rejoindre un groupe privé", exact: true }).waitFor();
      await navigate(page, url + "#crew=" + tokenB, "replace");
      const signInLink = page.getByRole("link", { name: "Se connecter pour continuer" });
      expect(await signInLink.getAttribute("href")).toBe("/account?next=%2Fcommunity");
      await signInLink.click();
      await page.waitForURL("**/account?next=%2Fcommunity");
      const saved = await page.evaluate(key => sessionStorage.getItem(key), pending);
      expect(saved).toMatch(new RegExp("^\\d+\\." + tokenB + "$"));
      expect(calls).toEqual([]);
      signIn();
      await page.goto(url);
      await mount();
      await join(page).waitFor();
      expect(await page.evaluate(key => sessionStorage.getItem(key), pending)).toBeNull();
      expect(calls).toEqual([]);
      await join(page).click();
      await page.getByRole("progressbar").waitFor({ state: "attached" });
      expect(calls).toEqual([{ action: "join", token: tokenB }]);
      expect(page.url()).toBe(url);
      expect(unexpected).toEqual([]);
    } finally { await page.close(); }
  });

  for (const [name, age, hash] of [
    ["expired", 15 * 60_000, ""], ["future", -60_000, ""],
    ["malformed", 0, ""], ["invalid fragment overriding pending", 0, "#crew=short"],
  ] as const) {
    it("ignores " + name + " pending handoffs", async () => {
      const stored = name === "malformed" ? "not-a-timestamp." + tokenA : (Date.now() - age) + "." + tokenA;
      const { page, calls, unexpected } = await open(hash, { stored });
      try {
        await start(page).waitFor();
        expect(await join(page).count()).toBe(0);
        expect(calls).toEqual([]);
        expect(await page.evaluate(key => sessionStorage.getItem(key), pending)).toBeNull();
        expect(unexpected).toEqual([]);
      } finally { await page.close(); }
    });
  }
});
