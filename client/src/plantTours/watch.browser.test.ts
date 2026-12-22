import { readFileSync } from "node:fs";
import { afterAll, beforeAll, expect, it } from "vitest";
import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";

let browser: Browser;
let html: string;

beforeAll(async () => {
  const result = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", outfile: "watch.js",
    define: { "process.env.NODE_ENV": '"production"', "import.meta.env": '{"VITE_PLANT_FILM_BASE":"/films"}' },
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    plugins: [{
      name: "isolate-tour",
      setup(builder) {
        builder.onResolve({ filter: /^@\/(components\/(LandingNav|SiteFooter)|lib\/trpc)$/ }, ({ path }) =>
          ({ path, namespace: "fixture" }));
        builder.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({
          contents: `
            export default function Layout(){ return null; }
            window.counted = [];
            export const trpc = { funnelAnalytics: { track: { useMutation: () => ({
              mutate: ({action}) => window.counted.push(action)
            }) } } };
          `,
        }));
      },
    }],
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import { createRoot } from "react-dom/client";
      import { Route } from "wouter";
      import { SiteLanguageProvider } from "./client/src/lib/siteLanguage";
      import Gallery from "./client/src/pages/PlantTours";
      import Watch from "./client/src/pages/PlantTourWatch";
      createRoot(document.getElementById("root")).render(
        <SiteLanguageProvider>
          <Route path="/plant-tours" component={Gallery}/>
          <Route path="/plant-tours/:slug" component={Watch}/>
        </SiteLanguageProvider>
      );
    ` },
  });
  const script = result.outputFiles.find(f => f.path.endsWith(".js"))!.text;
  const css = result.outputFiles.find(f => f.path.endsWith(".css"))!.text;
  html = `<!doctype html><style>body{margin:0}.sr-only{position:absolute;width:1px;overflow:hidden}${css}</style><div id="root"></div><script>${script.replace(/<\/script/gi, "<\\/script")}</script>`;
  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || chromium.executablePath(),
    args: ["--no-sandbox", "--disable-webgl"],
  });
}, 30000);
afterAll(async () => browser?.close());

for (const width of [320, 1280]) {
  it(`opens an inline watch page, keeps transcript and study available after film failure at ${width}px`, async () => {
    const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block" });
    const page = await context.newPage();
    page.setDefaultTimeout(4500);
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    const mp3 = readFileSync("client/public/plant-tours/audio/saskatoon-recovery.mp3");
    await context.route("**/*", route => {
      if (route.request().resourceType() === "document") return route.fulfill({ contentType: "text/html", body: html });
      if (route.request().url().endsWith("/audio/saskatoon-recovery.mp3")) {
        const range = route.request().headers().range;
        const start = Number(/^bytes=(\d+)/.exec(range)?.[1] ?? 0);
        return route.fulfill({
          status: range ? 206 : 200, body: mp3.subarray(start), contentType: "audio/mpeg",
          headers: { "accept-ranges": "bytes", "content-range": `bytes ${start}-${mp3.length - 1}/${mp3.length}` },
        });
      }
      return route.abort();
    });
    const origin = "https://tours.echelon.test";
    const watch = "/plant-tours/saskatoon-recovery";
    await page.goto(origin + "/plant-tours");
    await page.locator(`.pt-study-link[href="${watch}"]`).click();
    await page.locator(".pt-inline video").waitFor();
    expect(page.url()).toBe(origin + watch);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    expect(await page.locator("dialog").count()).toBe(0);
    expect(await page.locator("h1").textContent()).toContain("From clogged pipes");
    expect(await page.locator("video").getAttribute("src")).toBe("/films/cutaway-saskatoon-recovery.mp4");
    expect(await page.locator("link[rel=canonical]").getAttribute("href")).toBe("https://echeloninstitute.ca" + watch);
    expect(await page.locator("script[data-structured-data]").textContent()).toContain("VideoObject");
    await page.locator(".pt-warning").waitFor();
    await page.locator(".pt-extras summary").click();
    expect(await page.locator(".pt-extras details").textContent()).toContain("ammonium and phosphate");
    await page.locator(".pt-review summary").click();
    expect(await page.locator(".pt-review details p").textContent()).toContain("obstruct flow");
    expect(await page.locator(".pt-review a").getAttribute("href")).toBe("/equipment-lab/sludge-thickener");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.waitForFunction(() => (window as any).counted.length === 2);
    expect(await page.evaluate(() => (window as any).counted)).toEqual(["viewed", "answer_revealed"]);

    await page.evaluate(() => localStorage.setItem("echelon-site-language", "fr"));
    await page.goto(origin + watch + "?t=32&edition=interactive");
    await page.locator(".pt-equipment").waitFor();
    expect(await page.locator("h1").textContent()).toContain("struvite");
    await page.waitForFunction(() => { const el = document.querySelector("audio")!; return el.readyState >= 1 && !el.seeking; });
    expect(await page.locator("audio").evaluate((el: HTMLAudioElement) => el.currentTime)).toBeCloseTo(32, 1);
    expect(await page.locator(".pt-chapters [aria-current]").textContent()).toContain("Crystallization");
    expect(await page.locator("audio").evaluate((el: HTMLAudioElement) => el.paused)).toBe(true);
    await page.locator(".pt-play").click();
    await page.waitForFunction(() => (window as any).counted.includes("started"));
    await page.locator(".pt-play").click();
    await page.locator(".pt-play").click();
    await page.waitForFunction(() => !document.querySelector("audio")!.paused);
    expect(await page.evaluate(() => (window as any).counted)).toEqual(["viewed", "started"]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    expect(errors).toEqual([]);
    await context.close();
  }, 30000);
}
