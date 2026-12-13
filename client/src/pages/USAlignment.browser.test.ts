import { afterAll, beforeAll, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { readFileSync } from "node:fs";

let browser: Browser;
let script: string;
let css: string;

beforeAll(async () => {
  const result = await build({
    absWorkingDir: process.cwd(), bundle: true, write: false, format: "iife", jsx: "automatic", outfile: "fixture.js",
    define: { "process.env.NODE_ENV": '"production"' },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React from 'react'; import {createRoot} from 'react-dom/client';
      import {Route, Switch} from 'wouter';
      import SiteNav from './client/src/components/SiteNav';
      import USResources from './client/src/pages/USResources';
      import USTeams from './client/src/pages/USTeams';
      import USLanding from './client/src/pages/USLanding';
      import USStates from './client/src/pages/USStates';
      import USStatePage from './client/src/pages/USStatePage';
      import USCourses from './client/src/pages/USCourses';
      createRoot(document.getElementById('root')).render(<Switch>
        <Route path='/dashboard'>{()=><div className='us-page'><SiteNav currentPath='/dashboard'/></div>}</Route><Route path='/' component={USLanding}/><Route path='/us/resources' component={USResources}/><Route path='/us/teams' component={USTeams}/><Route path='/teams' component={USTeams}/><Route path='/us' component={USLanding}/><Route path='/us/states' component={USStates}/>
        <Route path='/us/states/:slug' component={USStatePage}/><Route path='/us/courses' component={USCourses}/>
      </Switch>);` },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    plugins: [{ name: "isolate-external-services", setup(builder) {
      builder.onResolve({ filter: /(?:lib\/trpc|_core\/hooks\/useAuth)$/ }, args => ({ path: args.path, namespace: "fixture" }));
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({ loader: "js", contents: args.path.endsWith("useAuth")
        ? "export const useAuth=()=>({user:null,isAuthenticated:false});"
        : `export const trpc = new Proxy({}, {get:()=>new Proxy({}, {get:()=>({
          useQuery:()=>({data:{products:[],email:null},isLoading:false,isError:false}),
          useMutation:()=>({mutate:()=>{throw new Error('Unexpected write in read-only UI test')},isPending:false})
        })})});` }));
    } }],
  });
  script = result.outputFiles.find(file => file.path.endsWith(".js"))!.text;
  css = readFileSync("client/src/index.css", "utf8") + result.outputFiles.find(file => file.path.endsWith(".css"))!.text;
  browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || chromium.executablePath(), args: ["--no-sandbox"] });
}, 30000);
afterAll(async () => { await browser?.close(); });

async function fixture(path: string, width: number, check: (page: Page) => Promise<void>, host = "us-alignment.echelon.test") {
  const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block" });
  const page = await context.newPage();
  page.setDefaultTimeout(3000);
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await context.route("**/*", route => route.request().resourceType() === "document"
    ? route.fulfill({ contentType: "text/html", body: `<html><head><script id="initial-page-schema" type="application/ld+json">{"@type":"WebPage","name":"Initial document"}</script><style>body{margin:0}*{box-sizing:border-box}${css}</style></head><body><div id="root"></div><script>${script}</script></body></html>` })
    : route.abort());
  try {
    await page.goto(`https://${host}${path}`);
    await page.locator(".us-page").waitFor();
    await check(page);
    expect(errors).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  } finally { await context.close(); }
}

for (const width of [320, 390, 768, 1440]) {
  it(`keeps all US discovery surfaces light and within ${width}px`, async () => {
    for (const path of ["/us", "/us/states", "/us/states/texas", "/us/courses?state=TX&stream=water-distribution"]) {
      await fixture(path, width, async page => {
        expect(await page.locator(".echelon-site-header").count()).toBe(1);
        expect(await page.locator("h1").count()).toBe(1);
        expect(await page.locator(".us-subnav a").allTextContents()).toEqual(["US overview", "Find your state", "Courses", "Resources"]);
        expect(await page.locator(".us-hero").evaluate(element => getComputedStyle(element).backgroundColor)).toBe("rgb(234, 242, 254)");
        expect(await page.locator("h1").evaluate(element => getComputedStyle(element).color)).toBe("rgb(0, 0, 0)");
        expect(await page.locator("body").textContent()).not.toContain("398 Questions");
        expect(await page.locator(".us-page.public-redesign").count()).toBe(0);
      });
    }
  }, 30000);
}

it("takes state and stream directly from the US finder to the filtered course catalogue", async () => {
  await fixture("/us", 390, async page => {
    await page.getByRole("combobox", { name: /^State\b/ }).selectOption("TX");
    await page.getByRole("combobox", { name: /^Certification stream/ }).selectOption("water-distribution");
    expect(await page.getByRole("link", { name: "View Texas exam details", exact: true }).getAttribute("href")).toBe("/us/states/texas?stream=water-distribution");
    await page.getByRole("button", { name: "View courses", exact: false }).click();
    await page.waitForURL("**/us/courses?state=TX&stream=water-distribution", { waitUntil: "commit" });
    expect(await page.getByRole("combobox", { name: /^State\b/ }).inputValue()).toBe("TX");
    expect(await page.getByRole("combobox", { name: /^Certification stream/ }).inputValue()).toBe("water-distribution");
    expect(await page.locator('[data-course-key="us-texas-class-d-water"]').count()).toBe(1);
    expect(await page.locator('[data-course-key^="pa-"]').count()).toBe(0);
    for (const button of await page.getByRole("button", { name: /Buy course pass/ }).all()) expect(await button.isDisabled()).toBe(true);
  });
}, 20000);

it("keeps all contextual links aligned with visible finder selections", async () => {
  await fixture("/us?state=TX&stream=water-treatment", 1440, async page => {
    await page.getByRole("combobox", { name: /^State\b/ }).selectOption("PA");
    await page.getByRole("combobox", { name: /^Certification stream/ }).selectOption("water-distribution");
    const catalogue = "/us/courses?state=PA&stream=water-distribution";
    expect(await page.locator(".echelon-pricing-link").getAttribute("href")).toBe(`${catalogue}#course-prices`);
    expect(await page.locator(".us-subnav a").nth(2).getAttribute("href")).toBe(catalogue);
    expect(await page.getByRole("link", { name: "Find a US course", exact: true }).getAttribute("href")).toBe(catalogue);
    expect(await page.getByRole("link", { name: "Browse all US courses", exact: true }).getAttribute("href")).toBe("/us/courses");
  });
});

it("restores the finder from a search-only browser history change", async () => {
  await fixture("/us?state=PA&stream=water-distribution", 390, async page => {
    await page.getByRole("link", { name: "US overview", exact: true }).click();
    await page.getByRole("combobox", { name: /^State\b/ }).selectOption("TX");
    await page.getByRole("combobox", { name: /^Certification stream/ }).selectOption("wastewater-collection");
    await page.goBack({ waitUntil: "commit" });
    await page.waitForURL("**/us?state=PA&stream=water-distribution", { waitUntil: "commit" });
    expect(await page.getByRole("combobox", { name: /^State\b/ }).inputValue()).toBe("PA");
    expect(await page.getByRole("combobox", { name: /^Certification stream/ }).inputValue()).toBe("water-distribution");
    await page.getByRole("button", { name: "View courses", exact: false }).click();
    await page.waitForURL("**/us/courses?state=PA&stream=water-distribution", { waitUntil: "commit" });
  });
});

it("retains the selected stream through state evidence and back to courses", async () => {
  await fixture("/us?state=TX&stream=wastewater-collection", 390, async page => {
    await page.getByRole("link", { name: "View Texas exam details", exact: true }).click();
    await page.waitForURL("**/us/states/texas?stream=wastewater-collection", { waitUntil: "commit" });
    await page.locator(".us-subnav a").nth(2).click();
    await page.waitForURL("**/us/courses?state=TX&stream=wastewater-collection", { waitUntil: "commit" });
    expect(await page.getByRole("combobox", { name: /^Certification stream/ }).inputValue()).toBe("wastewater-collection");
    expect(await page.getByRole("link", { name: "View Texas exam details", exact: true }).getAttribute("href")).toBe("/us/states/texas?stream=wastewater-collection");
  });
});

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
      expect(await page.locator("[data-us-purchase]").first().textContent()).toContain("US$");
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
    expect(await page.locator(".echelon-mobile-links a").first().getAttribute("href")).toBe("/us/courses?state=TX");
    expect(await page.locator(".echelon-mobile-pricing-link").getAttribute("href")).toBe("/us/courses?state=TX#course-prices");
    await page.getByRole("button", { name: "Close navigation menu", exact: true }).first().click();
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
      await page.getByRole("combobox", {name: /^State/}).selectOption("PA");
      expect(new URL(page.url()).pathname).toBe("/");
      expect(await page.locator('.echelon-brand').getAttribute('href')).toBe('/');
      expect(await page.locator('.us-footer a', {hasText: 'Canada'}).getAttribute('href')).toBe('https://echeloninstitute.ca/');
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
    expect(await page.locator('.us-footer a[href="https://echelonpass.com/"]').count()).toBe(1);
  }, "echeloninstitute.ca");
});

it("retains initial document schema and removes it only after changing pages", async () => {
  await fixture("/us/resources", 1440, async page => {
    expect(await page.locator("head #initial-page-schema").count()).toBe(1);
    await page.locator('.us-footer a[href="/us/teams"]').first().click();
    await page.waitForURL("**/us/teams");
    expect(await page.locator("head #initial-page-schema").count()).toBe(0);
  }, "echelonpass.com");
});
it("keeps Canadian legacy US employer links in the US journey", async () => {
  await fixture("/us/resources", 1440, async page => {
    expect(await page.locator('.echelon-desktop-links a').filter({hasText: "Partnerships"}).getAttribute("href")).toBe("/us/teams");
  }, "echeloninstitute.ca");
});
it("does not promote a nonstandard public authority to the US host", async () => {
  await fixture("/us", 390, async page => {
    expect(await page.locator('.us-subnav a').first().getAttribute("href")).toBe("/us");
    expect(await page.locator('.echelon-desktop-links a[href="https://echelonpass.com/"]').count()).toBe(1);
  }, "echelonpass.com:8443");
});

it("preserves the selected workspace course in mobile Pricing on the US domain", async () => {
  await fixture("/dashboard?course=tx-water-c-distribution", 390, async page => {
    await page.getByRole("button", {name: "Open navigation menu"}).click();
    const href = await page.locator(".echelon-mobile-pricing-link").getAttribute("href");
    expect(href).toContain("tx-water-c-distribution");
    expect(href).not.toContain("#course-prices");
  }, "echelonpass.com");
});
for (const width of [390, 1440]) it(`retains state and stream through Resources at ${width}px`, async () => {
  await fixture("/?state=TX&stream=water-distribution", width, async page => {
    expect(await page.locator('.us-subnav a').last().getAttribute("href")).toBe("/us/resources?state=TX&stream=water-distribution");
    if (width < 1000) {
      await page.getByRole("button", {name: "Open navigation menu"}).click();
      expect(await page.locator('.echelon-mobile-links a').filter({hasText: "Resources"}).getAttribute("href")).toBe("/us/resources?state=TX&stream=water-distribution");
      await page.getByRole("button", {name: "Close navigation menu", exact:true}).first().click();
    }
    await page.locator('.us-subnav a').last().click();
    await page.waitForURL("**/us/resources?state=TX&stream=water-distribution");
    expect(await page.getByRole("link", {name:"State formula and exam references"}).getAttribute("href")).toBe("/us/states/texas?stream=water-distribution");
  }, "echelonpass.com");
});
it("keeps US employer dashboard actions in the manager workspace", async () => {
  await fixture("/us/teams", 390, async page => {
    expect(await page.locator('.echelon-dashboard-link').getAttribute("href")).toBe("/team");
    await page.getByRole("button", {name: "Open navigation menu"}).click();
    expect(await page.locator('.echelon-mobile-actions a').filter({hasText: "Dashboard"}).getAttribute("href")).toBe("/team");
  }, "echelonpass.com");
});

for (const width of [390, 1440]) it(`shows California practice before scope details without a false empty warning at ${width}px`, async () => {
  await fixture('/us/courses?state=CA&stream=wastewater-treatment', width, async page => {
    expect(await page.locator('[data-course-key="ca-wastewater-treatment"]').count()).toBe(1);
    expect(await page.locator('.us-empty').count()).toBe(0);
    const details = page.locator('details[data-state-coverage]');
    expect(await details.getAttribute('open')).toBeNull();
    expect(await page.locator('[data-course-key="ca-wastewater-treatment"]').evaluate(element => {
      const details = document.querySelector('details[data-state-coverage]')!;
      return !!(element.compareDocumentPosition(details) & Node.DOCUMENT_POSITION_FOLLOWING);
    })).toBe(true);
    await details.locator('summary').click();
    expect(await details.locator('[data-program-coverage="state-specific"]').isVisible()).toBe(true);
  });
  await fixture('/us/states/california', width, async page => {
    const program = page.locator('[data-program="wastewater-treatment"]');
    expect(await program.locator('[data-course-key="ca-wastewater-treatment"]').count()).toBe(1);
    expect(await program.locator('.us-badge').first().textContent()).toBe('Independent practice available');
    expect(await program.getByText('No state-matched course is linked for this stream yet.').count()).toBe(0);
    expect(await page.getByRole('link', {name:'View courses and practice',exact:true}).getAttribute('href')).toBe('/us/courses?state=CA');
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
