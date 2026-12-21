import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, expect, it } from "vitest";
import { getCourseByKey } from "@shared/courseRegistry";
import { US_STATE_CONFIGS } from "@shared/usExamRouting";
import { waterPracticeHref, waterPracticeRoutes } from "@shared/usWaterPractice";
import { usCataloguePassHref } from "@/lib/usCoursePass";

let browser: Browser;
let html: string;
const origin = "https://echelonpass.com";

beforeAll(async () => {
  const bundle = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", outfile: "water-study.js",
    define: { "process.env.NODE_ENV": '"production"' },
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import { createRoot } from "react-dom/client";
      import USCourses from "./client/src/pages/USCourses";
      createRoot(document.getElementById("root")).render(<USCourses />);
    ` },
    plugins: [{ name: "offline-water-study", setup(builder) {
      builder.onResolve({ filter: /(?:lib\/trpc|_core\/hooks\/useAuth|hooks\/usePageMeta)$/ }, args => ({ path: args.path, namespace: "fixture" }));
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({ contents: `
        const empty = {useQuery: () => ({data: null})};
        export const useAuth = () => ({user: null, isAuthenticated: false});
        export const usePageMeta = () => {};
        export const trpc = {dashboardAuth: {me: empty}, auth: {me: empty}, stripe: {
          getCommercialAvailability: {useQuery: () => ({data: {products: []}})},
          checkAccess: {useQuery: () => ({data: {hasAccess: false}})},
          createCheckoutSession: {useMutation: () => ({mutate: () => { throw Error("Unexpected checkout"); }})}
        }};
      ` }));
    } }],
  });
  const script = bundle.outputFiles.find(file => file.path.endsWith(".js"))!.text;
  const styles = bundle.outputFiles.find(file => file.path.endsWith(".css"))!.text;
  html = `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;font-family:Arial}${styles}</style><div id="root"></div><script>${script}</script>`;
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || chromium.executablePath(), args: ["--no-sandbox"] });
}, 30000);
afterAll(async () => { await browser?.close(); });

async function offlinePage(width: number) {
  const page = await browser.newPage({ viewport: { width, height: 880 }, reducedMotion: "reduce" });
  page.setDefaultTimeout(5000);
  await page.route("**/*", route => route.request().resourceType() === "document"
    ? route.fulfill({ contentType: "text/html", body: html }) : route.abort());
  return page;
}

it.each(waterPracticeRoutes)("opens $state $stream practice and returns to the same catalogue choice", async route => {
  const page = await offlinePage(route.stream === "water-treatment" ? 360 : 1280);
  try {
    const state = US_STATE_CONFIGS[route.state];
    const href = waterPracticeHref(route);
    await page.goto(origin + href);
    const guide = page.locator("[data-water-study]");
    const title = await guide.locator("h1").innerText();
    expect(title).toContain(state.name);
    expect(title.toLowerCase()).toContain(route.stream.replace("-", " "));
    const units = guide.locator("details[data-water-unit]");
    expect(await units.locator("[data-study-questions]").count()).toBe(4);
    const range = guide.locator("input[type=range]");
    const output = guide.locator("output");
    await range.press("Home");
    const treatment = route.stream === "water-treatment";
    expect(await output.innerText()).toContain(treatment ? "119.7 min" : "36.4 psi");
    await range.press("End");
    expect(await output.innerText()).toContain(treatment ? "478.7 min" : "41.6 psi");

    const quiz = units.first().locator("[data-study-questions]");
    expect(await quiz.getByRole("radio").count()).toBe(4);
    await quiz.getByRole("radio").first().check();
    await quiz.getByRole("button").click();
    await quiz.locator("[data-correct]").waitFor();
    expect(await quiz.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("1");
    await units.nth(1).locator("summary").first().click();
    expect(await units.nth(1).getByRole("progressbar").getAttribute("aria-valuenow")).toBe("0");
    const reference = guide.locator("#water-criteria");
    expect(await reference.getByRole("table").isVisible()).toBe(true);
    await reference.locator("summary").click();
    expect(await reference.locator('details a[href^="https://"]').first().isVisible()).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

    const pass = usCataloguePassHref(getCourseByKey(route.courseKey)!, state, route.stream);
    await guide.locator(`a[href="${pass}"]`).click();
    const card = page.locator(`[data-selected-course="${route.courseKey}"]`);
    await card.locator(`a[href="${href}"]`).waitFor();
    expect(page.url()).toBe(origin + pass);
  } finally { await page.close(); }
}, 20000);

it("rejects a Maryland treatment lesson with a Virginia state selection", async () => {
  const page = await offlinePage(360);
  try {
    const md = waterPracticeRoutes.find(route => route.state === "MD")!;
    await page.goto(origin + waterPracticeHref(md).replace("state=MD", "state=VA"));
    await page.getByRole("alert").waitFor();
    expect(await page.locator("[data-water-study], [data-study-questions], [data-us-purchase]").count()).toBe(0);
  } finally { await page.close(); }
});
