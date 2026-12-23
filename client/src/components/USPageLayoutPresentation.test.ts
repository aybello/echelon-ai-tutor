import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser } from "@playwright/test";

const read = (name: string) => readFileSync(`client/src/${name}`, "utf8");
const layout = read("components/USPageLayout.tsx");
const historical = read("components/USPageLayout.css");
const presentation = read("components/USPageLayoutPresentation.css");
const catalogue = read("components/USCourseCatalogue.css");
const components = [
  "pages/Landing.css", "pages/USLanding.css",
  "components/HomepageProductDemo.css", "components/HomepageShowcase.css",
].map(read).join("\n");
let browser: Browser;

beforeAll(async () => {
  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.UI_TEST_CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox", "--disable-background-networking", "--disable-component-update"],
  });
}, 30000);
afterAll(async () => { await browser?.close(); });

const markup = `<div class="us-page">
  <nav class="us-subnav"><div class="us-main">
    <a href="#overview">US overview</a><a href="#states">Find your state</a>
    <a href="#courses">Courses</a><a href="#resources">Resources</a>
  </div></nav>
  <section class="us-hero"><div class="us-main"><p id="direct-copy">Direct hero copy</p></div></section>
  <main class="echelon-homepage usl"><section class="us-hero"><div class="homepage-hero">
    <div class="course-path-hero"><p class="course-path-intro">Homepage lead</p><p class="homepage-hero-note">Homepage note</p></div>
    <div class="homepage-showcase" style="width:300px">
      <aside class="homepage-product-demo"><div class="homepage-product-demo__body">
        <p class="homepage-product-demo__eyebrow">Example</p><p class="homepage-product-demo__question">Question</p>
        <div class="homepage-product-demo__feedback"><p id="feedback-copy">Feedback</p></div>
        <p class="homepage-product-demo__first-attempt">First attempt</p><p class="practice-solution-tip">Tip</p>
      </div></aside>
      <div class="pump-preview__stage"><p id="pump-caption">Pump caption</p></div>
      <div class="pump-preview__row"><p id="pump-copy">Pump description</p></div>
      <div class="tutor-example"><p id="tutor-copy">Tutor example</p></div>
    </div>
  </div></section></main>
  <main class="us-main"><div id="free-study"><span class="us-kicker">Free study</span></div>
    <div class="us-course-grid"><article class="us-course-card"><div class="us-course-summary"><p id="course-copy">Course description</p></div></article></div>
  </main>
</div>`;

describe("separate US layout presentation", () => {
  it("loads additions after the historical layout and before catalogue overrides", () => {
    const imports = [...layout.matchAll(/import "(\.\/[^"\n]+\.css)";/g)].map(match => match[1]);
    expect(imports).toEqual(["./USPageLayout.css", "./USPageLayoutPresentation.css", "./USCourseCatalogue.css"]);
    // Any other importer must take the whole set, or the build splits it and the
    // historical file is applied after its own additions.
    const guide = [...read("components/GuideNav.tsx").matchAll(/import "(\.\/US[^"\n]+\.css)";/g)].map(match => match[1]);
    expect(guide).toEqual(imports);
    expect(historical).not.toContain("#free-study");
    expect(historical).not.toContain("max-width: 354px");
    expect(presentation).toContain(".us-page #free-study { scroll-margin-top: calc(var(--us-header-height) + 16px); margin-bottom: 32px; }");
    expect(presentation).toContain(".us-page #free-study > .us-kicker { margin-bottom: 7px; }");
  });

  it.each([320, 354, 390, 510, 768, 1280])("preserves computed presentation and tap targets at %ipx without requests", async width => {
    const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block" });
    // Chromium only parses inline local CSS/HTML; abort every potential request.
    await context.route("**/*", route => route.abort());
    const page = await context.newPage();
    try {
      // Cover component CSS loaded both before and after the layout dependency.
      for (const css of [historical + presentation + catalogue + components, components + historical + presentation + catalogue]) {
        await page.setContent(`<!doctype html><html><head><style>body{margin:0}*{box-sizing:border-box}${css}</style></head><body>${markup}</body></html>`);
        const font = (selector: string) => page.locator(selector).evaluate(node => getComputedStyle(node).fontSize);
        expect(await font("#direct-copy")).toBe("17.28px");
        expect(await font(".course-path-intro")).toBe(width <= 640 ? "16px" : "21px");
        expect(await font(".homepage-hero-note")).toBe("14.88px");
        expect(await font(".homepage-product-demo__eyebrow")).toBe("12px");
        expect(await font(".homepage-product-demo__question")).toBe(width <= 480 ? "16px" : "17px");
        expect(await font("#feedback-copy")).toBe("13px");
        expect(await font(".homepage-product-demo__first-attempt")).toBe("12px");
        expect(await font(".practice-solution-tip")).toBe("12px");
        expect(await font("#pump-caption")).toBe("12px");
        expect(await font("#pump-copy")).toBe("15px");
        expect(await font("#tutor-copy")).toBe("15px");
        expect(await font("#course-copy")).toBe("15.36px");
        const study = await page.locator("#free-study").evaluate(node => {
          const style = getComputedStyle(node);
          return { scroll: style.scrollMarginTop, margin: style.marginBottom };
        });
        expect(study).toEqual({ scroll: "84px", margin: "32px" });
        expect(await page.locator("#free-study > .us-kicker").evaluate(node => getComputedStyle(node).marginBottom)).toBe("7px");
        const nav = await page.locator(".us-subnav .us-main").evaluate(node => {
          const style = getComputedStyle(node);
          return { display: style.display, padding: style.paddingLeft, gap: style.gap, columns: style.gridTemplateColumns.split(" ").length };
        });
        expect(nav.display).toBe(width <= 354 ? "grid" : "flex");
        if (width <= 354) expect(nav.columns).toBe(2);
        if (width <= 510) expect(nav).toMatchObject({ padding: "8px", gap: "0px" });
        // Font widths differ between machines and phones. Check the row with the
        // default font and again with letters set much wider.
        for (const spacing of ["0", ".12em"]) {
          await page.addStyleTag({ content: `.us-subnav a { letter-spacing: ${spacing}; }` });
          const links = await page.locator(".us-subnav a").evaluateAll(nodes => nodes.map(node => {
            const box = node.getBoundingClientRect();
            return { height: box.height, left: box.left, right: box.right, top: box.top, clipped: node.scrollWidth > node.clientWidth + 1 };
          }));
          expect(links).toHaveLength(4);
          if (width > 354 && width <= 510) expect(new Set(links.map(link => link.top)).size).toBe(1);
          for (const link of links) {
            expect(link.height).toBeGreaterThanOrEqual(44);
            expect(link.left).toBeGreaterThanOrEqual(0);
            expect(link.right).toBeLessThanOrEqual(width);
            expect(link.clipped).toBe(false);
          }
        }
      }
    } finally { await context.close(); }
  }, 20000);
});
