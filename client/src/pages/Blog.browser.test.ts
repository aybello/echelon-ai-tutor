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
      createRoot(document.getElementById("root")).render(<SiteLanguageProvider>
        <Switch><Route path="/blog" component={Blog} /><Route path="/blog/:slug" component={BlogPost} /></Switch>
      </SiteLanguageProvider>);` },
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    plugins: [{ name: "offline-blog", setup(builder) {
      builder.onResolve({ filter: /(?:lib\/trpc|_core\/hooks\/useAuth)$/ }, args => ({ path: args.path, namespace: "fixture" }));
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({ loader: "js", contents: args.path.endsWith("useAuth")
        ? "export const useAuth=()=>({user:null,isAuthenticated:false});"
        : `const posts=${JSON.stringify(fixtures)};
          export const trpc = {dashboardAuth:{me:{useQuery:()=>({data:null})}}, blog:{
            listPosts:{useQuery:()=>({data:posts})},
            getPostBySlug:{useQuery:({slug})=>({data:[...posts, ${JSON.stringify(studyGuide)}].find(p=>p.slug===slug)})},
            getRelatedPosts:{useQuery:()=>({data:[]})},
          }};` }));
    } }],
  });
  script = bundle.outputFiles.find(f => f.path.endsWith(".js"))!.text;
  css = readFileSync("client/src/styles/PublicRedesign.css", "utf8") + bundle.outputFiles.find(f => f.path.endsWith(".css"))!.text;
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || chromium.executablePath(), args: ["--no-sandbox"] });
}, 30000);

afterAll(async () => { await browser?.close(); });

it.each([
  ["echelonpass.com", "en-US", 1440],
  ["echelonpass.com", "en-US", 390],
  ["echeloninstitute.ca", "fr-CA", 320],
  ["echeloninstitute.ca", "en-CA", 768],
] as const)("keeps %s in the right course catalogue in %s at %d px", async (host, locale, width) => {
  const us = host === "echelonpass.com";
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
    expect(await articles.count()).toBe(4);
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
    expect(errors).toEqual([]);
  } finally { await context.close(); }
}, 20000);
