import { getPracticeGuidePath } from "../lib/practiceResources";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, expect, it } from "vitest";
import { readFileSync } from "node:fs";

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
  // Split builds also emit lab and tutor CSS. Match the /stdin.js entry loaded by the fixture.
  const entryStyles = result.outputFiles.find(file => file.path.endsWith("/stdin.css"));
  if (!entryStyles) throw new Error("Missing guide fixture entry stylesheet");
  css = ["FullSiteRedesign", "TeamsRedesign", "LearningRedesign"].map(name => readFileSync("client/src/styles/" + name + ".css", "utf8")).join("\n")
    + entryStyles.text;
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

it.each([
  ["AK", "wpi-class1-wastewater", "/wpi-class1-wastewater"],
  ["TX", "tx-wastewater-treatment-c", "/us/practice/tx-wastewater-treatment-c"],
])("returns from the reading guide to %s %s until the learner changes course", async (state, key, path) => {
  await fixture(390, async page => {
    const href = getPracticeGuidePath(path, `country=US&state=${state}&token=ignore`);
    await page.goto("https://echelonpass.com" + href);
    const picker = page.getByLabel("Practice course");
    const practice = page.locator(".guide-nav__course a");
    expect(await picker.inputValue()).toBe(key);
    expect(await practice.getAttribute("href")).toBe(`${path}?country=US&state=${state}&source=process-guides&module=Treatment+Process`);
    await picker.selectOption("");
    expect(await practice.getAttribute("href")).toBe(`/us/courses?state=${state}&stream=wastewater-treatment`);
  });
}, 15000);

it("keeps a fresh US guide choice empty when course hints disagree", async () => {
  await fixture(1440, async page => {
    const search = "country=US&state=AK&course=wpi-class1-wastewater";
    for (const extra of ["", "&state=TX&stream=wastewater-treatment", "&stream=water-treatment",
      "&stream=wastewater-treatment&course=wpi-class2-wastewater", "&stream=wastewater-treatment&province=BC"]) {
      await page.goto("https://echelonpass.com/wastewater?" + search + extra);
      expect(await page.getByLabel("Practice course").inputValue()).toBe("");
    }
  });
}, 15000);

it("refreshes an open Missouri guide at midnight Central without resetting the chosen course", async () => {
  await fixture(390, async page => {
    const change = Date.parse("2027-01-01T06:00:00Z");
    await page.clock.install({ time: change - 120_000 });
    await page.goto("https://echelonpass.com/process?country=US&state=MO");
    const picker = page.getByLabel("Practice course");
    await picker.selectOption("mo-water-treatment");
    const choices = () => picker.locator("option").evaluateAll(options =>
      options.map(option => (option as HTMLOptionElement).value).filter(Boolean).sort());
    expect(await choices()).toEqual(["mo-water-treatment"]);
    await page.clock.fastForward(121_000);
    expect(await choices()).toEqual([
      "mo-water-treatment", "us-class1-water", "wpi-class2-water", "wpi-class3-water", "wpi-class4-water",
    ]);
    expect(await picker.inputValue()).toBe("mo-water-treatment");
    await picker.selectOption("us-class1-water");
    expect(await page.locator(".guide-nav__course a").getAttribute("href"))
      .toBe("/us-class1-water?country=US&state=MO&source=process-guides");
  });
}, 15000);

it.each([
  [390, "/class3-water", "", "ontario", "3"],
  [1280, "/oit-ww", "", "ontario", "oit"],
  [390, "/wpi-class4-water-coll", "province=BC", "wpi", "4"],
  [1280, "/class2-water-dist", "", "ontario", "2"],
] as const)("returns Canadian guide feedback at %i px to %s without resetting saved preferences",
  async (width, path, search, family, grade) => {
    await fixture(width, async page => {
      const host = "echeloninstitute.ca";
      const guide = getPracticeGuidePath(path, search, host)!;
      await page.goto("https://" + host + guide);
      const jurisdiction = page.getByLabel("Exam jurisdiction");
      const level = page.getByLabel("Certification level");
      const target = async () => new URL((await page.locator(".guide-nav__course a").getAttribute("href"))!, page.url());
      expect(await jurisdiction.inputValue()).toBe(family);
      expect(await level.inputValue()).toBe(grade);
      expect((await target()).pathname).toBe(path);
      if (search) expect((await target()).searchParams.get("province")).toBe("BC");
      await page.goto("https://" + host + "/process");
      expect(await jurisdiction.inputValue()).toBe("ontario");
      expect(await level.inputValue()).toBe("1");
      await page.goto("https://" + host + guide);
      await level.selectOption("1");
      expect(await jurisdiction.inputValue()).toBe(family);
      expect(await level.inputValue()).toBe("1");
      expect((await target()).pathname).not.toBe(path);
    });
  });

it.each([
  ["MN", "/us/practice/mn-water-supply", "mn-water-supply"],
  ["IL", "/us/practice/il-water-supply", "il-water-supply"],
])("fits the %s course picker on a phone and returns to the combined water pass", async (state, path, key) => {
  await fixture(390, async page => {
    const host = "echelonpass.com";
    for (const query of ["", `country=US&state=${state}&stream=water-distribution`]) {
      const guide = getPracticeGuidePath(path, query, host);
      expect(guide).toBeTruthy();
      await page.goto("https://" + host + guide);
      const picker = page.getByLabel("Practice course");
      await picker.waitFor();
      expect(await picker.inputValue()).toBe(key);
      expect(await picker.evaluate(el => {
        const box = el.getBoundingClientRect();
        return box.left >= 0 && box.right <= window.innerWidth;
      })).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
      const target = new URL((await page.locator(".guide-nav__course a").getAttribute("href"))!, page.url());
      expect(target.pathname).toBe(path);
      expect(target.searchParams.get("state")).toBe(state);
      expect(target.searchParams.get("stream")).toBe(query ? "water-distribution" : null);
    }
  });
});

it("preserves the original collection grade when opening a related treatment lab", async () => {
  await fixture(390, async page => {
    const url = "https://echelonpass.com/wastewater?country=US&state=MA&course=us-ww-collection&stream=wastewater-collection&editionGrade=III";
    await page.goto(url);
    const lab = page.locator('.guide-nav a[href^="/process-lab"]');
    const params = new URL((await lab.getAttribute("href"))!, url).searchParams;
    expect(params.get("stream")).toBe("wastewater-collection");
    expect(params.get("editionGrade")).toBe("III");
    expect(await page.locator('.guide-nav__course a[href^="/us/wastewater/"]').count()).toBe(0);
    await page.goto(url.replace("/wastewater?", "/collection-guide?resume=1&") + "&stream=wastewater-treatment");
    expect(await lab.getAttribute("href")).not.toContain("editionGrade=");
  });
});
