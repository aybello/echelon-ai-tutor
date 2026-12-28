import { afterAll, beforeAll, expect, it } from "vitest";
import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";
import {
  injectSeoIntoTemplate,
  META_MAP,
  regionalPageMeta,
} from "../../../server/pageSsr";
import { SITE_ORIGINS } from "@shared/sitePolicy";
import { US_SHARED_WPI_PRICES } from "@shared/products";
import { getCourseSeoPage } from "@shared/seoCatalog";
import { getCourseSeoContent } from "@shared/courseSeoContent";

let browser: Browser;
let bundle: string;
const template =
  '<html lang="en"><head><title>Default</title></head><body><div id="root"></div></body></html>';

beforeAll(async () => {
  const result = await build({
    bundle: true,
    write: false,
    format: "iife",
    jsx: "automatic",
    loader: { ".css": "empty" },
    stdin: {
      resolveDir: process.cwd(),
      loader: "tsx",
      contents: `
      import { createRoot } from "react-dom/client";
      import Page from "./client/src/pages/SeoLandingPage";
      createRoot(document.getElementById("root")).render(<Page/>);
    `,
    },
    plugins: [
      {
        name: "offline-catalogue",
        setup(b) {
          b.onResolve(
            {
              filter: /^@\/(components\/(SiteNav|UsCoursePurchase)|hooks\/useOperatorInventory)$/,
            },
            args => ({ path: args.path, namespace: "fixture" })
          );
          b.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({
            contents:
              "export default function Nav(){return null}; export const usMarketingCatalogueHref=()=>undefined; export const useOperatorInventory=()=>({live:true,countFor:()=>1643})",
          }));
        },
      },
    ],
  });
  bundle = result.outputFiles[0].text;
  browser = await chromium.launch(
    process.env.ECHELON_SYSTEM_CHROMIUM === "1"
      ? { executablePath: "/usr/bin/chromium", args: ["--no-sandbox"] }
      : {}
  );
});
afterAll(async () => {
  await browser?.close();
});

for (const region of ["US", "CA"] as const) {
  it(`retains a single matching offer before and after React mounts on every shared ${region} page`, async () => {
    const origin = SITE_ORIGINS[region];
    const page = await browser.newPage({
      viewport: { width: 375, height: 810 },
    });
    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      if (
        url.origin !== origin ||
        route.request().resourceType() !== "document"
      )
        return route.abort();
      const meta = regionalPageMeta(META_MAP.get(url.pathname)!, url.host);
      return route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: injectSeoIntoTemplate(template, meta),
      });
    });
    try {
      for (const key of Object.keys(US_SHARED_WPI_PRICES)) {
        const course = getCourseSeoPage(key)!;
        const url = origin + course.path;
        const price = String(
          (region === "US" ? US_SHARED_WPI_PRICES[key]! : course.priceCAD) / 100
        );
        await page.goto(url);
        const readPage = () =>
          page.evaluate(() => {
            const nodes = Array.from(
              document.querySelectorAll('script[type="application/ld+json"]')
            )
              .flatMap(el => {
                const value = JSON.parse(el.textContent!);
                return value["@graph"] ?? [value];
              })
              .filter(item => item["@type"] === "Course");
            return {
              title: document.title,
              description: document
                .querySelector('meta[name="description"]')
                ?.getAttribute("content"),
              canonical: Array.from(
                document.querySelectorAll<HTMLLinkElement>(
                  'link[rel="canonical"]'
                ),
                el => el.href
              ),
              alternates: Array.from(
                document.querySelectorAll<HTMLLinkElement>("link[hreflang]"),
                el => el.href
              ),
              courses: nodes.map(item => [item.url, item.offers]),
            };
          });
        const initial = await readPage();
        expect(initial.canonical).toEqual([url]);
        expect(initial.alternates).toEqual([
          SITE_ORIGINS.CA + course.path,
          SITE_ORIGINS.US + course.path,
          SITE_ORIGINS.CA + course.path,
        ]);
        expect(initial.courses).toEqual([
          [
            url,
            expect.objectContaining({
              price,
              priceCurrency: region === "US" ? "USD" : "CAD",
            }),
          ],
        ]);
        await page.addScriptTag({ content: bundle });
        await page
          .locator("script[data-structured-data]")
          .waitFor({ state: "attached", timeout: 3000 });
        expect(await readPage()).toEqual(initial);
        const copy = await page.locator(".public-redesign-seo").innerText();
        if (region === "US") {
          expect(copy, key).not.toContain("1,643 practice questions");
          expect(copy, key).toContain("up to 15 questions");
        } else {
          expect(copy, key).toContain("1,643 practice questions");
          expect(copy, key).toContain("15-question preview");
        }
        expect(await page.locator(".public-redesign-seo").innerText()).toContain(
          region + "$" + price
        );
        expect(await page.locator(".public-redesign-seo").innerText()).toContain(
          getCourseSeoContent(key)!.question
        );
      }
    } finally {
      await page.close();
    }
  }, 40000);
}
