import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

let browser: Browser;
const scripts = new Map<string, string>();
let css: string;

beforeAll(async () => {
  const result = await build({
    external: ["*.ttf", "*.woff", "*.woff2"],
    absWorkingDir: process.cwd(), bundle: true, write: false, format: "esm", jsx: "automatic", splitting: true, outdir: "/guide-fixture",
    define: { "process.env.NODE_ENV": '"production"' },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React from 'react'; import {createRoot} from 'react-dom/client';
      import {Route, Switch} from 'wouter';
      import {SiteLanguageProvider} from './client/src/lib/siteLanguage';
      import MathPractice from './client/src/pages/MathPractice';
      import CareerMap from './client/src/pages/CareerMap';
      import Guides from './client/src/pages/Guides';
      import Process from './client/src/pages/Process';
      import Wastewater from './client/src/pages/Wastewater';
      import Distribution from './client/src/pages/WaterDistribution';
      import Collection from './client/src/pages/WastewaterCollection';
      createRoot(document.getElementById('root')).render(<SiteLanguageProvider><Switch>
        <Route path="/process" component={Process}/><Route path="/wastewater" component={Wastewater}/>
        <Route path="/distribution-guide" component={Distribution}/><Route path="/collection-guide" component={Collection}/>
        <Route path="/career" component={CareerMap}/>
        <Route path="/math-practice" component={MathPractice}/>
        <Route path="/guides" component={Guides}/>
      </Switch></SiteLanguageProvider>);` },
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    plugins: [{ name: "offline", setup(builder) {
      // Private recorder dispatch is covered by the real identity fixture. This
      // visual fixture has no tRPC provider and must not construct a real client.
      builder.onResolve({ filter: /\/LabIdentityBoundary$/ }, args => ({ path: args.path, namespace: "boundary" }));
      builder.onLoad({ filter: /.*/, namespace: "boundary" }, () => ({ loader: "js", contents: "export const LabIdentityBoundary=({children})=>children;" }));
      builder.onResolve({ filter: /(?:lib\/trpc|_core\/hooks\/useAuth|lib\/webglSupport)$/ }, args => ({ path: args.path, namespace: "fixture" }));
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({ loader: "js", contents:
        args.path.endsWith("useAuth") ? "export const useAuth=()=>({user:null,isAuthenticated:false});"
        : args.path.endsWith("webglSupport") ? "export const supportsWebGL2=()=>false;"
        : `export const trpc=new Proxy({}, {get:()=>new Proxy({}, {get:()=>({
           useQuery:({bankKey}={})=>({data:{bankKey,modules:bankKey==="class1-water" ? ["Filtration"] : ["Treatment Process"],email:null},isLoading:false}),
           useMutation:()=>({mutate:()=>{throw Error("Unexpected write")},isPending:false})
        })})});` }));
    } }],
  });
  for (const file of result.outputFiles) if (file.path.endsWith(".js")) scripts.set("/" + file.path.split("/").pop(), file.text);
  // The lab link uses Tailwind utilities alongside the redesign styles.
  const require = createRequire(`${process.cwd()}/package.json`);
  const { compile } = createRequire(require.resolve("@tailwindcss/vite"))("@tailwindcss/node");
  const sheet = await compile('@import "tailwindcss";', { base: process.cwd(), onDependency() {} });
  const nav = readFileSync("client/src/components/GuideNav.tsx", "utf8");
  css = sheet.build([...new Set(nav.match(/[a-zA-Z0-9_:-]+/g) ?? [])])
    + ["FullSiteRedesign", "TeamsRedesign", "LearningRedesign"].map(name => readFileSync("client/src/styles/" + name + ".css", "utf8")).join("\n")
    + result.outputFiles.find(file => file.path.endsWith(".css"))!.text;
  browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || chromium.executablePath(), args: ["--no-sandbox"] });
}, 30000);
afterAll(async () => { await browser?.close(); });

async function fixture(width: number, check: (page: Page) => Promise<void>) {
  const context = await browser.newContext({ viewport: { width, height: 850 }, serviceWorkers: "block", reducedMotion: "reduce" });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await context.route("**/*", route => {
    const request = route.request();
    const script = scripts.get(new URL(request.url()).pathname);
    if (script && request.resourceType() === "script") return route.fulfill({ contentType: "text/javascript", body: script });
    return request.resourceType() === "document"
      ? route.fulfill({ contentType: "text/html", body: `<!doctype html><style>body{margin:0}*{box-sizing:border-box}${css}</style><div class="echelon-system-shell" id="root"></div><script type="module" src="/stdin.js"></script>` })
      : route.abort();
  });
  try {
    await check(page);
    expect(errors).toEqual([]);
  } finally { await context.close(); }
}

it.each(["/math-practice", "/career"])("preserves the public canonical for %s", async path => {
  await fixture(390, async page => {
    await page.goto("https://echeloninstitute.ca" + path);
    expect(await page.locator('meta[name="robots"]').getAttribute("content")).toBe("index, follow");
    expect(await page.locator('link[rel="canonical"]').getAttribute("href")).toBe("https://echeloninstitute.ca" + path);
    if (path === "/math-practice") {
      const tips = await page.locator(".math-tip").allTextContents();
      expect(tips.join(" ")).toContain("final units");
      expect(tips.join(" ")).not.toMatch(/examiners award partial marks/i);
    }
  });
});

it.each(["/process", "/wastewater", "/distribution-guide", "/collection-guide"])(
  "keeps the public %s guide discoverable after React mounts",
  async path => {
    await fixture(390, async page => {
      await page.goto("https://echeloninstitute.ca" + path);
      const robots = page.locator('meta[name="robots"]');
      expect(await robots.getAttribute("content")).toBe("index, follow");
      expect(await page.locator('link[rel="canonical"]').getAttribute("href")).toBe("https://echeloninstitute.ca" + path);
      expect(await page.getByRole("heading", { level: 1 }).count()).toBe(1);
      await page.goto("https://echeloninstitute.ca" + path + "?resume=1");
      expect(await robots.getAttribute("content")).toBe("noindex, nofollow");
      expect(await page.locator('link[rel="canonical"]').count()).toBe(0);
    });
  }
);

it("opens a searched topic with the keyboard and returns to the last saved step", async () => {
  await fixture(390, async page => {
    await page.goto("https://guide.test/guides");
    const search = page.getByRole("searchbox");
    await search.fill("filtration");
    await page.getByRole("link", {name:"Filtration",exact:true}).press("Enter");
    await page.getByRole("button", {name:"Bookmark this topic"}).press("Space");
    await page.getByRole("button", {name:"Mark complete"}).click();
    expect(await page.locator(".guide-nav__course a").getAttribute("href")).toBe("/class1-water?source=process-guides&module=Filtration");
    await page.getByLabel("Certification level").selectOption("2");
    expect(await page.locator(".guide-nav__course a").getAttribute("href")).toBe("/class2-water?source=process-guides&module=Treatment+Process");
    await page.getByRole("button", {name:"Practise this topic"}).click();
    const quiz = page.locator("[data-study-questions]");
    await quiz.getByRole("radio").first().check();
    await quiz.getByRole("button", {name:/check answer|confirm answer/i}).click();
    await quiz.getByText(/Trapped solids/).first().waitFor();
    await page.getByRole("link", {name:"All guides",exact:true}).click();
    await page.getByRole("button", {name:/Saved \(1\)/}).click();
    expect(await page.locator(".guide-library-card").count()).toBe(1);
    expect(await page.locator(".guide-library-progress").textContent()).toContain("1 of 41");
    await page.getByRole("link", {name:"Continue learning"}).press("Enter");
    expect(await page.locator(".guide-nav__progress strong").innerText()).toBe("Filtration");
    expect(await page.getByLabel("Certification level").inputValue()).toBe("2");
  });
}, 20000);

it("finds each lab activity on a phone without forwarding private search fields", async () => {
  await fixture(390, async page => {
    await page.goto("https://echelonpass.com/guides?state=GA&course=us-class1-water&token=ignore&tab=calc");
    const search = page.getByRole("searchbox");
    const jar = page.getByRole("link", {name:"Run a jar test"});
    const meter = page.getByRole("link", {name:"Check turbidity"});
    for (const [term,tab,title] of [
      ["SVI","settling","Test sludge settling"],
      ["DPD","residual","Check chlorine residual"],
      ["BOD5","oxygen","Review DO and BOD₅"],
      ["conductivity","probes","Check pH and conductivity"],
    ]) {
      await search.fill(term);
      expect(await page.getByRole("link",{name:title}).getAttribute("href")).toBe("/lab?tab="+tab+"&state=GA&country=US&course=us-class1-water");
      expect(await page.locator(".guide-library-status").innerText()).toContain("1 lab activity");
    }
    await search.fill("nephelometer");
    expect(await meter.getAttribute("href")).toBe("/lab?tab=turbidity&state=GA&country=US&course=us-class1-water");
    expect(await jar.count()).toBe(0);
    expect(await page.locator(".guide-library-status").innerText()).toContain("1 lab activity");
    expect(await page.locator(".guide-library-status").innerText()).not.toContain("Try another topic");
    await search.fill("alum");
    expect(await jar.getAttribute("href")).toBe("/lab?state=GA&country=US&course=us-class1-water");
    expect(await meter.count()).toBe(0);
  });
}, 15000);

it("keeps US practice in the chosen state and ignores Canadian class preferences", async () => {
  await fixture(1440, async page => {
    await page.goto("https://echelonpass.com/guides?country=US&state=GA&token=ignore");
    await page.getByRole("link", {name:/How does a clarifier/}).click();
    expect(await page.locator(".guide-nav__course a").getAttribute("href")).toBe("/us/courses?state=GA&stream=wastewater-treatment");
    await page.getByLabel("Practice course").selectOption("wpi-class1-wastewater");
    expect(await page.locator(".guide-nav__course a").getAttribute("href")).toBe("/wpi-class1-wastewater?country=US&state=GA&source=process-guides&module=Treatment+Process");
    await page.goto("https://echelonpass.com/wastewater?country=US&state=TX");
    await page.getByLabel("Practice course").selectOption("tx-wastewater-treatment-c");
    expect(await page.locator(".guide-nav__course a").getAttribute("href")).toBe("/us/practice/tx-wastewater-treatment-c?country=US&state=TX&source=process-guides&module=Treatment+Process");
  });
}, 15000);

it("keeps process diagram labels accessible with Enter and Space in every flow guide", async () => {
  await fixture(1440, async page => {
    for (const path of ["/process", "/wastewater", "/distribution-guide", "/collection-guide"]) {
      await page.goto("https://guide.test" + path + "?resume=1");
      const label = page.locator("svg rect[role=button]").first();
      await label.press("Enter");
      expect(await label.getAttribute("aria-pressed")).toBe("true");
      await label.press("Space");
      expect(await label.getAttribute("aria-pressed")).toBe("false");
    }
  });
}, 25000);

it("retains study selections within the tab when device storage is unavailable", async () => {
  await fixture(320, async page => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", { get: () => { throw new Error("Disabled"); } });
    });
    await page.goto("https://guide.test/process?resume=1&step=filtration");
    await page.getByLabel("Exam jurisdiction").selectOption("wpi");
    await page.getByLabel("Certification level").selectOption("3");
    expect(await page.locator(".guide-nav__course a").getAttribute("href")).toContain("/wpi-class3-water?");
    await page.getByRole("button", {name:"Mark complete"}).click();
    await page.getByRole("link", {name:"All guides",exact:true}).click();
    expect(await page.locator(".guide-library-progress").textContent()).toContain("1 of 41 topics complete · Until this page reloads");
  });
}, 15000);

it("ignores retired and duplicate topic IDs and respects the French interface", async () => {
  await fixture(320, async page => {
    await page.addInitScript(() => {
      localStorage.setItem("echelon-site-language", "fr");
      localStorage.setItem("echelon_process_guides_v1", JSON.stringify({guides: {
        "drinking-water": { completedStepIds: ["intake", "retired", "intake"], bookmarkedStepIds: 3, lastStepId: "retired" },
      }}));
    });
    await page.goto("https://guide.test/guides");
    expect(await page.locator(".guide-library-progress").textContent()).toContain("1 sujet terminé sur 41");
    expect(await page.getByRole("button", {name:"Enregistrés (0)"}).isVisible()).toBe(true);
    expect(await page.getByRole("link", {name:"Reprendre l’étude"}).count()).toBe(0);
    await page.getByRole("searchbox").fill("décantation des boues");
    expect(await page.getByRole("link", {name:"Observer la décantation des boues"}).getAttribute("href")).toBe("/lab?tab=settling");
    await page.getByRole("searchbox").fill("néphélomètre");
    expect(await page.getByRole("link", {name:"Vérifier la turbidité"}).getAttribute("href")).toBe("/lab?tab=turbidity");
  });
}, 15000);

it("opens both municipal guides, resumes a network topic and preserves the US state through a stream change",async()=>{
 await fixture(390,async page=>{
  for(const [route,unit,title] of [["distribution-guide","reservoir","Elevated storage"],["collection-guide","force","Force main"]]){
   await page.goto("https://guide.test/"+route);
   await page.locator(".pl-stages button").filter({hasText:title}).click();
   const link=page.locator(".pl-lesson a");
   expect(await link.getAttribute("href")).toContain("/"+route+"?resume=1");
   await page.getByRole("button",{name:"Bookmark unit"}).click();
   await page.goto("https://guide.test/guides");
   expect(await page.locator(".guide-library-resume a").getAttribute("href")).toContain("unit="+unit);
  }
  await page.goto("https://echelonpass.com/guides?country=US&state=NY&stream=wastewater-treatment&token=ignore");
  const link=await page.getByRole("link",{name:"Water Distribution",exact:true}).first().getAttribute("href");
  const query=new URL(link!,"https://echelonpass.com").searchParams;
  // The US origin has its own local progress and opens at the network overview.
  expect(Object.fromEntries(query)).toEqual({country:"US",state:"NY",stream:"water-distribution",plant:"supply"});
 });
},25000);

it.each([390, 1366])("restores the filtered guide and focus with Back and All guides at %i", async width => {
  await fixture(width, async page => {
    await page.goto("https://guide.test/guides");
    const search = page.getByRole("searchbox");
    await search.fill("filtration");
    const result = page.getByRole("link", { name: "Filtration", exact: true });
    await result.click({timeout: 1200});
    const all = page.getByRole("link", { name: "All guides", exact: true });
    await all.waitFor();
    await page.goBack();
    expect(await search.inputValue()).toBe("filtration");
    await page.waitForFunction(() => document.activeElement?.querySelector("span")?.textContent === "Filtration", undefined, { timeout: 1200 });
    const offset = await result.evaluate(element => element.getBoundingClientRect().top);
    await result.click({timeout: 1200});
    expect(await page.evaluate(() => history.state.guideList.offset)).toBeCloseTo(offset, 0);
    await page.getByRole("button", { name: "Bookmark this topic" }).click();
    await all.click();
    expect(await search.inputValue()).toBe("filtration");
    const saved = page.getByRole("button", { name: /Saved \(1\)/ });
    await saved.click({ timeout: 1200 });
    await page.locator(".guide-library-card details a").filter({ hasText: "Filtration" }).click();
    await all.waitFor();
    expect(await page.locator(".guide-nav__actions a").evaluate(a => getComputedStyle(a).backgroundColor)).toBe("rgb(255, 255, 255)");
    await all.click();
    expect(await saved.getAttribute("aria-pressed")).toBe("true");
    expect(await search.inputValue()).toBe("filtration");
    expect(page.url()).not.toContain("filtration");
    await page.reload();
    expect(await search.inputValue()).toBe("filtration");
    await page.getByRole("button", { name: "Show all" }).click();
    expect(await search.inputValue()).toBe("");
    expect(await page.locator(".guide-library-card").count()).toBe(7);
  });
});
