import { existsSync } from "node:fs";
import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, expect, it } from "vitest";

// Mount the real page, observer and tRPC transport. Only synthetic candidate
// reads are served, and there is no network fallback or assessment write.
let browser: Browser;
let html: string;
const assignmentId = "11111111-1111-4111-8111-111111111111";
const url = "https://assessment.example.test/recruitment/" + assignmentId;
beforeAll(async () => {
  const modules: Record<string, string> = {
    "@/components/SiteNav": 'export const ECHELON_LOGO_URL = "";',
    "@/components/FeedbackModal": "export default () => null;",
    "@/hooks/usePageMeta": "export const usePageMeta = () => {};",
    "@/lib/learnerActivityPreference": 'export const learnerActivityPreference = () => "off";',
  };
  const bundle = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", loader: { ".css": "empty" },
    define: { "process.env.NODE_ENV": '"production"' },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import {createRoot} from "react-dom/client";
      import {QueryClient, QueryClientProvider} from "@tanstack/react-query";
      import {trpc} from "@/lib/trpc";
      import {createAppTrpcLinks} from "@/lib/trpcLinks";
      import RecruitmentAssessment from "@/pages/RecruitmentAssessment";
      const client = trpc.createClient({links: createAppTrpcLinks()});
      const cache = new QueryClient();
      createRoot(document.getElementById("root")).render(
        <trpc.Provider client={client} queryClient={cache}>
          <QueryClientProvider client={cache}><RecruitmentAssessment/></QueryClientProvider>
        </trpc.Provider>);
    ` },
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    plugins: [{ name: "assessment-fixture", setup(builder) {
      builder.onResolve({ filter: /^@\// }, args => Object.hasOwn(modules, args.path)
        ? { path: args.path, namespace: "fixture" } : undefined);
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({ contents: modules[args.path] }));
    } }],
  });
  html = '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><div id="root"></div><script>' +
    bundle.outputFiles[0].text.replace(/<\/script/gi, "<\\/script") + "</script>";
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || process.env.UI_TEST_CHROMIUM_PATH ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
  browser = await chromium.launch({ executablePath, headless: true });
}, 30000);
afterAll(async () => { await browser?.close(); });

it.each([390, 1280])("restores the question after tab suspension at %ipx with one authorized read", async width => {
  const page = await browser.newPage({ viewport: { width, height: 844 }, serviceWorkers: "block" });
  page.setDefaultTimeout(6000);
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  const start = Date.now();
  const paths: string[] = [];
  try {
    await page.route("**/*", route => {
      const request = route.request();
      if (request.url() === url) return route.fulfill({ contentType: "text/html", body: html });
      const path = new URL(request.url()).pathname;
      paths.push(path);
      if (path !== "/api/trpc/recruitment.candidateGet") return route.abort();
      if (paths.length === 2 && width === 390) return route.abort();
      const json = {
        assignmentId, title: "Synthetic fixture", orgName: "Example", courseLabel: "Class 2 Water",
        modules: ["Treatment"], questionCount: 2, timeLimitMinutes: 5, expiresAtMs: start + 900000,
        deadlineMs: start + 300000, serverNowMs: start + (paths.length > 1 ? 90000 : 0),
        startedAtMs: start, submittedAtMs: null, status: "active", revision: 7,
        notice: "Synthetic", answers: { q2: 1 },
        questions: [1, 2].map(n => ({
          id: "q" + n, module: "Treatment", prompt: "Synthetic prompt " + n, options: ["First", "Second"],
        })),
      };
      return route.fulfill({ json: [{ result: { data: { json } } }] });
    });
    await page.goto(url);
    await page.getByRole("button", { name: "Next", exact: true }).click();
    const prompt = page.getByRole("heading", { name: "Synthetic prompt 2" });
    await prompt.waitFor();
    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await prompt.waitFor({ state: "detached" });
    expect(paths).toHaveLength(1);
    await page.evaluate(() => {
      Reflect.deleteProperty(document, "visibilityState");
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    if (width === 390) {
      const retry = page.getByRole("button", { name: "Try again" });
      await retry.waitFor();
      expect(paths).toHaveLength(2);
      expect(await prompt.count()).toBe(0);
      await retry.click();
    }
    await prompt.waitFor();
    expect(await page.getByRole("radio", { name: "Second" }).isChecked()).toBe(true);
    expect(await page.getByRole("timer").textContent()).toMatch(/03:(?:30|2\d)/);
    expect(paths).toEqual(Array(width === 390 ? 3 : 2).fill("/api/trpc/recruitment.candidateGet"));
    expect(errors).toEqual([]);
  } finally {
    await page.close();
  }
}, 20000);
