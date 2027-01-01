import { afterAll, beforeAll, expect, it } from "vitest";
import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";

let browser: Browser;
let script: string;
let css: string;

beforeAll(async () => {
  const bundle = await build({
    bundle: true, minifyIdentifiers: true, minifyWhitespace: true, write: false, format: "iife", jsx: "automatic", outfile: "jobs.js", external: ["/images/*"],
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    define: { "process.env.NODE_ENV": '"production"' },
    stdin: { loader: "tsx", resolveDir: process.cwd(), contents: `
      import {createRoot} from 'react-dom/client';
      import {Link, Route, Switch} from 'wouter';
      import Careers from './client/src/pages/Careers';
      import USJobs from './client/src/pages/USJobs';
      createRoot(document.getElementById("root")).render(<>
        <Link href="/away">Another page</Link>
        <Switch>
          <Route path="/jobs" component={Careers}/>
          <Route path="/us/jobs" component={USJobs}/>
          <Route><h1>Another page</h1></Route>
        </Switch></>);
    ` },
    plugins: [{
      name: "jobs-history",
      setup(b) {
        b.onResolve({ filter: /^@\/(lib\/trpc|components\/(USPageLayout|SiteNav|SiteFooter)|hooks\/usePageMeta)$/ },
          args => ({ path: args.path, namespace: "fixture" }));
        b.onLoad({ namespace: "fixture", filter: /.*/ }, () => ({
          loader: "tsx", resolveDir: process.cwd(), contents: `
            const jobs = Array.from({ length: 18 }, (_, i) => ({
              id: i+1, posted: "2026-12-24", employer: "Test utility", schedule: "Full-time", city: "Test", state: "TX",
              title: "Water operator " + (i+1), stream: "water-treatment", href: "https://employer.example.test",
              sourceUrl: "https://employer.example.test", description: "Sample listing",
            }));
            export const trpc = { jobs: {
              listJobs: { useQuery: ({page}) => ({data:{jobs: jobs.map(job => ({...job, title: 'Page '+page+' '+job.title})),total:36,totalPages:2}}) },
              stats: { useQuery: () => ({}) },
              usOpenings: { useQuery: () => ({data:{jobs,checkedAt:"2026-12-24",unavailable:[]}}) },
            } };
            export function usePageMeta() {}
            export default function Layout({children}) { return children || null; }
          `,
        }));
      },
    }],
  });
  script = bundle.outputFiles.find(file => file.path.endsWith(".js"))!.text;
  css = bundle.outputFiles.find(file => file.path.endsWith(".css"))!.text;
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
}, 30_000);

afterAll(async () => { await browser?.close(); });

async function fixture(path: string) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  page.setDefaultTimeout(3000);
  const document = '<!doctype html><link rel="stylesheet" href="/test-jobs.css"><div id="root"></div><script src="/test-jobs.js"></script>';
  await page.route("**/*", route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== "https://example.test") return route.abort();
    if (url.pathname === "/test-jobs.js") return route.fulfill({ contentType: "application/javascript", body: script });
    if (url.pathname === "/test-jobs.css") return route.fulfill({ contentType: "text/css", body: css });
    if (request.isNavigationRequest()) return route.fulfill({ contentType: "text/html", body: document });
    return route.abort();
  });
  await page.goto("https://example.test" + path);
  await page.getByRole("heading", { level: 1 }).waitFor();
  return page;
}

it("recovery closes a Canadian job on Back and restores its exact filtered page, focus and scroll", async () => {
  const page = await fixture("/jobs");
  try {
    await page.getByRole("searchbox").first().fill("water");
    await page.getByRole("combobox", {name:"Province"}).selectOption("ON");
    await page.locator(".jobs-pages button").last().click();
    expect(page.url()).toBe("https://example.test/jobs?q=water&province=ON&page=2");
    const card = page.locator(".jobs-card").nth(8);
    await card.scrollIntoViewIfNeeded();
    const top = await page.evaluate(() => scrollY);
    await card.click();
    await page.getByRole("dialog").waitFor();
    await page.goBack();
    await page.getByRole("dialog").waitFor({ state: "detached" });
    await expect.poll(() => card.evaluate(el => el === document.activeElement)).toBe(true);
    expect(page.url()).toBe("https://example.test/jobs?q=water&province=ON&page=2");
    await page.goForward();
    await page.getByRole("dialog").getByText("Page 2 Water operator 9", { exact: true }).waitFor();
    // The intercepted document loads the app once on reload, like a real visit.
    await page.reload();
    await page.getByRole("dialog").getByText("Page 2 Water operator 9", { exact: true }).waitFor();
    await page.getByRole("dialog").getByRole("button", {name:"Close", exact:true}).click();
    await page.getByRole("dialog").waitFor({ state:"detached" });
    expect(page.url()).toBe("https://example.test/jobs?q=water&province=ON&page=2");
    await expect.poll(() => card.evaluate(el => el === document.activeElement)).toBe(true);
    await page.getByRole("link", {name: "Another page"}).evaluate(el => (el as HTMLElement).click());
    await page.waitForURL("**/away");
    await page.goBack();
    await card.waitFor();
    expect(await card.innerText()).toContain("Page 2 Water operator 9");
    expect(await page.getByRole("combobox", {name:"Province"}).inputValue()).toBe("ON");
    expect(await page.getByRole("searchbox").first().inputValue()).toBe("water");
    await expect.poll(() => card.evaluate(el => el === document.activeElement)).toBe(true);
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(top);
  } finally { await page.close(); }
});

it("recovery restores the US state, stream, filter and expanded result list without retaining an excerpt", async () => {
  const page = await fixture("/us/jobs?state=TX&stream=water-treatment");
  try {
    await page.getByRole("searchbox").fill("operator");
    await page.getByRole("button", { name: /Show 8 more/ }).click();
    const card = page.getByRole("article").nth(14);
    await card.getByRole("button", { name:"Check qualifications" }).click();
    await card.getByLabel("Job requirements").fill("SYNTHETIC-PRIVATE");
    await card.getByRole("button", { name:"Check qualifications" }).click();
    await card.getByRole("link").first().evaluate(el => {
      el.addEventListener("click", e => e.preventDefault(), { once:true });
      (el as HTMLElement).click();
    });
    const top = await page.evaluate(() => scrollY);
    await page.getByRole("link", {name: "Another page"}).evaluate(el => (el as HTMLElement).click());
    await page.waitForURL("**/away");
    await page.goBack();
    await card.waitFor();
    expect(page.url()).toBe("https://example.test/us/jobs?state=TX&stream=water-treatment");
    expect(await page.getByRole("article").count()).toBe(16);
    expect(await page.getByRole("searchbox").inputValue()).toBe("operator");
    expect(await page.evaluate(() => JSON.stringify(history.state))).not.toContain("SYNTHETIC-PRIVATE");
    await expect.poll(() => card.getByRole("link").first().evaluate(el => el === document.activeElement)).toBe(true);
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(top);
  } finally { await page.close(); }
});

it("keeps the bookmarked Canadian search authoritative after changing province and returning", async () => {
  const address = "/jobs?source=fixture&q=water&where=London&province=ON&page=2";
  const page = await fixture(address);
  try {
    const province = page.getByRole("combobox", { name: "Province" });
    expect(await province.inputValue()).toBe("ON");
    expect(await page.getByLabel("City or region").inputValue()).toBe("London");
    const card = page.locator(".jobs-card").nth(3);
    await card.click();
    await page.getByRole("dialog").waitFor();
    await page.goBack();
    await page.getByRole("dialog").waitFor({ state: "detached" });
    await province.selectOption("BC");
    expect(page.url()).toBe("https://example.test/jobs?source=fixture&q=water&where=London&province=BC");
    expect(await page.evaluate(() => history.state?.jobDetail)).toBeUndefined();
    await page.goBack();
    await expect.poll(() => province.inputValue()).toBe("ON");
    expect(page.url()).toBe("https://example.test" + address);
    expect(await page.getByRole("dialog").count()).toBe(0);
    await expect.poll(() => card.evaluate(el => el === document.activeElement)).toBe(true);
    await page.goForward();
    await expect.poll(() => province.inputValue()).toBe("BC");
    expect(await page.getByRole("dialog").count()).toBe(0);
  } finally { await page.close(); }
});
