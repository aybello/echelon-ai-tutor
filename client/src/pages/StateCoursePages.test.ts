import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const page = { path: "", search: "", host: "echelonpass.com" };
vi.mock("wouter", () => ({
  Link: ({ children, ...props }: { children: React.ReactNode; href: string }) => createElement("a", props, children),
  Redirect: ({ to }: { to: string }) => createElement("i", { "data-redirect": to }),
  useLocation: () => [page.path, vi.fn()],
  useSearch: () => page.search,
  useRoute: (pattern: string) => pattern === "/courses/:courseKey" && page.path.startsWith("/courses/")
    ? [true, { courseKey: page.path.slice("/courses/".length) }]
    : pattern === "/canada/:regionSlug" && page.path.startsWith("/canada/")
      ? [true, { regionSlug: page.path.slice("/canada/".length) }] : [false, null],
}));
vi.mock("@/components/SiteNav", async original => ({ ...await original<object>(), default: () => null }));
vi.mock("@/hooks/usePageMeta", () => ({ usePageMeta: vi.fn() }));
vi.mock("@/hooks/useStructuredData", () => ({ useStructuredData: vi.fn() }));
vi.mock("@/hooks/useOperatorInventory", () => ({ useOperatorInventory: () => ({ live: true, countFor: () => 500 }) }));
vi.mock("@/components/UsCoursePurchase", () => ({
  default: (props: { courseKey: string; stateCode?: string; visitorState?: string; compact?: boolean }) =>
    createElement("div", { "data-buy": [props.courseKey, props.stateCode, props.compact].join("|"), "data-from": props.visitorState }),
}));

import SeoLandingPage from "./SeoLandingPage";
import { getCourseSeoContent } from "@shared/courseSeoContent";
import { formatProductPrice } from "@shared/products";
import { getCourseSeoPage } from "@shared/seoCatalog";
import { getReleasedUSProduct, US_COMMERCIAL_RELEASE_KEYS } from "@shared/usCommercialRelease";
import { statePracticeBank } from "@shared/pennsylvaniaBanks";

beforeEach(() => { vi.stubGlobal("React", React); });
afterEach(() => vi.unstubAllGlobals());

function render(path: string, search = "", host = "echelonpass.com") {
  Object.assign(page, { path, search, host });
  vi.stubGlobal("window", { location: { host, pathname: path, search, href: `https://${host}${path}?${search}` } });
  return renderToStaticMarkup(createElement(SeoLandingPage));
}
const text = (html: string) => html.replaceAll("&#x27;", "'").replaceAll("&amp;", "&").replaceAll("&quot;", '"');

it("gives every released state course its own page with a price, an example and one place to buy", () => {
  for (const key of US_COMMERCIAL_RELEASE_KEYS) {
    const course = getCourseSeoPage(key)!;
    expect(course, key).toBeDefined();
    const html = text(render(course.path));
    const state = statePracticeBank(key)!.stateCode;
    expect(html).not.toContain("data-redirect");
    expect(html).toContain(`>${course.heading}</h1>`);
    expect(html).toContain(formatProductPrice(getReleasedUSProduct(key)!));
    expect(html).toContain(getCourseSeoContent(key)!.question);
    expect(html).toContain("500 practice questions");
    // Without a state in the link, the pass is offered for the course's own state.
    expect(html.match(/data-buy="([^"]+)"/g)).toEqual([`data-buy="${key}|${state === "US" ? "" : state}|true"`]);
    expect(html).toContain('href="#exam-pass"');
    expect(html).toContain(`href="${course.regionPath}"`);
    expect(html).not.toMatch(/CA\$|licences|not an official exam blueprint|confirmed match/i);
  }
}, 30000);

it("keeps the visitor's state when a shared or multi-state course is opened from a state page", () => {
  expect(render("/courses/abc-water-treatment", "country=US&state=MD")).toContain('data-buy="abc-water-treatment|MD|true"');
  expect(render("/courses/wpi-class2-wastewater", "country=US&state=NV")).toContain('data-buy="wpi-class2-wastewater|NV|true"');
  expect(render("/courses/tx-water-b", "country=US&state=ZZ")).toContain('data-buy="tx-water-b|TX|true"');
});

it("still sells a shared course opened from a state that does not use it, without recording a match", () => {
  const html = render("/courses/wpi-class2-wastewater", "country=US&state=WA");
  expect(html).toContain('data-buy="wpi-class2-wastewater||true" data-from="WA"');
});

it("never opens a US checkout on the Canadian site", () => {
  const html = render("/courses/tx-water-b", "", "echeloninstitute.ca");
  expect(html).not.toContain("data-buy");
  expect(html).toMatch(/href="https:\/\/echelonpass\.com\/us\/courses\?[^"]*usProduct=tx-water-b#course-prices"[^>]*>Get this Exam Pass/);
});

it("offers the same button and layout on a Canadian course page", () => {
  const html = render("/courses/class1-water", "", "echeloninstitute.ca");
  expect(html).not.toContain("data-buy");
  expect(html).toMatch(/href="\/pricing\?product=class1-water&amp;province=ON"[^>]*>Get this Exam Pass/);
  expect(html).toContain("Need licences for a utility");
});
