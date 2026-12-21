import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let browser: Browser;
let script: string;
let css: string;
const token = "a".repeat(43);
const url = "https://echelon.example.test/community";

beforeAll(async () => {
  const result = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic",
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import { createRoot } from "react-dom/client";
      import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
      import { httpLink } from "@trpc/client";
      import { SiteLanguageProvider } from "@/lib/siteLanguage";
      import { trpc } from "@/lib/trpc";
      import { StudyCrew } from "@/components/adoption/StudyCrew";
      const queryClient = new QueryClient();
      const client = trpc.createClient({ links: [httpLink({ url: "/api/trpc" })] });
      const token = new URLSearchParams(location.hash.slice(1)).get("crew") || undefined;
      createRoot(document.getElementById("root")).render(
        <trpc.Provider client={client} queryClient={queryClient}>
          <QueryClientProvider client={queryClient}>
            <SiteLanguageProvider initial={token ? "en" : "fr"}>
              <StudyCrew invite={token} />
            </SiteLanguageProvider>
          </QueryClientProvider>
        </trpc.Provider>
      );` },
  });
  script = result.outputFiles[0].text;
  const require = createRequire(import.meta.url);
  const { compile } = createRequire(require.resolve("@tailwindcss/vite"))("@tailwindcss/node");
  const source = (await Promise.all(["StudyCrew", "ShareLink"].map(name =>
    readFile("client/src/components/adoption/" + name + ".tsx", "utf8")))).join("\n");
  const sheet = await compile('@import "tailwindcss";', { base: process.cwd(), onDependency() {} });
  css = sheet.build([...new Set(source.match(/[A-Za-z0-9_\-:[\]().,%/#]+/g) ?? [])]);
  browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
}, 30000);

afterAll(async () => { await browser?.close(); });

describe("Study crew invitation controls", () => {
  for (const owner of [true, false]) {
    it(owner ? "keeps private QR codes local and revocable at phone width" : "requires explicit acceptance and clears the invite after joining", async () => {
      const page = await browser.newPage({ viewport: { width: owner ? 340 : 900, height: 900 }, serviceWorkers: "block" });
      page.setDefaultTimeout(5000);
      const calls: unknown[] = [];
      const unexpected: string[] = [];
      page.on("pageerror", error => unexpected.push(error.message));
      let joined = false;
      let expires: number | null = null;
      try {
        await page.route("**/*", async route => {
          const req = route.request();
          const path = new URL(req.url()).pathname;
          if (req.isNavigationRequest() && path === "/community") {
            return route.fulfill({ contentType: "text/html", body: '<!doctype html><meta name="viewport" content="width=device-width"><div id="root"></div>' });
          }
          if (path === "/api/trpc/studyCrew.status") {
            const data = joined ? { crewId: 23, owner, members: 2, streak: 4, progress: 1, earned: false, done: false,
              resetAt: Date.now() + 86400000, inviteExpiresAt: expires } : null;
            return route.fulfill({ json: { result: { data } } });
          }
          if (path === "/api/trpc/studyCrew.change" && req.method() === "POST") {
            const input = req.postDataJSON();
            calls.push(input);
            joined = input.action !== "leave";
            expires = input.action === "issue" ? Date.now() + 604800000 : null;
            return route.fulfill({ json: { result: { data: expires ? { token, expiresAt: expires } : {} } } });
          }
          unexpected.push(path);
          await route.abort();
        });
        await page.goto(owner ? url : url + "#crew=" + token);
        await page.addStyleTag({ content: css });
        await page.addScriptTag({ content: script });
        const button = (name: string) => page.getByRole("button", { name, exact: true });
        const first = button(owner ? "Créer un groupe privé" : "Join this crew");
        await first.waitFor();
        expect(calls).toEqual([]);
        await first.click();
        await page.getByRole("progressbar").waitFor();
        expect(await page.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("1");
        if (owner) {
          await button("Créer un lien d’invitation").click();
          await button("Code QR").click();
          await page.locator("figure svg").waitFor();
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
          await button("Révoquer le lien").click();
          await page.locator("figure svg").waitFor({ state: "detached" });
          expect(calls).toEqual([{ action: "create" }, { action: "issue", crewId: 23 }, { action: "revoke", crewId: 23 }]);
        } else {
          expect(page.url()).toBe(url);
          expect(await button("Create invite link").count()).toBe(0);
          expect(await page.locator('a[href="/crew-challenge"]').count()).toBe(1);
          await button("Leave crew").click();
          await button("Stay").click();
          expect(calls).toEqual([{ action: "join", token }]);
          await button("Leave crew").click();
          await button("Confirm leaving").click();
          await button("Start a private crew").waitFor();
          expect(calls.at(-1)).toEqual({ action: "leave", crewId: 23 });
        }
        expect(unexpected).toEqual([]);
      } finally { await page.close(); }
    }, 20000);
  }
});
