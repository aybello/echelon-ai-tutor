import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, expect, it } from "vitest";
import { wastewaterPassHref } from "@shared/wastewaterPaths";

let browser: Browser;
let html: string;
const origin = "https://echelonpass.com";
beforeAll(async () => {
  const bundle = await build({
    loader: { ".woff2": "empty", ".woff": "empty", ".ttf": "empty" },
    bundle: true, write: false, format: "iife", jsx: "automatic", outfile: "catalogue.js",
    define: { "process.env.NODE_ENV": '"production"' },
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import {createRoot} from "react-dom/client";
      import USCourses from "./client/src/pages/USCourses";
      window.calls = [];
      createRoot(document.getElementById("root")).render(<USCourses />);
    ` },
    plugins: [{ name: "offline-catalogue", setup(builder) {
      builder.onResolve({ filter: /(?:lib\/trpc|_core\/hooks\/useAuth|hooks\/usePageMeta)$/ }, args => ({ path: args.path, namespace: "fixture" }));
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({ contents: `
        const params = new URLSearchParams(location.search);
        const empty = {useQuery: () => ({data: null})};
        export const useAuth = () => ({user: null, isAuthenticated: false});
        export const usePageMeta = () => {};
        export const trpc = {nyGrade: {status: empty}, dashboardAuth: {me: empty}, auth: {me: empty}, stripe: {
          getCommercialAvailability: {useQuery: () => ({data: {products: params.has("paused") ? [] : [
            {key: "us-ww-treatment", questionCount: 572}, {key: "us-ww-collection", questionCount: 617}
          ]}})},
          checkAccess: {useQuery: () => ({data: {hasAccess: params.has("owned")}})},
          createCheckoutSession: {useMutation: () => ({mutate: args => window.calls.push(args)})}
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

it.each(["treatment", "collection"] as const)("keeps the New York %s offer, free guide and exact-state return together", async stream => {
  const page = await browser.newPage({ viewport: { width: stream === "collection" ? 320 : 1280, height: 880 } });
  page.setDefaultTimeout(5000);
  await page.route("**/*", route => route.request().resourceType() === "document"
    ? route.fulfill({ contentType: "text/html", body: html }) : route.abort());
  const url = origin + wastewaterPassHref(stream, "NY");
  try {
    await page.goto(url);
    const card = page.locator("[data-wastewater-offer]");
    await card.waitFor();
    expect(await card.getAttribute("data-wastewater-offer")).toBe("us-ww-" + stream);
    expect(await card.innerText()).toContain("500 practice questions per edition");
    expect(await card.innerText()).toContain("494 shared practice questions and 6 local questions");
    expect(await card.innerText()).toContain("12 months");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await card.locator("summary").click();
    expect(await card.locator(".ww-included-states a").count()).toBe(stream === "treatment" ? 13 : 22);
    expect(await page.evaluate(() => (window as any).calls)).toEqual([]);
    await card.getByRole("button", { name: "Buy course pass · US$79" }).evaluate(el => {
      (el as HTMLElement).click();
      (el as HTMLElement).click();
    });
    expect(await page.evaluate(() => (window as any).calls)).toEqual([
      { productKey: "us-ww-" + stream, studyState: "NY", utmSource: "us-course-catalogue" },
    ]);
    await page.goto(url.replace("#", "&owned#"));
    const opened = page.locator('[data-purchase-status="owned"] a');
    expect(await opened.getAttribute("href")).toBe("/us/wastewater/" + stream + "?state=NY&tab=practice");
    expect(await card.locator("button").count()).toBe(0);
    await page.goto(url.replace("#", "&paused#"));
    await page.locator("#free-study").waitFor();
    expect(await card.count()).toBe(0);
  } finally { await page.close(); }
}, 25000);

it.each(["treatment", "collection"] as const)("sends only the selected New York %s launch tags and respects opt-outs", async stream => {
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  await page.route("**/*", route => route.request().resourceType() === "document"
    ? route.fulfill({ contentType: "text/html", body: html }) : route.abort());
  const checkout = async (query: string, state = "NY") => {
    await page.goto(origin + wastewaterPassHref(stream, state).replace("#", "&" + query + "#"));
    await page.getByRole("button", { name: "Buy course pass · US$79" }).click();
    return page.evaluate(() => (window as any).calls);
  };
  const base = { productKey: "us-ww-" + stream, studyState: "NY" };
  const generic = { ...base, utmSource: "us-course-catalogue" };
  const utmCampaign = "ny_ww_" + stream;
  const google = "utm_source=google&utm_medium=cpc&utm_campaign=" + utmCampaign;
  try {
    expect(await checkout(google + "&gclid=ignored&utm_content=ignored")).toEqual([
      { ...base, utmSource: "google", utmMedium: "cpc", utmCampaign },
    ]);
    expect(await checkout("utm_source=meta&utm_medium=paid_social&utm_campaign=" + utmCampaign)).toEqual([
      { ...base, utmSource: "meta", utmMedium: "paid_social", utmCampaign },
    ]);
    expect(await checkout(google + "&utm_source=other")).toEqual([generic]);
    expect(await checkout(google.replace("google", "arbitrary"))).toEqual([generic]);
    expect(await checkout(google.replace(stream, stream === "collection" ? "treatment" : "collection"))).toEqual([generic]);
    expect(await checkout(google, "NJ")).toEqual([{ ...generic, studyState: "NJ" }]);
    await page.evaluate(() => localStorage.setItem("echelon:ads-choice:v1", "denied"));
    expect(await checkout(google)).toEqual([generic]);
  } finally { await page.close(); }
}, 25000);

it.each([
  ["treatment", "SD", 320, "50-question stabilization pond mock"],
  ["collection", "WY", 1280, "110 questions including 10 unscored"],
  ["treatment", "MD", 390, "Class 5A mock with 125 questions"],
] as const)("shows the %s mock choices on the %s pass at %i px", async (stream, code, width, detail) => {
  const page = await browser.newPage({ viewport: { width, height: 840 } });
  try {
    await page.route("**/*", route => route.request().resourceType() === "document"
      ? route.fulfill({ contentType: "text/html", body: html }) : route.abort());
    await page.goto(origin + wastewaterPassHref(stream, code));
    const offer = page.locator("[data-us-purchase]");
    const inclusions = await offer.locator("ul").innerText();
    expect(inclusions).toContain("100-question general mock");
    expect(inclusions).toContain(detail);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(await page.evaluate(() => (window as unknown as { calls: unknown[] }).calls)).toEqual([]);
  } finally { await page.close(); }
});
