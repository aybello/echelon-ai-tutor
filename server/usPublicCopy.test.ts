import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { COURSE_SEO_PAGES, formatCad } from "../shared/seoCatalog";
import { US_STATE_NAMES } from "../shared/usStateNames";
import { US_STREAMS } from "../shared/usExamRouting";
import { operatorInventory } from "../shared/operatorInventory";
import { wastewaterPaths } from "../shared/wastewaterPaths";
import { getCourseByKey } from "../shared/courseRegistry";
import { formatProductPrice } from "../shared/products";
import { US_COMMERCIAL_RELEASE_KEYS, getReleasedUSProduct } from "../shared/usCommercialRelease";
import { injectSeoIntoTemplate, META_MAP, regionalPageMeta, STATIC_PAGE_META } from "./pageSsr";

// Raw body templates still contain CA-origin links; regional canonicals are US-owned.
const SITE_URL = "https://echeloninstitute.ca";
const US_SITE_URL = "https://echelonpass.com";
const sharedCourses = COURSE_SEO_PAGES.filter(course => course.regionPath === "/wpi"
  && !["wpi-class1-water", "wpi-class1-water-dist"].includes(course.courseKey));
const dollarsByLevel = [0, 79, 129, 179, 229] as const;
const US_INDEX_PATHS = ["/us", "/us/courses", "/us/states"] as const;
const landing = readFileSync(resolve(process.cwd(), "client/src/pages/USLanding.tsx"), "utf8");
const discovery = readFileSync(resolve(process.cwd(), "client/src/components/HomepageCourseDiscovery.tsx"), "utf8");
const finder = readFileSync(resolve(process.cwd(), "client/src/components/CourseFinder.tsx"), "utf8");
const layout = readFileSync(resolve(process.cwd(), "client/src/components/USPageLayout.tsx"), "utf8");
const footer = readFileSync(resolve(process.cwd(), "client/src/components/SiteFooter.tsx"), "utf8");
const layoutCss = readFileSync(resolve(process.cwd(), "client/src/components/USPageLayout.css"), "utf8");
const nav = readFileSync(resolve(process.cwd(), "client/src/components/SiteNav.tsx"), "utf8");
const template = readFileSync(resolve(process.cwd(), "client/index.html"), "utf8");

function pageFor(path: (typeof US_INDEX_PATHS)[number]) {
  const page = STATIC_PAGE_META.find(candidate => candidate.path === path);
  if (!page?.bodyHtml) throw new Error(`No US SSR body for ${path}`);
  return page;
}

const unsupportedClaims = [
  /45\s+(?:US\s+)?states/i,
  /85\s*%/,
  /(?:pass[^.\n]*first try|on the first try)/i,
  /full,?\s+partial,?\s+or\s+limited/i,
  /(?:every question maps|all content is aligned)/i,
  /2025/,
  /400\s*\+/,
  /(?:first\s+15\s+questions|every course[^.\n]*15\s+free)/i,
  /100[-\s]question|100 multiple-choice|70\s*%|10[–-]16\s*%/i,
  /(?:matching|matches)\s+the\s+exact/i,
  /all[- ]access/i,
];

describe("US public index copy", () => {
  it.each(US_INDEX_PATHS)("keeps %s metadata and crawler body free of unsupported claims", path => {
    const page = pageFor(path);
    const copy = [page.title, page.description, page.h1, page.bodyHtml, page.jsonLd].join("\n");
    for (const claim of unsupportedClaims) expect(copy, `${path}: ${claim}`).not.toMatch(claim);
    expect(copy).not.toContain("—");
  });

  it.each(US_INDEX_PATHS)("states shared scope, state authority rules, independence, and preview details on %s", path => {
    const body = pageFor(path).bodyHtml!;
    expect(body).toMatch(/shared WPI/i);
    // Dedicated US Class I courses are live, so the honest limit is now scope, not absence:
    // standardized exam content never stands in for a state's own regulations.
    expect(body).toMatch(/standardized exam content|state-specific (?:regulations|study material)/i);
    expect(body).toContain("Class I to IV");
    expect(body).toContain("free preview");
    expect(body).toMatch(/authority controls eligibility, exam content, permitted references/i);
    expect(body).toContain("current documents control");
    expect(body).toMatch(/independent/i);
    expect(body).toContain("not affiliated with or endorsed by ABC, WPI, or any state certifying authority");
    expect(body).not.toContain("Prices are in Canadian dollars (CAD)");
    expect(body).toContain(path === "/us/courses" ? 'id="course-prices"' : 'href="/us/courses#course-prices"');
  });

  it("publishes one currency across all US course offers", () => {
    for (const path of ["/us", "/us/courses"] as const) {
      const body = pageFor(path).bodyHtml!;
      expect(body).toContain("All US courses, including shared WPI passes, are billed in US dollars (USD)");
      expect(body).not.toMatch(/CA\$|\bCAD\b|Canadian dollars/);
      expect(body).toContain("Applicable taxes are shown at checkout");
    }
  });

  it("links every state from the shared identity list exactly once without coverage labels", () => {
    const body = pageFor("/us/states").bodyHtml!;
    expect(US_STATE_NAMES).toHaveLength(50);
    const linkedSlugs = [...body.matchAll(/href="https:\/\/echeloninstitute\.ca\/us\/states\/([a-z-]+)"/g)]
      .map(match => match[1]);
    expect(linkedSlugs).toEqual(US_STATE_NAMES.map(state => state.slug));
    for (const state of US_STATE_NAMES) {
      expect(body).toContain(`href="${SITE_URL}/us/states/${state.slug}">${state.name}</a>`);
    }
    expect(body).not.toMatch(/States Not Covered|Midwest States|Northeast States|Southern States|Western States/);
    expect(body).toContain("A listing does not mean every stream or level uses WPI exams");
  });

  it("renders all shared WPI course links and prices directly from the public catalogue", () => {
    const body = pageFor("/us/courses").bodyHtml!;
    expect(sharedCourses).toHaveLength(14);
    const linkedCourses = [...body.matchAll(/href="https:\/\/echeloninstitute\.ca(\/wpi-[^"?]+)\?country=US"/g)]
      .map(match => match[1]);
    expect(linkedCourses).toEqual(sharedCourses.map(course => course.quizPath));
    for (const course of sharedCourses) {
      const price = dollarsByLevel[getCourseByKey(course.courseKey)!.classLevel];
      expect(body).toContain(`href="${SITE_URL}${course.quizPath}?country=US">${course.displayName}</a>: US$${price} `);
    }
    expect(body).toContain("one named learner and one selected course");
    expect(body).toContain("12 months of access from successful payment");
  });

  it.each(["echelonpass.com", "www.echelonpass.com"])("keeps shared course offers in USD on %s and CAD in Canada", host => {
    for (const path of ["/pricing", "/wpi", "/courses/wpi-class1-water", "/courses/wpi-class1-water-dist"]) {
      const html = injectSeoIntoTemplate(template, regionalPageMeta(META_MAP.get(path)!, host));
      expect(html).toContain("US$129");
      expect(html).not.toMatch(/CA\$|\bCAD\b|Canadian dollars/);
      expect(html).toContain(`rel="canonical" href="${US_SITE_URL}/us/courses"`);
    }
    for (const course of sharedCourses) {
      const price = dollarsByLevel[getCourseByKey(course.courseKey)!.classLevel];
      const meta = META_MAP.get(course.path)!;
      const html = injectSeoIntoTemplate(template, regionalPageMeta(meta, host));
      expect(html).toContain(`US$${price} USD`);
      expect(html).not.toMatch(/CA\$|\bCAD\b/);
      expect(html).toContain(`rel="canonical" href="${US_SITE_URL}${course.path}"`);
      const schema = JSON.parse(html.match(/<script type="application\/ld\+json" data-ssr-schema>([\s\S]*?)<\/script>/)![1]);
      expect(schema.offers).toMatchObject({
        price: String(price), priceCurrency: "USD", url: `${US_SITE_URL}/pricing?product=${course.courseKey}&country=US`,
      });
      const canada = regionalPageMeta(meta, "echeloninstitute.ca");
      expect(canada.bodyHtml).toContain(`${formatCad(course.priceCAD)} CAD`);
      expect(JSON.parse(canada.jsonLd!).offers).toMatchObject({ price: String(course.priceCAD / 100), priceCurrency: "CAD" });
    }
  });

  it("distinguishes the U.S. WPI selection from the full Canadian bank without hiding dedicated counts", () => {
    const inventory = operatorInventory();
    const selected = "U.S. practice draws from the shared WPI question bank.";
    for (const course of sharedCourses) {
      const meta = META_MAP.get(course.path)!;
      const count = inventory.countFor(course.courseKey)!.toLocaleString("en-CA") + " practice questions";
      for (const us of [
        regionalPageMeta(meta, "echelonpass.com"),
        regionalPageMeta(meta, "www.echelonpass.com", "country=US&state=WA"),
        regionalPageMeta(meta, "echeloninstitute.ca", "country=US"),
      ]) {
        expect(us.bodyHtml, course.path).toContain(selected);
        expect(us.description).toContain("Try up to 15 free");
        expect(us.bodyHtml).toContain("free preview of up to 15 questions");
        expect(us.bodyHtml).not.toContain("Try the first 15 questions");
        expect(injectSeoIntoTemplate(template, us)).not.toContain(count);
      }
      for (const ca of [
        regionalPageMeta(meta, "echeloninstitute.ca"),
        regionalPageMeta(meta, "echelonpass.com", "province=BC"),
      ]) {
        expect(ca.bodyHtml, course.path).toContain(count);
        expect(ca.bodyHtml).toContain("free 15-question preview");
        expect(ca.bodyHtml).not.toContain(selected);
      }
    }
    for (const key of ["us-class1-water", "us-class1-water-dist", "wpi-class1-water", "wpi-class1-water-dist", "oit"]) {
      const meta = META_MAP.get("/courses/" + key)!;
      const host = key.startsWith("us-") ? "echelonpass.com" : "echeloninstitute.ca";
      const { bodyHtml } = regionalPageMeta(meta, host);
      expect(bodyHtml, key).toContain(inventory.countFor(key)!.toLocaleString("en-CA") + " practice questions");
      expect(bodyHtml).not.toContain(selected);
    }
  });

  it("renders released state-bank prices in their actual native USD currency", () => {
    const body = pageFor("/us/courses").bodyHtml!;
    const released = US_COMMERCIAL_RELEASE_KEYS.flatMap(key => {
      const product = getReleasedUSProduct(key);
      const course = getCourseByKey(key);
      return product && course ? [{ product, course }] : [];
    });
    expect(released.length).toBeGreaterThan(0);
    for (const { product, course } of released) {
      expect(product.currency).toBe("usd");
      expect(product.priceUSD).toBeGreaterThan(0);
      const escapedName = course.displayName.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
      expect(body).toContain(`<a href="${course.quizPath}">${escapedName}</a>: ${formatProductPrice(product)}`);
      expect(formatProductPrice(product)).toMatch(/^US\$/);
    }
  });

  it("renders the dedicated US Class I courses with their own links and prices", () => {
    const body = pageFor("/us/courses").bodyHtml!;
    const usCourses = COURSE_SEO_PAGES.filter(course => getCourseByKey(course.courseKey)?.examFamily === "us-wpi");
    expect(usCourses).toHaveLength(2);
    for (const course of usCourses) {
      expect(body).toContain(`href="${SITE_URL}${course.quizPath}">${course.displayName}</a>`);
      // Dedicated US courses are priced natively in USD.
      const label = course.currency === "usd" ? `US$${(course.priceCAD / 100).toFixed(0)}` : formatCad(course.priceCAD);
      expect(body).toContain(label);
    }
    expect(body).toContain("WPI Class 1 Need-to-Know Criteria in US customary units");
    const classOneSection = body.slice(0, body.indexOf("<h2>Texas Class D Water</h2>"));
    expect(classOneSection).not.toContain("Texas Class D Water");
  });

  it("directs overview readers to state matching before the shared catalogue", () => {
    const body = pageFor("/us").bodyHtml!;
    const stateLink = body.indexOf(`href="${SITE_URL}/us/states"`);
    const courseLink = body.indexOf(`href="${SITE_URL}/us/courses"`);
    expect(stateLink).toBeGreaterThanOrEqual(0);
    expect(courseLink).toBeGreaterThan(stateLink);
    expect(body).toContain("one named learner, one selected course");
    expect(body).toContain("12 months of access from successful payment");
  });

  it("server-renders each stream's exam in plain words for direct, mixed, and state-specific routes", () => {
    const stateBody = (slug: string) => {
      const page = STATIC_PAGE_META.find(candidate => candidate.path === `/us/states/${slug}`);
      if (!page?.bodyHtml) throw new Error(`No US state SSR body for ${slug}`);
      return page.bodyHtml;
    };
    const alabama = stateBody("alabama");
    const alaska = stateBody("alaska");
    const california = stateBody("california");
    expect(stateBody("michigan")).toContain("Exam currently unavailable");
    expect(stateBody("michigan")).not.toContain("Separate certification not identified");
    expect(stateBody("indiana")).toContain("Ask the authority which WPI class matches your grade before you choose a course.");
    // Working labels from the research record never reach learners.
    for (const state of US_STATE_NAMES) {
      expect(stateBody(state.slug), state.name).not.toMatch(/scope unconfirmed|class match pending|no shared course|WPI Direct|WPI component|unless the cited record/i);
    }
    const nevada = stateBody("nevada");
    expect(nevada).toContain("NWEA grade-specific study guides");
    expect(nevada).toContain("The guides were reprinted in 2023");
    expect(nevada).toContain("Grade II</strong> · WPI Class II Wastewater Treatment");
    expect(nevada).not.toContain("WPI Class I Wastewater Treatment");
    expect(alabama).toContain("Alabama uses standardized WPI exams");
    expect(alaska).toContain("Official program information");
    expect(california).toContain("California has its own exam for this stream.");
  });

  it("links each shared wastewater edition from its own state and stream without assuming live sales", () => {
    let linked = 0;
    for (const state of US_STATE_NAMES) {
      const page = META_MAP.get(`/us/states/${state.slug}`)!;
      const body = regionalPageMeta(page, "echelonpass.com").bodyHtml!;
      for (const { key, label } of US_STREAMS) {
        const scope = `${state.code} ${key}`;
        const section = body.split(`<section><h2>${label}</h2>`)[1]?.split("</section>")[0];
        expect(section, scope).toBeDefined();
        const edition = wastewaterPaths.find(item => item.code === state.code && "wastewater-" + item.stream === key);
        const links = section!.match(/href="\/us\/courses\?state=[^"]+"/g) ?? [];
        if (!edition) {
          expect(links, scope).toEqual([]);
          continue;
        }
        expect(section, scope).not.toContain("No course is listed");
        expect(links, scope).toEqual([`href="/us/courses?state=${state.code}&amp;stream=${key}"`]);
        expect(section, scope).toContain("free study guide");
        expect(section, scope).not.toMatch(/usProduct=|#course-prices|US\$|CAD\$|buy now|\/us\/wastewater\//i);
        linked++;
      }
    }
    expect(linked).toBe(35);
  });

  it("renders Texas as one combined state-specific course without contradictory research copy", () => {
    const texas = STATIC_PAGE_META.find(candidate => candidate.path === "/us/states/texas")?.bodyHtml;
    expect(texas).toBeDefined();
    expect(texas!.match(/href="https:\/\/echeloninstitute\.ca\/us-texas-class-d-water\?country=US&amp;state=TX"/g)).toHaveLength(1);
    expect(texas).toContain("Covers Texas water treatment and water distribution");
    expect(texas).not.toContain("Texas Class D Water preparation is not available");
  });

  it.each(US_INDEX_PATHS)("injects a single canonical, honest heading, and body for %s", path => {
    const page = pageFor(path);
    const html = injectSeoIntoTemplate(template, page);
    expect(html.match(/rel="canonical"/g)).toHaveLength(1);
    const canonical = `${US_SITE_URL}${path === "/us" ? "/" : path}`;
    expect(html).toContain(`rel="canonical" href="${canonical}"`);
    expect(html).toContain(`property="og:url" content="${canonical}"`);
    expect(html).not.toContain(`rel="canonical" href="${SITE_URL}${path}"`);
    const schema = JSON.parse(html.match(/<script type="application\/ld\+json" data-ssr-schema>([\s\S]*?)<\/script>/)![1]);
    expect(schema).toMatchObject({ url: canonical, inLanguage: "en-US", isPartOf: { url: `${US_SITE_URL}/` } });
    expect(html).toContain(`<h1>${page.h1}</h1>`);
    expect(html).toContain(page.bodyHtml!);
    expect(html).not.toMatch(/45\s+(?:US\s+)?states|85\s*%|on the first try/i);
  });
});

describe("US landing copy and shared presentation", () => {
  it("removes blanket alignment and outcome claims without removing actual study tools", () => {
    for (const claim of unsupportedClaims) expect(`${landing}\n${layout}`, `${claim}`).not.toMatch(claim);
    for (const feature of ["Topic practice", "AI Tutor", "Timed mock exams", "Flashcards", "Formula references", "Progress dashboard"]) {
      expect(landing).toContain(feature);
    }
    expect(landing).toContain("Study tools vary by course");
    expect(landing).toContain("10 free AI Tutor messages per course");
    expect(landing).toContain("daily allowance for active course-pass holders");
    expect(landing).toContain("Match the course to your state approval.");
    expect(pageFor("/us").bodyHtml).toContain("not a guarantee of an exam result");
    expect(pageFor("/us/courses").bodyHtml).toContain("No course replaces state-specific regulations or authority study material");
    // The redesign centralizes visible independence and state-rule copy in the shared footer.
    expect(landing).toMatch(/<USPageLayout\b[^>]*\binventory=\{inventory\}[^>]*>/);
    expect(layout).toContain("<SiteFooter");
    expect(footer).toContain("Not affiliated with or endorsed by WPI, ABC or a state certification authority");
    expect(footer).toContain("State rules, exam versions and local grade names can differ");
  });

  it("uses shared state identities rather than legacy coverage or exam-adoption flags", () => {
    expect(landing).toContain('import { US_STATE_NAMES, usStateIdentity } from "@shared/usStateNames"');
    // State options now belong to the same CourseFinder used by Canada.
    expect(landing).toContain('<HomepageCourseDiscovery defaultCountry="us" />');
    expect(discovery).toContain('<CourseFinder country="us" />');
    expect(finder).toContain('import { US_STATE_NAMES } from "@shared/usStateNames"');
    expect(finder).toContain("US_STATE_NAMES.map");
    expect(landing).toContain('usStateIdentity(query.get("state"))');
    expect(landing).toContain('`/us/states/${state.slug}`');
    expect(landing).toContain('href={stateDetailsHref}');
    expect(landing).not.toMatch(/US_STATE_CONFIGS|usesWPI|coverageLevel|FULL_COVERAGE|PARTIAL_COVERAGE/);
  });

  it("keeps the shared finder, honest study scope and source pricing instead of retired statistics", () => {
    // The landing is course-first: state caveats sit beside the finder rather than leading the hero.
    expect(landing).toContain("Exam providers and local grades differ by state");
    expect(landing).toContain("Try a 15-question quiz preview or a free study guide without an account.");
    expect(landing).toContain("Multi-state wastewater passes have free study guides");
    expect(landing).not.toMatch(/15 (?:free |practice )?questions per course/i);
    expect(landing).toContain("US customary units");
    expect(landing).toContain("Classes I–IV across the four streams");
    expect(landing).not.toMatch(/132400|10700|58,260|US Operators Employed|Annual Job Openings|Median Annual Salary/);
    expect(landing).toContain('<HomepageCourseDiscovery defaultCountry="us" />');
    expect(landing).not.toMatch(/<form\b[^>]*action="\/us\/courses"/);
    expect(finder).toContain('const regionLabel = isUS ? t("State", "État") : "Province"');
    for (const field of ["region", "track", "course"]) {
      expect(finder).toContain('id={`${id}-' + field + '`}');
    }
    expect(finder).toContain('usCourseHref(course, "practice", state?.code, params.getAll("stream").length === 1 ? track : undefined)');
    expect(finder).toContain('href={quizHref}>{t("Try this course", "Essayer ce cours")}');
    expect(landing).toContain('href={catalogueHref(item.key)}');
    expect(landing).toContain('href="/us/courses"');
    expect(landing).toContain('href="/us/teams"');
    expect(landing).not.toMatch(/href="\/pricing(?:[?"#])/);
    expect(pageFor("/us").bodyHtml).toContain("one named learner, one selected course");
    expect(pageFor("/us").bodyHtml).toContain("12 months of access from successful payment");
    expect(nav).toContain('`${regionalCoursesHref}#course-prices`');
  });

  it("preserves shared branding, the approved light design, accessible controls and unnested links", () => {
    expect(layout).toMatch(/<LandingNav\b[^>]*\bcurrentPath=\{path\}[^>]*\/>/);
    expect(footer).toContain('src={ECHELON_LOGO_URL}');
    expect(footer).toContain("<strong>Echelon Institute</strong>");
    expect(nav).toContain("echelon-icon-v2_5c9ed3a7.webp");
    expect(layoutCss).toContain("--us-display: Manrope, 'Source Sans 3'");
    expect(layoutCss).toContain("--us-canvas: #F4F8FD");
    expect(layoutCss).toContain("background: var(--us-canvas)");
    expect(layoutCss).toContain("border-radius: 16px");
    expect(layoutCss).toContain(":focus-visible");
    expect(layoutCss).toContain("min-height: 44px");
    for (const source of [landing, layout, nav]) {
      expect(source).not.toMatch(/<(?:Link|a)\b[^>]*>\s*<button\b/s);
    }
  });
});

it("distinguishes California Grade I wastewater practice from the general mock", () => {
  const meta = META_MAP.get("/courses/ca-wastewater-treatment-i")!;
  const body = regionalPageMeta(meta, "echelonpass.com").bodyHtml!;
  expect(body).toContain("45 true or false questions, 25 multiple-choice questions and 10 math problems");
  expect(body).toContain("Choose Grade I to practice that format and the separate math requirement");
  expect(body).toContain("General practice uses 80 equally weighted multiple-choice questions");
  expect(body).not.toContain("every question is multiple choice");
});

it("identifies local grades and links the state course on the initial state page", () => {
  const page = (slug: string) => STATIC_PAGE_META.find(candidate => candidate.path === "/us/states/" + slug)?.bodyHtml;
  expect(page("virginia")).toContain("<strong>Class 1</strong> · WPI Class IV Wastewater Treatment");
  expect(page("kansas")).toContain('href="https://echelonpass.com/courses/ks-water-supply?country=US&amp;state=KS"');
  expect(page("kansas")).not.toContain("Echelon does not offer a course for them yet");
});

it.each(["IL", "KS", "MN"])("keeps %s distribution selected from the initial state and course HTML", code => {
  const slug = US_STATE_NAMES.find(state => state.code === code)!.slug;
  const key = code.toLowerCase() + "-water-supply";
  const query = `country=US&state=${code}&stream=water-distribution`;
  const htmlQuery = query.replaceAll("&", "&amp;");
  const state = META_MAP.get(`/us/states/${slug}`)!.bodyHtml!;
  const distribution = state.split("<h2>Water Distribution</h2>")[1].split("</section>")[0];
  const treatment = state.split("<h2>Water Treatment</h2>")[1].split("</section>")[0];
  expect(distribution).toContain(`href="${US_SITE_URL}/courses/${key}?${htmlQuery}"`);
  expect(distribution).toContain(`href="/us/practice/${key}?${htmlQuery}"`);
  expect(treatment).not.toContain("stream=water-distribution");
  const course = META_MAP.get("/courses/" + key)!;
  const detail = (search: string) => regionalPageMeta(course, "echelonpass.com", search).bodyHtml!;
  const html = detail(query + "&next=private");
  expect(html).toContain(`href="/us/practice/${key}?${htmlQuery}"`);
  expect(html).toContain(`/us/courses?${htmlQuery}&amp;usProduct=${key}#course-prices`);
  expect(html).not.toContain("private");
  for (const invalid of [query + "&state=WA", query + "&stream=water-treatment", query + "&province=ON", query.replace(code, "WA")]) {
    expect(detail(invalid)).not.toContain("stream=water-distribution");
  }
});

it("links a Texas Class D distribution detail view to the same practice stream", () => {
  const meta = META_MAP.get("/courses/us-texas-class-d-water")!;
  const query = "country=US&state=TX&stream=water-distribution";
  const detail = (search: string) => regionalPageMeta(meta, "echelonpass.com", search).bodyHtml!;
  expect(detail(query)).toContain('href="/us-texas-class-d-water?country=US&amp;state=TX&amp;stream=water-distribution"');
  expect(detail(query.replace("TX", "KS"))).not.toContain("stream=water-distribution");
});
