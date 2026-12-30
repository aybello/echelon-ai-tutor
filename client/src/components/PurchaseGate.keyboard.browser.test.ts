import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";

/** The paywall for someone who never touches a mouse, while its answers are still arriving. */
let browser: Browser;
let script: string;

beforeAll(async () => {
  const result = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", loader: { ".css": "empty" },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import { createRoot } from 'react-dom/client';
      import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
      import { observable } from '@trpc/server/observable';
      import { trpc } from '@/lib/trpc';
      import PurchaseGate from './client/src/components/PurchaseGate';
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      const rpc = trpc.createClient({ links: [() => ({ op }) => observable(observer => {
        fetch('/rpc/' + op.path, { method: 'POST', body: JSON.stringify(op.input ?? null) }).then(response => response.json())
          .then(data => { observer.next({ result: { data } }); observer.complete(); }, error => observer.error(error));
        return () => {};
      })] });
      createRoot(document.getElementById('root')).render(<trpc.Provider client={rpc} queryClient={client}><QueryClientProvider client={client}>
        <a href="#menu">Site menu</a>
        <PurchaseGate examType={window.course} productKey={window.course} backPath="/left"><button>Hidden preview</button></PurchaseGate>
      </QueryClientProvider></trpc.Provider>);
    ` },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    plugins: [{ name: "synthetic-transport", setup(builder) {
      builder.onResolve({ filter: /^@\/lib\/trpc$|^@\/lib\/anonymousAnalytics$|^@\/lib\/marketingAnalytics$/ }, args => ({ path: args.path, namespace: "fixture" }));
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({ resolveDir: process.cwd(), contents: {
        "@/lib/trpc": `import {createTRPCReact} from '@trpc/react-query'; export const trpc=createTRPCReact();`,
        "@/lib/anonymousAnalytics": `export const getAnonymousAnalyticsId=()=>undefined;`,
        "@/lib/marketingAnalytics": `export const getMarketingAttribution=()=>({});`,
      }[args.path]! }));
    } }],
  });
  script = result.outputFiles[0].text;
  browser = await chromium.launch({ headless: true });
}, 30000);
afterAll(async () => { await browser?.close(); });

type Gate = { release: (name: string) => Promise<void>; checkouts: any[] };
async function gate(options: { host: string; course: string; width: number; height: number; held?: string[] }, run: (page: Page, gate: Gate) => Promise<void>) {
  const context = await browser.newContext({ viewport: { width: options.width, height: options.height } });
  const page = await context.newPage();
  page.setDefaultTimeout(4000);
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.stack ?? error.message));
  const waiting = new Map<string, () => void>();
  const checkouts: any[] = [];
  await context.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.host !== options.host) return route.abort("blockedbyclient");
    if (!url.pathname.startsWith("/rpc/")) return route.fulfill({ contentType: "text/html", body: '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><div id="root"></div>' });
    const name = url.pathname.slice(5);
    if (options.held?.includes(name)) await new Promise<void>(resolve => waiting.set(name, resolve));
    if (name === "stripe.createCheckoutSession") checkouts.push(route.request().postDataJSON());
    const data = name === "stripe.checkAccess" ? { hasAccess: false }
      : name === "quiz.getBankMeta" ? { totalQuestions: 512 }
      : name === "dashboardAuth.me" ? { email: "keyboard@echelon.test" }
      : name === "access.myPassTerms" ? { learner: "email:keyboard@echelon.test", passes: [], openCourses: [], sharedCourses: [] }
      // Payments are mocked: the page is sent to a page of its own site, never to Stripe.
      : name === "stripe.createCheckoutSession" ? { url: `https://${options.host}/mock-checkout` } : null;
    return route.fulfill({ contentType: "application/json", body: JSON.stringify(data) }).catch(() => undefined);
  });
  try {
    await page.goto(`https://${options.host}/practice`);
    await page.evaluate(course => { (window as any).course = course; }, options.course);
    await page.addScriptTag({ content: script });
    await run(page, { checkouts, release: async name => {
      await expect.poll(() => waiting.has(name)).toBe(true);
      waiting.get(name)!();
    } });
    expect(errors).toEqual([]);
  } finally {
    waiting.forEach(release => release());
    await context.close();
  }
}

const focused = (page: Page) => page.evaluate(() => {
  const el = document.activeElement as HTMLElement | null;
  return el?.getAttribute("role") === "dialog" ? "dialog" : (el?.getAttribute("aria-label") ?? el?.textContent ?? "").trim();
});
const buy = (page: Page) => page.getByRole("dialog").getByRole("button", { name: /\$\d/ });
async function tabTo(page: Page, target: ReturnType<Page["locator"]>) {
  for (let i = 0; i < 20; i++) {
    if (await target.evaluate(el => el === document.activeElement)) return i;
    await page.keyboard.press("Tab");
  }
  throw new Error(`Tab never reached the button; focus is on "${await focused(page)}"`);
}

describe.each([
  ["Canada", "echeloninstitute.ca", "class1-water", "CA$"],
  ["US", "www.echelonpass.com", "wpi-class1-wastewater", "US$"],
])("buying with the keyboard alone in %s", (_, host, course, currency) => {
  describe.each([["desktop", 1280, 900], ["phone", 390, 844]])("on %s", (_, width, height) => {
    it("keeps focus on the Buy button when the question count arrives late", async () => {
      await gate({ host, course, width, height, held: ["quiz.getBankMeta"] }, async (page, { release, checkouts }) => {
        const dialog = page.getByRole("dialog");
        await dialog.waitFor();
        expect(await focused(page)).toBe("dialog"); // announced once, when it opens
        const button = buy(page);
        expect(await button.textContent()).toContain(currency);
        await tabTo(page, button);
        await release("quiz.getBankMeta");
        await page.getByText(/512/).first().waitFor();
        expect(await button.evaluate(el => el === document.activeElement)).toBe(true);

        // Forward and back again lands on the same button.
        await page.keyboard.press("Tab");
        expect(await button.evaluate(el => el === document.activeElement)).toBe(false);
        await page.keyboard.press("Shift+Tab");
        expect(await button.evaluate(el => el === document.activeElement)).toBe(true);

        await page.keyboard.press("Enter");
        await page.waitForURL(`https://${host}/mock-checkout`);
        expect(checkouts).toHaveLength(1);
        expect(checkouts[0]).toMatchObject({ productKey: course });
      });
    });

    it("still leaves with Escape after a late answer", async () => {
      await gate({ host, course, width, height, held: ["quiz.getBankMeta"] }, async (page, { release }) => {
        await page.getByRole("dialog").waitFor();
        await tabTo(page, buy(page));
        await release("quiz.getBankMeta");
        await page.getByText(/512/).first().waitFor();
        await page.keyboard.press("Escape");
        await expect.poll(() => new URL(page.url()).pathname).toBe("/left");
      });
    });

    it("does not take focus back when the account check finishes late", async () => {
      await gate({ host, course, width, height, held: ["dashboardAuth.me", "access.myPassTerms"] }, async (page, { release }) => {
        await page.getByRole("dialog").waitFor();
        const button = buy(page);
        await tabTo(page, button);
        await release("dashboardAuth.me");
        await page.getByText("keyboard@echelon.test").waitFor();
        await release("access.myPassTerms");
        await page.waitForTimeout(100);
        expect(await button.evaluate(el => el === document.activeElement)).toBe(true);
      });
    });
  });
});
