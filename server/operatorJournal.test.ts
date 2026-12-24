import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { classifyAppRoute } from "../shared/appRoutes";
import { blogPosting } from "../shared/blogPosting";
import { usJournal, usJournalArticle } from "../shared/operatorJournal";
import { usJournalSlugs } from "../shared/usJournalSlugs";
import { SITE_ORIGINS } from "../shared/sitePolicy";
import { canadianJournal, canadianJournalArticle } from "./canadianJournal";
import { blogRouter } from "./routers/blogRouter";
import { boundedPublicBlogLinks } from "./publicBlogIndex";
import { buildDynamicSitemap } from "./blogSsr";
import { getDb } from "./db";

vi.mock("./db", () => ({ getDb: vi.fn() }));

const caller = blogRouter.createCaller({ user: null, req: { headers: {} }, res: {} } as any);
const french = canadianJournal.map(post => canadianJournalArticle(post.slug, "fr")!);

beforeEach(() => vi.mocked(getDb).mockReset());

describe("operator journal editions", () => {
  it("declares the new US journal and jobs pages in the preview route manifest", () => {
    const manifest = JSON.parse(readFileSync("client/public/manus-routes.json", "utf8"));
    for (const path of ["/us/blog", "/us/blog/:slug", "/us/jobs"]) {
      expect(manifest.routes).toContainEqual({ path });
    }
  });
  it("publishes only the authored US routes with matching canonical and structured data", () => {
    expect(usJournal.map(post => post.slug).sort()).toEqual(Object.values(usJournalSlugs).sort());
    for (const post of usJournal) {
      expect(usJournalArticle(post.slug)).toBe(post);
      const path = "/us/blog/" + post.slug;
      const url = SITE_ORIGINS.US + path;
      expect(classifyAppRoute(path).kind).toBe("public");
      expect(blogPosting(post, "US")).toMatchObject({ url, mainEntityOfPage: { "@id": url }, author: { url: SITE_ORIGINS.US } });
      expect(canadianJournalArticle(post.slug)).toBeUndefined();
    }
    expect(usJournalArticle("__proto__")).toBeUndefined();
    expect(classifyAppRoute("/us/blog/missing-fixture").kind).not.toBe("public");
  });

  it("keeps complete, unique Canadian translations with the same article identity", () => {
    expect(new Set(canadianJournal.map(post => post.slug)).size).toBe(canadianJournal.length);
    for (const post of canadianJournal) {
      const translated = canadianJournalArticle(post.slug, "fr")!;
      expect(translated).toMatchObject({ slug: post.slug, publishedAt: post.publishedAt, language: "fr" });
      for (const field of ["title", "excerpt", "content"] as const) expect(translated[field]).not.toEqual(post[field]);
      expect(blogPosting(translated).url).toBe(SITE_ORIGINS.CA + "/blog/" + post.slug);
      expect(usJournalArticle(post.slug)).toBeUndefined();
    }
  });

  it("allows only public in-market links and named primary sources in static editorial HTML", () => {
    const hosts = new Set(["www.tceq.texas.gov", "www.waterboards.ca.gov", "www.bls.gov", "epa.illinois.gov", "gowpi.org",
      "owwco.ca", "www.alberta.ca", "eocp.ca"]);
    for (const post of [...usJournal, ...canadianJournal, ...french]) {
      const isUS = !!usJournalArticle(post.slug);
      expect(post.content).toContain(post.language === "fr" ? "révision technique est en attente" : "Technical review is pending");
      expect(post.content.replace(/<[^>]+>/g, "").split(/\s+/).length, post.slug).toBeGreaterThan(275);
      expect(post.content.replace(/<\/?(?:p|h2|ul|li|strong|a)(?: href="[^"]+")?>/g, ""), post.slug).not.toMatch(/[<>]/);
      const links = Array.from(post.content.matchAll(/href="([^"]+)"/g), match => match[1]);
      expect(links.some(link => link.startsWith("https://")), post.slug).toBe(true);
      expect(links.some(link => link.startsWith("/")), post.slug).toBe(true);
      for (const link of links) {
        if (link.startsWith("/")) {
          expect(link.startsWith("/us/"), link).toBe(isUS);
          expect(classifyAppRoute(link.split("#")[0]).kind, link).toBe("public");
        } else {
          const url = new URL(link);
          expect(url.protocol).toBe("https:");
          expect(hosts.has(url.hostname), link).toBe(true);
        }
      }
    }
  });

  it("returns translated Canadian details and related posts without requiring a database seed", async () => {
    for (const post of french) {
      const slug = post.slug;
      expect(await caller.getPostBySlug({ slug, language: "fr" })).toEqual(post);
      expect(await caller.getPostBySlug({ slug })).toMatchObject({ language: "en" });
      const related = await caller.getRelatedPosts({ slug, language: "fr", limit: 2 });
      expect(related).toHaveLength(2);
      expect(related.every(item => item.slug !== slug && item.language === "fr" && !("content" in item))).toBe(true);
    }
    expect(getDb).not.toHaveBeenCalled();
  });

  it("deduplicates the public index and sitemap by slug and never leaks bodies into summaries", async () => {
    const rows = [
      { ...canadianJournal[0], title: "Conflict fixture" },
      { slug: "older-fixture", title: "Archive", publishedAt: new Date("2025-03-01"), excerpt: "Summary" },
    ].map(({ slug, title, publishedAt, excerpt }) => ({ slug, title, publishedAt, excerpt }));
    const select = () => ({ from: () => ({ where: () => ({ orderBy: () =>
      Object.assign(Promise.resolve(rows), { limit: () => Promise.resolve(rows) }) }) }) });
    vi.mocked(getDb).mockResolvedValue({ select } as unknown as NonNullable<Awaited<ReturnType<typeof getDb>>>);
    const list = await caller.listPosts({ language: "fr" });
    expect(list).toHaveLength(french.length + 1);
    expect(list[0].title).toBe(french[0].title);
    expect(list.at(-1)?.title).toBe("Archive");
    expect(list.every(post => !("content" in post))).toBe(true);
    const links = await boundedPublicBlogLinks();
    expect(links).toHaveLength(canadianJournal.length + 1);
    expect(links[0].title).toBe(canadianJournal[0].title);
    const ca = await buildDynamicSitemap("echeloninstitute.ca");
    const us = await buildDynamicSitemap("echelonpass.com");
    for (const post of canadianJournal) {
      const route = SITE_ORIGINS.CA + "/blog/" + post.slug;
      expect(ca.split(route)).toHaveLength(2);
      expect(us).not.toContain(post.slug);
    }
    for (const post of usJournal) {
      const route = SITE_ORIGINS.US + "/us/blog/" + post.slug;
      expect(us.split(route)).toHaveLength(2);
      expect(ca).not.toContain(post.slug);
    }
  });
});
