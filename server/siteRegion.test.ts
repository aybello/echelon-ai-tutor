import { usJournal } from "../shared/operatorJournal";
import { verifyRegionalSeo } from "../scripts/verifyRegionalSeo";
import { afterAll, describe, expect, it, vi } from "vitest";
import express from "express";
import { request, type Server } from "node:http";
import { readFileSync } from "node:fs";
vi.mock("./db", () => ({ getDb: vi.fn(async () => null) }));
import { registerSearchDiscovery } from "./searchDiscovery";
import { publicDocumentHost } from "./publicDocumentHost";
import { COURSE_SEO_PAGES } from "../shared/seoCatalog";
import { getCourseSeoContent } from "../shared/courseSeoContent";
import { PUBLIC_SSR_CACHE_CONTROL, registerPageSsrRoutes } from "./pageSsr";
import { prepareAppFallback } from "./staticHead";
import { buildDynamicSitemap } from "./blogSsr";
import { regionalRobots } from "../shared/sitePolicy";
import { MUNICIPAL_SOLUTIONS_META } from "../shared/municipalSolutionsMeta";
import { getStateByCode, usCatalogueCourses } from "../shared/usExamRouting";

const template = readFileSync("client/index.html", "utf8");
const servers: Server[] = [];
afterAll(async () => { for (const server of servers) await new Promise<void>(resolve => server.close(() => resolve())); });
async function setup(isDev = true) {
  const app = express(); app.set("trust proxy", 1); registerPageSsrRoutes(app, isDev, undefined, async () => []);
  registerSearchDiscovery(app);
  app.use((req, res) => { const result = prepareAppFallback(template, req.originalUrl, publicDocumentHost(req)); res.status(result.status).send(result.html); });
  const server = app.listen(0, "127.0.0.1"); servers.push(server);
  await new Promise<void>(resolve => server.once("listening", resolve));
  const port = (server.address() as { port: number }).port;
  return (host: string, path: string, forwardedHost?: string, originalHost?: string) => new Promise<{status: number; html: string; location?: string; cacheControl?: string}>((resolve, reject) => {
    const req = request({ host: "127.0.0.1", port, path, headers: { host, ...(forwardedHost ? { "x-forwarded-host": forwardedHost } : {}), ...(originalHost !== undefined ? { "x-original-host": originalHost } : {}) } }, res => {
      let html = ""; res.on("data", chunk => html += chunk); res.on("end", () => resolve({ status: res.statusCode!, html, location: res.headers.location, cacheControl: res.headers["cache-control"] }));
    }); req.on("error", reject); req.end();
  });
}

describe("regional initial HTML", () => {
  it("switches the Missouri guide and its course links at midnight Central without restarting SSR", async () => {
    const get = await setup(false);
    const guide = () => get("echelonpass.com", "/us/states/missouri");
    const details = (html: string) => html.match(/aria-label="Course details for /g) ?? [];
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2027-01-01T05:59:59.999Z"));
      const before = await guide();
      expect(before.status).toBe(200);
      expect(before.cacheControl).toBe("no-store");
      expect(before.html).not.toContain("<strong>Distribution System 1</strong>");
      expect(details(before.html)).toHaveLength(4);
      expect((await get("echelonpass.com", "/us/states/ohio")).cacheControl).toBe(PUBLIC_SSR_CACHE_CONTROL);

      vi.setSystemTime(new Date("2027-01-01T06:00:00.000Z"));
      const after = await guide();
      expect(after.status).toBe(200);
      expect(after.cacheControl).toBe(PUBLIC_SSR_CACHE_CONTROL);
      expect(after.html).toContain("<strong>Distribution System 1</strong>");
      expect(after.html).toContain("choose WPI Water Distribution Class II for System 1");
      expect(after.html).not.toContain("Use the Missouri DNR outline for your distribution exam until");
      expect(details(after.html)).toHaveLength(15);
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps Canadian and US roots independent across interleaved host requests", async () => {
    const get = await setup();
    for (const host of ["echeloninstitute.ca", "echelonpass.com", "www.echeloninstitute.ca", "www.echelonpass.com", "echeloninstitute.ca"]) {
      const {status, html} = await get(host, "/"); const us = host.includes("echelonpass");
      expect(status).toBe(200);
      expect(html).toContain(`rel="canonical" href="https://${us ? "echelonpass.com" : "echeloninstitute.ca"}/"`);
      expect(html).toContain('hreflang="en-US" href="https://echelonpass.com/"');
      expect(html.match(/rel="canonical"/g)).toHaveLength(1);
      expect(html.match(/<title>/g)).toHaveLength(1);
      if (us) {
        const schemas = [...html.matchAll(/<script type="application\/ld\+json" data-ssr-schema>([\s\S]*?)<\/script>/g)].map(match => JSON.parse(match[1]));
        expect(schemas[0]).toMatchObject({ inLanguage: "en-US", url: "https://echelonpass.com/", isPartOf: { url: "https://echelonpass.com/" } });
        expect(html).toContain("Prepare for your operator exam."); expect(html).toContain('href="/us/states"'); expect(html).not.toContain("Prices are in Canadian dollars"); }
    }
  });
  it("ignores conflicting forwarded authority under the production proxy setting", async () => {
    const get = await setup();
    const ca = await get("echeloninstitute.ca", "/", "echelonpass.com");
    expect(ca.html).toContain('rel="canonical" href="https://echeloninstitute.ca/"');
    const us = await get("echelonpass.com", "/", "echeloninstitute.ca");
    expect(us.html).toContain('rel="canonical" href="https://echelonpass.com/"');
    const employerMissing = await get("echelonpass.com", "/us/teams/missing");
    expect(employerMissing.status).toBe(404);
    expect(employerMissing.html).not.toMatch(/href="(?:\/pricing|\/us\/courses)/);
  });
  it("keeps the public host consistent behind the hosting proxy, including both discovery files", async () => {
    const get = await setup();
    const reports = await verifyRegionalSeo(async url => {
      const { hostname, pathname } = new URL(url);
      const response = await get("internal-service:3000", pathname, hostname);
      expect(response.status).toBe(200);
      return response.html;
    });
    expect(reports.map(report => report.sharedOffers)).toEqual([14, 14]);
    const {html} = await get("internal-service:3000", "/", "www.echelonpass.com:443");
    expect(html).toContain("Prepare for your operator exam.");
    expect(html).toContain('rel="canonical" href="https://echelonpass.com/"');
    for (const bad of ["echelonpass.com.evil.test", "echelonpass.com:8080", "echelonpass.com, unknown", "https://echelonpass.com"]) {
      expect((await get("internal-service:3000", "/", bad)).html).toContain('rel="canonical" href="https://echeloninstitute.ca/"');
    }
    expect((await get("echeloninstitute.ca", "/robots.txt", "echelonpass.com")).html).toContain("Sitemap: https://echeloninstitute.ca/");
  });

  it("uses the published gateway's original host when downstream proxies rewrite both other hosts", async () => {
    const get = await setup();
    const reports = await verifyRegionalSeo(async url => {
      const { hostname, pathname } = new URL(url);
      const response = await get("internal-service:3000", pathname, "downstream-service:3000", hostname);
      expect(response.status).toBe(200);
      return response.html;
    });
    expect(reports.map(report => report.sharedOffers)).toEqual([14, 14]);
    const { html } = await get("echeloninstitute.ca", "/", "echeloninstitute.ca", "WWW.ECHELONPASS.COM:443");
    expect(html).toContain('rel="canonical" href="https://echelonpass.com/"');
  });

  it("rejects an invalid original authority without falling back to another header", () => {
    const resolve = (original: string | string[], trustProxy = 1) => publicDocumentHost({
      headers: { host: "echelonpass.com", "x-forwarded-host": "echelonpass.com", "x-original-host": original },
      app: { get: () => trustProxy },
    } as unknown as Parameters<typeof publicDocumentHost>[0]);
    for (const invalid of ["", "echelonpass.com.evil.test", "echelonpass.com:8080", "echelonpass.com, unknown", "https://echelonpass.com", " echelonpass.com ", ["echelonpass.com", "echeloninstitute.ca"]]) {
      expect(resolve(invalid), String(invalid)).toBeUndefined();
    }
    expect(resolve("echeloninstitute.ca", 0)).toBe("echelonpass.com");
  });

  it("keeps explicit study markets aligned on older cross-site links", async () => {
    const get = await setup();
    const path = "/courses/wpi-class2-water";
    for (const [host, search, market, currency] of [
      ["echeloninstitute.ca", "?country=US&state=NV", "echelonpass.com", "USD"],
      ["echelonpass.com", "?province=AB", "echeloninstitute.ca", "CAD"],
    ]) {
      const {html} = await get(host, path + search);
      expect(html).toContain(`rel="canonical" href="https://${market}${path}"`);
      expect(html).toContain(`"url":"https://${market}${path}"`);
      expect(html).toContain(`"priceCurrency":"${currency}"`);
      expect(html).toContain(`"url":"https://${market}/pricing?product=wpi-class2-water`);
    }
  });

  it("serves a distinct example, answer and certification guidance for every course", async () => {
    const get = await setup();
    const titles = new Set<string>();
    for (const course of COURSE_SEO_PAGES) {
      const host = course.currency === "usd" ? "echelonpass.com" : "echeloninstitute.ca";
      const {html, status} = await get(host, course.path);
      expect(status).toBe(200);
      const title = html.match(/<title>([^<]+)<\/title>/)![1];
      titles.add(title);
      if (course.regionPath === "/canada/ontario") {
        expect(title).toContain("Ontario");
        expect(html).toContain("owwco.ca/preparing-for-your-exam/");
      }
      const example = getCourseSeoContent(course.courseKey)!;
      const text = html.replaceAll("&#39;", "'").replaceAll("&amp;", "&").replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"');
      for (const line of Object.values(example)) expect(text).toContain(line);
    }
    expect(titles.size).toBe(COURSE_SEO_PAGES.length);
  });

  it("serves the municipal software page with Canadian employer navigation and one canonical URL", async () => {
    const get = await setup();
    const { status, html } = await get("www.echeloninstitute.ca", "/municipal-solutions/?source=partner");
    const url = "https://echeloninstitute.ca/municipal-solutions";
    expect(status).toBe(200);
    expect(html).toContain(`<title>${MUNICIPAL_SOLUTIONS_META.en.title}</title>`);
    expect(html).toContain(`name="description" content="${MUNICIPAL_SOLUTIONS_META.en.description}"`);
    expect(html.match(/rel="canonical"/g)).toHaveLength(1);
    expect(html).toContain(`rel="canonical" href="${url}"`);
    expect(html).toContain(`property="og:url" content="${url}"`);
    expect(html).toContain('name="robots" content="index, follow"');
    for (const section of ["examples", "project"]) {
      expect(html).toContain(`href="/municipal-solutions#${section}"`);
      expect(html).toContain(`id="${section}"`);
    }
    expect(html).toContain('href="/team/login"');
    expect(html).not.toContain('href="/pricing"');
  });
  it("serves useful new resources and enquiry pages without employer diversion", async () => {
    const get = await setup();
    for (const path of ["/us/teams", "/teams", "/partnerships", "/municipal-solutions"]) {
      const {status, html} = await get("echelonpass.com", path);
      expect(status).toBe(200); expect(html).toContain('rel="canonical" href="https://echelonpass.com/us/teams"');
      expect(html).toContain("mailto:abello@echeloninstitute.ca");
      expect(html).not.toMatch(/href="(?:[^" ]*)?(?:\/pricing|#course-prices|\/us\/courses)/);
      expect(html).not.toContain("Individual Exam Pass");
    }
    const resources = await get("echelonpass.com", "/us/resources");
    expect(resources.html).toContain('href="/us/formulas"');
    const formulas = await get("echelonpass.com", "/us/formulas");
    expect(formulas.status).toBe(200);
    expect(formulas.html).toContain('rel="canonical" href="https://echelonpass.com/us/formulas"');
    expect(formulas.html).toContain("83.4 lb/day");
    expect(resources.status).toBe(200); expect(resources.html).toContain("Noncredit lessons"); expect(resources.html).toContain('href="/equipment-lab"');
    expect((await get("echeloninstitute.ca", "/teams")).html).toContain('rel="canonical" href="https://echeloninstitute.ca/teams"');
  });
  it("keeps US aliases canonical, shared content Canadian and missing/private documents unindexed", async () => {
    const get = await setup();
    expect((await get("echeloninstitute.ca", "/us")).html).toContain('rel="canonical" href="https://echelonpass.com/"');
    expect((await get("echelonpass.com", "/us/states/texas")).html).toContain('rel="canonical" href="https://echelonpass.com/us/states/texas"');
    expect((await get("echelonpass.com", "/formulas")).html).toContain('rel="canonical" href="https://echeloninstitute.ca/formulas"');
    for (const path of ["/account", "/us/states/not-a-state", "/missing-route", "/courses/class1-water/interactive"]) {
      const result = await get("echelonpass.com", path);
      expect(result.status).toBe(path.includes("not-a-state") || path.includes("missing-route") ? 404 : 200);
      expect(result.html).toContain('content="noindex, nofollow"');
      expect(result.html).not.toMatch(/rel="canonical"|property="og:url"|hreflang=/);
      if (result.status === 404) {
        expect(result.html).toContain('href="/us/states"');
        expect(result.html).not.toContain('href="/pricing"');
      }
    }
  });
  it.each(["jobs", "blog"])("keeps unambiguous filters on the US %s redirect", async slug => {
    const get = await setup();
    const state = await get("echelonpass.com", `/${slug}?state=TX&state=OR&stream=water-treatment&token=private`);
    expect(state.status).toBe(302);
    expect(state.location).toBe(`/us/${slug}?stream=water-treatment`);
    const stream = await get("internal.example", `/${slug}?state=TX&stream=water-treatment&stream=water-distribution`, "echelonpass.com");
    expect(stream.location).toBe(`/us/${slug}?state=TX`);
    expect((await get("echeloninstitute.ca", `/${slug}?state=TX&state=OR`)).status).toBe(200);
  });

  it("keeps jobs and editorial content regional and strips unrelated search parameters", async () => {
    const get = await setup();
    for (const slug of ["blog", "jobs"]) {
      const path = `/us/${slug}`;
      const alias = await get("internal.example", `/${slug}?state=TX&stream=water-treatment&email=xyz`, "echelonpass.com");
      expect(alias.status).toBe(302);
      expect(alias.location).toBe(`${path}?state=TX&stream=water-treatment`);
      expect((await get("echeloninstitute.ca", `/${slug}`)).status).toBe(200);
      const response = await get("echelonpass.com", path);
      expect(response.status).toBe(200);
      expect(response.html).toContain(`rel="canonical" href="https://echelonpass.com${path}"`);
      const navigation = response.html.match(/<nav class="ssr-nav"[^>]*>(.*?)<\/nav>/s)?.[1];
      expect(navigation).toContain('href="/us/jobs"');
      expect(navigation).toContain('href="/us/blog"');
      expect(navigation).not.toContain('href="/blog"');
    }
    const index = await get("echelonpass.com", "/us/blog");
    for (const post of usJournal) {
      const path = `/us/blog/${post.slug}`;
      expect(index.html).toContain(`href="${path}"`);
      const { status, html } = await get("echelonpass.com", path);
      expect(status).toBe(200);
      expect(html).toContain(`rel="canonical" href="https://echelonpass.com${path}"`);
      expect(html).toContain('"@type":"BlogPosting"');
      expect(html).toContain("Sources and further reading");
    }
    expect((await get("echelonpass.com", "/us/blog/missing-article")).status).toBe(404);
  });
  it("separates canonical sitemap membership and regional robots", async () => {
    const us = await buildDynamicSitemap("echelonpass.com"); const ca = await buildDynamicSitemap("echeloninstitute.ca");
    expect(us).toContain("<loc>https://echelonpass.com/</loc>"); expect(us).toContain("<loc>https://echelonpass.com/us/resources</loc>");
    expect(us).not.toMatch(/echeloninstitute\.ca|<loc>https:\/\/echelonpass\.com\/(jobs|blog)<|<loc>https:\/\/echelonpass.com\/us<\/loc>/);
    expect(us.match(/<loc>https:\/\/echelonpass.com\/<\/loc>/g)).toHaveLength(1);
    for (const path of ["/us/jobs", "/us/blog", "/us/formulas", ...usJournal.map(post => `/us/blog/${post.slug}`)]) {
      expect(us).toContain(`<loc>https://echelonpass.com${path}</loc>`);
      expect(ca).not.toContain(`<loc>https://echeloninstitute.ca${path}</loc>`);
    }
    expect(ca).not.toContain("echelonpass.com"); expect(ca).toContain("https://echeloninstitute.ca/jobs");
    expect(ca).toContain("<loc>https://echeloninstitute.ca/municipal-solutions</loc>");
    expect(us).not.toContain("/municipal-solutions");
    expect(regionalRobots("www.echelonpass.com")).toContain("Sitemap: https://echelonpass.com/sitemap.xml");
  });
  it("preserves validated source pricing context and exposes actual native prices", async () => {
    const get = await setup();
    const result = await get("echelonpass.com", "/us/courses?state=TX&stream=water-distribution");
    expect(result.html).toContain('href="/us/courses?state=TX&amp;stream=water-distribution#course-prices"');
    expect(result.html).toContain("Released US practice-bank prices");
    expect(result.html).toMatch(/US\$[1-9][0-9]+/);
    expect(result.html).not.toContain("Review course pricing and access terms");
    const missing = await get("echeloninstitute.ca", "/US/TEAMS/missing");
    expect(missing.status).toBe(404);
    expect(missing.html).toContain('href="/us/teams"');
    expect(missing.html).not.toMatch(/href="(?:\/pricing|\/us\/courses)/);
    expect((await get("echelonpass.com:8443", "/")).html).toContain('rel="canonical" href="https://echeloninstitute.ca/"');
  });

});

it("preserves the selected stream on general pricing links and each course's stream on product links", async () => {
  const get = await setup();
  for (const path of ["/?state=TX&stream=water-distribution", "/us/states?state=TX&stream=water-distribution", "/us/states/texas/?stream=water-distribution"]) {
    const {html} = await get("echelonpass.com", path);
    const prices = [...html.matchAll(/href="([^"]*#course-prices)"/g)].map(match => match[1]);
    const selected = "/us/courses?state=TX&amp;stream=water-distribution#course-prices";
    expect(prices).toContain(selected);
    expect(prices.filter(href => href !== selected)).toEqual([]);
    // Only the state detail page also lists each course, on its own page.
    const details = new Set([...html.matchAll(/href="https:\/\/echelonpass\.com\/courses\/([^"]+)"/g)].map(match => match[1]));
    const courses = path.startsWith("/us/states/texas/") ? usCatalogueCourses(getStateByCode("TX")!).map(course =>
      `${course.courseKey}?country=US&amp;state=TX`) : [];
    expect([...details].sort()).toEqual(courses.sort());
  }
});

describe("regional AI reference documents", () => {
  it.each(["/llms.txt", "/llms-full.txt"])("routes %s behind the same proxy as public HTML", async path => {
    const get = await setup();
    const full = path.includes("full");
    const us = await get("internal", path, "echeloninstitute.ca", "www.echelonpass.com");
    const ca = await get("echeloninstitute.ca", path, "echelonpass.com");
    expect(us.status).toBe(200);
    expect(us.html).toContain("Texas Class D Water");
    expect(us.html).toContain("US$");
    expect(us.html).not.toMatch(/echeloninstitute\.ca|CA\$|not yet offered/);
    expect(us.html.match(/https:\/\/echelonpass.com\/us\/states\//g) ?? []).toHaveLength(full ? 50 : 0);
    expect(ca.status).toBe(200);
    expect(ca.html).toContain("CA$");
    expect(ca.html).not.toMatch(/echelonpass\.com|US\$|echeloninstitute\.ca\/(us\/|courses\/us-)/);
    expect(ca.html.match(/https:\/\/echeloninstitute.ca\/plant-tours\//g) ?? []).toHaveLength(full ? 22 : 0);
    for (const course of COURSE_SEO_PAGES) {
      const canonical = course.currency === "usd" ? us.html : ca.html;
      expect(canonical).toContain(course.path + ")");
    }
    expect(us.html).toContain("https://echelonpass.com/courses/wpi-class2-water-coll");
    expect(us.html).not.toContain("https://echelonpass.com/courses/wpi-class1-water)");
  });
});

it("serves every US sitemap entry with a unique title and a valid initial navigation path", async () => {
  const host = "echelonpass.com";
  const origin = "https://" + host;
  const get = await setup();
  const sitemap = await buildDynamicSitemap(host);
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => new URL(m[1]));
  expect(urls.filter(url => url.pathname.startsWith("/us/states/"))).toHaveLength(50);
  const titles = new Map<string, string>();
  const destinations = new Map<string, string>();
  const problems: string[] = [];
  for (let index = 0; index < urls.length; index += 8) {
    await Promise.all(urls.slice(index, index + 8).map(async url => {
      const path = url.pathname;
      const { html, status } = await get(host, path);
      if (status !== 200 || url.origin !== origin) problems.push(path + " response " + status);
      const canonicals = [...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)];
      if (canonicals.length !== 1 || canonicals[0][1] !== url.href) problems.push(path + " canonical");
      const title = /<title>([^<]*)<\/title>/i.exec(html)?.[1]?.trim();
      if (!title || titles.has(title)) problems.push(path + " title " + (titles.get(title ?? "") ?? "missing"));
      else titles.set(title, path);
      if (!/<h1\b[^>]*>[^<\s]/i.test(html) || /name="robots" content="[^"]*noindex/i.test(html)) problems.push(path + " heading or indexing");
      for (const link of html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/gi)) {
        const target = new URL(link[1].replaceAll("&amp;", "&"), url);
        if (target.origin === origin) destinations.set(target.pathname, path);
      }
    }));
  }
  const { classifyAppRoute } = await import("../shared/appRoutes");
  for (const [path, from] of destinations) {
    if (classifyAppRoute(path).kind === "not-found") problems.push(from + " links to unknown route " + path);
  }
  expect(problems).toEqual([]);
}, 60000);
