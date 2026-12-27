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

it.each([
  ["tx-water-b", "TX", "water-treatment"],
  ["wpi-class1-wastewater", "VA", "wastewater-treatment"],
  ["ks-water-supply", "KS", "water-distribution"],
  ["il-water-supply", "IL", "water-distribution"],
  ["mn-water-supply", "MN", "water-distribution"],
])("keeps the public %s page's exact course and stream in marketing Pricing and footer links", (key, code, stream) => {
  vi.stubGlobal("window", { location: { host: "echelonpass.com" } });
  const path = `/courses/${key}`;
  const search = `country=US&state=${code}&stream=${stream}&usProduct=tx-wastewater-a&token=private`;
  const catalogue = `/us/courses?country=US&state=${code}&stream=${stream}&usProduct=${key}`;
  expect(usMarketingCatalogueHref(path, search, "echelonpass.com")).toBe(catalogue);
  const html = renderToStaticMarkup(createElement(SiteNav, { currentPath: `${path}?${search}` }));
  expect(html).toContain(`href="${catalogue.replaceAll("&", "&amp;")}#course-prices" class="echelon-pricing-link"`);
  expect(html).not.toContain("echelon-workspace-tabs");
  expect(html).not.toContain("token=private");
});

it("does not attach a mismatched state or stream to a public shared course", () => {
  expect(usMarketingCatalogueHref("/courses/wpi-class1-wastewater", "country=US&state=TX&stream=water-distribution", "echelonpass.com"))
    .toBe("/us/courses?country=US&stream=wastewater-treatment&usProduct=wpi-class1-wastewater");
});

it("preserves a New York grade on its own pass, including returns from the public page", () => {
  const scope = "state=NY&stream=water-treatment";
  const key = "ny-water-treatment";
  const selection = scope + "&usProduct=" + key;
  const input = selection + "&grade=iia&token=private";
  expect(usMarketingCatalogueHref("/us/courses", input)).toBe("/us/courses?" + selection + "&grade=IIA");
  expect(usMarketingCatalogueHref("/courses/" + key, "country=US&" + input, "echelonpass.com"))
    .toBe("/us/courses?country=US&" + selection + "&grade=IIA");
  for (const suffix of ["&country=CA", "&state=NY", "&province=ON", "&grade=IA", "&usProduct=ny-water-distribution"]) {
    expect(usMarketingCatalogueHref("/us/courses", input + suffix)).not.toContain("grade=");
    expect(usMarketingCatalogueHref("/courses/" + key, input + suffix, "echelonpass.com")).not.toContain("grade=");
  }
});

it("keeps one valid regional grade without cleaning a conflicting query into a new selection", () => {
  const query = "state=MA&stream=wastewater-collection&grade=III";
  expect(usMarketingCatalogueHref("/us/courses", query)).toBe("/us/courses?" + query);
  for (const suffix of ["&country=CA", "&province=ON", "&grade=IV", "&usProduct=x&usProduct=x", "&usProduct=us-ww-treatment"]) {
    expect(usMarketingCatalogueHref("/us/courses", query + suffix)).not.toContain("grade=");
  }
  expect(usMarketingCatalogueHref("/us/states/massachusetts", query + "&state=ME")).not.toContain("grade=");
});

it("keeps the mock hint in the same local guide and out of other state pages", () => {
  const details = "stream=wastewater-treatment&editionGrade=5A";
  const selection = "state=MD&" + details;
  expect(usMarketingCatalogueHref("/us/courses", selection)).toBe("/us/courses?" + selection);
  expect(usMarketingCatalogueHref("/us/states/maryland", details)).toBe("/us/courses?" + selection);
  for (const suffix of ["&state=MA", "&stream=wastewater-collection", "&country=CA", "&province=ON", "&grade=5A", "&editionGrade=5A"]) {
    expect(usMarketingCatalogueHref("/us/states/maryland", details + suffix)).not.toContain("editionGrade=");
  }
});
