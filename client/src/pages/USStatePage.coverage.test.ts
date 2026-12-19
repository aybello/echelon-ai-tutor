import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let slug = "texas";
let search = "";
vi.mock("@/components/LandingNav", () => ({ default: () => null }));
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

describe("Texas Class D state-page scope", () => {
  it("renders one combined Class D card rather than duplicating it for treatment and distribution", () => {
    const html = renderToStaticMarkup(createElement(USStatePage));
    expect(html.match(/data-course-key="us-texas-class-d-water"/g)).toHaveLength(1);
    expect(html).toContain("Covers Texas water treatment and water distribution");
    expect(html).toContain("135 practice questions");
    expect(html).toContain("Texas-specific preparation");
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
    const html = renderToStaticMarkup(createElement(USStatePage));
    expect(html).toContain(`href="/us/courses?state=${code}&amp;stream=${stream}"`);
    expect(html.match(/href="#combined-water"/g)).toHaveLength(2);
    expect(html.match(/id="combined-water"/g)).toHaveLength(1);
    expect(html.match(new RegExp(`data-course-key="${key}"`, "g"))).toHaveLength(1);
    expect(html.match(new RegExp(`data-us-purchase="${key}"`, "g"))).toHaveLength(1);
    expect(html).toContain(`/us/practice/${key}?country=US&amp;state=${code}`);
    const card = html.split(`data-course-key="${key}"`)[1].split("</article>")[0];
    expect(card).toContain('data-independent="true"');
    expect(card).not.toContain("Confirmed");
    for (const program of ["water-treatment", "water-distribution"]) {
      const section = html.split(`data-program="${program}"`)[1].split("</section>")[0];
      expect(section).toContain('href="#combined-water"');
      expect(section).toContain("Independent practice available");
      expect(section).not.toContain("No state-matched course");
    }
  }
});

it("renders Pennsylvania exact bank links with paid access and non-official copy", () => {
  slug = "pennsylvania";
  const html = renderToStaticMarkup(createElement(USStatePage));
  for (const key of ["pa-class-e-water-distribution", "pa-wastewater-collection-e4"]) {
    expect(html.match(new RegExp(`data-course-key="${key}"`, "g"))).toHaveLength(1);
    expect(html).toContain(`/us/practice/${key}?country=US&amp;state=PA`);
  }
  expect(html).toContain("buy 12 months of access to this course.");
  expect(html).toContain("Not an official exam blueprint");
});

it("offers separate New York grade guides without treating them as bank access", () => {
  slug = "new-york";
  for (const stream of ["wastewater-treatment", "wastewater-collection"]) {
    search = `stream=${stream}&grade=2A`;
    const html = renderToStaticMarkup(createElement(USStatePage));
    const section = html.split(`data-program="${stream}"`)[1].split("</section>")[0];
    expect(section).toContain(`/us/courses?state=NY&amp;stream=${stream}`);
    expect(section).not.toContain("data-us-purchase");
    expect(section.includes("grade=2A")).toBe(stream === "wastewater-treatment");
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
  const html = renderToStaticMarkup(createElement(USStatePage));
  const hero = html.split('class="us-hero"')[1].split("</section>")[0];
  const section = html.split('data-program="wastewater-collection"')[1].split("</section>")[0];
  const catalogue = `/us/courses?state=${code}&amp;stream=wastewater-collection`;
  const practice = `${catalogue}&amp;grade=III#newea-practice`;
  expect(hero).toContain(`href="${practice}"`);
  expect(hero).toContain("Return to Grade III NEWEA practice");
  expect(section).toContain(`href="${practice}"`);
  expect(section).toContain("voluntary regional certification");
  if (bank) {
    expect(hero).toContain(`href="${catalogue}"`);
    expect(hero).toContain('class="us-text-link"');
    expect(section).toContain(`data-us-purchase="${bank}"`);
  } else {
    expect(hero).toContain(`class="us-action" href="${practice}"`);
    expect(section).not.toContain("data-us-purchase");
  }
});

it("uses Grade I unless one valid NEWEA grade accompanies the collection filter", () => {
  slug = "maine";
  for (search of [
    "grade=IV", "stream=water-treatment&grade=II", "stream=wastewater-collection&grade=V",
    "stream=wastewater-collection&grade=IV&grade=III", "stream=wastewater-collection&grade=ii",
  ]) {
    const html = renderToStaticMarkup(createElement(USStatePage));
    const section = html.split('data-program="wastewater-collection"')[1].split("</section>")[0];
    expect(section).toContain('href="/us/courses?state=ME&amp;stream=wastewater-collection&amp;grade=I#newea-practice"');
    expect(section).toContain("Try free NEWEA practice");
    expect(html).not.toContain("Return to Grade");
    if (!search.startsWith("stream=wastewater-collection")) {
      expect(html.split('class="us-hero"')[1].split("</section>")[0]).not.toContain("#newea-practice");
    }
  }
});

it("keeps invalid stream links from showing all purchases", () => {
  for (search of ["stream=invalid", "stream=", "stream=water-treatment&stream=water-distribution"]) {
    const html = renderToStaticMarkup(createElement(USStatePage));
    expect(html).toContain("Show all streams");
    expect(html).not.toContain("data-us-purchase");
  }
});
