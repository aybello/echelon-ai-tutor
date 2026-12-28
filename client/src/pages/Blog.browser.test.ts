import { canadianJournal, canadianJournalArticle } from "../../../server/canadianJournal";
import { usJournal } from "../../../shared/operatorJournal";
import { afterAll, beforeAll, expect, it } from "vitest";
import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";
import { readFileSync } from "node:fs";
import { usWastewaterArticles } from "../../../server/content/usWastewaterBlog";

let browser: Browser;
let script: string;
let css: string;
const fixtures = [
  { title: "Preparing operators in Ontario", slug: "teams-example", tags: "Employer Resources,Ontario",
    excerpt: "A training plan for managers.", content: '<p><a href="/quiz">Practice</a> <a href="/teams">Training</a></p><script>window.unsafeArticle=true</script>' },
  ...usWastewaterArticles,
].map(post => ({ author: "Echelon Institute", publishedAt: "2026-12-19", readingTimeMinutes: 3, ...post }));

const studyGuide = {
  ...fixtures[0], slug: "class-1-wastewater-treatment-practice-questions-study-guide",
  title: "Wastewater study guide", tags: "Operator Guides",
  content: "<article><h1>Wastewater study guide</h1><p>Example.</p></article>",
};

beforeAll(async () => {
  const bundle = await build({
    absWorkingDir: process.cwd(), bundle: true, write: false, jsx: "automatic", outfile: "/journal.js",
    define: { "process.env.NODE_ENV": '"production"' },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import {createRoot} from "react-dom/client";
      import {Route, Switch} from "wouter";
      import {SiteLanguageProvider} from "./client/src/lib/siteLanguage";
      import Blog from "./client/src/pages/Blog";
      import BlogPost from "./client/src/pages/BlogPost";
      import USBlog from "./client/src/pages/USBlog";
      import USBlogPost from "./client/src/pages/USBlogPost";
      createRoot(document.getElementById("root")).render(<SiteLanguageProvider>
        <Switch>
          <Route path="/us/blog" component={USBlog} />
          <Route path="/us/blog/:slug" component={USBlogPost} />
          <Route path="/blog" component={Blog} /><Route path="/blog/:slug" component={BlogPost} /></Switch>
      </SiteLanguageProvider>);` },
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    plugins: [{ name: "offline-blog", setup(builder) {
      builder.onResolve({ filter: /\/(?:LandingNav|SiteFooter)$/ }, args => ({ path: args.path, namespace: "shell" }));
      builder.onLoad({ filter: /.*/, namespace: "shell" }, () => ({ loader: "js", contents: "export default function Shell(){ return null; }" }));
      builder.onResolve({ filter: /(?:lib\/trpc|_core\/hooks\/useAuth)$/ }, args => ({ path: args.path, namespace: "fixture" }));
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({ loader: "js", contents: args.path.endsWith("useAuth")
        ? "export const useAuth=()=>({user:null,isAuthenticated:false});"
        : `const posts=${JSON.stringify(fixtures)};
          const edition = ${JSON.stringify({ en: canadianJournal, fr: canadianJournal.map(post => canadianJournalArticle(post.slug, "fr")) })};
          export const trpc = {dashboardAuth:{me:{useQuery:()=>({data:null})}}, blog:{
            listPosts:{useQuery:({language})=>({data:[...posts, ...edition[language]]})},
            getPostBySlug:{useQuery:({slug, language})=>({data:[...posts, ...edition[language], ${JSON.stringify(studyGuide)}].find(p=>p.slug===slug)})},
            getRelatedPosts:{useQuery:()=>({data:[]})},
          }};` }));
    } }],
  });
  script = bundle.outputFiles.find(f => f.path.endsWith(".js"))!.text;
  css = readFileSync("client/src/styles/PublicRedesign.css", "utf8") + bundle.outputFiles.find(f => f.path.endsWith(".css"))!.text;
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || chromium.executablePath(), args: ["--no-sandbox"] });
}, 30000);

afterAll(async () => { await browser?.close(); });

async function journalPage(locale: string, width: number) {
  const context = await browser.newContext({ locale, viewport: { width, height: width > 800 ? 1000 : 844 }, serviceWorkers: "block" });
  const page = await context.newPage();
  const errors: string[] = [];
  page.setDefaultTimeout(4000);
  page.on("pageerror", error => errors.push(error.message));
  await context.route("**/*", route => {
    const file = new URL(route.request().url()).pathname;
    if (file === "/journal.js") return route.fulfill({ contentType: "text/javascript", body: script });
    if (route.request().resourceType() === "document") return route.fulfill({ contentType: "text/html",
      body: `<!doctype html><html><head><style>body{margin:0}*{box-sizing:border-box}${css}</style></head><body><div id="root"></div><script src="/journal.js"></script></body></html>` });
    if (file === "/images/about-clarifier.webp") return route.fulfill({ path: "client/public/images/about-clarifier.webp" });
    return route.abort();
  });
  return { context, page, errors };
}

it.each([
  ["echelonpass.com", "en-US", 1440],
  ["echelonpass.com", "en-US", 390],
  ["echeloninstitute.ca", "fr-CA", 320],
  ["echeloninstitute.ca", "en-CA", 768],
] as const)("keeps %s in the right course catalogue in %s at %d px", async (host, locale, width) => {
  const us = host === "echelonpass.com";
  const { context, page, errors } = await journalPage(locale, width);
  try {
    await page.goto(`https://${host}/blog?state=TX&next=private`);
    const articles = page.locator(".journal-story");
    await articles.first().waitFor();
    expect(await articles.first().getAttribute("href")).toBe(us ? "/blog/" + fixtures[1].slug + "?state=TX" : "/blog/teams-example");
    const next = page.locator(".journal-next a");
    expect(await next.getAttribute("href")).toBe(us ? "/us/courses?state=TX" : locale === "fr-CA" ? "/quebec#qc-certificats" : "/#find-course");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.locator(".journal-diagram button").nth(1).press("Enter");
    expect(await page.locator(".journal-figure figcaption").textContent()).toMatch(/scraper|Racleur/);
    await page.locator(".journal-controls button").last().click();
    expect(await articles.count()).toBe(3);
    await page.getByRole("searchbox").fill("no-matching-term");
    await page.locator(".journal-clear").click();
    expect(await articles.count()).toBe(fixtures.length + canadianJournal.length);
    await page.getByRole("searchbox").fill("Georgia Class");
    expect(await articles.count()).toBe(1);
    await articles.click();
    await page.locator(".journal-reading").waitFor();
    expect(await next.getAttribute("href")).toBe("/us/states/georgia");
    const articleSchema = page.locator('head script[type="application/ld+json"]');
    expect(await articleSchema.count()).toBe(1);
    expect(JSON.parse((await articleSchema.textContent())!)).toMatchObject({
      "@type": "BlogPosting",
      url: "https://echeloninstitute.ca/blog/georgia-wastewater-operator-exam-classes",
    });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.goto(`https://${host}/blog/teams-example?state=TX`);
    await page.locator(".journal-reading").waitFor();
    expect(await next.getAttribute("href")).toBe(us ? "/us/teams" : "/teams");
    expect(await page.locator(".journal-reading a").first().getAttribute("href")).toBe(us ? "/us/courses?state=TX" : "/quiz");
    expect(await page.locator(".journal-reading script").count()).toBe(0);
    await page.goto(`https://${host}/blog/${studyGuide.slug}?state=TX&next=private`);
    await page.locator(".journal-resources").waitFor();
    expect(await page.locator("h1").count()).toBe(1);
    const destinations = await page.locator(".journal-resources a").evaluateAll(links => links.map(link => link.getAttribute("href")));
    expect(destinations).toEqual(us
      ? ["/us/courses?state=TX", "/courses/wpi-class1-wastewater"]
      : ["/courses/class1-ww", "/courses/wpi-class1-wastewater"]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    if (!us) {
      const language = locale === "fr-CA" ? "fr" : "en";
      const guide = canadianJournalArticle("ontario-oit-module-choice", language)!;
      await page.goto(`https://${host}/blog`);
      await page.getByRole("searchbox").fill(language === "fr" ? "eaux usees" : "Ontario OIT modules");
      expect(await articles.first().locator("h2").textContent()).toBe(guide.title);
      await articles.first().click();
      await page.locator(".journal-reading").waitFor();
      expect(await page.locator(".journal-reading").getAttribute("lang")).toBe(language);
      expect(await page.locator(".journal-resources").getAttribute("lang")).toBe(language);
      expect(await page.locator(".journal-next a").first().getAttribute("href")).toBe("/courses/oit");
      expect(JSON.parse((await articleSchema.textContent())!).inLanguage).toBe(locale);
      expect(await page.locator(".journal-reading").textContent()).toContain(language === "fr" ? "questions générales" : "general questions");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    }
    expect(errors).toEqual([]);
  } finally { await context.close(); }
}, 20000);

it.each([360, 1440])("keeps US articles, sources, jobs and study routes together at %d px", async width => {
  const { context, page, errors } = await journalPage("en-US", width);
  try {
    const url = "https://echelonpass.com/us/blog";
    const query = "?state=TX&stream=wastewater-treatment";
    await page.goto(url + query + "&next=secret");
    const cards = page.locator(".journal-story");
    await cards.first().waitFor();
    expect(await cards.count()).toBe(usJournal.length);
    expect(await page.locator('link[rel="canonical"]').getAttribute("href")).toBe(url);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.getByRole("button", { name: "Operator math" }).click();
    expect(await cards.count()).toBe(1);
    await page.getByRole("searchbox").fill("missing-state-example");
    await page.getByRole("button", { name: "Clear filters" }).click();
    expect(await cards.count()).toBe(usJournal.length);
    await page.getByRole("searchbox").fill("Texas collection");
    expect(await cards.count()).toBe(1);
    const texas = usJournal.find(post => post.tags.includes("Texas"))!;
    expect(await cards.getAttribute("href")).toBe(`/us/blog/${texas.slug}${query}`);
    await cards.click();
    await page.locator(".journal-reading").waitFor();
    expect(await page.locator("h1").textContent()).toBe(texas.title);
    expect(await page.locator(".journal-reading a").first().getAttribute("href")).toBe("/us/states/texas");
    expect(await page.locator(".journal-reading a[href^='https://www.tceq.texas.gov/']").count()).toBe(2);
    expect(await page.locator("a[href*='secret']").count()).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    const schema = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
    expect(schema).toMatchObject({ "@type": "BlogPosting", url: `${url}/${texas.slug}` });
    await page.getByRole("link", { name: "US operator journal" }).click();
    await page.getByRole("button", { name: "Careers" }).click();
    await cards.click();
    expect(await page.locator(".journal-reading a").first().getAttribute("href")).toBe(`/us/jobs${query}`);
    await page.goto(url + "/unknown-journal-fixture");
    await page.getByText("Article not found").waitFor();
    expect(await page.locator('meta[name="robots"]').getAttribute("content")).toContain("noindex");
    expect(await page.locator('script[type="application/ld+json"]').count()).toBe(0);
    expect(errors).toEqual([]);
  } finally { await context.close(); }
}, 20000);

it.each([true, false])("recovery restores the journal search and scroll on Back (US=%s)", async us => {
  const {context, page, errors} = await journalPage(us ? "en-US" : "en-CA", 390);
  try {
    const url = us ? "https://echelonpass.com/us/blog?state=TX" : "https://echeloninstitute.ca/blog";
    await page.goto(url);
    const input = page.getByRole("searchbox");
    const cards = page.locator(".journal-story");
    await cards.first().waitFor();
    const query = us ? "Texas collection" : "Georgia Class";
    await input.fill(query);
    await expect.poll(() => cards.count()).toBe(1);
    expect(page.url()).toBe(url);
    // A keyboard activation does not ask Playwright to scroll the card
    // a second time between measuring the list position and following it.
    await cards.focus();
    const top = await page.evaluate(() => { window.scrollTo(0, 160); return scrollY; });
    expect(top).toBeGreaterThan(0);
    await page.keyboard.press("Enter");
    await page.locator(".journal-reading").waitFor();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.goBack();
    await cards.first().waitFor();
    expect(await input.inputValue()).toBe(query);
    expect(await cards.count()).toBe(1);
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(top);
    expect(page.url()).toBe(url);
    expect(errors).toEqual([]);
  } finally { await context.close(); }
});
