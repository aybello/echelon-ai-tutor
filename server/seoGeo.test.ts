import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { getAllCourses } from "../shared/courseRegistry";
import { inventoryDate, operatorInventory } from "../shared/operatorInventory";
import { INDIVIDUAL_PRODUCTS } from "../shared/products";
import { COURSE_SEO_PAGES, REGION_SEO_PAGES } from "../shared/seoCatalog";
import { getReleasedUSProduct, US_COMMERCIAL_RELEASE_KEYS, US_TRADE_RELEASE_KEYS } from "../shared/usCommercialRelease";
import { canonicalPage } from "../shared/sitePolicy";
import { buildDynamicSitemap } from "./blogSsr";
import { buildLlmsTxt, injectQuebecPreparationIntoTemplate, PUBLIC_SSR_CACHE_CONTROL, STATIC_PAGE_META } from "./pageSsr";

describe("SEO and geographic landing-page contract", () => {
  it("serves active Quebec sales in French and indexes only the Canadian canonical host", () => {
    const template = fs.readFileSync(path.resolve(process.cwd(), "client/index.html"), "utf8");
    for (const host of ["echeloninstitute.ca", "www.echeloninstitute.ca", "echelonpass.com"]) {
      const html = injectQuebecPreparationIntoTemplate(template, host);
      expect(html).toContain('lang="fr-CA"');
      expect(html).toContain(host === "echelonpass.com" ? 'name="robots" content="noindex, follow"' : 'name="robots" content="index, follow"');
      expect(html).toContain('property="og:locale" content="fr_CA"');
      expect(html).toContain('"inLanguage":"fr-CA"');
      expect(html).not.toContain("En préparation.");
      expect(html).toContain("15 questions");
      for (const key of ["qc-opa", "qc-ord"]) {
        const count = operatorInventory().countFor(key)!.toLocaleString("fr-CA");
        expect(html).toContain(`${count} questions de pratique au ${inventoryDate("fr")}`);
      }
      expect(html).toContain("12 mois");
      expect(html).toContain('href="https://echeloninstitute.ca/quebec"');
    }
    expect(STATIC_PAGE_META.some(meta => meta.path === "/quebec")).toBe(false);
  });

  it("uses short edge caching only for static public SSR pages", () => {
    expect(PUBLIC_SSR_CACHE_CONTROL).toContain("s-maxage=300");
    expect(PUBLIC_SSR_CACHE_CONTROL).toContain("stale-while-revalidate");
    expect(PUBLIC_SSR_CACHE_CONTROL).not.toContain("private");
  });

  it("publishes one accurate landing page for every purchasable active course", () => {
    const productByKey = new Map(
      [...INDIVIDUAL_PRODUCTS, ...[...US_COMMERCIAL_RELEASE_KEYS, ...US_TRADE_RELEASE_KEYS].map(key => getReleasedUSProduct(key)!)]
        .map(product => [product.key, product])
    );
    expect(US_COMMERCIAL_RELEASE_KEYS).toHaveLength(138);
    const expected = getAllCourses().filter(
      course => course.isActive && course.examFamily !== "qc-state" && productByKey.has(course.productKey)
    );

    expect(COURSE_SEO_PAGES).toHaveLength(expected.length);
    expect(new Set(COURSE_SEO_PAGES.map(course => course.path)).size).toBe(
      COURSE_SEO_PAGES.length
    );

    for (const course of expected) {
      const landing = COURSE_SEO_PAGES.find(
        candidate => candidate.courseKey === course.courseKey
      );
      expect(landing).toBeDefined();
      expect(landing?.quizPath).toBe(course.quizPath);
      expect(landing?.priceCAD).toBe(
        productByKey.get(course.productKey)?.priceCAD
      );
    }

    expect(
      COURSE_SEO_PAGES.find(course => course.courseKey === "wqa")?.levelLabel
    ).toBe("Specialty certification");
  });

  it("publishes unique province pages and server-renders every generated route", () => {
    expect(REGION_SEO_PAGES.map(page => page.slug)).toEqual([
      "ontario",
      "british-columbia",
      "alberta",
      "saskatchewan",
      "manitoba",
    ]);

    const serverPaths = new Set(STATIC_PAGE_META.map(meta => meta.path));
    for (const page of [...REGION_SEO_PAGES, ...COURSE_SEO_PAGES]) {
      expect(serverPaths.has(page.path)).toBe(true);
    }
    expect(serverPaths.has("/teams")).toBe(true);
  });

  it("keeps public landing pages crawlable and private account workspaces blocked", () => {
    const robots = fs.readFileSync(
      path.resolve(process.cwd(), "client/public/robots.txt"),
      "utf8"
    );
    expect(robots).toContain("Allow: /teams");
    expect(robots).toContain("Allow: /courses/");
    expect(robots).toContain("Allow: /canada/");
    expect(robots).toContain("Disallow: /team$");
    expect(robots).not.toContain("Disallow: /teams");
    expect(robots).toContain("Disallow: /quiz");
    expect(robots).not.toContain("Disallow: /electrician-309a");

    const publicPaths = new Set(STATIC_PAGE_META.map(meta => meta.path));
    expect(publicPaths.has("/electrician-309a")).toBe(true);
    expect(publicPaths.has("/electrician-309a-mock")).toBe(true);
    expect(publicPaths.has("/electrician-309a-flashcards")).toBe(true);
  });

  it("lets homepage visitors choose the correct free OIT preview", () => {
    const landing = fs.readFileSync(
      path.resolve(process.cwd(), "client/src/pages/Landing.tsx"),
      "utf8"
    );

    const ctaLabel = "New to the field? Try a free OIT preview";
    const ctaIndex = landing.indexOf(ctaLabel);
    expect(ctaIndex).toBeGreaterThan(-1);
    expect(landing).toContain("Which operator path would you like to explore?");
    expect(landing).toContain("Start with 15 free questions");
    expect(landing).toContain('href="/quiz"');
    expect(landing).toContain('href="/oit-ww"');
    expect(landing).toContain("Water OIT");
    expect(landing).toContain("Wastewater OIT");
    expect(landing).toContain('href="#find-course"');
    expect(landing).toContain('aria-controls="oit-preview-choice"');
  });

  it("labels homepage previews as illustrative and does not display stale per-course price copy", () => {
    const landing = fs.readFileSync(
      path.resolve(process.cwd(), "client/src/pages/Landing.tsx"),
      "utf8"
    );
    const demo = fs.readFileSync(
      path.resolve(process.cwd(), "client/src/components/HomepageProductDemo.tsx"),
      "utf8"
    );
    const teams = fs.readFileSync(path.resolve(process.cwd(), "client/src/components/HomepageTeams.tsx"), "utf8");
    expect(teams).toContain("Example manager dashboard with sample data");
    expect(teams).toContain('"Sample data"');
    expect(demo).toContain("Interactive example · Water Class 1");
    expect(demo).toContain("Try it here. No account needed; this example isn’t saved.");
    expect(demo).toContain("Show worked solution");
    expect(landing).not.toContain("Illustrative readiness by topic");
    expect(landing).not.toContain("{passPriceLabel}");
    expect(landing).not.toContain('from CA$49');
    expect(landing).not.toContain('{ name: "Sample Learner 11"');
  });

  it("uses the shared account action only once on the Teams page", () => {
    const teams = fs.readFileSync(
      path.resolve(process.cwd(), "client/src/pages/Teams.tsx"),
      "utf8"
    );
    expect(teams).toContain("<SiteNav currentPath={location} />");
    expect(teams).not.toContain("rightSlot=");
  });

  it("registers public SSR routes before the development SPA catch-all", () => {
    const coreIndex = fs.readFileSync(
      path.resolve(process.cwd(), "server/_core/index.ts"),
      "utf8"
    );
    const ssrRegistration = coreIndex.indexOf(
      "registerPageSsrRoutes(app, isDev, viteInstance)"
    );
    const viteFallbackRegistration = coreIndex.indexOf(
      "registerViteFallback(app, viteInstance)"
    );
    expect(ssrRegistration).toBeGreaterThan(-1);
    expect(viteFallbackRegistration).toBeGreaterThan(-1);
    expect(ssrRegistration).toBeLessThan(
      viteFallbackRegistration
    );
  });

  it("generates a deduplicated sitemap with all geographic and course pages", async () => {
    const sitemap = await buildDynamicSitemap();
    const locations = Array.from(
      sitemap.matchAll(/<loc>([^<]+)<\/loc>/g),
      match => match[1]
    );

    expect(new Set(locations).size).toBe(locations.length);
    expect(locations.filter(url => url === "https://echeloninstitute.ca/quebec")).toHaveLength(1);
    const usSitemap = await buildDynamicSitemap("echelonpass.com");
    expect(usSitemap).not.toContain("/quebec");
    for (const page of [...REGION_SEO_PAGES, ...COURSE_SEO_PAGES]) {
      const canonical = canonicalPage(undefined, { indexable: true, path: page.path })!;
      if (canonical.region === "CA") expect(locations).toContain(canonical.href);
      else {
        expect(locations).not.toContain(canonical.href);
        expect(usSitemap).toContain(`<loc>${canonical.href}</loc>`);
      }
    }
  });

  it("describes Echelon accurately for answer engines", () => {
    const llms = buildLlmsTxt();
    expect(llms).toContain("Echelon Institute is independent");
    expect(llms).toContain("one selected course and 12 months of access from successful payment");
    expect(llms).toContain("OIT also includes 50 flashcards and 30 mock-exam questions");
    expect(llms).not.toContain("Alberta AWWOA");
    expect(llms).not.toContain("Saskatchewan SLWA");
    expect(llms).not.toContain("Manitoba WQAM");
  });

  it("advertises the complete free OIT taste on public conversion surfaces", () => {
    const landing = fs.readFileSync(
      path.resolve(process.cwd(), "client/src/pages/Landing.tsx"),
      "utf8"
    );
    const pricing = fs.readFileSync(
      path.resolve(process.cwd(), "client/src/pages/Pricing.tsx"),
      "utf8"
    );
    const homeSsr = STATIC_PAGE_META.find(page => page.path === "/");
    const pricingSsr = STATIC_PAGE_META.find(page => page.path === "/pricing");

    for (const source of [landing, pricing, homeSsr?.bodyHtml ?? "", pricingSsr?.bodyHtml ?? ""]) {
      expect(source).toContain("15");
      expect(source).toContain("50 flashcards");
      expect(source).toContain("30 mock");
      expect(source).toMatch(/10 AI Tutor/);
    }
  });

  it("explains the two Teams products in both the interactive and search-visible pricing pages", () => {
    const pricing = fs.readFileSync(
      path.resolve(process.cwd(), "client/src/pages/Pricing.tsx"),
      "utf8"
    );
    const pricingSsr = STATIC_PAGE_META.find(page => page.path === "/pricing")?.bodyHtml ?? "";

    for (const source of [pricing, pricingSsr]) {
      expect(source).toContain("Teams Flex");
      expect(source).toContain("Teams Annual");
      expect(source).toContain("6 months of access");
      expect(source).not.toMatch(/3- or 6-month|3 or 6 months|CA\$39/);
      expect(source).toContain("five-seat minimum");
    }
  });
});
