import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from "vitest";

let browser: Browser;
let page: Page;
let html: string;
const directory = "https://us-states.echelon.test/us/states";

beforeAll(async () => {
  const bundle = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", outfile: "states.js",
    define: { "process.env.NODE_ENV": '"production"' },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import {createRoot} from "react-dom/client";
      import USStates from "./client/src/pages/USStates";
      createRoot(document.getElementById("root")).render(<USStates />);
    ` },
    plugins: [{ name: "signed-out-navigation", setup(builder) {
      builder.onResolve({ filter: /(?:lib\/trpc|_core\/hooks\/useAuth)$/ }, args => ({ path: args.path, namespace: "fixture" }));
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({ contents: `
        export const useAuth = () => ({user: null, isAuthenticated: false});
        export const trpc = {stripe: {getCommercialAvailability: {useQuery: () => ({data: null})}}, dashboardAuth: {me: {useQuery: () => ({data: null})}}};
      ` }));
    } }],
  });
  const script = bundle.outputFiles.find(file => file.path.endsWith(".js"))!.text;
  const styles = bundle.outputFiles.find(file => file.path.endsWith(".css"))!.text;
  html = `<!doctype html><style>${styles}</style><div id="root"></div><script>${script}</script>`;
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || chromium.executablePath(), args: ["--no-sandbox"] });
}, 30000);
afterAll(async () => { await browser?.close(); });

beforeEach(async () => {
  page = await browser.newPage({ viewport: { width: 390, height: 850 } });
  page.setDefaultTimeout(3000);
  await page.route("**/*", route => route.request().resourceType() === "document"
    ? route.fulfill({ contentType: "text/html", body: html })
    : route.abort());
});
afterEach(async () => { await page?.close(); });

it("restricts authority searches to the current stream while retaining state and abbreviation searches", async () => {
  await page.goto(`${directory}?stream=water-treatment`);
  const search = page.getByRole("searchbox", { name: "Search states or authorities" });
  const results = page.getByRole("main").locator(".us-state-card");
  const newYork = results.filter({ hasText: "New York" });
  await search.fill("  nywea ");
  await page.getByText("No states match.", { exact: false }).waitFor();
  expect(await results.count()).toBe(0);
  for (const term of ["NYSDOH", "New York", "NY"]) {
    await search.fill(term);
    expect(await newYork.getAttribute("href")).toBe("/us/states/new-york?stream=water-treatment");
  }
  await page.goto(`${directory}?stream=wastewater-treatment`);
  await search.fill("NYWEA");
  expect(await newYork.getAttribute("href")).toBe("/us/states/new-york?stream=wastewater-treatment");
  await page.getByRole("link", { name: "Show all streams" }).click();
  await page.waitForURL(directory);
  expect(await results.getAttribute("href")).toBe("/us/states/new-york");
});

it.each(["stream=unknown", "stream=", "stream=water-treatment&stream=wastewater-treatment"])(
  "provides an explicit keyboard reset for %s instead of listing unrelated states",
  async query => {
    await page.goto(`${directory}?${query}`);
    expect(await page.getByRole("alert").textContent()).toContain("certification stream");
    expect(await page.locator(".us-state-card").count()).toBe(0);
    const reset = page.getByRole("link", { name: "Show all streams" });
    await reset.press("Enter");
    await page.waitForURL(directory);
    await page.getByRole("searchbox").waitFor();
    expect(await page.locator(".us-state-card").count()).toBe(50);
  },
);

it("distinguishes association credentials, local exams and verified WPI matches for the selected stream", async () => {
  await page.goto(`${directory}?stream=wastewater-collection`);
  const filter = page.getByRole("combobox", { name: "Show states" });
  const states = async () => page.locator(".us-state-card .us-code").allTextContents();
  const associations = ["AR", "FL", "MO", "WA"];
  await filter.selectOption({ label: "Association certifications" });
  expect(await states()).toEqual(expect.arrayContaining(associations));
  expect(await states()).not.toContain("TX");
  const washington = page.locator(".us-state-card", { hasText: "Washington" });
  expect(await washington.getAttribute("href")).toBe("/us/states/washington?stream=wastewater-collection");
  await filter.selectOption("dedicated");
  expect(await states()).toEqual(expect.arrayContaining(["TX", "NC", "MD", "NJ"]));
  for (const code of associations) expect(await states()).not.toContain(code);
  await filter.selectOption("shared");
  for (const code of [...associations, "TX", "NC", "MD", "NJ"]) expect(await states()).not.toContain(code);
  await page.goto(`${directory}?stream=wastewater-treatment`);
  await filter.selectOption("dedicated");
  expect(await states()).toContain("AR");
  expect(await states()).not.toContain("WA");
  await filter.selectOption("shared");
  expect(await states()).not.toContain("AR");
});
