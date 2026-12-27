import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ARTICLE_RESOURCES,
  articleBody,
  articleResources,
} from "../shared/articleResources";
import { classifyAppRoute } from "../shared/appRoutes";
import { canonicalPage, SITE_ORIGINS } from "../shared/sitePolicy";
import { getCourseSeoPage } from "../shared/seoCatalog";
import { injectBlogPostMeta } from "./blogSsr";
import { canadianJournal } from "./canadianJournal";

const template = readFileSync("client/index.html", "utf8");
const fixture = {
  title: "Study & practice",
  content:
    "<article>\n<h1>Study &amp; practice</h1><p>Sample $10</p></article>",
  excerpt: "A study guide",
  metaTitle: null,
  metaDescription: null,
  author: "Echelon Institute",
  publishedAt: new Date("2026-12-01"),
  updatedAt: new Date("2026-12-01"),
};

describe("published article recommendations", () => {
  it.each(["CA", "US"] as const)(
    "emits crawlable, public destinations on the %s host",
    region => {
      expect(ARTICLE_RESOURCES.size).toBeGreaterThanOrEqual(30);
      const origin = SITE_ORIGINS[region];
      for (const slug of ARTICLE_RESOURCES.keys()) {
        const resources = articleResources(slug, region === "US")!;
        const html = injectBlogPostMeta(
          template,
          { ...fixture, slug },
          new URL(origin).hostname
        );
        expect(html.match(/<h1\b/gi), slug).toHaveLength(1);
        expect(html).toContain("<p>Sample $10</p>");
        expect(html).toContain(`https://echeloninstitute.ca/blog/${slug}`);
        expect(resources.links.length, slug).toBeGreaterThan(0);
        for (const { href, label } of resources.links) {
          const destination = new URL(href, origin);
          expect(Object.values(SITE_ORIGINS)).toContain(destination.origin);
          expect(classifyAppRoute(destination.pathname).kind, href).toBe(
            "public"
          );
          const canonical = canonicalPage(destination.hostname, {
            indexable: true,
            path: destination.pathname,
          });
          expect(canonical?.href, href).toBe(
            destination.origin + destination.pathname
          );
          if (destination.pathname.startsWith("/courses/")) {
            expect(
              getCourseSeoPage(destination.pathname.split("/")[2]),
              href
            ).toBeDefined();
          }
          expect(html, slug).toContain(`<a href="${href}">${label}</a>`);
        }
      }
    }
  );

  it.each(canadianJournal)("keeps $slug body links in Canada on a US-hosted bookmark", post => {
    const html = injectBlogPostMeta(template, post, "echelonpass.com", "state=TX&next=private");
    const body = html.split('id="ssr-blog-content"')[1].split('<section class="journal-next">')[0];
    const links = Array.from(post.content.matchAll(/<a href="(\/[^"]+)">/g), match => match[1]);
    expect(links.length).toBeGreaterThan(0);
    for (const href of links) expect(body).toContain(`href="${SITE_ORIGINS.CA}${href}"`);
    expect(body).not.toContain("next=private");
    expect(injectBlogPostMeta(template, post, "echeloninstitute.ca")).toContain(post.content);
  });

  it("distinguishes particular exams from jobs, employer guides and unknown topics", () => {
    const links = (slug: string, us = false) =>
      articleResources(slug, us)?.links.map(l => l.href);
    expect(links("how-to-pass-ontario-oit-water-exam")).toEqual([
      "/courses/oit",
    ]);
    expect(
      links("class-1-wastewater-treatment-practice-questions-study-guide")
    ).toContain("/courses/class1-ww");
    expect(
      links("texas-class-d-water-operator-license-exam-study-guide")
    ).toEqual(["https://echelonpass.com/courses/us-texas-class-d-water"]);
    expect(links("how-to-pass-ontario-oit-water-exam", true)).toEqual([
      "https://echeloninstitute.ca/courses/oit",
    ]);
    expect(links("first-operator-job-after-oit-certification-ontario")).toEqual(
      ["/jobs"]
    );
    expect(
      links("retiring-operator-knowledge-transfer-utility-checklist", true)
    ).toEqual(["/us/teams"]);
    expect(links("not-published")).toBeUndefined();
  });

  it("carries only validated state and stream to US study routes", () => {
    const slug = "class-1-wastewater-treatment-practice-questions-study-guide";
    const html = injectBlogPostMeta(
      template,
      { ...fixture, slug },
      "echelonpass.com",
      "state=WA&stream=wastewater-treatment&next=private"
    );
    expect(html).toContain(
      'href="/us/courses?state=WA&amp;stream=wastewater-treatment"'
    );
    expect(html).toContain('href="/courses/wpi-class1-wastewater"');
    expect(html).not.toContain("next=private");
    expect(html).not.toContain('href="/courses/class1-ww"');
  });

  it("preserves literal titles and keeps article metadata inside its single JSON-LD script", () => {
    const title = "Study $& <sample> </script>";
    const html = injectBlogPostMeta(template, {
      ...fixture,
      slug: "study-guide",
      title,
    });
    const schema = html.match(
      /<script type="application\/ld\+json" data-ssr-schema>(.*?)<\/script>/
    )?.[1];
    expect(JSON.parse(schema!)).toMatchObject({
      "@type": "BlogPosting",
      headline: title,
    });
    expect(html).toContain(
      "<title>Study $&amp; &lt;sample&gt; &lt;/script&gt; | Echelon Institute</title>"
    );
  });

  it("leaves distinct article headings and literal body text alone", () => {
    const body =
      "<article><h1>Another heading</h1><p>Study &amp; practice</p></article>";
    expect(articleBody(body, fixture.title)).toBe(body);
    expect(
      articleBody("<h1>Study &amp; practice</h1><p>$&</p>", fixture.title)
    ).toBe("<p>$&</p>");
  });
});
