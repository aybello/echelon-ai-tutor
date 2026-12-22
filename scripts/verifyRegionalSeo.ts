/** Read-only checks of the public responses delivered by the production proxy. */
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { SITE_ORIGINS } from "../shared/sitePolicy";
import { US_STATE_NAMES } from "../shared/usStateNames";
import { COURSE_SEO_PAGES } from "../shared/seoCatalog";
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
    assert.equal(
      unique.size,
      urls.length,
      `${origin} duplicate sitemap entries`
    );
    for (const url of urls)
      assert.equal(new URL(url).origin, origin, `Wrong domain for ${url}`);
    for (const state of US_STATE_NAMES) {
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
    }

    const shared = COURSE_SEO_PAGES.filter(course =>
      Object.hasOwn(US_SHARED_WPI_PRICES, course.courseKey)
    );
    assert(shared.length, "No shared courses found");
    for (const course of shared) {
      const html = await page(course.path);
      const price =
        (us ? US_SHARED_WPI_PRICES[course.courseKey]! : course.priceCAD) / 100;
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
      assert(html.includes(region + "$" + price), `${url} display amount`);
    }
    reports.push({
      region,
      sitemapUrls: urls.length,
      sharedOffers: shared.length,
    });
  }
  return reports;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  verifyRegionalSeo()
    .then(reports => console.table(reports))
    .catch(error => {
      console.error(error.message);
      process.exitCode = 1;
    });
}
