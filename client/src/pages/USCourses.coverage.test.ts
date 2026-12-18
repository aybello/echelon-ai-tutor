import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getCourseByKey } from "@shared/courseRegistry";

let search = "state=AK&stream=water-treatment";

vi.mock("@/components/LandingNav", () => ({ default: () => null }));
vi.mock("@/hooks/usePageMeta", () => ({ usePageMeta: vi.fn() }));
vi.mock("wouter", () => ({
  Link: ({ children, ...props }: { children: React.ReactNode; href: string }) => createElement("a", props, children),
  useLocation: () => ["/us/courses", vi.fn()],
  useSearch: () => search,
}));

vi.mock("@/lib/trpc", () => ({
  trpc: { stripe: { getCommercialAvailability: { useQuery: () => ({
    data: { products: [{ key: "us-texas-class-d-water", questionCount: 135 }] },
  }) } } },
}));
vi.mock("@/components/UsCoursePurchase", () => ({ default: ({ courseKey }: { courseKey: string }) => createElement("div", { "data-us-purchase": courseKey }, "USD course pass") }));

import USCourses from "./USCourses";

beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("window", { location: { host: "echelonpass.com" } });
});
afterEach(() => vi.unstubAllGlobals());

function renderCourses(query: string) {
  search = query;
  return renderToStaticMarkup(createElement(USCourses));
}

describe("U.S. catalogue source-backed coverage notes", () => {
  it("keeps price-section copy accurate for free cards and empty results", () => {
    for (const query of ["state=TX&stream=water-distribution", "state=invalid"]) {
      const html = renderCourses(query);
      expect(html).toContain('id="course-prices"');
      expect(html).toContain("Cards offering a course pass show its price and currency.");
      expect(html).toContain("If no courses are listed, change your state or stream filters.");
      expect(html).not.toContain("each course card below");
    }
  });

  it("renders the selected mixed-route note rather than only an aggregate count", () => {
    const html = renderCourses("state=AK&stream=water-treatment");
    expect(html).toContain('data-state-coverage="source-backed"');
    expect(html).toContain('data-program-coverage="state-with-wpi-component"');
    expect(html).toContain("Water Treatment · State program + WPI component.");
    expect(html).toContain("Only the listed standardized WPI classes are linked.");
  });

  it("does not invent a shared exam match while showing available California practice", () => {
    const html = renderCourses("state=CA&stream=water-treatment");
    expect(html).toContain('data-program-coverage="state-specific"');
    expect(html).toContain("Water Treatment · State-specific / no shared course.");
    if (getCourseByKey("ca-water-treatment-t1")?.isActive) {
      expect(html).toContain('data-course-key="ca-water-treatment-t1"');
      expect(html).not.toContain('class="us-empty"');
    } else expect(html).toContain("No source-backed shared course is available for this state and stream.");
  });

  it("shows Texas Class D once as a combined course and never under a treatment-only section for distribution", () => {
    const html = renderCourses("state=TX&stream=water-distribution");
    expect(html.match(/data-course-key="us-texas-class-d-water"/g)).toHaveLength(1);
    expect(html).toContain("Covers Texas water treatment and water distribution");
    expect(html).toContain("135 original questions");
    expect(html).not.toContain("<h2>Water Treatment</h2>");
  });
});

 describe("Pennsylvania preview catalogue", () => {
  it("shows exactly two state-specific cards with honest sales status and scoped links", () => {
    const html = renderCourses("state=PA");
    for (const key of ["pa-class-e-water-distribution", "pa-wastewater-collection-e4"]) {
      expect(html.match(new RegExp(`data-course-key="${key}"`, "g"))).toHaveLength(1);
      for (const tool of ["practice", "mock", "flashcards"]) expect(html).toContain(`/us/${tool}/${key}?country=US&amp;state=PA`);
    }
    expect(html).toContain("Try the free preview, or buy 12 months of access to this course.");
    expect(html).toContain("State-specific practice · free preview");
    expect(html).toContain("Not an official exam blueprint");
    expect(html).not.toContain("data-course-key=\"us-class1-water\"");
  });
  it("never offers Pennsylvania banks for Texas or an invalid state", () => {
    for (const query of ["state=TX", "state=unknown"]) expect(renderCourses(query)).not.toContain("data-course-key=\"pa-");
  });
});

it("describes Florida's dedicated distribution preview without Pennsylvania copy", () => {
  const html = renderCourses("state=FL&stream=water-distribution");
  expect(html).toContain('data-course-key="fl-water-distribution-l3"');
  expect(html).toContain("Florida Water Distribution Level 3");
  expect(html).toContain("State-specific practice · free preview");
  expect(html).toContain("Try the free preview, or buy 12 months of access to this course.");
  expect(html).not.toContain("Pennsylvania-specific");
  expect(html).not.toContain("Full Pennsylvania");
});
