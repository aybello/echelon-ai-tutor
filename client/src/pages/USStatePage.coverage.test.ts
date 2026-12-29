import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let slug = "texas";
let search = "";
vi.mock("@/components/SiteNav", async original => ({ ...await original<object>(), default: () => null }));
vi.mock("@/hooks/usePageMeta", () => ({ usePageMeta: vi.fn() }));
vi.mock("wouter", () => ({
  Link: ({ children, ...props }: { children: React.ReactNode; href: string }) => createElement("a", props, children),
  useLocation: () => [`/us/states/${slug}`, vi.fn()],
  useSearch: () => search,
  useParams: () => ({ slug }),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: { stripe: { getCommercialAvailability: { useQuery: () => ({
    data: { products: [{ key: "us-texas-class-d-water", questionCount: 135 }] },
  }) } } },
}));
vi.mock("@/components/UsCoursePurchase", () => ({ default: ({ courseKey }: { courseKey: string }) => createElement("div", { "data-us-purchase": courseKey }, "USD course pass") }));

import USStatePage from "./USStatePage";

beforeEach(() => {
  slug = "texas";
  search = "";
  vi.stubGlobal("React", React);
  vi.stubGlobal("window", { location: { host: "echelonpass.com" } });
});
afterEach(() => vi.unstubAllGlobals());

const render = () => renderToStaticMarkup(createElement(USStatePage));
const hero = (html: string) => html.split("data-region-hero")[1].split("</section>")[0];
/** One course card, or a failure naming the course that is missing. */
function card(html: string, key: string) {
  const parts = html.split(`data-course-key="${key}"`);
  expect(parts, key).toHaveLength(2);
  return parts[1].split("</article>")[0];
}
/** A free guide or practice card, found by its heading. */
const freeCard = (html: string, heading: string) =>
  html.split("<article").find(item => item.includes(`>${heading}</h3>`) || item.includes(`>${heading}</h4>`))!.split("</article>")[0];

describe("Texas Class D state-page scope", () => {
  it("renders one combined Class D card rather than duplicating it for treatment and distribution", () => {
    const classD = card(render(), "us-texas-class-d-water");
    expect(classD).toContain("Covers both water treatment and distribution.");
    expect(classD).toContain("135 practice questions");
    expect(classD).toContain("US$129");
  });

  it("lists every Texas course like an Ontario one, licenses first and mixed reviews after", () => {
    const html = render();
    const keys = [...html.matchAll(/data-course-key="([^"]+)"/g)].map(match => match[1]);
    expect(keys).toHaveLength(17);
    expect(keys.slice(0, 8)).toEqual([
      "us-texas-class-d-water", "tx-water-c-groundwater", "tx-water-c-surface", "tx-water-b-groundwater", "tx-water-b-surface",
      "tx-water-c", "tx-water-b", "tx-water-a",
    ]);
    for (const key of keys) {
      const item = card(html, key);
      expect(item).toContain("Course details");
      expect(item).toContain(`https://echelonpass.com/courses/${key}?country=US&amp;state=TX`);
      expect(item).toMatch(/US\$\d+/);
    }
    // One plain statement about independence, not a warning on every card.
    expect(html.match(/Independent preparation provider/g)).toHaveLength(1);
    expect(html).not.toMatch(/not an official exam blueprint|confirmed match|scope unconfirmed|no shared course/i);
  });
});

it.each([
  ["illinois", "IL", "il-water-supply"],
  ["kansas", "KS", "ks-water-supply"],
  ["minnesota", "MN", "mn-water-supply"],
])("points both %s water streams to one independent course and pass", (stateSlug, code, key) => {
  slug = stateSlug;
  for (const stream of ["water-treatment", "water-distribution"]) {
    search = `stream=${stream}`;
    const html = render();
    // Whichever stream is chosen, the shared course is the first card and appears once.
    expect([...html.matchAll(/data-course-key="([^"]+)"/g)][0][1]).toBe(key);
    const item = card(html, key);
    expect(item).toContain("Water Treatment and Distribution");
    expect(item).toContain(`href="https://echelonpass.com/courses/${key}?country=US&amp;state=${code}&amp;stream=${stream}"`);
    expect(hero(html)).toContain(`href="/us/courses?state=${code}&amp;stream=${stream}#course-prices"`);
    expect(html).not.toContain("No state-matched course");
  }
});

it("prices each Pennsylvania course and links its own page", () => {
  slug = "pennsylvania";
  const html = render();
  for (const key of ["pa-class-e-water-distribution", "pa-wastewater-collection-e4"]) {
    const item = card(html, key);
    expect(item).toContain("US$79");
    expect(item).toContain("12 months from successful payment");
    expect(item).toContain(`/courses/${key}?country=US&amp;state=PA`);
  }
});

it("offers separate New York grade guides without treating them as bank access", () => {
  slug = "new-york";
  for (const stream of ["wastewater-treatment", "wastewater-collection"]) {
    search = `stream=${stream}&grade=2A`;
    const html = render();
    const guide = freeCard(html, `New York ${stream === "wastewater-treatment" ? "Wastewater Treatment" : "Wastewater Collection"} Guide`);
    expect(guide).toContain(`/us/courses?state=NY&amp;stream=${stream}`);
    expect(guide).toContain("No account needed");
    expect(guide).not.toContain("US$");
    expect(hero(html).includes("grade=2A")).toBe(stream === "wastewater-treatment");
  }
});

it.each([
  ["connecticut", "CT", ""],
  ["maine", "ME", ""],
  ["massachusetts", "MA", ""],
  ["rhode-island", "RI", ""],
  ["new-hampshire", "NH", "newea-collection-grade-1"],
  ["vermont", "VT", "vt-wastewater-collection"],
])("links free NEWEA practice from %s without changing course access", (stateSlug, code, bank) => {
  slug = stateSlug;
  search = "stream=wastewater-collection&grade=III";
  const html = render();
  const practice = `/us/courses?state=${code}&amp;stream=wastewater-collection&amp;grade=III#newea-practice`;
  expect(hero(html)).toContain(`href="${practice}"`);
  expect(hero(html)).toContain("Return to Grade III NEWEA practice");
  const free = freeCard(html, "NEWEA Collection Practice");
  expect(free).toContain(`href="${practice}"`);
  expect(free).toContain("voluntary regional certification");
  expect(free).not.toContain("US$");
  if (bank) {
    // The state's own course stays the main path.
    expect(hero(html).indexOf('href="#courses"')).toBeLessThan(hero(html).indexOf(practice));
    expect(card(html, bank)).toContain(`/courses/${bank}?country=US&amp;state=${code}`);
  } else {
    expect(hero(html).indexOf(practice)).toBeLessThan(hero(html).indexOf('href="#courses"'));
    expect(hero(html)).toContain(`href="/us/courses?state=${code}#course-prices"`);
  }
});

it("uses Grade I unless one valid NEWEA grade accompanies the collection filter", () => {
  slug = "maine";
  for (search of [
    "grade=IV", "stream=water-treatment&grade=II", "stream=wastewater-collection&grade=V",
    "stream=wastewater-collection&grade=IV&grade=III", "stream=wastewater-collection&grade=ii",
  ]) {
    const html = render();
    expect(freeCard(html, "NEWEA Collection Practice")).toContain('href="/us/courses?state=ME&amp;stream=wastewater-collection&amp;grade=I#newea-practice"');
    expect(html).not.toContain("Return to Grade");
    if (!search.startsWith("stream=wastewater-collection")) {
      expect(hero(html)).not.toContain("#newea-practice");
    }
  }
});

it("keeps invalid stream links from showing all purchases", () => {
  for (search of ["stream=invalid", "stream=", "stream=water-treatment&stream=water-distribution"]) {
    const html = render();
    expect(html).toContain("Show all streams");
    expect(html).not.toContain("data-course-key");
  }
});

it.each([
  ["connecticut", "standardized national ABC exams"],
  ["new-york", "1A, 2A and 3A have 110 including ten unscored"],
  ["california", "68/97, 90/128 and 98/140 points"],
  ["south-dakota", "also lists 100 questions for Class I"],
  ["rhode-island", "NEWEA offers Grades I–IV"],
])("shows the specific reviewed exam guidance and month for %s", (stateSlug, text) => {
  slug = stateSlug;
  const details = render().split('id="exam-details"')[1];
  expect(details).toContain(text);
  expect(details).toContain("Exam information checked December 2026.");
  expect(details).toContain("Program contact");
});

it.each([
  ["new-hampshire", "a state exam for combined Grade I-A"],
  ["iowa", "reports identify ABC collection exams"],
  ["kansas", "voluntary Distribution Classes I–IV under ABC exams"],
  ["oklahoma", "at least 30 days after a failed attempt"],
])("shows the second review's grade-specific guidance in %s", (stateSlug, text) => {
  slug = stateSlug;
  expect(render().split('id="exam-details"')[1]).toContain(text);
});

it.each([
  ["tennessee", "100 scored questions and up to 10 unscored", "Biological/Natural Systems has a separate outline"],
  ["north-carolina", "Physical-Chemical I and Surface Irrigation each have 50", "For Biological WW1–WW4 or Physical-Chemical II"],
  ["north-dakota", "DEQ must approve your application 15 days before the exam", "The passing mark is 70%"],
  ["florida", "Scored questions carry equal weight", "paper testing through Corrections"],
])("shows the exam scope and limits on the %s page", (stateSlug, rule, detail) => {
  slug = stateSlug;
  const details = render().split('id="exam-details"')[1];
  expect(details).toContain(rule);
  expect(details).toContain(detail);
});

it.each([
  ["idaho", "2023 wastewater application names ABC Testing"],
  ["delaware", "do not list a separate sewer collection grade"],
  ["hawaii", "Board lists no separate collection grade"],
  ["montana", "no separate wastewater collection grade"],
  ["missouri", "MWEA reported using its earlier format in 2024"],
  ["texas", "after four failures on the same exam"],
])("renders updated exam guidance for %s", (stateSlug, guidance) => {
  slug = stateSlug;
  expect(render().split('id="exam-details"')[1]).toContain(guidance);
});

describe("courses grouped by stream", () => {
  const groups = (html: string) => [...html.matchAll(/<section data-stream-group="([^"]+)"/g)].map(match => match[1]);
  const jumpLinks = (html: string) => (html.split('aria-label="Streams on this page"')[1]?.split("</nav>")[0] ?? "");

  it("splits a long state list into one short list per stream, with links to jump between them", () => {
    const html = render();
    expect(groups(html)).toEqual(["water-treatment", "wastewater-treatment", "water-distribution", "wastewater-collection"]);
    const counts = [...jumpLinks(html).matchAll(/href="#courses-([a-z-]+)"[^>]*>([^<]+)<span[^>]*>(\d+)<\/span>/g)];
    expect(counts.map(match => match[1])).toEqual(groups(html));
    expect(counts.map(match => match[2].trim())).toEqual(["Water Treatment", "Wastewater Treatment", "Water Distribution", "Wastewater Collection"]);
    // The numbers beside the links add up to every card on the page.
    const listed = html.split("data-stream-group=").slice(1).map(part => [...part.split("</section>")[0].matchAll(/<article/g)].length);
    expect(counts.map(match => Number(match[3]))).toEqual(listed);
    expect(listed.reduce((sum, count) => sum + count, 0)).toBe(17);
    for (const key of groups(html)) expect(html).toContain(`<h3 id="courses-${key}"`);
  });

  it("puts each card under its stream heading, one level below it", () => {
    const html = render();
    const treatment = html.split('data-stream-group="water-treatment"')[1].split("</section>")[0];
    expect(treatment).toContain('data-course-key="us-texas-class-d-water"');
    expect(treatment).toContain('data-course-key="tx-water-c"');
    expect(treatment).not.toContain('data-course-key="tx-wastewater');
    expect(treatment).toMatch(/<h4 class="[^"]*">[^<]+<\/h4>/);
    expect(html.split('id="courses"')[1].split('id="exam-details"')[0]).not.toMatch(/<article[^>]*>(?:(?!<\/article>).)*<h3/s);
  });

  it("brings the chosen stream to the top", () => {
    search = "stream=wastewater-collection";
    expect(groups(render())[0]).toBe("wastewater-collection");
  });

  it("offers jump links only when the list is long enough to need them", () => {
    for (const state of ["texas", "california", "florida", "wyoming", "vermont", "hawaii"]) {
      slug = state;
      const html = render();
      const cards = html.split("data-stream-group=").slice(1).reduce((sum, part) => sum + [...part.split("</section>")[0].matchAll(/<article/g)].length, 0);
      const shown = jumpLinks(html) !== "";
      expect(shown, state).toBe(groups(html).length > 1 && cards > 6);
      // A single list needs no heading of its own and keeps the card heading level.
      if (groups(html).length === 1) expect(html).not.toContain('id="courses-');
    }
  });
});

