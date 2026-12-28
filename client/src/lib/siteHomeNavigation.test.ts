import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  path: "/about", search: "", language: "en" as "en" | "fr", setLanguage: vi.fn(),
}));
vi.mock("@/lib/trpc", () => ({ trpc: { dashboardAuth: { me: { useQuery: () => ({ data: null }) } } } }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ user: null, isAuthenticated: false }) }));
vi.mock("@/lib/siteLanguage", () => ({
  useSiteLanguage: () => ({ language: state.language, setLanguage: state.setLanguage }),
  LanguageSwitch: () => null,
}));
vi.mock("wouter", () => ({
  useLocation: () => [state.path, vi.fn()],
  useSearch: () => state.search,
  Link: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => createElement("a", { ...props, "data-router-link": "true" }, children),
}));

import SiteNav from "../components/SiteNav";
import SiteFooter from "../components/SiteFooter";
import USPageLayout from "../components/USPageLayout";
import SiteHomeLink from "../components/SiteHomeLink";
import { siteHomeHref } from "./siteHome";

beforeEach(() => {
  vi.stubGlobal("React", React);
  state.path = "/about";
  state.search = "";
  state.language = "en";
  state.setLanguage.mockReset();
});
afterEach(() => vi.unstubAllGlobals());
function location(host: string, path: string, search = "") {
  state.path = path;
  state.search = search;
  vi.stubGlobal("window", { location: { host, pathname: path, search: search ? `?${search}` : "" } });
}
function brand(html: string, className: string) {
  const opening = html.match(new RegExp(`<a\\b[^>]*class="${className}"[^>]*>`))?.[0];
  expect(opening, `${className} must be a home anchor`).toBeDefined();
  expect(opening).not.toContain("data-router-link");
  return opening!;
}

describe("logo home navigation", () => {
  it.each([
    ["/courses/us-class1-water/interactive", "", "/us"],
    ["/courses/wpi-class1-water/interactive", "country=US&state=TX", "/us"],
    ["/courses/wpi-class1-water/interactive", "province=BC", "/"],
    ["/courses/oit/interactive", "country=US", "/"],
    ["/dashboard", "course=us-class1-water", "/us"],
    ["/quebec/pratique/qc-opa", "", "/"],
    ["/us/courses?state=TX&token=private#course-prices", "", "/us"],
  ])("resolves the homepage without forwarding course or private context from %s", (path, search, expected) => {
    expect(siteHomeHref(path, search, "echeloninstitute.ca")).toBe(expected);
  });

  it("remembers implicit French before a native document navigation without preventing it", () => {
    state.language = "fr";
    location("echeloninstitute.ca", "/quebec");
    const anchor = SiteHomeLink({ children: "Echelon Institute" });
    const event = { defaultPrevented: false, preventDefault: vi.fn() };
    anchor.props.onClick(event as unknown as React.MouseEvent<HTMLAnchorElement>);
    expect(anchor.type).toBe("a");
    expect(anchor.props.href).toBe("/");
    expect(state.setLanguage).toHaveBeenCalledWith("fr");
    expect(event.preventDefault).not.toHaveBeenCalled();
  });

  it("respects a caller that intentionally cancels navigation", () => {
    const onClick = vi.fn();
    const anchor = SiteHomeLink({ onClick });
    const event = { defaultPrevented: true };
    anchor.props.onClick(event as unknown as React.MouseEvent<HTMLAnchorElement>);
    expect(onClick).toHaveBeenCalledWith(event);
    expect(state.setLanguage).not.toHaveBeenCalled();
  });

  it.each([
    ["echeloninstitute.ca", "/about", "", "/"],
    ["echeloninstitute.ca", "/teams", "", "/"],
    ["echeloninstitute.ca", "/partnerships", "", "/"],
    ["echeloninstitute.ca", "/team", "", "/"],
    ["echeloninstitute.ca", "/course-pass/claim", "token=private", "/"],
    ["echeloninstitute.ca", "/continuing-education", "", "/"],
    ["echeloninstitute.ca", "/continuing-education/basic-hydraulics", "", "/"],
    ["echeloninstitute.ca", "/us", "", "/us"],
    ["echeloninstitute.ca", "/us/courses", "state=TX", "/us"],
    ["echeloninstitute.ca", "/us/teams", "", "/us"],
    ["echeloninstitute.ca", "/us-class1-water", "", "/us"],
    ["echeloninstitute.ca", "/wpi-class1-water", "country=US&state=TX", "/us"],
    ["echeloninstitute.ca", "/wpi-class1-water", "province=BC", "/"],
    ["echelonpass.com", "/us/courses", "state=TX", "/"],
    ["www.echelonpass.com", "/teams", "", "/"],
    ["echelonpass.com", "/about", "", "/"],
  ])("uses a native home link on %s%s", (host, path, search, expected) => {
    location(host, path, search);
    const html = renderToStaticMarkup(createElement(SiteNav, { currentPath: path }));
    expect(brand(html, "echelon-brand")).toContain(`href="${expected}"`);
    if (["/teams", "/partnerships", "/team", "/us/teams", "/course-pass/claim"].includes(path)) {
      expect(html).not.toMatch(/href="[^\"]*(?:\/pricing|#course-prices)/);
    }
  });

  it.each(["en", "fr"] as const)("makes the shared %s footer branding a native home link", language => {
    state.language = language;
    location("echeloninstitute.ca", language === "fr" ? "/quebec" : "/about");
    const html = renderToStaticMarkup(createElement(SiteFooter));
    expect(brand(html, "site-footer-brand")).toContain('href="/"');
    expect(html).toContain(language === "fr" ? 'aria-label="Accueil Echelon Institute"' : 'aria-label="Echelon Institute home"');
  });

  it.each(["/teams", "/municipal-solutions", "/partnerships", "/team/login"])("keeps Canadian employer footer %s away from individual offers", path => {
    for (const language of ["en", "fr"] as const) {
      state.language = language;
      location("echeloninstitute.ca", path);
      const html = renderToStaticMarkup(createElement(SiteFooter));
      expect(html).not.toMatch(/href="[^\"]*(?:\/pricing|#find-course|\/quebec|#course-prices)/);
      expect(html).toContain('href="/teams"');
      expect(html).toContain('href="/municipal-solutions"');
    }
  });

  it("honors explicit employer context without hiding ordinary learner discovery", () => {
    state.language = "fr";
    location("echeloninstitute.ca", "/about");
    expect(renderToStaticMarkup(createElement(SiteFooter, { currentPath: "/teams" }))).not.toContain('/quebec#qc-certificats');
    expect(renderToStaticMarkup(createElement(SiteFooter))).toContain('/quebec#qc-certificats');
  });

  it.each([
    ["echeloninstitute.ca", "/us/courses", "/us"],
    ["echeloninstitute.ca", "/us/teams", "/us"],
    ["echelonpass.com", "/us/teams", "/"],
  ])("keeps US footer logos on the regional home for %s%s", (host, path, expected) => {
    location(host, path);
    const html = renderToStaticMarkup(createElement(USPageLayout, { children: "Fixture" }));
    expect(brand(html, "site-footer-brand")).toContain(`href="${expected}"`);
    expect(brand(html, "echelon-brand")).toContain(`href="${expected}"`);
    if (path === "/us/teams") expect(html).not.toMatch(/href="[^\"]*(?:\/pricing|#course-prices|\/us\/courses)/);
  });
});
