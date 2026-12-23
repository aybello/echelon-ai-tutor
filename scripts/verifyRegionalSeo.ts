/** Read-only checks of the public responses delivered by the production proxy. */
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { plantTourIds, tourPath } from "../shared/plantTourRoutes";
import { OIT_FORMAT, oitPracticeSummary } from "../shared/ontarioOit";
import { reviewedOperatorGuides } from "../server/content/reviewedOperatorGuides.mjs";
import { SITE_ORIGINS } from "../shared/sitePolicy";
import { US_STATE_NAMES } from "../shared/usStateNames";
import { COURSE_SEO_PAGES } from "../shared/seoCatalog";
import { classifyAppRoute } from "../shared/appRoutes";
import { getActiveIndividualProductByKey, productUnitAmountCents, usPricedProduct } from "../shared/products";
import { getReleasedUSProduct } from "../shared/usCommercialRelease";
import { US_SHARED_WPI_PRICES } from "../shared/usStatePricing";

async function readPublicPage(url: string) {
  const response = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(response.status, 200, `${url} returned HTTP ${response.status}`);
  return response.text();
}

export async function verifyRegionalSeo(read = readPublicPage) {
  const reports = [];
  for (const region of ["US", "CA"] as const) {
    const origin = SITE_ORIGINS[region];
    const us = region === "US";
    const robots = await read(origin + "/robots.txt");
    assert.deepEqual(
      robots.match(/^Sitemap:.+$/gim),
      [`Sitemap: ${origin}/sitemap.xml`],
      `${origin} robots sitemap`
    );
    const sitemap = await read(origin + "/sitemap.xml");
    const urls = Array.from(
      sitemap.matchAll(/<loc>([^<]+)<\/loc>/g),
      m => m[1]
    );
    const unique = new Set(urls);
    const short = await read(origin + "/llms.txt");
    const full = await read(origin + "/llms-full.txt");
    for (const reference of [short, full]) {
      assert(reference.includes(origin + "/"), `${origin} missing from its own AI reference`);
      assert(!reference.includes(us ? SITE_ORIGINS.CA : SITE_ORIGINS.US), `${origin} cross-regional link`);
      assert(!reference.includes(us ? "CA$" : "US$"), `${origin} wrong reference currency`);
      if (us) assert(reference.includes("/courses/us-texas-class-d-water"), "Missing Texas Class D");
      else assert(reference.includes(oitPracticeSummary()), "OIT practice formats");
    }
    for (const id of plantTourIds) {
      assert.equal(unique.has(origin + tourPath(id)), !us, `${origin} tour sitemap entry for ${id}`);
      assert.equal(full.includes(origin + tourPath(id) + ")"), !us, `${origin} tour reference for ${id}`);
    }
    assert.equal(
      unique.size,
      urls.length,
      `${origin} duplicate sitemap entries`
    );
    for (const url of urls)
      assert.equal(new URL(url).origin, origin, `Wrong domain for ${url}`);
    for (const state of US_STATE_NAMES) {
      assert.equal(full.includes(origin + "/us/states/" + state.slug + ")"), us, `${origin} state guide for ${state.name}`);
      assert.equal(
        unique.has(origin + "/us/states/" + state.slug),
        us,
        `${origin} state page for ${state.name}`
      );
    }
    for (const course of COURSE_SEO_PAGES) {
      const shared = Object.hasOwn(US_SHARED_WPI_PRICES, course.courseKey);
      assert.equal(
        unique.has(origin + course.path),
        shared || us === (course.currency === "usd"),
        `${origin}${course.path} sitemap entry`
      );
    }

    async function page(path: string) {
      const url = origin + path;
      assert(unique.has(url), `Missing from sitemap: ${url}`);
      const html = await read(url);
      const canonicals = Array.from(
        html.matchAll(/<link rel="canonical" href="([^"]+)"/g),
        m => m[1]
      );
      assert.deepEqual(canonicals, [url], `${url} canonical`);
      assert(
        html.includes(`property="og:url" content="${url}"`),
        `${url} social URL`
      );
      assert(
        !/<meta name="robots" content="[^"]*noindex/i.test(html),
        `${url} blocked by robots meta`
      );
      return html;
    }
    await page("/");
    if (us) {
      for (const path of [
        "/us/courses",
        "/us/states",
        "/us/teams",
        "/us/resources",
        "/us/states/new-york",
      ])
        await page(path);
    } else {
      await page("/canada/ontario");
      for (const path of ["/oit", "/faq"]) {
        const html = await page(path);
        assert(html.includes(OIT_FORMAT.en.official) && html.includes(oitPracticeSummary()), `${path} practice and official formats`);
      }
      for (const id of plantTourIds) {
        const html = await page(tourPath(id));
        assert(html.includes("English transcript") && html.includes("Check your understanding"), `Tour content missing for ${id}`);
      }
    }

    const shared = COURSE_SEO_PAGES.filter(course =>
      Object.hasOwn(US_SHARED_WPI_PRICES, course.courseKey)
    );
    assert(shared.length, "No shared courses found");
    const courses = COURSE_SEO_PAGES.filter(course =>
      (course.currency === "usd") === us || shared.includes(course)
    );
    for (const course of courses) {
      const html = await page(course.path);
      const product = getActiveIndividualProductByKey(course.courseKey);
      const offer = us ? usPricedProduct(product) ?? getReleasedUSProduct(course.courseKey) : product;
      assert(offer, `No storefront offer for ${origin}${course.path}`);
      const price = productUnitAmountCents(offer) / 100;
      const nodes = Array.from(
        html.matchAll(
          /<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs
        ),
        match => JSON.parse(match[1])
      )
        .flatMap(node => node["@graph"] ?? [node])
        .filter(node => node["@type"] === "Course");
      const url = origin + course.path;
      assert.equal(nodes.length, 1, `${url} course count`);
      const [node] = nodes;
      assert.equal(node.url, url, `${url} course URL`);
      assert.equal(
        node.offers.priceCurrency,
        us ? "USD" : "CAD",
        `${url} currency`
      );
      assert.equal(Number(node.offers.price), price, `${url} offer amount`);
      assert.equal(
        new URL(node.offers.url).origin,
        origin,
        `${url} offer host`
      );
      assert(html.includes(region + "$" + price + " " + node.offers.priceCurrency), `${url} display amount`);
      const links = Array.from(html.matchAll(/<a\s[^>]*?href="([^"]+)"/gi),
        match => new URL(match[1].replaceAll("&amp;", "&"), url));
      for (const link of links) {
        if (link.origin === origin) {
          assert.notEqual(classifyAppRoute(link.pathname).kind, "not-found", `${url} links to ${link.pathname}`);
        }
      }
      assert(links.some(link => link.href === node.offers.url), `${url} offer not reachable from the page`);
      assert(links.some(link => link.origin === origin && link.pathname === course.quizPath), `${url} missing quiz`);
    }
    reports.push({
      region,
      sitemapUrls: urls.length,
      sharedOffers: shared.length,
      totalOffers: courses.length,
    });
  }
  return reports;
}

/** Separate from the static checks because production articles come from the CMS. */
export async function verifyPublishedGuides(read = readPublicPage) {
  for (const guide of reviewedOperatorGuides) {
    const url = SITE_ORIGINS.CA + "/blog/" + guide.slug;
    const html = await read(url);
    const article = html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i)?.[1] ?? "";
    assert(article.includes("<h1>"), `${url} article missing`);
    assert(!/Water (?:&|&amp;) Process Industry|every Canadian certification exam/i.test(html), `${url} outdated coverage`);
    for (const [, href] of guide.content.matchAll(/href="(https:\/\/[^"]+)"/g)) {
      assert(article.includes(href), `${url} review source ${href}`);
    }
  }
  return reviewedOperatorGuides.length;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  verifyRegionalSeo()
    .then(async reports => {
      console.table(reports);
      console.log(`Verified ${await verifyPublishedGuides()} published guides.`);
    })
    .catch(error => {
      console.error(error.message);
      process.exitCode = 1;
    });
}
