import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let browser: Browser;
let script: string;
let css: string;
const manager = "manager@example.com";
const organization = "Riverside Water Utility";
const treatment = "us-class1-water";
const distribution = "wpi-class3-water-dist";

beforeAll(async () => {
  const result = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", outdir: "out",
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import { createRoot } from "react-dom/client";
      import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
      import { observable } from "@trpc/server/observable";
      import { trpc } from "@/lib/trpc";
      import { usFlexPrice } from "@shared/usFlex";
      import { US_TEAM_LIBRARY } from "@shared/usTeamLibrary";
      import "tailwindcss/preflight.css";
      import "@/styles/TeamsRedesign.css";
      import "@/components/USTeamPlanner.css";
      import { USTeamOrder } from "@/components/USTeamOrder";
      localStorage.setItem("umami.disabled", "true");
      const qc = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
      window.calls = [];
      const rpc = trpc.createClient({ links: [() => ({ op }) => observable(observer => {
        window.calls.push({ path: op.path, input: op.input });
        // An uncertain result keeps the form on screen for safe retry testing.
        observer.next({ result: { data: { url: null } } });
        observer.complete();
      })] });
      const root = createRoot(document.querySelector("main"));
      window.renderOffer = ({ sixMonth = true, all = true, courses = US_TEAM_LIBRARY["all-access"] }) => {
        const offer = {
          tiers: ["stream-water", "stream-water-dist", ...(all ? ["all-access"] : [])],
          sixMonth, manager: "${manager}", flex: courses.map(usFlexPrice)
        };
        root.render(<trpc.Provider client={rpc} queryClient={qc}>
          <QueryClientProvider client={qc}><USTeamOrder offer={offer} /></QueryClientProvider>
        </trpc.Provider>);
      };
    ` },
  });
  script = result.outputFiles.find(file => file.path.endsWith(".js"))!.text;
  css = result.outputFiles.find(file => file.path.endsWith(".css"))!.text;
  const executablePath = process.env.TEAMS_TEST_CHROMIUM || process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || process.env.UI_TEST_CHROMIUM_PATH;
  browser = await chromium.launch({ headless: true, executablePath });
}, 20000);
afterAll(async () => browser?.close());

type Offer = { sixMonth?: boolean; all?: boolean; courses?: string[] };
type Calls = { path: string; input: Record<string, unknown> }[];
type Fixture = typeof window & { calls: Calls; renderOffer: (offer: Offer) => void };
const full: Offer = {};
const render = (page: Page, offer: Offer) => page.evaluate(o => (window as unknown as Fixture).renderOffer(o), offer);
const calls = (page: Page) => page.evaluate(() => (window as unknown as Fixture).calls);
const submit = (page: Page) => page.getByRole("button", { name: "Continue to secure checkout" });
const total = (page: Page) => page.locator(".teams-bill-total strong").innerText();
const selectPlan = (page: Page, name: RegExp) => page.getByRole("button", { name }).click();

async function testOrder(width: number, search: string, offer: Offer, run: (page: Page) => Promise<void>) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  const errors: string[] = [];
  page.setDefaultTimeout(4000);
  page.on("pageerror", e => errors.push(e.message));
  const url = "https://teams.example.invalid/us/teams" + search;
  await page.route("**/*", route => {
    if (route.request().url() !== url) {
      errors.push("Unexpected request " + route.request().url());
      return route.abort();
    }
    return route.fulfill({ contentType: "text/html", body: `<!doctype html>
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <div class="teams-redesign teams-redesign--public us-teams">
        <main class="teams-redesign__content" id="team-plans"></main>
      </div>` });
  });
  try {
    await page.goto(url);
    await page.addStyleTag({ content: css });
    await page.addScriptTag({ content: script });
    await render(page, offer);
    await submit(page).waitFor();
    await run(page);
    expect(errors).toEqual([]);
  } finally {
    await page.close();
  }
}

async function checkLayout(page: Page, width: number, plan: string) {
  const boxes = await page.locator(".teams-config-panel, .teams-invoice").evaluateAll(nodes =>
    nodes.map(node => node.getBoundingClientRect().toJSON()));
  expect(boxes).toHaveLength(2);
  if (width === 390) expect(boxes[1].top).toBeGreaterThanOrEqual(boxes[0].bottom);
  else expect(boxes[1].left).toBeGreaterThanOrEqual(boxes[0].right);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  expect(await page.locator(".teams-plan-card, .teams-config-panel, .teams-invoice, .us-flex-line").evaluateAll(nodes =>
    nodes.every(node => node.scrollWidth <= node.clientWidth + 1))).toBe(true);
  if (process.env.US_TEAM_SCREENSHOTS) {
    await page.mouse.move(0, 0);
    await page.screenshot({ fullPage: true, animations: "disabled",
      path: join(process.env.US_TEAM_SCREENSHOTS, `us-teams-${plan}-${width}.png`) });
  }
}

async function add(page: Page, course: string) {
  await page.getByLabel("Course and price per pass").selectOption(course);
  await page.getByRole("button", { name: "Add course", exact: true }).click();
}

describe("US team purchasing with local tRPC transport", { timeout: 15000 }, () => {
  it.each([390, 1360])("keeps six-month All Streams distinct from the selected annual stream at %i px", async width => {
    await testOrder(width, "", full, async page => {
      await page.locator('input[value="stream-water-dist"]').check();
      expect(await total(page)).toBe("US$898 per year");
      await selectPlan(page, /^Teams 6-Month/);
      const seats = page.getByLabel("Named operators", { exact: true });
      expect(await seats.inputValue()).toBe("2");
      expect(await page.getByRole("radio").count()).toBe(0);
      expect(await page.locator(".teams-bill").innerText()).toContain("All Streams");
      expect(await total(page)).toBe("US$858 every 6 months");
      await seats.fill("1");
      expect(await submit(page).isDisabled()).toBe(true);
      await seats.fill("2");
      await selectPlan(page, /^Teams Annual/);
      expect(await page.locator('input[value="stream-water-dist"]').isChecked()).toBe(true);
      await selectPlan(page, /^Teams 6-Month/);
      await page.getByLabel("Organization", { exact: true }).fill(organization);
      expect(await page.locator(".teams-renewal").innerText()).toContain("Renews every 6 months");
      await checkLayout(page, width, "six-month");
      await submit(page).click();
      await page.getByRole("alert").waitFor();
      expect(await calls(page)).toEqual([{ path: "stripe.createTeamCheckout", input: {
        orgName: organization, managerEmail: manager, province: "united-states",
        seats: 2, tier: "all-access", termMonths: 6, expectedTotalBeforeTaxCents: 85800,
      } }]);
    });
  });

  it.each([390, 1360])("quotes two different Flex passes and preserves the basket at %i px", async width => {
    await testOrder(width, "?plan=flex", full, async page => {
      await page.getByLabel("Organization", { exact: true }).fill(organization);
      expect(await page.locator('#flex-pick option:not([value=""])').count()).toBe(155);
      await add(page, treatment);
      expect(await total(page)).toBe("US$103.20");
      expect(await submit(page).isDisabled()).toBe(true);
      await add(page, distribution);
      await selectPlan(page, /^Teams 6-Month/);
      expect(await total(page)).toBe("US$858 every 6 months");
      await selectPlan(page, /^Teams Flex/);
      expect(await page.getByRole("spinbutton").count()).toBe(2);
      expect(await total(page)).toBe("US$246.40");
      expect(await page.locator(".teams-discount strong").innerText()).toBe("US$61.60");
      expect(await page.locator(".teams-renewal").innerText()).toContain("No automatic renewal");
      await checkLayout(page, width, "flex");
      await submit(page).click();
      await page.getByRole("alert").waitFor();
      const first = await calls(page);
      expect(first).toEqual([{ path: "usTeam.flexCheckout", input: {
        managerEmail: manager, organizationName: organization, expectedTotalBeforeTaxCents: 24640,
        items: [{ courseKey: treatment, quantity: 1 }, { courseKey: distribution, quantity: 1 }],
        requestId: expect.stringMatching(/^[0-9a-f-]{36}$/),
      } }]);
      await submit(page).click();
      await expect.poll(() => calls(page)).toEqual([first[0], first[0]]);
      const storage = await page.evaluate(() => sessionStorage.getItem("echelon.usFlex.attempt"));
      expect(storage).toContain(first[0].input.requestId);
      for (const text of [manager, organization, treatment]) expect(storage).not.toContain(text);
      await page.reload();
      await page.addStyleTag({ content: css });
      await page.addScriptTag({ content: script });
      await render(page, full);
      await page.getByLabel("Organization", { exact: true }).fill(organization);
      await add(page, treatment);
      await add(page, distribution);
      await submit(page).click();
      await expect.poll(() => calls(page)).toEqual(first);
      await render(page, { courses: [distribution] });
      await page.getByText("Unavailable. Remove to continue.").waitFor();
      expect(await submit(page).isDisabled()).toBe(true);
      expect(await page.locator(".teams-bill-total").count()).toBe(0);
    });
  });

  it.each([
    ["?plan=flex", { courses: [], sixMonth: true }],
    ["?plan=six-month", { courses: [treatment], sixMonth: false }],
    ["?plan=six-month", { courses: [], sixMonth: true, all: false }],
  ] as const)("requires explicit reselection for an unavailable %s link", async (search, offer) => {
    await testOrder(390, search, { ...offer, courses: [...offer.courses] }, async page => {
      await page.getByText(/This plan is unavailable/).waitFor();
      expect(await submit(page).isDisabled()).toBe(true);
      expect(await page.locator(".teams-bill-total").count()).toBe(0);
      await selectPlan(page, /^Teams Annual/);
      expect(await total(page)).toBe("US$898 per year");
      expect(await calls(page)).toEqual([]);
    });
  });
});
