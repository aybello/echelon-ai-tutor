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
