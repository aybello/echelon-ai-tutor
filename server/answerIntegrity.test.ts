import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { operatorInventory } from "../shared/operatorInventory";
import { OIT_FORMAT, OIT_MOCK, oitMockDescription } from "../shared/ontarioOit";
import { publicFaq, publicFaqSchema } from "../shared/publicFaq";
import { classifyAppRoute } from "../shared/appRoutes";
import { REGION_SEO_PAGES } from "../shared/seoCatalog";
import { mockSpecification } from "./mockExamSession";
import { META_MAP, buildLlmsTxt } from "./pageSsr";
import { injectBlogPostMeta } from "./blogSsr";
import { repairPublishedArticle } from "./publishedArticleRepair";
import { reviewedOperatorGuides } from "./content/reviewedOperatorGuides.mjs";
import legacy from "./content/legacyOperatorGuides.json";

vi.mock("./db", () => ({ getDb: async () => null }));
const template = readFileSync("client/index.html", "utf8");

describe("Published answers use the same evidence as the operator UI", () => {
  it("separates OWWCO rules from both practice timers and renders every marked-up answer", () => {
    const faq = META_MAP.get("/faq")!;
    const schema = publicFaqSchema(publicFaq(operatorInventory(), "en"));
    expect(JSON.parse(faq.jsonLd!)).toEqual(schema);
    for (const item of schema.mainEntity) {
      const decoded = faq.bodyHtml!.replaceAll("&#39;", "'").replaceAll("&amp;", "&");
      expect(decoded).toContain(item.name);
      expect(decoded).toContain(item.acceptedAnswer.text);
    }
    for (const text of [faq.bodyHtml!, faq.jsonLd!, META_MAP.get("/oit")!.bodyHtml!, buildLlmsTxt()]) {
      expect(text).toContain(OIT_FORMAT.en.official);
      for (const key of ["oit", "oit-ww"] as const) {
        expect(mockSpecification(key)).toMatchObject(OIT_MOCK[key]);
        expect(text).toContain(oitMockDescription(key));
      }
      expect(text).not.toMatch(/exam consists of 100 multiple-choice|prerequisite for all Class/i);
    }
    const french = publicFaq(operatorInventory(), "fr").find(row => row.source);
    expect(french?.answer).toContain(oitMockDescription("oit-ww", "fr"));
  });

  it("protects original edits, unpublished records and independent summary field changes", () => {
    const original = legacy["alberta-water-operator-certification-guide"];
    const old = { ...original, slug: "alberta-water-operator-certification-guide", published: 1,
      content: "<p>Updated independently</p>", title: "New title" };
    const draft = { ...old, published: 0 };
    expect(repairPublishedArticle(draft)).toBe(draft);
    const current = repairPublishedArticle(old);
    expect(current.title).toBe(old.title);
    expect(current.content).toBe(old.content);
    expect(current.excerpt).not.toBe(old.excerpt);
    expect(repairPublishedArticle(current)).toEqual(current);
    expect(reviewedOperatorGuides.map(g => g.slug).sort()).toEqual(Object.keys(legacy).sort());
  });

  it.each(reviewedOperatorGuides)("provides official sources and useful next steps on $slug", guide => {
    const post = { ...guide, author: "Echelon Institute", publishedAt: new Date("2026-06-01"), updatedAt: new Date("2026-12-22") };
    const html = injectBlogPostMeta(template, post);
    expect(html).toContain(guide.title);
    expect(html).toContain("Sources checked December 22, 2026");
    expect(html).not.toMatch(/Water (&|&amp;) Process Industry|every Canadian certification exam|## |\*\*/);
    expect(guide.metaDescription.length).toBeGreaterThanOrEqual(120);
    expect(guide.metaDescription.length).toBeLessThanOrEqual(155);
    expect(guide.content).toMatch(/href="https:\/\//);
    const links = [...guide.content.matchAll(/href="(\/[^"]+)"/g)];
    expect(links.length).toBeGreaterThan(0);
    for (const [, href] of links) expect(classifyAppRoute(href).kind, href).toBe("public");
  });

  it("uses the same official links in the provincial catalogue and the guides", () => {
    for (const page of REGION_SEO_PAGES.filter(p => ["alberta", "saskatchewan", "manitoba"].includes(p.slug))) {
      const guide = reviewedOperatorGuides.find(g => g.slug.startsWith(page.slug))!;
      expect(guide.content).toContain(page.authorityUrl);
    }
  });
});

it("checks all served guides after deployment and rejects missing or stale source material", async () => {
  const { verifyPublishedGuides } = await import("../scripts/verifyRegionalSeo");
  const read = async (url: string) => {
    const guide = reviewedOperatorGuides.find(row => url.endsWith("/" + row.slug))!;
    return injectBlogPostMeta(template, { ...guide, author: "Echelon Institute", publishedAt: new Date(), updatedAt: new Date() });
  };
  expect(await verifyPublishedGuides(read)).toBe(7);
  await expect(verifyPublishedGuides(async () => "<article><h1>Title</h1></article>")).rejects.toThrow("review source");
  await expect(verifyPublishedGuides(async url => (await read(url)) + "every Canadian certification exam")).rejects.toThrow("outdated coverage");
});
