import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
vi.mock("@/lib/trpc", () => ({ trpc: { dashboardAuth: { me: { useQuery: () => ({ data: null }) } } } }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ user: null, isAuthenticated: false }) }));
vi.mock("wouter", () => ({ useSearch: () => "", Link: ({ children, ...props }: { children: React.ReactNode; href: string }) => createElement("a", props, children) }));
import SiteNav, { usMarketingCatalogueHref } from "../components/SiteNav";
beforeEach(() => vi.stubGlobal("React", React));
afterEach(() => vi.unstubAllGlobals());
it("keeps state and stream in regional course links while rejecting unrelated query values", () => {
  expect(usMarketingCatalogueHref("/us", "state=PA&stream=water-distribution&next=https://evil.test")).toBe("/us/courses?state=PA&stream=water-distribution");
  expect(usMarketingCatalogueHref("/us/states/texas", "state=PA")).toBe("/us/courses?state=TX");
  expect(usMarketingCatalogueHref("/us/courses?state=FL", "")).toBe("/us/courses?state=FL");
  expect(usMarketingCatalogueHref("/us/courses", "state=invalid&stream=invalid")).toBe("/us/courses");
});
it.each(["/us/practice/pa-class-e-water-distribution", "/us/mock/example", "/us-unrelated", "/teams", "/partnerships", "/class1-water", "/"])("does not rewrite non-discovery route %s", path => {
  expect(usMarketingCatalogueHref(path, "state=TX")).toBeUndefined();
});
it("shows US course prices in the catalogue and leaves Canadian pricing intact", () => {
  expect(renderToStaticMarkup(createElement(SiteNav, { currentPath: "/us/states/texas", variant: "marketing" }))).toContain('href="/us/courses?state=TX#course-prices" class="echelon-pricing-link"');
  expect(renderToStaticMarkup(createElement(SiteNav, { currentPath: "/", variant: "marketing" }))).toContain('href="/pricing" class="echelon-pricing-link"');
});
it("carries only matching, unambiguous selections into the catalogue", () => {
  const ny = "/us/courses?state=NY&stream=wastewater-treatment";
  expect(usMarketingCatalogueHref("/us/states/new-york", "stream=wastewater-treatment&grade=2a&token=private")).toBe(ny + "&grade=2A");
  expect(usMarketingCatalogueHref(ny + "&grade=2A&grade=2", "")).toBe(ny);
  expect(usMarketingCatalogueHref(ny + "&grade=III&usProduct=tx-wastewater-d", "")).toBe(ny);
  const tx = "/us/courses?state=TX&stream=water-treatment&usProduct=us-texas-class-d-water";
  expect(usMarketingCatalogueHref(tx + "&grade=II&next=private", "")).toBe(tx);
});
it.each(["/teams", "/team/training", "/partnerships", "/course-pass/claim"])("never displays individual pricing on employer route %s", path => {
  const html = renderToStaticMarkup(createElement(SiteNav, { currentPath: path, variant: "marketing" }));
  expect(html).not.toContain('href="/pricing');
  expect(html).not.toContain('class="echelon-pricing-link');
});

it("keeps the selected Virginia treatment grade through the US homepage and lesson", () => {
  const scope = "state=VA&stream=wastewater-treatment";
  const product = "wpi-class1-wastewater";
  const course = "/us/courses?" + scope;
  const selected = course + "&usProduct=" + product;
  expect(usMarketingCatalogueHref("/us", scope + "&usProduct=" + product)).toBe(selected);
  expect(usMarketingCatalogueHref("/", scope + "&usProduct=" + product, "echelonpass.com")).toBe(selected);
  expect(usMarketingCatalogueHref("/us/courses", scope + "&lesson=" + product)).toBe(selected);
  for (const bad of ["tx-wastewater-a", "wpi-class1-water-coll", "wwsp", product + "&lesson=" + product,
    product + "&country=CA", product + "&province=ON", product + "&usProduct=" + product]) {
    expect(usMarketingCatalogueHref("/us/courses", scope + "&lesson=" + bad)).toBe(course);
  }
});
