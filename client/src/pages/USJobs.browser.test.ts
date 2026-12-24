import { afterAll, beforeAll, expect, it } from "vitest";
import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";

let browser: Browser;
let script: string;
let styles: string;

beforeAll(async () => {
  const bundle = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", outfile: "jobs.js", external: ["/images/*"],
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    stdin: { loader: "tsx", resolveDir: process.cwd(), contents: `
      import {createRoot} from 'react-dom/client';
      import './client/src/components/USPageLayout.css';
      import './client/src/components/USPageLayoutPresentation.css';
      import USJobs from './client/src/pages/USJobs';
      createRoot(document.getElementById("root")).render(<USJobs/>);
    ` },
    plugins: [{
      name: "job-fixtures",
      setup(b) {
        b.onResolve({ filter: /^@\/(lib\/trpc|components\/USPageLayout|hooks\/usePageMeta)$/ },
          args => ({ path: args.path, namespace: "fixture" }));
        b.onLoad({ namespace: "fixture", filter: /.*/ }, () => ({
          loader: "tsx", resolveDir: process.cwd(), contents: `
            export const trpc = { jobs: { usOpenings: { useQuery: () => window.fixture } } };
            export function usePageMeta() {}
            export default function Layout({children}) { return <div className="us-page">{children}</div> }
          `,
        }));
      },
    }],
  });
  script = bundle.outputFiles.find(file => file.path.endsWith(".js"))!.text;
  styles = bundle.outputFiles.find(file => file.path.endsWith(".css"))!.text;
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
}, 30_000);

afterAll(async () => { await browser?.close(); });

const checkedAt = "2026-12-24T12:00:00Z";
const jobs = Array.from({ length: 10 }, (_, index) => ({
  id: String(744000000000001 + index), posted: checkedAt, employer: "Veolia", schedule: "Full-time",
  city: index ? "Example City" : "Lake City", state: index === 1 ? "NY" : "CA",
  title: index === 2 ? "Wastewater Operator" : "Water Treatment Plant Operator " + (index + 1),
  stream: index === 2 ? "wastewater-treatment" : "water-treatment",
  href: "https://jobs.smartrecruiters.com/Veolia/" + (744000000000001 + index),
}));

async function render(query: string, isError = false, unavailable: string[] = []) {
  const page = await browser.newPage({ viewport: { width: 1320, height: 1020 } });
  page.setDefaultTimeout(3000);
  await page.route("**/*", route => {
    if (route.request().isNavigationRequest()) return route.fulfill({ contentType: "text/html", body: '<!doctype html><div id="root"></div>' });
    if (route.request().url().endsWith("/images/about-operator.webp")) return route.fulfill({ path: "client/public/images/about-operator.webp" });
    return route.abort();
  });
  await page.goto("https://example.test/us/jobs" + query);
  await page.evaluate(fixture => { Object.assign(window, { fixture }); }, { data: { jobs, checkedAt, unavailable }, isError });
  await page.addStyleTag({ content: "body{margin:0}*{box-sizing:border-box}" + styles });
  await page.addScriptTag({ content: script });
  await page.getByRole("heading", { level: 1 }).waitFor();
  return page;
}

it("filters local results, limits shared URLs to state and stream, and offers more employers", async () => {
  const page = await render("?state=CA&stream=water-treatment");
  try {
    expect(await page.getByRole("status").innerText()).toContain("8 openings in California");
    expect(await page.getByRole("link", { name: /California exam/ }).getAttribute("href"))
      .toBe("/us/states/california?stream=water-treatment#exam-details");
    const state = page.getByRole("combobox", { name: /^State/ });
    const stream = page.getByRole("combobox", { name: /^Certification stream/ });
    expect(await state.locator("option").count()).toBe(51);
    expect(await stream.locator("option").count()).toBe(5);
    for (const width of [320, 390, 768]) {
      await page.setViewportSize({ width, height: 980 });
      expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
    }
    await page.getByRole("searchbox").fill("lake");
    expect(await page.getByRole("article").count()).toBe(1);
    const link = page.getByRole("article").getByRole("link");
    expect(await link.getAttribute("href")).toBe(jobs[0].href);
    expect(await link.getAttribute("rel")).toContain("noreferrer");
    await state.selectOption("TX");
    await stream.selectOption("wastewater-collection");
    await page.getByText("No openings match these filters.").waitFor();
    expect(page.url()).toBe("https://example.test/us/jobs?state=TX&stream=wastewater-collection");
    expect(await page.getByRole("link", { name: "GovernmentJobs" }).getAttribute("href"))
      .toBe("https://www.governmentjobs.com/jobs?keyword=wastewater+collection+operator&location=Texas");
    expect(await page.getByRole("link", { name: "Indeed" }).getAttribute("href"))
      .toBe("https://www.indeed.com/jobs?q=wastewater+collection+operator&l=Texas");
    await page.getByRole("button", { name: "Clear filters" }).click();
    expect(await page.getByRole("article").count()).toBe(8);
    await page.getByRole("button", { name: /Show 2 more/ }).click();
    expect(await page.getByRole("article").count()).toBe(10);
  } finally { await page.close(); }
}, 20_000);

it("keeps the responding employer visible and discloses an incomplete result", async () => {
  const page = await render("", false, ["Woodard & Curran"]);
  try {
    await page.getByText(/couldn’t check Woodard & Curran/).waitFor();
    expect(await page.getByRole("article").count()).toBe(8);
    expect(await page.getByRole("link", { name: "Indeed" }).getAttribute("href"))
      .toBe("https://www.indeed.com/jobs?q=water+operator");
  } finally { await page.close(); }
}, 12_000);

it("hides stale jobs on failed refresh and ignores invalid or ambiguous filters", async () => {
  const page = await render("?state=NY&state=CA&stream=unknown", true);
  try {
    expect(await page.getByRole("alert").innerText()).toContain("couldn’t check");
    expect(await page.getByRole("article").count()).toBe(0);
    expect(await page.getByRole("link", { name: "GovernmentJobs" }).getAttribute("href"))
      .toBe("https://www.governmentjobs.com/jobs?keyword=water+operator");
    expect(await page.getByRole("button", { name: "Try again" }).isEnabled()).toBe(true);
  } finally { await page.close(); }
}, 12_000);

for (const width of [320, 1320]) it(`reviews job excerpts on the device and clears them on close at ${width}px`, async () => {
  const page = await render("");
  try {
    await page.setViewportSize({ width, height: 980 });
    const card = page.getByRole("article").nth(1);
    const toggle = card.getByRole("button", { name: "Check qualifications" });
    const requests: string[] = [], logs: string[] = [];
    page.on("request", req => requests.push(req.url()));
    page.on("console", message => logs.push(message.text()));
    const originalUrl = page.url();
    await toggle.click();
    const input = card.getByLabel("Job requirements");
    const canary = "SYNTHETIC-PRIVATE-EXCERPT";
    await input.fill([
      "Must hold a T2 license at hire.",
      "Lab experience preferred.",
      "Obtain an operator certificate within six months of hire.",
      `CDL or equivalent ${canary} <img src="https://example.test/no">`,
    ].join("\n"));
    await card.getByRole("button", { name: "Review requirements" }).click();
    for (const label of ["Required now", "Preferred", "Obtain after hire", "Ask the employer"]) {
      await card.getByText(label, { exact: true }).waitFor();
    }
    expect(await card.locator("img").count()).toBe(0);
    expect(await card.getByRole("status").innerText()).toContain("4 to review");
    await card.getByLabel("My response to requirement 1").selectOption("prepare");
    await card.getByLabel("My response to requirement 2").selectOption("ask");
    expect(await card.getByRole("status").innerText()).toBe("2 to review · 1 to prepare · 1 to ask about");
    // The listing location controls the reference even when the pasted text names a different credential.
    expect(await card.getByRole("link", { name: /New York exam details/ }).getAttribute("href"))
      .toBe("/us/states/new-york?stream=water-treatment#exam-details");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage, document.cookie, history.state]))).not.toContain(canary);
    expect(await page.locator("a").evaluateAll(links => links.some(a => a.getAttribute("href")?.includes("SYNTHETIC-PRIVATE-EXCERPT")))).toBe(false);
    expect(logs.join("")).not.toContain(canary);
    expect(requests).toEqual([]);
    expect(page.url()).toBe(originalUrl);
    await toggle.click();
    expect(await page.content()).not.toContain(canary);
    await toggle.click();
    expect(await input.inputValue()).toBe("");
    expect(await card.getByRole("status").count()).toBe(0);
  } finally { await page.close(); }
}, 20_000);

it("keeps a standalone checker during a feed outage and discards the old text when the selected context changes", async () => {
  const page = await render("?state=TX&stream=wastewater-collection", true);
  try {
    await page.getByRole("button", { name: "Check a job description" }).click();
    const input = page.getByLabel("Job requirements");
    await input.fill("Apply online.");
    await page.getByRole("button", { name: "Review requirements" }).click();
    await page.getByText(/couldn’t identify a clear license/).waitFor();
    expect(await page.getByRole("link", { name: /View Texas exam details/ }).getAttribute("href"))
      .toBe("/us/states/texas?stream=wastewater-collection#exam-details");
    await input.fill("Must hold a current operator license.");
    expect(await page.getByText(/couldn’t identify a clear license/).count()).toBe(0);
    await page.getByRole("button", { name: "Clear text" }).click();
    expect(await input.inputValue()).toBe("");
    await input.fill("x".repeat(16_001));
    expect(await page.getByRole("button", { name: "Review requirements" }).isDisabled()).toBe(true);
    await page.getByRole("combobox", { name: /^State/ }).selectOption("CA");
    expect(await input.inputValue()).toBe("");
    expect(await page.getByRole("link", { name: /View California exam details/ }).getAttribute("href"))
      .toBe("/us/states/california?stream=wastewater-collection#exam-details");
  } finally { await page.close(); }
}, 20_000);
