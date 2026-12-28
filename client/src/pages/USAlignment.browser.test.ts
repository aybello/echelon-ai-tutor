import { afterAll, beforeAll, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { practice as regionalPractice } from "@/lib/neweaPractice";
import { readFileSync } from "node:fs";

let browser: Browser;
const scripts = new Map<string, string>();
let css: string;

beforeAll(async () => {
  const result = await build({
    absWorkingDir: process.cwd(), loader: { ".woff2": "empty", ".woff": "empty", ".ttf": "empty" },
    bundle: true, write: false, format: "esm", jsx: "automatic", splitting: true, outdir: "/us-alignment-fixture",
    define: { "process.env.NODE_ENV": '"production"' },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React from 'react'; import {createRoot} from 'react-dom/client';
      import {Route, Switch} from 'wouter';
      // CSS @imports in the raw index stylesheet are blocked by this fixture.
      import './client/src/styles/TeamsRedesign.css';
      import SiteNav from './client/src/components/SiteNav';
      import USResources from './client/src/pages/USResources';
      import Formulas from './client/src/pages/Formulas';
      import FormulasUsClass1 from './client/src/pages/FormulasUsClass1';
      import About from './client/src/pages/About';
      import USTeams from './client/src/pages/USTeams';
      import USLanding from './client/src/pages/USLanding';
      import USStates from './client/src/pages/USStates';
      import USStatePage from './client/src/pages/USStatePage';
      import USCourses from './client/src/pages/USCourses';
      import SeoLandingPage from './client/src/pages/SeoLandingPage';
      createRoot(document.getElementById('root')).render(<Switch>
        <Route path='/about' component={About}/>
        <Route path='/formulas' component={Formulas}/>
        <Route path='/us/formulas' component={Formulas}/>
        <Route path='/formulas-us-class1' component={FormulasUsClass1}/>
        <Route path='/dashboard'>{()=><div className='us-page'><SiteNav currentPath='/dashboard'/></div>}</Route><Route path='/' component={USLanding}/><Route path='/us/resources' component={USResources}/><Route path='/us/teams' component={USTeams}/><Route path='/teams' component={USTeams}/><Route path='/us' component={USLanding}/><Route path='/us/states' component={USStates}/>
        <Route path='/us/states/:slug' component={USStatePage}/><Route path='/us/courses' component={USCourses}/>
        <Route path='/courses/:courseKey' component={SeoLandingPage}/>
      </Switch>);` },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    plugins: [{ name: "isolate-external-services", setup(builder) {
      builder.onResolve({ filter: /(?:lib\/trpc|_core\/hooks\/useAuth)$/ }, args => ({ path: args.path, namespace: "fixture" }));
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({ loader: "js", contents: args.path.endsWith("useAuth")
        ? "export const useAuth=()=>({user:null,isAuthenticated:false});"
        : `const utils = {client:{nyGrade:{}}};
          export const trpc = new Proxy({}, {get:(_, key)=>key === 'useUtils' ? () => utils :
          key === "usTeam" ? {
            offer:{useQuery:()=>({isLoading:false,isError:location.hostname === "unavailable.example.test",data:["offer.example.test","unavailable.example.test"].includes(location.hostname)
              ? {tiers:["stream-water","stream-wastewater","stream-wastewater-coll","all-access"],manager:null}
              : null})},
            flexCheckout:{useMutation:()=>({mutateAsync:async()=>{throw new Error("Unexpected Flex checkout")},isPending:false})},
            requestCode:{useMutation:()=>({mutateAsync:async()=>({sent:true})})},
            verifyCode:{useMutation:()=>({mutateAsync:async()=>({proof:"fixture"})})},
          } : new Proxy({}, {get:()=>({
          useQuery:()=>({data:{products:location.hostname === "listed.example.test"
            ? [{ key:"us-ww-collection", questionCount:617 }] : [],email:null},isLoading:false,isError:false}),
          useMutation:()=>({mutate:()=>{throw new Error('Unexpected write in read-only UI test')},isPending:false})
        })})});` }));
    } }],
  });
  // Keep the real pump scene lazy, as in the app. Inlining Three.js in every
  // document turned a simple link navigation into a multi-megabyte HTML parse.
  for (const file of result.outputFiles) {
    if (file.path.endsWith(".js")) scripts.set("/" + file.path.split("/").pop(), file.text);
  }
  // Split builds can emit a lazy lesson's stylesheet before the entry sheet.
  // Pair the landing page and finder styles with the /stdin.js document below.
  const entryStyles = result.outputFiles.find(file => file.path.endsWith("/stdin.css"));
  if (!entryStyles) throw new Error("Missing US alignment fixture entry stylesheet");
  css = readFileSync("client/src/index.css", "utf8") + entryStyles.text;
  browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || chromium.executablePath(), args: ["--no-sandbox", "--disable-webgl"] });
}, 30000);
afterAll(async () => { await browser?.close(); });

async function fixture(path: string, width: number, check: (page: Page) => Promise<void>, host = "us-alignment.echelon.test", initialTime?: Date) {
  // Exercise the selectable fallback in navigation tests. Even a paused
  // software renderer can block scroll and selection during initialization.
  // HomepagePump.browser.test.ts separately exercises WebGL and active rotation.
  const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block", reducedMotion: "reduce" });
  const page = await context.newPage();
  page.setDefaultTimeout(3000);
  if (initialTime) await page.clock.install({ time: initialTime });
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await context.route("**/*", route => {
    const request = route.request();
    const script = scripts.get(new URL(request.url()).pathname);
    // Shared CSS-only imports may emit an empty JavaScript module. Serving
    // that module lets the lazy guide and quiz chunks finish loading.
    if (script !== undefined && request.resourceType() === "script") return route.fulfill({ contentType: "text/javascript", body: script });
    return request.resourceType() === "document"
    ? route.fulfill({ contentType: "text/html", body: `<html><head><script id="initial-page-schema" type="application/ld+json">{"@type":"WebPage","name":"Initial document"}</script><style>body{margin:0}*{box-sizing:border-box}${css}</style></head><body><div id="root"></div><script type="module" src="/stdin.js"></script></body></html>` })
    : route.abort();
  });
  try {
    await page.goto(`https://${host}${path}`);
    await page.locator(".us-page, [data-region-hero], .public-redesign-seo, .formulas-page, .legacy-formula-page, .about-page").first().waitFor();
    await check(page);
    expect(errors).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  } catch (error) {
    if (errors.length) throw new Error(errors.join("\n"), { cause: error });
    throw error;
  } finally { await context.close(); }
}

it.each([
  ["OR", "wastewater-collection", "wpi-class3-water-coll", "Continuing inflow", "300 gpm"],
  ["MS", "wastewater-treatment", "wpi-class2-wastewater", "Basin inflow", "3 hr"],
  ["VA", "wastewater-treatment", "wpi-class1-wastewater", "Basin inflow", "3 hr"],
  ["SC", "wastewater-treatment", "wpi-class4-wastewater", "Basin inflow", "3 hr"],
  ["NV", "wastewater-collection", "wpi-class1-water-coll", "Continuing inflow", "300 gpm"],
  ["GA", "wastewater-treatment", "wpi-class3-wastewater", "Basin inflow", "3 hr"],
  ["AZ", "wastewater-treatment", "wpi-class1-wastewater", "Basin inflow", "3 hr"],
  ["AK", "wastewater-collection", "wpi-class4-water-coll", "Continuing inflow", "300 gpm"],
  ["TX", "wastewater-treatment", "tx-wastewater-treatment-c", "Basin inflow", "3 hr"],
  ["TX", "wastewater-collection", "tx-wastewater-collection-ii", "Continuing inflow", "300 gpm"],
])("opens the correct lesson and returns to the exact pass in %s %s", async (state, stream, key, label, value) => {
  const path = `/us/courses?state=${state}&stream=${stream}&usProduct=${key}`;
  await fixture(path, 320, async page => {
    const selected = page.locator(`[data-selected-course="${key}"]`);
    await selected.locator('a[href*="lesson=' + key + '"]').click();
    const lesson = page.locator(`[data-lesson="${key}"]`);
    await lesson.locator("summary").first().click();
    expect(await lesson.locator("output").innerText()).toContain(value);
    await lesson.getByRole("slider", { name: label }).press("ArrowRight");
    expect(await lesson.locator("output").innerText()).not.toContain(value);
    expect(await page.locator(".quiz-reading-page header h1").innerText()).not.toBe("");
    const lessonPath = '/us/courses?state=' + state + '&stream=' + stream + '&lesson=' + key;
    await lesson.getByRole("link", { name: "Start free practice" }).click();
    const quiz = page.locator(".practice-screen:has([data-testid=practice-question])");
    await quiz.waitFor();
    expect(page.url()).toContain(lessonPath + "&practice=guide-1");
    expect(await lesson.count()).toBe(0);
    expect(await quiz.locator("button.qs-option").count()).toBe(4);
    await quiz.locator("button.qs-option").first().click();
    await quiz.getByRole("button", { name: "Confirm Answer" }).click();
    await quiz.getByRole("button", { name: /next question/i }).waitFor();
    expect(await quiz.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("1");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await quiz.getByRole("link", { name: "← Return to lesson" }).click();
    await lesson.waitFor();
    expect(page.url()).toContain(lessonPath + "#free-exercises");
    await lesson.getByRole("link", { name: "View this course pass" }).click();
    await selected.locator(`[data-us-purchase="${key}"]`).waitFor();
    expect(new URL(page.url()).searchParams.get("state")).toBe(state);
  });
}, 15000);

it("keeps Alaska pond study free, with no commercial fallback on an ambiguous link", async () => {
  await fixture("/us/courses?state=AK&stream=wastewater-treatment", 390, async page => {
    await page.getByRole("link", { name: /open the free WWSP guide/i }).click();
    const lesson = page.locator('[data-lesson="wwsp"]');
    await lesson.getByRole("link", { name: "Start free practice" }).click();
    await page.getByTestId("practice-question").waitFor();
    expect(await page.locator("[data-us-purchase]").count()).toBe(0);
    await page.getByRole("link", { name: "← Return to lesson" }).click();
    await lesson.waitFor();
    const ambiguous = new URL(page.url());
    ambiguous.searchParams.set("usProduct", "wpi-class1-wastewater");
    await page.goto(ambiguous.href);
    await page.locator("main [role=alert]").waitFor();
    expect(await page.locator("[data-us-purchase], [data-lesson], [data-testid=practice-question]").count()).toBe(0);
  });
}, 15000);

for (const width of [320, 390, 768, 1440]) {
  it(`gives every US discovery page the site header, footer and title band within ${width}px`, async () => {
    for (const path of ["/us", "/us/states", "/us/states/texas", "/us/courses?state=TX&stream=water-distribution"]) {
      await fixture(path, width, async page => {
        expect(await page.locator(".echelon-site-header").count()).toBe(1);
        expect(await page.locator("h1").count()).toBe(1);
        expect(await page.locator("footer.site-footer").count()).toBe(1);
        // US pages have no second menu. The header and footer carry the same links.
        expect(await page.locator(".us-subnav, .us-footer").count()).toBe(0);
        for (const href of ["/us/states", "/us/courses", "/us/resources"]) {
          expect(await page.locator(`footer.site-footer a[href^="${href}"]`).count()).toBe(1);
        }
        const heading = await page.locator("h1").evaluate(element => {
          let band: Element | null = element;
          while (band && getComputedStyle(band).backgroundColor === "rgba(0, 0, 0, 0)" && getComputedStyle(band).backgroundImage === "none") band = band.parentElement;
          return { color: getComputedStyle(element).color, band: band && getComputedStyle(band).backgroundColor };
        });
        // The home page keeps its light hero. Everything else opens with one dark band.
        // The state page takes its colours from the shared parts, built without Tailwind here.
        if (path.includes("/texas")) expect(await page.locator("[data-region-hero]").getAttribute("class")).toContain("text-white");
        else if (path !== "/us") expect(heading).toEqual({ color: "rgb(255, 255, 255)", band: "rgb(11, 29, 48)" });
        expect(await page.locator("body").textContent()).not.toContain("398 Questions");
      });
    }
  }, 30000);
}

for (const width of [390, 1440]) it(`opens the selected quiz directly from the US homepage at ${width}px`, async () => {
  await fixture("/us", width, async page => {
    await page.getByLabel("1. State").selectOption("TX");
    await page.getByLabel("2. System").selectOption("water-treatment");
    await page.getByLabel("3. Level").selectOption("us-texas-class-d-water");
    expect(await page.getByRole("link", { name: "View Texas exam details", exact: true }).getAttribute("href")).toBe("/us/states/texas?stream=water-treatment&usProduct=us-texas-class-d-water");
    const start = page.getByRole("link", { name: "Try this course", exact: true });
    expect(await start.getAttribute("href")).toBe("/us-texas-class-d-water?country=US&state=TX");
    expect(await page.getByRole("button", { name: "View courses", exact: false }).count()).toBe(0);
    await start.click();
    await page.waitForURL("**/us-texas-class-d-water?country=US&state=TX", { waitUntil: "commit" });
  });
}, 20000);

it("keeps all contextual links aligned with visible finder selections", async () => {
  await fixture("/us?state=TX&stream=water-treatment", 1440, async page => {
    await page.getByLabel("1. State").selectOption("PA");
    await page.getByLabel("2. System").selectOption("water-distribution");
    const catalogue = "/us/courses?state=PA&stream=water-distribution";
    expect(await page.locator(".echelon-pricing-link").getAttribute("href")).toBe(`${catalogue}#course-prices`);
    expect(await page.locator("footer").getByRole("link", { name: "US courses", exact: true }).getAttribute("href")).toBe(catalogue);
    expect(await page.getByRole("link", { name: "Browse all US courses", exact: true }).getAttribute("href")).toBe("/us/courses");
  });
});

it("restores each preceding US finder selection through browser history", async () => {
  await fixture("/us?state=PA&stream=water-distribution", 390, async page => {
    await page.getByLabel("1. State").selectOption("TX");
    expect(await page.getByLabel("2. System").inputValue()).toBe("");
    await page.getByLabel("2. System").selectOption("wastewater-collection");
    await page.goBack({ waitUntil: "commit" });
    expect(await page.getByLabel("1. State").inputValue()).toBe("TX");
    expect(await page.getByLabel("2. System").inputValue()).toBe("");
    await page.goBack({ waitUntil: "commit" });
    expect(await page.getByLabel("1. State").inputValue()).toBe("PA");
    expect(await page.getByLabel("2. System").inputValue()).toBe("water-distribution");
    // Pennsylvania has one water distribution course, so it is shown directly with no level menu.
    expect(await page.getByLabel("3. Level").count()).toBe(0);
    expect(await page.locator("[data-finder-single-level]").count()).toBe(1);
    expect(await page.getByRole("link", { name: "Try this course", exact: true }).getAttribute("href")).toBe("/us/practice/pa-class-e-water-distribution?country=US&state=PA");
  });
});

it("retains the selected stream through state evidence and back to courses", async () => {
  await fixture("/us?state=TX&stream=wastewater-collection", 390, async page => {
    await page.getByRole("link", { name: "View Texas exam details", exact: true }).click();
    await page.waitForURL("**/us/states/texas?stream=wastewater-collection", { waitUntil: "commit" });
    await page.getByRole("link", { name: "View pricing", exact: true }).click();
    await page.waitForURL("**/us/courses?state=TX&stream=wastewater-collection#course-prices", { waitUntil: "commit" });
    expect(await page.getByRole("combobox", { name: /^Certification stream/ }).inputValue()).toBe("wastewater-collection");
    expect(await page.getByRole("link", { name: "View Texas exam details", exact: true }).getAttribute("href")).toBe("/us/states/texas?stream=wastewater-collection");
  });
}, 15000);

for (const width of [390, 1440]) {
  it(`takes Pricing directly to the regional price-and-access section at ${width}px`, async () => {
    await fixture("/us/courses?state=TX", width, async page => {
      if (width < 1000) await page.getByRole("button", { name: "Open navigation menu" }).click();
      await page.locator(width < 1000 ? ".echelon-mobile-pricing-link" : ".echelon-pricing-link").click();
      await page.waitForURL("**/us/courses?state=TX#course-prices", { waitUntil: "commit" });
      expect(await page.locator("#course-prices h2").textContent()).toBe("Course prices and access");
      const top = await page.locator("#course-prices").evaluate(element => element.getBoundingClientRect().top);
      expect(top).toBeGreaterThanOrEqual(68);
      expect(top).toBeLessThan(200);
      expect(await page.locator("[data-course-key]").first().textContent()).toContain("US$");
    });
  });
}

it("filters all stream links and retains valid state context", async () => {
  await fixture("/us?state=PA", 1440, async page => {
    const links = await page.locator(".us-stream-tile").evaluateAll(elements => elements.map(element => element.getAttribute("href")));
    expect(links).toHaveLength(4);
    for (const stream of ["water-treatment", "water-distribution", "wastewater-treatment", "wastewater-collection"]) {
      expect(links).toContain(`/us/courses?state=PA&stream=${stream}`);
    }
  });
});

it("keeps the mobile global menu in the US course path and supports dismissal", async () => {
  await fixture("/us/states/texas", 390, async page => {
    await page.getByRole("button", { name: "Open navigation menu" }).click();
    expect(await page.locator(".echelon-mobile-links a").allTextContents()).toEqual(["Teams", "Resources", "Jobs", "Blog"]);
    expect(await page.locator(".echelon-mobile-links a").evaluateAll(links => links.map(a => a.getAttribute("href")))).toEqual([
      "/us/teams?state=TX", "/us/resources?state=TX", "/us/jobs?state=TX", "/us/blog?state=TX",
    ]);
    expect(await page.locator(".echelon-mobile-menu").getByText("Course options").count()).toBe(0);
    expect(await page.locator(".echelon-mobile-pricing-link").getAttribute("href")).toBe("/us/courses?state=TX#course-prices");
    await page.getByRole("dialog", { name: "Explore Echelon" }).getByRole("button", { name: "Close navigation menu", exact: true }).click();
    expect(await page.locator(".echelon-mobile-menu").count()).toBe(0);
  });
});

it("keeps state directory search and empty recovery usable", async () => {
  await fixture("/us/states", 390, async page => {
    await page.getByLabel("Search states or authorities").fill("texas");
    expect(await page.locator(".us-state-card").count()).toBe(1);
    await page.getByLabel("Search states or authorities").fill("not-a-state");
    expect(await page.getByText("No states match. Clear the search or choose another filter.").count()).toBe(1);
    await page.getByLabel("Search states or authorities").fill("");
    expect(await page.locator(".us-state-card").count()).toBe(50);
  });
});

for (const width of [320, 390, 1440]) {
  it(`keeps EchelonPass root and employer pages regional at ${width}px`, async () => {
    await fixture("/?state=TX", width, async page => {
      expect(await page.locator('link[rel="canonical"]').getAttribute("href")).toBe("https://echelonpass.com/");
      await page.getByLabel("1. State").selectOption("PA");
      expect(new URL(page.url()).pathname).toBe("/");
      expect(await page.locator('.echelon-brand').getAttribute('href')).toBe('/');
      expect(await page.locator('.site-footer a', {hasText: 'Canada'}).getAttribute('href')).toBe('https://echeloninstitute.ca/');
      expect(await page.locator('.echelon-desktop-links a[href="/jobs"]').count()).toBe(0);
    }, "echelonpass.com");
    for (const path of ["/us/teams", "/teams", "/Teams"]) await fixture(path, width, async page => {
      expect(await page.locator('a[href*="/pricing"], a[href*="#course-prices"], a[href*="/us/courses"]').count()).toBe(0);
      expect(await page.locator('a[href^="mailto:"]').count()).toBeGreaterThan(0);
      if (width < 1000) await page.getByRole('button', {name:'Open navigation menu'}).click();
      expect(await page.locator('a[href*="/pricing"], a[href*="#course-prices"], a[href*="/us/courses"]').count()).toBe(0);
      if (width < 1000) expect(await page.locator('.echelon-mobile-menu a[href="https://echeloninstitute.ca/partnerships"]').count()).toBe(1);
    }, "echelonpass.com");
    await fixture("/us/resources", width, async page => {
      expect(await page.locator('link[rel="canonical"]').getAttribute('href')).toBe('https://echelonpass.com/us/resources');
      expect(await page.getByText(/Completion certificates do not mean state CEU approval/).count()).toBe(1);
    }, "echelonpass.com");
  }, 30000);
}

it("exposes a real US-domain entry from Canadian legacy US pages", async () => {
  await fixture("/us", 390, async page => {
    expect(await page.locator('.echelon-desktop-links a[href="https://echelonpass.com/"]').count()).toBe(1);
    expect(await page.locator('.site-footer a[href="https://echelonpass.com/"]').count()).toBe(1);
  }, "echeloninstitute.ca");
});

it("retains initial document schema and removes it only after changing pages", async () => {
  await fixture("/us/resources", 1440, async page => {
    expect(await page.locator("head #initial-page-schema").count()).toBe(1);
    await page.locator('.site-footer a[href="/us/teams"]').first().click();
    await page.waitForURL("**/us/teams");
    expect(await page.locator("head #initial-page-schema").count()).toBe(0);
  }, "echelonpass.com");
});
it("keeps Canadian legacy US employer links in the US journey", async () => {
  await fixture("/us/resources", 1440, async page => {
    expect(await page.locator('.echelon-desktop-links a').filter({hasText: "Teams"}).getAttribute("href")).toBe("/us/teams");
    expect(await page.locator('.echelon-desktop-links a[href="/teams"], .echelon-desktop-links a[href="/partnerships"]').count()).toBe(0);
  }, "echeloninstitute.ca");
});
it("does not promote a nonstandard public authority to the US host", async () => {
  await fixture("/us", 390, async page => {
    expect(await page.locator('.echelon-brand').getAttribute("href")).toBe("/us");
    expect(await page.locator('.echelon-desktop-links a[href="https://echelonpass.com/"]').count()).toBe(1);
  }, "echelonpass.com:8443");
});

it("preserves the selected workspace course in mobile Pricing on the US domain", async () => {
  await fixture("/dashboard?course=tx-water-c-distribution", 390, async page => {
    await page.getByRole("button", {name: "Open navigation menu"}).click();
    const href = await page.locator(".echelon-mobile-pricing-link").getAttribute("href");
    // The chosen course travels to its own course pass, never back to the quiz.
    expect(href).toBe("/us/courses?country=US&state=TX&stream=water-distribution&usProduct=tx-water-c-distribution#course-prices");
  }, "echelonpass.com");
});
for (const width of [390, 1440]) it(`retains state and stream through Resources at ${width}px`, async () => {
  await fixture("/?state=TX&stream=water-distribution", width, async page => {
    const resources = page.locator("footer").getByRole("link", { name: "Study resources", exact: true });
    expect(await resources.getAttribute("href")).toBe("/us/resources?state=TX&stream=water-distribution");
    if (width < 1000) {
      await page.getByRole("button", {name: "Open navigation menu"}).click();
      expect(await page.locator('.echelon-mobile-links a').filter({hasText: "Resources"}).getAttribute("href")).toBe("/us/resources?state=TX&stream=water-distribution");
      await page.getByRole("dialog", { name: "Explore Echelon" }).getByRole("button", { name: "Close navigation menu", exact: true }).click();
    }
    await resources.click();
    await page.waitForURL("**/us/resources?state=TX&stream=water-distribution");
    expect(await page.getByRole("link", {name:"State formula and exam references"}).getAttribute("href")).toBe("/us/states/texas?stream=water-distribution");
  }, "echelonpass.com");
});
for (const width of [390, 1440]) it.each([
  ["tx-water-b", "TX", "water-treatment"],
  ["wpi-class1-wastewater", "VA", "wastewater-treatment"],
])(`keeps public %s Pricing and footer on the exact course at ${width}px`, async (key, code, stream) => {
  await fixture(`/courses/${key}?country=US&state=${code}&stream=${stream}`, width, async page => {
    const catalogue = `/us/courses?country=US&state=${code}&stream=${stream}&usProduct=${key}`;
    expect(await page.locator("footer").getByRole("link", { name: "US courses", exact: true }).getAttribute("href")).toBe(catalogue);
    expect(await page.locator(".echelon-course-workspace").count()).toBe(0);
    if (width < 1000) await page.getByRole("button", { name: "Open navigation menu" }).click();
    const price = page.locator(width < 1000 ? ".echelon-mobile-pricing-link" : ".echelon-pricing-link");
    expect(await price.getAttribute("href")).toBe(catalogue + "#course-prices");
    await price.click();
    await page.waitForURL(`**/us/courses?country=US&state=${code}&stream=${stream}&usProduct=${key}#course-prices`);
    await page.locator(`[data-selected-course="${key}"]`).waitFor();
  }, "echelonpass.com");
});

it.each([
  ["kansas", "KS", "ks-water-supply"],
  ["illinois", "IL", "il-water-supply"],
  ["minnesota", "MN", "mn-water-supply"],
])("retains distribution from %s through course details and phone Pricing", async (slug, code, key) => {
  await fixture(`/us/states/${slug}?stream=water-distribution`, 390, async page => {
    const details = page.locator(`[data-course-key="${key}"]`).getByRole("link", { name: /^Course details/ });
    const href = `https://echelonpass.com/courses/${key}?country=US&state=${code}&stream=water-distribution`;
    expect(await details.getAttribute("href")).toBe(href);
    await page.goto(href);
    await page.getByRole("button", { name: "Open navigation menu" }).click();
    const price = page.locator(".echelon-mobile-pricing-link");
    expect(await price.getAttribute("href")).toBe(`/us/courses?country=US&state=${code}&stream=water-distribution&usProduct=${key}#course-prices`);
    await price.click();
    await page.locator(`[data-selected-course="${key}"]`).waitFor();
    expect(new URL(page.url()).searchParams.get("stream")).toBe("water-distribution");
  }, "echelonpass.com");
});
it.each([
  ["water-distribution", 390, "wpi-class2-water-dist", 4],
  ["water-treatment", 1280, "us-class1-water", 5],
  ["wastewater-treatment", 390, "wpi-class1-wastewater", 5],
] as const)("keeps the Missouri finder open and preserves its %s course at the January transition", async (stream, width, grade, count) => {
  await fixture("/us/states/missouri?stream=" + stream, width, async page => {
    const finder = page.locator("#mock-exams");
    await finder.getByRole("button", { name: /Find a mock exam/ }).click();
    const course = finder.getByRole("combobox", { name: "Course", exact: true });
    const options = course.locator("option");
    const action = finder.locator(".usmf-action");
    expect(await options.count()).toBe(1);
    expect(await course.inputValue()).toBe("mo-" + stream);
    const originalHref = await action.getAttribute("href");
    const preview = finder.locator(".usmf-preview");
    expect(await preview.innerText()).toContain("100 scored questions and 10 unscored questions");
    expect(await preview.locator(".usmf-part dd").first().innerText()).toBe("100");
    await page.clock.fastForward(61_000);
    await course.locator('option[value="' + grade + '"]').waitFor({ state: "attached" });
    expect(await options.count()).toBe(count);
    expect(await course.inputValue()).toBe("mo-" + stream);
    expect(await action.getAttribute("href")).toBe(originalHref);
    expect(await finder.locator(".usmf-preview").innerText()).toContain("100 scored questions and 10 unscored questions");
    await course.selectOption(grade);
    expect(await preview.innerText()).not.toMatch(/general practice/i);
    expect(await finder.locator(".usmf-preview").innerText()).toContain("100 scored · 10 unscored");
    expect(await action.getAttribute("href")).toContain("state=MO");
    await course.selectOption("mo-" + stream);
    expect(await action.getAttribute("href")).toBe(originalHref);
    expect(await preview.locator(".usmf-part dd").first().innerText()).toBe("100");
    expect(await preview.innerText()).toContain("100 scored questions and 10 unscored questions");
  }, "echelonpass.com", new Date("2027-01-01T05:59:00.000Z"));
});

it.each([
  ["us-class1-water", 390, "&state=MO"],
  ["us-class1-water-dist", 1280, ""],
] as const)("updates the Missouri %s formula return links without closing a worked example", async (key, width, state) => {
  await fixture(`/formulas-us-class1?country=US&state=MO&course=${key}&token=ignore`, width, async page => {
    const links = page.locator(".formulas-hero-btns a");
    const hrefs = () => links.evaluateAll(items => items.map(item => item.getAttribute("href")));
    expect(await hrefs()).toEqual([`/${key}?country=US`, `/${key}-mock?country=US`]);
    await page.getByRole("button", { name: "Show worked example" }).first().click();
    await page.clock.fastForward(61_000);
    await expect.poll(hrefs).toEqual([`/${key}?country=US${state}`, `/${key}-mock?country=US${state}`]);
    expect(await page.getByRole("button", { name: "Hide worked example" }).isVisible()).toBe(true);
  }, "echelonpass.com", new Date("2027-01-01T05:59:00.000Z"));
});

async function checkTeamLayout(page: Page, width: number) {
  const plans = page.locator(".teams-plan-grid");
  const single = plans.getByRole("button", { name: /Single stream/i });
  const all = plans.getByRole("button", { name: /All Streams/i });
  const workspace = page.locator(".teams-workspace");
  const config = workspace.locator(".teams-config-panel");
  const invoice = workspace.locator(".teams-invoice");
  expect(await single.getAttribute("aria-pressed")).toBe("true");
  expect(await all.getAttribute("aria-pressed")).toBe("false");
  expect(await page.locator(".teams-features").isVisible()).toBe(true);
  // Check actual geometry in both modes. Missing CSS can leave matching
  // class names on a page with two full-width stacked panels on desktop.
  for (const [first, second] of [[single, all], [config, invoice]]) {
    const a = await first.boundingBox();
    const b = await second.boundingBox();
    if (!a || !b) throw new Error("Expected both US Teams panels to be visible");
    if (width === 320) {
      expect(b.y).toBeGreaterThanOrEqual(a.y + a.height - 1);
    } else {
      expect(b.x).toBeGreaterThanOrEqual(a.x + a.width - 1);
    }
  }
  return { single, all, workspace };
}

for (const width of [320, 1440]) {
  it(`preselects US Teams seats and updates annual prices from plan cards at ${width}px`, async () => {
    await fixture("/us/teams?state=CA&stream=water-treatment&seats=7", width, async page => {
      const { all, single, workspace } = await checkTeamLayout(page, width);
      const seats = page.getByLabel("Named operators", { exact: true });
      const selected = workspace.locator('input[name="stream"]:checked');
      const quote = workspace.locator(".us-order-price");
      expect(await seats.inputValue()).toBe("7");
      expect(await selected.inputValue()).toBe("stream-water");
      expect(await quote.innerText()).toContain("US$3,143");
      expect(await page.getByLabel("Filter courses by state").inputValue()).toBe("CA");
      await all.click();
      expect(await all.getAttribute("aria-pressed")).toBe("true");
      expect(await single.getAttribute("aria-pressed")).toBe("false");
      expect(await selected.inputValue()).toBe("all-access");
      expect(await seats.inputValue()).toBe("7");
      expect(await quote.innerText()).toContain("US$5,243");
      await seats.fill("10");
      expect(await quote.innerText()).toContain("US$7,415.10");
      await seats.fill("1");
      expect(await workspace.locator('button[type="submit"]').isDisabled()).toBe(true);
      expect(await quote.innerText()).not.toContain("US$7,415.10");
      await seats.fill("2");
      expect(await workspace.locator('button[type="submit"]').isEnabled()).toBe(true);
      expect(await quote.innerText()).toContain("US$1,498");
      await single.click();
      expect(await selected.inputValue()).toBe("stream-water");
      await workspace.getByRole("radio", {name: /Wastewater Treatment/}).check();
      await all.click();
      await single.click();
      expect(await selected.inputValue()).toBe("stream-wastewater");
      expect(await page.getByLabel("Filter courses by state").inputValue()).toBe("CA");
    }, "offer.example.test");
  }, 30000);

  it(`keeps US Teams coverage and plan cards usable without selling a held offer at ${width}px`, async () => {
    await fixture("/us/teams?state=CA&stream=water-treatment&seats=7", width, async page => {
      const { all, single } = await checkTeamLayout(page, width);
      const match = page.locator(".ust-match");
      const checkHeld = async () => {
        expect(await page.locator("#team-order, .us-order-price, .teams-checkout-button, a[href*='checkout.stripe.com']").count()).toBe(0);
        expect(await page.locator("main").innerText()).not.toMatch(/(?:US|CA)?\$\s*\d|\b(?:USD|CAD)\b/);
        expect(await page.getByRole("link", { name: "Request a team plan" }).getAttribute("href")).toMatch(/^mailto:/);
      };
      await checkHeld();
      expect(await page.getByLabel("Training state").inputValue()).toBe("CA");
      expect(await page.getByLabel("Number of operators").inputValue()).toBe("7");
      expect(await match.locator("li").count()).toBe(5);
      await all.click();
      expect(await all.getAttribute("aria-pressed")).toBe("true");
      expect(await single.getAttribute("aria-pressed")).toBe("false");
      expect(await match.locator("li").count()).toBeGreaterThan(5);
      const groups = await match.innerText();
      for (const label of ["Water Treatment", "Water Distribution", "Wastewater Treatment", "Wastewater Collection"]) {
        expect(groups).toContain(label);
      }
      expect(await match.locator('a[href="/us/states/california#exam-details"]').count()).toBe(1);
      await checkHeld();
      const seats = page.getByLabel("Number of operators");
      await seats.fill("0");
      expect(await page.locator(".us-team-primary").getAttribute("href")).toBeNull();
      await seats.fill("");
      await checkHeld();
    }, "echelonpass.com");
  }, 30000);
}

it("uses the US Teams planner instead of a stale offer when fetching fails", async () => {
  await fixture("/us/teams?state=CA", 390, async page => {
    expect(await page.getByRole("button", { name: "Check again", exact: true }).isVisible()).toBe(true);
    expect(await page.locator("#team-order").count()).toBe(0);
    expect(await page.locator("main").innerText()).not.toContain("US$");
    expect(await page.getByLabel("Training state").inputValue()).toBe("CA");
  }, "unavailable.example.test");
});

it("honors a US Teams stream link and keeps a manager’s subsequent choice", async () => {
  await fixture("/us/teams?state=TX&stream=wastewater-collection", 390, async page => {
    const order = page.locator("#team-order");
    const selected = order.locator('input[name="stream"]:checked');
    expect(await selected.inputValue()).toBe("stream-wastewater-coll");
    await order.getByRole("radio", { name: /All Streams/ }).check();
    await page.getByLabel("Named operators", { exact: true }).fill("10");
    expect(await selected.inputValue()).toBe("all-access");
    expect(await order.innerText()).toContain("US$7,415.10");
  }, "offer.example.test");
});

it.each([
  "water-distribution",
  "unknown",
  "",
  "water-treatment&stream=water-treatment",
  "water-treatment&stream=wastewater-treatment",
])("requires a manager's choice for unavailable or invalid US Teams links with stream=%s", async stream => {
  await fixture("/us/teams?state=TX&stream=" + stream, 390, async page => {
    const order = page.locator("#team-order");
    expect(await order.innerText()).toContain("Choose an available plan to continue.");
    expect(await order.locator('input[name="stream"]:checked').count()).toBe(0);
    expect(await page.locator('.teams-plan-grid button[aria-pressed="true"]').count()).toBe(0);
    const submit = order.locator('button[type="submit"]');
    expect(await submit.isDisabled()).toBe(true);
    await order.getByRole("radio", { name: /All Streams/ }).check();
    expect(await submit.isEnabled()).toBe(true);
  }, "offer.example.test");
});

for (const width of [320, 390, 1440]) it(`shows only employer terms and verifies the manager at ${width}px`, async () => {
  await fixture("/us/teams", width, async page => {
    expect(await page.locator("a[href*='/pricing'], a[href*='/us/courses'], a[href*='/course-pass']").count()).toBe(0);
    expect(await page.locator("#team-order").innerText()).toContain("US$898 per year");
    await page.locator("#team-order details:has(ul) > summary").click();
    await page.getByLabel("Filter courses by state").selectOption("CA");
    expect(await page.locator("#team-order li").count()).toBe(5);
    await page.getByRole("radio", { name: /All Streams/ }).check();
    expect(await page.locator("#team-order li").count()).toBeGreaterThan(5);
    await page.getByLabel("Named operators", { exact: true }).fill("10");
    expect(await page.locator(".us-order-price").innerText()).toContain("US$7,415.10");
    await page.getByLabel("Organization", { exact: true }).fill("Example Water");
    await page.getByLabel("Manager email", { exact: true }).fill("buyer@example.test");
    await page.getByRole("button", { name: "Email me a code" }).click();
    await page.getByLabel("Six-digit email code").fill("123 456");
    expect(await page.getByLabel("Six-digit email code").inputValue()).toBe("123456");
    await page.getByRole("button", { name: "Verify email" }).click();
    await page.getByRole("button", { name: "Continue to secure checkout" }).waitFor();
    await page.getByLabel("Manager email", { exact: true }).fill("changed@example.test");
    expect(await page.getByRole("button", { name: "Email me a code" }).count()).toBe(1);
  }, "offer.example.test");
}, 30000);

it("plans team coverage for local and shared courses without offering held checkout", async () => {
  await fixture("/us/teams?state=NY&stream=wastewater-treatment&token=redacted", 390, async page => {
    expect(await page.getByLabel("Training state").inputValue()).toBe("NY");
    expect(await page.locator(".ust-match ul").innerText()).toContain("New York");
    await page.getByLabel("Training state").selectOption("CA");
    await page.getByRole("radio", {name: "Water Treatment", exact: true}).check();
    expect(await page.locator(".ust-match li").count()).toBe(5);
    await page.getByLabel("Number of operators").fill("7");
    const href = await page.getByRole("link", { name: "Request a team plan" }).getAttribute("href");
    expect(decodeURIComponent(href!)).toContain("State: California");
    expect(decodeURIComponent(href!)).toContain("Operators: 7");
    expect(href).not.toContain("redacted");
    expect(await page.locator("#team-order").count()).toBe(0);
    expect(await page.locator(".echelon-desktop-links a[href^='/us/jobs']").getAttribute("href")).toBe("/us/jobs?state=NY&stream=wastewater-treatment");
    expect(await page.locator(".echelon-desktop-links a[href^='/us/blog']").getAttribute("href")).toBe("/us/blog?state=NY&stream=wastewater-treatment");
  }, "echelonpass.com");
});

it("keeps US employer dashboard actions in the manager workspace", async () => {
  await fixture("/us/teams", 390, async page => {
    expect(await page.locator('.echelon-dashboard-link').getAttribute("href")).toBe("/team");
    await page.getByRole("button", {name: "Open navigation menu"}).click();
    expect(await page.locator('.echelon-mobile-actions a').filter({hasText: "Dashboard"}).getAttribute("href")).toBe("/team");
  }, "echelonpass.com");
});

for (const width of [390, 1440]) it(`shows California courses before the exam details at ${width}px`, async () => {
  await fixture('/us/courses?state=CA&stream=wastewater-treatment', width, async page => {
    expect(await page.locator('[data-course-key="ca-wastewater-treatment"]').count()).toBe(1);
    expect(await page.locator('.us-empty').count()).toBe(0);
    expect(await page.getByRole('link', { name: 'View California exam details' }).getAttribute('href')).toBe('/us/states/california?stream=wastewater-treatment');
  });
  await fixture('/us/states/california?stream=wastewater-treatment', width, async page => {
    // The chosen stream comes first, and its exam details are already open.
    const first = page.locator('#courses article').first();
    expect(await first.getAttribute('data-course-key')).toBe('ca-wastewater-treatment-i');
    expect(await first.innerText()).toContain('US$79');
    expect(await page.locator('#courses article[data-course-key="ca-wastewater-treatment"]').innerText()).toContain('US$129');
    const details = page.locator('#exam-details [data-program]');
    expect(await details.evaluateAll(items => items.map(item => [item.getAttribute('data-program'), (item as HTMLDetailsElement).open]))).toEqual([
      ['wastewater-treatment', true], ['water-treatment', false], ['water-distribution', false], ['wastewater-collection', false],
    ]);
    expect(await details.first().innerText()).toContain('California State Water Resources Control Board');
    expect(await details.first().innerText()).toContain('68/97, 90/128 and 98/140 points');
    expect(await page.locator('.public-redesign-seo').innerText()).not.toMatch(/Exam scope unconfirmed|no shared course|not a confirmed match/i);
    expect(await page.getByRole('link', {name:'Browse courses',exact:true}).getAttribute('href')).toBe('#courses');
    expect(await page.getByRole('link', {name:'View pricing',exact:true}).getAttribute('href')).toBe('/us/courses?state=CA&stream=wastewater-treatment#course-prices');
  });
}, 20000);

it('keeps matched courses visible and invalid filters honestly empty', async () => {
  await fixture('/us/courses?state=AK&stream=water-treatment', 390, async page => {
    expect(await page.locator('[data-course-key]').count()).toBeGreaterThan(0);
    expect(await page.locator('.us-empty').count()).toBe(0);
  });
  await fixture('/us/courses?state=invalid', 390, async page => {
    expect(await page.locator('[data-course-key]').count()).toBe(0);
    expect(await page.locator('.us-empty').textContent()).toContain('That state is not recognized');
  });
});


it.each([
  ["OR", "wastewater-collection", "wpi-class3-water-coll", "US$179"],
  ["VA", "wastewater-treatment", "wpi-class1-wastewater", "US$79"],
  ["MS", "wastewater-treatment", "wpi-class4-wastewater", "US$229"],
  ["TX", "water-distribution", "us-texas-class-d-water", "US$129"],
  ["AK", "water-treatment", "wpi-class2-water", "US$129"],
  ["AK", "water-treatment", "us-class1-water", "US$129"],
])("keeps %s / %s / %s selected from finder to pass", async (state, stream, key, price) => {
  await fixture(`/us?state=${state}&stream=${stream}&usProduct=${key}`, 320, async page => {
    const details = page.locator('.course-finder-other a[href*="/us/states/"]');
    expect(await details.getAttribute("href")).toContain(`?stream=${stream}&usProduct=${key}`);
    const access = page.getByRole("link", { name: "View access plans", exact: true });
    expect(await access.getAttribute("href")).toBe(`/us/courses?country=US&state=${state}&stream=${stream}&usProduct=${key}#course-prices`);
    await access.click();
    const chosen = page.locator(`[data-selected-course="${key}"]`);
    await chosen.waitFor();
    await page.waitForFunction(() => document.activeElement?.id === "us-selected-course");
    expect(await chosen.getByRole("button", { name: `Buy course pass · ${price}`, exact: true }).isDisabled()).toBe(true);
    expect(await page.locator(`[data-us-purchase="${key}"]`).count()).toBe(1);
    expect(await chosen.getByRole("link", { name: "Practice Quiz", exact: true }).getAttribute("href")).toContain(`?country=US&state=${state}`);
    if (key === "us-texas-class-d-water") {
      const context = "country=US&state=TX&stream=water-distribution";
      expect(await chosen.getByRole("link", { name: "Practice Quiz", exact: true }).getAttribute("href"))
        .toBe("/us-texas-class-d-water?" + context);
      expect(await chosen.getByRole("link", { name: /Course details for Texas Class D Water/ }).getAttribute("href"))
        .toBe("https://echelonpass.com/courses/us-texas-class-d-water?" + context);
    }
  });
}, 10000);

for (const width of [390, 1280]) it(`takes guide-only learners to free study without losing the selected grade at ${width}px`, async () => {
  for (const [query, selector] of [
    ["state=WA&stream=wastewater-collection", "[data-study-guide=WA]"],
    ["state=MA&stream=wastewater-collection&grade=IV", "[data-newea-grade=IV]"],
    ["state=NY&stream=wastewater-treatment&grade=2A", '[data-ny-grade="2A"]'],
  ]) {
    await fixture("/us/courses?" + query, width, async page => {
      if (width < 1000) await page.getByRole("button", { name: "Open navigation menu" }).click();
      const link = page.locator(width < 1000 ? ".echelon-mobile-pricing-link" : ".echelon-pricing-link");
      expect(await link.innerText()).toBe("Free guide");
      expect(await link.getAttribute("href")).toBe("/us/courses?" + query + "#free-study");
      await link.click();
      await page.waitForURL(url => url.hash === "#free-study", { waitUntil: "commit" });
      const guide = page.locator("#free-study " + selector);
      await guide.waitFor();
      if (query.startsWith("state=NY")) {
        await guide.getByTestId("practice-question").waitFor();
      } else {
        const count = query.startsWith("state=WA") ? 3 : 5;
        const launch = guide.getByRole("link", { name: "Practice " + count + " questions" });
        expect(await launch.getAttribute("href")).toBe("/us/courses?" + query + "&practice=guide-1");
        await launch.click();
        await page.getByTestId("practice-question").waitFor();
        expect(await page.getByRole("progressbar").getAttribute("aria-valuemax")).toBe(String(count));
        await page.getByRole("link", { name: "← Study guide" }).click();
        await guide.waitFor();
        expect(page.url()).toContain("/us/courses?" + query + "#free-study");
      }
      expect(await page.locator("[data-us-purchase], #course-prices").count()).toBe(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    });
  }
}, 25000);

for (const width of [320, 390, 1280]) it(`keeps New York grade study separate from paid courses at ${width}px`, async () => {
  await fixture("/us?state=NY&stream=wastewater-treatment", width, async page => {
    const tile = page.locator('.us-stream-tile[href*="stream=wastewater-treatment"]');
    expect(await tile.textContent()).toContain("Free grade guide");
    expect(await page.locator(".usl-course-grid").count()).toBe(0);
    await page.getByRole("link", { name: "Open the free grade guide" }).click();
    const guide = page.locator("[data-ny-guide]");
    await guide.waitFor();
    expect(await page.locator("[data-us-purchase], [data-ny-grade], .us-course-grid").count()).toBe(0);
    expect(await guide.getByRole("button").count()).toBe(8);
    await guide.getByRole("button", { name: "Grade 2", exact: true }).click();
    expect(await guide.getByRole("link", { name: /outline/ }).getAttribute("href")).toContain("OperatorClassII_");
    await guide.getByRole("button", { name: "Grade 2A", exact: true }).click();
    expect(new URL(page.url()).searchParams.get("grade")).toBe("2A");
    expect(await guide.getByRole("link", { name: /outline/ }).getAttribute("href")).toContain("WastewaterTreatment-%E2%80%93-Class-2.pdf");
    const answer = guide.getByLabel("Your answer");
    await answer.fill("1,20");
    await answer.press("Enter");
    const status = guide.locator("form [role=status]");
    expect(await status.innerText()).toContain("Enter a number");
    await answer.fill("12");
    await answer.press("Enter");
    expect(await status.innerText()).toContain("Try again");
    await answer.fill("120");
    await guide.getByRole("button", { name: "Check answer" }).click();
    expect(await status.innerText()).toContain("Correct.");
    await guide.getByText("Show worked solution").click();
    expect(await guide.locator("details p").isVisible()).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.goBack({ waitUntil: "commit" });
    await guide.locator('[data-ny-grade="2"]').waitFor();
    expect(await answer.inputValue()).toBe("");
    expect(await guide.locator("details[open]").count()).toBe(0);
    await page.goForward({ waitUntil: "commit" });
    await guide.locator('[data-ny-grade="2A"]').waitFor();
    await page.getByRole("link", { name: "View New York exam details" }).click();
    const back = page.getByRole("link", { name: "Return to Grade 2A study guide" });
    expect(await back.getAttribute("href")).toBe("/us/courses?state=NY&stream=wastewater-treatment&grade=2A#free-study");
    await back.click();
    await guide.locator('[data-ny-grade="2A"]').waitFor();
    const returned = new URL(page.url());
    expect(returned.searchParams.get("state")).toBe("NY");
    expect(returned.searchParams.get("stream")).toBe("wastewater-treatment");
    expect(returned.searchParams.get("grade")).toBe("2A");
    expect(returned.hash).toBe("#free-study");
    expect(await page.locator("[data-us-purchase]").count()).toBe(0);
    await page.getByLabel("Certification stream").selectOption("wastewater-collection");
    await page.locator('[data-ny-guide="wastewater-collection"]').waitFor();
    expect(new URL(page.url()).searchParams.has("grade")).toBe(false);
    expect(await guide.getByRole("button").count()).toBe(4);
    await guide.getByRole("button", { name: "Grade 2" }).click();
    expect(await guide.getByRole("link", { name: /outline/ }).getAttribute("href")).toContain("Collection-%E2%80%93-Class-2.pdf");
    expect(await page.locator("[data-us-purchase]").count()).toBe(0);
    await page.getByRole("combobox", { name: "State", exact: true }).selectOption("TX");
    expect(new URL(page.url()).searchParams.has("grade")).toBe(false);
    expect(await guide.count()).toBe(0);
  });
}, 20000);

it("rejects an activated sludge grade on a collection link and clears stale products", async () => {
  await fixture("/us/courses?state=NY&stream=wastewater-collection&grade=2A&usProduct=ny-water-treatment", 390, async page => {
    expect(await page.getByRole("alert").innerText()).toContain("couldn’t match that grade");
    expect(await page.locator("[data-ny-grade], [data-us-purchase]").count()).toBe(0);
    await page.getByRole("button", { name: "Grade 1", exact: true }).click();
    expect(new URL(page.url()).searchParams.has("usProduct")).toBe(false);
    await page.reload();
    await page.locator('[data-ny-grade="1"]').waitFor();
    expect(await page.locator("[data-us-purchase]").count()).toBe(0);
  });
});

it("retains the stream through state discovery and offers only available classes", async () => {
  await fixture("/us/courses?state=AK&stream=water-treatment", 390, async page => {
    await page.locator("footer").getByRole("link", { name: "Find your state", exact: true }).click();
    const guide = page.locator('.us-state-card[href="/us/states/alaska?stream=water-treatment"]');
    expect(await guide.textContent()).toContain("4 courses");
    await guide.click();
    expect(await page.locator("[data-program]").first().getAttribute("data-program")).toBe("water-treatment");
    expect(await page.locator("#courses article").evaluateAll(items => items.slice(0, 4).map(item => item.getAttribute("data-course-key")))).toEqual(
      ["us-class1-water", "wpi-class2-water", "wpi-class3-water", "wpi-class4-water"]);
    expect(await page.getByRole("link", { name: "View pricing", exact: true }).getAttribute("href"))
      .toBe("/us/courses?state=AK&stream=water-treatment#course-prices");
  });
}, 10000);

it("follows the Virginia exam notice through the finder, catalogue and formula sheet", async () => {
  await fixture("/us?state=VA&stream=wastewater-treatment", 390, async page => {
    await page.getByLabel("3. Level").selectOption({ label: "Class 1 · WPI Class IV" });
    await page.getByRole("link", { name: "View access plans", exact: true }).click();
    const chosen = page.locator('[data-selected-course="wpi-class4-wastewater"]');
    await chosen.waitFor();
    expect(await chosen.locator(".us-local-grade").textContent()).toBe("Virginia · Class 1");
    expect(await chosen.locator("h3").textContent()).toBe("WPI Class IV Wastewater Treatment");
    const formula = new URL((await chosen.getByRole("link", { name: "Formulas", exact: true }).getAttribute("href"))!, page.url());
    expect(formula.searchParams.get("course")).toBe("wpi-class4-wastewater");
    expect(formula.searchParams.get("state")).toBe("VA");
    await page.getByLabel("Exam or level").selectOption({ label: "Class 4 · WPI Class I" });
    await page.locator('[data-selected-course="wpi-class1-wastewater"]').waitFor();
    expect(await page.locator("[data-selected-course] .us-local-grade").textContent()).toBe("Virginia · Class 4");
    await page.getByRole("combobox", { name: "State", exact: true }).selectOption("NY");
    expect(await page.locator("[data-selected-course]").count()).toBe(0);
    expect(await page.getByLabel("Exam or level").count()).toBe(0);
  });
}, 15000);

for (const width of [390, 1280]) it(`keeps the distribution selection through combined water practice links at ${width}px`, async () => {
  await fixture("/?state=KS&stream=water-distribution", width, async page => {
    const practice = "/us/practice/ks-water-supply?country=US&state=KS&stream=water-distribution";
    for (const name of ["Try this course", "Try a practice question"]) {
      expect(await page.getByRole("link", { name, exact: true }).getAttribute("href")).toBe(practice);
    }
    await page.getByRole("link", { name: "View access plans", exact: true }).click();
    const card = page.locator('[data-selected-course="ks-water-supply"]');
    expect(await card.getByRole("link", { name: "Practice Quiz" }).getAttribute("href")).toBe(practice);
    await page.goto("https://echelonpass.com/courses/ks-water-supply?country=US&state=KS&stream=water-distribution");
    expect(await page.getByRole("link", { name: "Start the free preview" }).getAttribute("href")).toBe(practice);
  }, "echelonpass.com");
});

it("preserves distribution when opening a combined water supply pass", async () => {
  await fixture("/us?state=KS&stream=water-distribution", 320, async page => {
    await page.getByRole("link", { name: "View access plans", exact: true }).click();
    const card = page.locator('[data-selected-course="ks-water-supply"]');
    await card.waitFor();
    expect(await page.getByLabel("Certification stream").inputValue()).toBe("water-distribution");
    expect(await card.textContent()).toContain("The voluntary KWEA Distribution Systems exam is separate");
    expect(await card.locator(".us-local-grade").count()).toBe(0);
  });
});

it("never suggests drinking water study links for a wastewater-only selection", async () => {
  await fixture("/us?stream=wastewater-treatment", 390, async page => {
    expect(await page.locator(".usl-course-grid").count()).toBe(0);
    expect(await page.getByRole("link", { name: "Try a practice question" }).count()).toBe(0);
    expect(await page.locator(".usl-stage").getByRole("link").count()).toBe(0);
  });
});

for (const width of [320, 1280]) it(`completes a free NEWEA set and clears stale results at ${width}px`, async () => {
  await fixture("/us/courses?state=MA&stream=wastewater-collection&grade=I", width, async page => {
    const panel = page.locator("#newea-practice");
    const launch = panel.getByRole("link", { name: "Practice 5 questions" });
    await launch.click();
    const quiz = page.locator(".practice-screen:has([data-testid=practice-question])");
    const choices = quiz.locator("button.qs-option");
    const choose = quiz.getByRole("button", { name: "Choose an answer" });
    const feedback = quiz.locator(".practice-explanation");
    const progress = quiz.getByRole("progressbar");
    await quiz.waitFor();
    expect(await panel.count()).toBe(0);
    expect(await page.getByRole("heading", { level: 1 }).count()).toBe(1);
    for (let i = 0; i < 5; i++) {
      expect(await choose.isDisabled()).toBe(true);
      expect(await progress.getAttribute("aria-valuenow")).toBe(String(i));
      expect(await quiz.getByRole("heading", { level: 1, name: `Question ${i + 1} of 5` }).count()).toBe(1);
      expect(await feedback.count()).toBe(0);
      expect(await choices.evaluateAll(options =>
        options.length === 4 && options.every(option => option.getBoundingClientRect().height >= 44))).toBe(true);
      const selected = choices.nth([0, 3, 0, 2, 1][i]);
      await selected.click();
      expect(await quiz.locator("[data-result]").count()).toBe(0);
      await quiz.getByRole("button", { name: "Confirm Answer" }).click();
      expect(await choices.first().isDisabled()).toBe(true);
      expect(await selected.getAttribute("data-result")).toBe(i === 0 ? "wrong" : "correct");
      expect(await feedback.getAttribute("data-correct")).toBe(String(i !== 0));
      expect(await feedback.innerText()).toContain(i === 0 ? "Correct answer · B" : "Correct");
      expect(await progress.getAttribute("aria-valuenow")).toBe(String(i + 1));
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
      await quiz.getByRole("button", { name: i === 4 ? "See results" : "Next Question" }).click();
    }
    const results = page.locator(".practice-results");
    await results.getByText("4 of 5 correct").waitFor();
    expect(await results.locator(".practice-misses li").count()).toBe(1);
    await results.locator(".practice-misses summary").click();
    const missed = regionalPractice.I[0];
    const review = await results.locator(".practice-misses li").innerText();
    expect(review).toContain(missed.prompt);
    expect(review).toContain(missed.choices[missed.correct]);
    expect(review).toContain(missed.explanation);
    await results.getByRole("button", { name: "Retry missed questions (1)" }).click();
    expect(await progress.getAttribute("aria-valuemax")).toBe("1");
    expect(await quiz.getByTestId("practice-question").textContent()).toBe(missed.prompt);
    expect(await choose.isDisabled()).toBe(true);
    await choices.first().click();
    await quiz.getByRole("link", { name: "← Study guide" }).click();
    await panel.getByRole("button", { name: "Grade III", exact: true }).click();
    await panel.locator('[data-newea-grade="III"]').waitFor();
    await launch.click();
    expect(await choose.isDisabled()).toBe(true);
    expect(await progress.getAttribute("aria-valuenow")).toBe("0");
    expect(await quiz.getByTestId("practice-question").textContent()).toBe(regionalPractice.III[0].prompt);
    await quiz.getByRole("link", { name: "← Study guide" }).click();
    await page.getByRole("link", { name: "View Massachusetts exam details" }).click();
    const finder = page.locator("#mock-exams");
    await finder.getByRole("button", { name: /Find a mock exam/ }).click();
    expect(await finder.locator(".usmf-action").getAttribute("href")).toBe("/us/wastewater/collection?state=MA&tab=mock&grade=III");
    await page.getByRole("link", { name: "Return to Grade III NEWEA practice" }).first().click();
    await panel.locator('[data-newea-grade="III"]').waitFor();
    await page.getByRole("combobox", { name: "State", exact: true }).selectOption("RI");
    await panel.locator('[data-newea-grade="I"]').waitFor();
    expect(new URL(page.url()).searchParams.has("grade")).toBe(false);
    await page.getByLabel("Certification stream").selectOption("wastewater-treatment");
    expect(await panel.count()).toBe(0);
  });
}, 30000);

for (const width of [320, 1280]) it(`keeps free study distinct from course access and resets answers on a state change at ${width}px`, async () => {
  await fixture("/us?state=WA&stream=wastewater-collection", width, async page => {
    await page.getByRole("link", { name: "Open guide and practice", exact: true }).click();
    const section = page.locator('[data-study-guide="WA"]');
    await section.waitFor();
    expect(await section.innerText()).toContain("Voluntary certification");
    expect(await page.locator("[data-us-purchase], #course-prices").count()).toBe(0);
    await section.getByRole("link", { name: "Practice 3 questions" }).click();
    const quiz = page.locator(".practice-screen:has([data-testid=practice-question])");
    const focusedPrompt = quiz.locator('[data-testid="practice-question"]:focus');
    expect(await quiz.getByRole("button", { name: "Choose an answer" }).isDisabled()).toBe(true);
    for (let i = 0; i < 3; i++) {
      const first = quiz.locator("button.qs-option").first();
      await first.focus();
      await first.press("Space");
      await quiz.getByRole("button", { name: "Confirm Answer" }).press("Enter");
      const feedback = quiz.locator(".practice-explanation:focus");
      await feedback.waitFor();
      expect(await feedback.innerText()).toMatch(/Correct|Incorrect/);
      expect(await quiz.locator(".practice-explanation-content").innerText()).not.toBe("");
      expect(await quiz.locator(".qs-option[data-result=correct]").count()).toBe(1);
      await quiz.getByRole("button", { name: i === 2 ? "See results" : "Next Question" }).click();
      if (i < 2) await focusedPrompt.waitFor();
    }
    await page.locator(".practice-results h1:focus").waitFor();
    await page.getByRole("button", { name: "New Session" }).click();
    await focusedPrompt.waitFor();
    await quiz.locator("button.qs-option").last().click();
    await quiz.getByRole("link", { name: "← Study guide" }).click();
    await page.getByRole("combobox", { name: "State", exact: true }).selectOption("MI");
    expect(await section.count()).toBe(0);
    const michigan = page.locator('[data-study-guide="MI"]');
    expect(await michigan.innerText()).toContain("State exams pending");
    await michigan.getByRole("link", { name: "Practice 3 questions" }).click();
    expect(await quiz.getByRole("button", { name: "Choose an answer" }).isDisabled()).toBe(true);
    expect(await quiz.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("0");
    await quiz.getByRole("link", { name: "← Study guide" }).click();
    await page.getByRole("link", { name: "View Michigan exam details" }).click();
    await page.getByRole("link", { name: "Open guide and practice" }).click();
    await page.locator('[data-study-guide="MI"]').waitFor();
    await page.getByLabel("Certification stream").selectOption("wastewater-treatment");
    expect(await page.locator("[data-study-guide]").count()).toBe(0);
    await page.locator("[data-course-key]").first().waitFor();
  });
}, 20000);

it.each([390, 1440])("shares the pump, practice and tutor while keeping US inquiries at %ipx", async width => {
  await fixture("/us?state=GA&stream=wastewater-treatment", width, async page => {
    const showcase = page.locator(".homepage-showcase");
    const equipment = showcase.getByRole("tab", { name: "Equipment" });
    expect(await equipment.getAttribute("aria-selected")).toBe("true");
    await showcase.getByRole("button", { name: "Next part" }).click();
    await equipment.press("ArrowRight");
    await showcase.getByLabel("Your answer (lbs/day)").fill("41.7");
    await showcase.getByRole("button", { name: "Check answer" }).click();
    expect(await showcase.getByText(/Correct\. 2\.0/).isVisible()).toBe(true);
    await showcase.getByRole("tab", { name: "AI Tutor" }).click();
    await showcase.getByRole("button", { name: "How does this damage the pump?" }).click();
    expect(await showcase.getByText(/pits on the impeller/).isVisible()).toBe(true);
    await showcase.getByRole("button", { name: "See the pump" }).click();
    expect(await equipment.getAttribute("aria-selected")).toBe("true");
    expect(await page.getByLabel("1. State").inputValue()).toBe("GA");
    expect(await page.getByRole("link", { name: "Train your team", exact: true }).getAttribute("href")).toBe("/us/teams");
    expect(await page.locator(".trusted-organizations").count()).toBe(1);
    await page.locator("#teams summary").click();
    expect(await page.locator(".homepage-teams-dashboard").isVisible()).toBe(true);
    expect(await page.locator("#teams").innerText()).not.toMatch(/CA\$|Ontario OIT|Buy now/);
    expect(await page.locator("#training-examples .training-showcase__more").getAttribute("href")).toBe("/us/teams#training-examples");
  });
}, 20000);

it("shows the Nevada grade and links only confirmed wastewater treatment course details on mobile", async () => {
  await fixture("/us/states/nevada?stream=wastewater-treatment", 320, async page => {
    await page.locator('head link[rel="canonical"]').waitFor({ state: "attached" });
    expect(await page.title()).toBe("Nevada Water & Wastewater Operator Exam Prep | Echelon Institute");
    expect(await page.locator("h1").textContent()).toBe("Nevada Water and Wastewater Operator Exam Prep");
    expect(await page.locator('meta[name="description"]').getAttribute("content")).toContain("voluntary collection exams");
    expect(await page.locator('link[rel="canonical"]').getAttribute("href")).toBe("https://echelonpass.com/us/states/nevada");
    const treatment = page.locator("#courses article").filter({ hasText: /^wastewater treatment/i });
    const links = await treatment.getByRole("link", { name: /^Course details for/ }).evaluateAll(items =>
      items.map(item => item.getAttribute("href")).sort());
    expect(links).toEqual([2, 3, 4].map(level =>
      `https://echelonpass.com/courses/wpi-class${level}-wastewater?country=US&state=NV&stream=wastewater-treatment`));
  }, "echeloninstitute.ca");
});

for (const width of [320, 1280]) it(`chooses a mock by grade without changing the course or starting a session at ${width}px`, async () => {
  await fixture("/us/states/california?stream=water-treatment&usProduct=ca-water-treatment-t5&session_id=omit", width, async page => {
    const finder = page.locator("#mock-exams");
    const expand = finder.getByRole("button", { name: /Find a mock exam/ });
    await expand.focus();
    await page.keyboard.press("Enter");
    expect(await expand.getAttribute("aria-expanded")).toBe("true");
    const select = finder.getByLabel("Grade or format");
    expect(await finder.getByRole("combobox", {name: "Course", exact: true}).inputValue()).toBe("ca-water-treatment-t5");
    expect(await finder.locator(".usmf-action").count()).toBe(0);
    await select.selectOption({ label: "T5 · Oral rehearsal" });
    const preview = finder.locator(".usmf-preview");
    expect(await preview.innerText()).toMatch(/6[\s\S]*30 min[\s\S]*Self-assessment/);
    expect(await finder.locator(".usmf-action").getAttribute("href")).toBe("/us/mock/ca-water-treatment-t5?country=US&state=CA&grade=T5");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await finder.getByLabel("Certification stream").selectOption("water-distribution");
    expect(await finder.locator(".usmf-action").count()).toBe(0);
    expect(await select.isDisabled()).toBe(true);
    expect(page.url()).toContain("usProduct=ca-water-treatment-t5");
  }, "echelonpass.com");
}, 30000);

it.each([
  ["new-york", "water-treatment", "Standard practice", "combines grades", "/us/mock/ny-water-treatment?country=US&state=NY"],
  ["new-york", "water-distribution", "Standard practice", "combines grades", "/us/mock/ny-water-distribution?country=US&state=NY"],
  ["vermont", "wastewater-treatment", "Standard practice", "Domestic Grades I–V", "/us/mock/vt-wastewater-treatment?country=US&state=VT"],
  ["washington", "wastewater-treatment", "General practice", "Ecology approval", "/us/wastewater/treatment?state=WA&tab=mock"],
])("marks the unverified %s %s exam as independent practice", async (state, stream, label, detail, href) => {
  await fixture("/us/states/" + state + "?stream=" + stream, 390, async page => {
    const finder = page.locator("#mock-exams");
    await finder.getByRole("button", { name: /Find a mock exam/ }).click();
    expect(await finder.locator(".usmf-scope").innerText()).toContain("Independent practice");
    expect(await finder.getByLabel("Grade or format").inputValue()).toBe(label);
    const preview = await finder.locator(".usmf-preview").innerText();
    expect(preview).toContain(detail);
    expect(await finder.locator(".usmf-scope").innerText()).toContain("practice session");
    if (state === "vermont") {
      expect(preview).toContain("PSI allows three hours");
      expect(preview).toContain("Echelon sets the practice question count and target");
    } else if (state === "washington") {
      expect(preview).toContain("at least 70%");
      expect(preview).toContain("Echelon sets the practice question count and timer");
    } else {
      expect(preview).toContain("NYSDOH");
      expect(preview).toContain("oral or practical");
    }
    expect(await finder.locator(".usmf-action").getAttribute("href")).toBe(href);
    await finder.getByLabel("Certification stream").selectOption("wastewater-collection");
    expect(await finder.getByText("Independent practice.", { exact: true }).count()).toBe(0);
  }, "echelonpass.com");
}, 30000);

it.each([
  ["new-york", "wastewater-collection", "Grade 4", "100 scored · 10 unscored", "/us/wastewater/collection?state=NY&tab=mock&grade=4"],
  ["south-dakota", "wastewater-collection", "All classes · Full practice", "100 scored · 10 unscored", "/us/wastewater/collection?state=SD&tab=mock&grade=all"],
  ["south-dakota", "wastewater-collection", "General practice", "General practice covers", "/us/wastewater/collection?state=SD&tab=mock&grade=general"],
  ["michigan", "wastewater-treatment", "Class A · Written", "Part 2", "/us/mock/mi-wastewater-treatment?country=US&state=MI&grade=A"],
  ["texas", "water-treatment&usProduct=us-texas-class-d-water", "Include multiple-response questions", "Three of the 60", "/us-texas-class-d-water-mock?country=US&state=TX&grade=TX-MIX"],
  ["pennsylvania", "water-treatment", "General practice", "Open 100-question practice", "/us/mock/pa-water-treatment?country=US&state=PA"],
  ["pennsylvania", "water-treatment", "Pennsylvania sitting", "share one four-hour clock", "/us/mock/pa-water-treatment?country=US&state=PA"],
])("keeps the correct exam setup and clock for %s", async (state, stream, choice, description, href) => {
  await fixture("/us/states/" + state + "?stream=" + stream, 390, async page => {
    const finder = page.locator("#mock-exams");
    await finder.getByRole("button", { name: /Find a mock exam/ }).click();
    await finder.getByLabel("Grade or format").selectOption({ label: choice });
    expect(await finder.locator(".usmf-preview").innerText()).toContain(description);
    expect(await finder.locator(".usmf-action").getAttribute("href")).toBe(href);
    expect(await finder.locator(".usmf-action").count()).toBe(1);
  }, "echelonpass.com");
}, 30000);

it.each([
  ["michigan", "wastewater-collection", "voluntary CWEA"],
  ["delaware", "wastewater-collection", "No separate class"],
  ["hawaii", "wastewater-collection", "No separate class"],
  ["montana", "wastewater-collection", "No separate class"],
  ["virginia", "wastewater-collection", "No separate class"],
  ["virginia", "water-distribution", "No separate class"],
])("shows credential limits before opening %s %s practice", async (state, stream, scope) => {
  await fixture("/us/states/" + state + "?stream=" + stream, 390, async page => {
    const finder = page.locator("#mock-exams");
    await finder.getByRole("button", { name: /Find a mock exam/ }).click();
    expect(await finder.locator(".usmf-scope").innerText()).toContain(scope);
    await finder.getByLabel("Certification stream").selectOption("water-treatment");
    expect(await finder.locator(".usmf-scope").count()).toBe(0);
  }, "echelonpass.com");
}, 30000);

for (const width of [390, 1280]) it(`keeps listed wastewater pricing through the finder, state and catalogue at ${width}px`, async () => {
  const selection = "state=SD&stream=wastewater-collection";
  const product = "us-ww-collection";
  await fixture("/us?" + selection, width, async page => {
    const price = async (query: string) => {
      const catalogue = "/us/courses?" + query;
      expect(await page.locator("footer").getByRole("link", { name: "US courses", exact: true }).getAttribute("href")).toBe(catalogue);
      if (width < 1000) await page.getByRole("button", { name: "Open navigation menu" }).click();
      const pricing = page.locator(width < 1000 ? ".echelon-mobile-pricing-link" : ".echelon-pricing-link");
      expect(await pricing.innerText()).toBe("Pricing");
      expect(await pricing.getAttribute("href")).toBe(catalogue + "#course-prices");
      if (width < 1000) await page.getByRole("dialog", { name: "Explore Echelon" }).getByRole("button", { name: "Close navigation menu", exact: true }).click();
    };
    expect(await page.locator('.us-stream-tile[href*="stream=wastewater-collection"]').innerText()).toContain("1 course");
    await price(selection);
    const freeGuide = page.getByRole("link", { name: "Open guide and practice", exact: true });
    expect(await freeGuide.getAttribute("href")).toBe("/us/courses?" + selection + "#free-study");
    await page.getByRole("link", { name: "View South Dakota exam details", exact: true }).click();
    await price(selection);
    expect(await freeGuide.getAttribute("href")).toBe("/us/courses?" + selection + "#free-study");
    await page.getByRole("link", { name: "View pricing", exact: true }).click();
    await page.locator('[data-wastewater-offer="' + product + '"]').waitFor();
    await page.waitForFunction(() => document.activeElement?.id === "us-ww-collection-title");
    expect(await page.locator("#free-study").count()).toBe(1);
    await page.goto("https://listed.example.test/us/courses?" + selection + "#free-study");
    await page.waitForFunction(() => document.activeElement?.id === "free-study");
    await page.goto("https://listed.example.test/us/states/south-dakota?stream=wastewater-collection&usProduct=" + product + "&session_id=omit");
    await price(selection + "&usProduct=" + product);
    expect(await page.getByRole("link", { name: "View pricing", exact: true }).getAttribute("href")).toBe("/us/courses?" + selection + "&usProduct=" + product + "#course-prices");
    await page.goto("https://listed.example.test/us/states/south-dakota?stream=wastewater-treatment");
    if (width < 1000) await page.getByRole("button", { name: "Open navigation menu" }).click();
    expect(await page.locator(width < 1000 ? ".echelon-mobile-pricing-link" : ".echelon-pricing-link").innerText()).toBe("Free guide");
  }, "listed.example.test");
}, 30000);

for (const width of [320, 1366]) {
  it(`keeps About on US units and regional practice routes at ${width}px`, async () => {
    await fixture("/about?state=TX&stream=water-treatment&session_id=omit", width, async page => {
      const about = page.locator(".about-page");
      expect(await about.locator("a[href^='/quiz'], a[href^='/#find-course']").count()).toBe(0);
      expect(await about.getByRole("link", { name: "Find your course" }).getAttribute("href")).toBe("/us/states?state=TX&stream=water-treatment");
      expect(await about.getByRole("link", { name: "Try US practice questions" }).getAttribute("href")).toBe("/us/courses?state=TX&stream=water-treatment");
      expect(await about.locator("output").innerText()).toContain("gal/(ft²·day)");
      await about.getByRole("slider", { name: /Daily flow/ }).press("Home");
      expect(await about.locator("output").innerText()).toContain("249.9");
      expect(await about.locator("a[href*='omit']").count()).toBe(0);
    }, "echelonpass.com");
  }, 30000);
  it(`connects the US resource page to real state sheets and US examples at ${width}px`, async () => {
    const context = "?state=TX&stream=water-treatment";
    await fixture("/us/resources" + context + "&token=omit", width, async page => {
      expect(await page.locator("footer").getByRole("link", { name: "US blog" }).getAttribute("href")).toBe("/us/blog" + context);
      await page.locator("main").getByRole("link", { name: "Formula library" }).click();
      expect(new URL(page.url()).search).toBe(context);
      const picker = page.getByRole("region", { name: "Find your course sheet" });
      const state = picker.getByLabel("State");
      expect(await state.inputValue()).toBe("TX");
      expect(await picker.getByLabel("Certification stream").inputValue()).toBe("water-treatment");
      expect(await picker.locator("a[href^='/formulas-us-texas-class-d-water?']").getAttribute("href")).toContain("country=US&state=TX&course=us-texas-class-d-water");
      await state.selectOption("CA");
      expect(await picker.locator("a[href*='texas']").count()).toBe(0);
      expect(await picker.getByRole("link", {name: "Check exam references"}).getAttribute("href")).toBe("/us/states/california?stream=water-treatment#exam-details");
      const search = page.getByRole("searchbox", { name: "Search formulas" });
      await search.fill("Pounds Formula");
      await page.getByRole("button", { name: "More about Pounds Formula" }).click();
      expect(await page.locator(".formulas-content").innerText()).toContain("lb/day");
      expect(await page.locator(".formula-practice-link").getAttribute("href")).toBe("/us/courses?state=CA&stream=water-treatment");
      expect(await page.locator("footer").getByRole("link", { name: "US blog" }).getAttribute("href")).toBe("/us/blog?state=CA&stream=water-treatment");
      await page.getByRole("button", { name: "Star Pounds Formula" }).click();
      await search.fill("");
      expect(await page.locator("body").innerText()).not.toContain("Ontario Regulations");
      expect(await page.locator('a[href^="/math-practice"]').count()).toBe(0);
      expect(await page.locator('head link[rel="canonical"]').getAttribute("href")).toBe("https://echelonpass.com/us/formulas");
    }, "echelonpass.com");
  }, 30000);
}

it("keeps Canadian formulas and the Ontario About trial on the Canadian host", async () => {
  await fixture("/formulas", 1280, async page => {
    expect(await page.locator(".formulas-content").innerText()).toContain("Ontario Regulations");
    expect(await page.locator('meta[name="robots"]').getAttribute("content")).toBe("index, follow");
    expect(await page.locator('link[rel="canonical"]').getAttribute("href")).toBe("https://echeloninstitute.ca/formulas");
    expect(await page.locator(".us-sheet-finder").count()).toBe(0);
  }, "echeloninstitute.ca");
  await fixture("/about", 1280, async page => {
    expect(await page.locator(".about-invite a").getAttribute("href")).toBe("/quiz");
    expect(await page.locator(".about-page output").innerText()).toContain("m³");
  }, "echeloninstitute.ca");
}, 30000);

it("shows the local certification evidence and pending exam details only for the selected state and stream", async () => {
  await fixture("/us/states/washington?stream=wastewater-treatment", 320, async page => {
    const treatment = page.locator('details[data-program="wastewater-treatment"]');
    await treatment.getByText("Sources and exam scope", { exact: true }).click();
    const citation = treatment.getByRole("link", { name: "View supporting source" });
    await citation.waitFor();
    expect(await citation.getAttribute("href")).toContain("ecology.wa.gov/");
    expect(await treatment.innerText()).toContain("retest after 14 days");
    expect(await treatment.innerText()).toContain("do not demonstrate local adoption");
    await page.evaluate(() => history.pushState({}, "", "/us/states/texas?stream=wastewater-treatment"));
    await treatment.getByText("Sources and exam scope", { exact: true }).click();
    await citation.waitFor();
    expect(await citation.getAttribute("href")).toContain("legis.texas.gov/");
    expect(await treatment.innerText()).not.toContain("Ecology approves");
  });
});

it("ignores conflicting countries on combined course previews", async () => {
  await fixture("/courses/us-texas-class-d-water?country=US&country=CA&state=TX&stream=water-distribution",
    390, async page => {
      const href = await page.getByRole("link", { name: "Start the free preview" }).getAttribute("href");
      expect(href).toMatch(/^\/us-texas-class-d-water\?country=US/);
      expect(href).not.toContain("stream=");
    }, "echelonpass.com");
});
