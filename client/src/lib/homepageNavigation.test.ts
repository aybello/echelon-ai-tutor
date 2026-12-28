import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  user: null as { role: string } | null,
  isAuthenticated: false,
  email: null as string | null,
  search: "",
  openMenus: false,
}));

// Server-render open menus to inspect their contents without a browser or services.
vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    useState: <S,>(initial: S | (() => S)) => actual.useState(state.openMenus ? true as S : initial),
  };
});
vi.mock("@/lib/trpc", () => ({
  trpc: { dashboardAuth: { me: { useQuery: () => ({ data: { email: state.email } }) } } },
}));
vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({ user: state.user, isAuthenticated: state.isAuthenticated }),
}));
vi.mock("wouter", () => ({
  useSearch: () => state.search,
  Link: ({ children, ...props }: { children: React.ReactNode; href: string }) => createElement("a", props, children),
}));

import SiteNav, { COURSE_LINKS, NAV_LINKS, RESOURCE_LINKS } from "../components/SiteNav";

beforeEach(() => {
  vi.stubGlobal("React", React);
  state.user = null;
  state.isAuthenticated = false;
  state.email = null;
  state.search = "";
  state.openMenus = false;
});
afterEach(() => vi.unstubAllGlobals());

type NavProps = React.ComponentProps<typeof SiteNav>;
function render(currentPath = "/", props: Partial<NavProps> = {}) {
  return renderToStaticMarkup(createElement(SiteNav, { currentPath, ...props }));
}
function desktop(html: string) {
  return html.split('<div class="echelon-desktop-links">')[1].split('<div class="echelon-nav-actions">')[0];
}
function mobile(html: string) {
  const dialog = /<div\b[^>]*\bid="echelon-mobile-navigation"[^>]*>/.exec(html);
  expect(dialog, "mobile navigation dialog should be rendered").not.toBeNull();
  return html.slice(dialog!.index + dialog![0].length);
}
function labelsInOrder(html: string, labels: string[]) {
  let index = -1;
  for (const label of labels) {
    const next = html.indexOf(`>${label}`, index + 1);
    expect(next, `${label} should follow the previous navigation item`).toBeGreaterThan(index);
    index = next;
  }
}

const homeLabels = ["Courses", "Continuing education", "Teams", "US", "Resources"];


describe("shared Canadian navigation", () => {
  it.each(["/", "/?source=homepage"])("uses the approved desktop hierarchy on %s", (path) => {
    const links = desktop(render(path));
    labelsInOrder(links, homeLabels);
    expect(links).toContain('href="/continuing-education" class="echelon-nav-link">Continuing education</a>');
    for (const href of ["/partnerships", "/jobs", "/blog"]) expect(links).not.toContain(`href="${href}"`);
  });

  it("shares the Canadian hierarchy and keeps regional and employer-specific headers", () => {
    for (const path of ["/about", "/jobs", "/blog", "/continuing-education"]) {
      labelsInOrder(desktop(render(path)), homeLabels);
    }
    const us = desktop(render("/us"));
    labelsInOrder(us, ["Teams", "Jobs", "Blog", "US", "Resources"]);
    // The US homepage has its own course finder, so its menu has no Courses entry.
    expect(us).not.toContain(">Courses");
    expect(us).not.toContain('href="/us/courses');
    for (const href of ["/partnerships", "/jobs", "/blog"]) expect(us).not.toContain(`href="${href}"`);
    expect(us).toContain('href="https://echelonpass.com/"');
  });

  it.each(["/teams", "/partnerships", "/us/teams"])("protects employer navigation on %s on desktop and mobile", path => {
    state.openMenus = true;
    const html = render(path);
    const us = path === "/us/teams";
    const teamHref = us ? "/us/teams" : "/teams";
    labelsInOrder(desktop(html), us
      ? ["Team training", "Jobs", "Blog"]
      : ["Team training", "Partnerships", "Jobs", "Blog"]);
    for (const links of [desktop(html), mobile(html)]) {
      const teamLinks = Array.from(links.matchAll(/href="(\/(?:us\/)?teams)"/g), match => match[1]);
      expect(teamLinks).toEqual([teamHref]);
      expect(links).toContain(`href="${us ? "/us" : ""}/jobs"`);
      expect(links).toContain(`href="${us ? "/us" : ""}/blog"`);
      expect(links).toContain('href="https://echelonpass.com/us/teams"');
      if (us) expect(links).not.toMatch(/href="\/(?:partnerships|teams|jobs|blog)"/);
      else expect(links).toContain('href="/partnerships"');
    }
    expect(html).not.toMatch(/href="\/(?:pricing|us\/courses)|#course-prices|echelon-(?:mobile-)?pricing-link/);
    expect(html).not.toContain('aria-controls="echelon-courses-menu"');
    expect(mobile(html)).not.toContain("<span>Course options</span>");
    expect(html).toContain('href="/team" class="echelon-dashboard-link');
    expect(mobile(html)).toContain('href="/team"');
  });

  it("passes only validated state and stream context to US team and job links", () => {
    state.openMenus = true;
    state.search = "state=NY&stream=water-treatment&unrelated=ignored";
    const html = render("/us/states/texas");
    for (const links of [desktop(html), mobile(html)]) {
      for (const route of ["teams", "jobs", "resources", "blog"]) {
        expect(links).toContain(`href="/us/${route}?state=TX&amp;stream=water-treatment"`);
      }
      expect(links).not.toContain("unrelated=ignored");
    }
    state.search = "state=ZZ&stream=unknown";
    const invalid = desktop(render("/us"));
    expect(invalid).toContain('href="/us/teams"');
    expect(invalid).toContain('href="/us/jobs"');
  });

  it("uses My courses for an explicitly requested learning header", () => {
    const links = desktop(render("/", { variant: "learning" }));
    labelsInOrder(links, ["My courses", ...homeLabels.slice(1)]);
    expect(links).toContain('href="/continuing-education"');
  });

  it("keeps the same destinations throughout the Canadian site", () => {
    state.openMenus = true;
    const home = desktop(render());
    for (const item of [...COURSE_LINKS, ...RESOURCE_LINKS]) expect(home).toContain(`href="${item.href}"`);
    const homeResources = home.split('aria-label="Resource options">')[1];
    expect(homeResources).toContain('href="/blog" class="echelon-resource-link"');
    const otherResources = desktop(render("/about")).split('aria-label="Resource options">')[1];
    for (const href of ["/jobs", "/blog", "/partnerships"]) {
      expect(otherResources).toContain(`href="${href}"`);
      expect(homeResources).toContain(`href="${href}"`);
    }
  });

  it("keeps exported global links unchanged for existing pages and consumers", () => {
    expect(NAV_LINKS.map(({ label, href }) => [label, href])).toEqual([
      ["Courses", "/#courses"], ["Teams", "/teams"], ["Partnerships", "/partnerships"],
      ["Jobs", "/jobs"], ["Blog", "/blog"], ["US", "/us"],
    ]);
    expect(RESOURCE_LINKS.map(({ href }) => href)).toEqual([
      "/continuing-education", "/guides", "/equipment-lab", "/formulas", "/career", "/command", "/about",
    ]);
    expect(COURSE_LINKS.map(({ href }) => href)).toEqual(["/machinist-429a", "/#courses", "/wpi", "/electrician-309a"]);
  });

  it("keeps mobile Continuing education prominent and Blog in Resources", () => {
    state.openMenus = true;
    const menu = mobile(render());
    const primary = menu.split('<div class="echelon-mobile-links">')[1].split('<div class="echelon-mobile-resources">')[0];
    labelsInOrder(primary, homeLabels.slice(0, -1));
    expect(primary).toContain('href="/continuing-education"');
    for (const href of ["/partnerships", "/jobs", "/blog"]) expect(primary).not.toContain(`href="${href}"`);
    const resources = menu.split("<span>Resources</span>")[1].split('<div class="echelon-mobile-actions">')[0];
    for (const item of RESOURCE_LINKS.filter(item => item.href !== "/continuing-education")) expect(resources).toContain(`href="${item.href}"`);
    expect(resources).toContain('href="/blog"');
    for (const item of COURSE_LINKS) expect(menu).toContain(`href="${item.href}"`);
  });

  it("keeps mobile primary navigation consistent away from home", () => {
    state.openMenus = true;
    const primary = mobile(render("/about")).split('<div class="echelon-mobile-links">')[1].split('<div class="echelon-mobile-resources">')[0];
    labelsInOrder(primary, homeLabels.slice(0, -1));
    expect(primary).toContain('href="/continuing-education"');
  });
});

describe("homepage account presentation without identity changes", () => {
  it("offers signed-out users Sign in and real Pricing without a redundant Dashboard", () => {
    state.openMenus = true;
    const html = render();
    expect(html).toContain('href="/account?next=%2F"');
    expect(html).toContain('aria-label="Sign in"');
    expect(html).toContain('href="/pricing" class="echelon-pricing-link"');
    expect(html).not.toContain('href="/dashboard"');
    expect(html).not.toContain('href="/admin"');
  });

  it.each(["auth", "dashboardEmail", "override"])("preserves signed-in Dashboard and My account via %s", (identity) => {
    state.openMenus = true;
    state.isAuthenticated = identity === "auth";
    state.email = identity === "dashboardEmail" ? "learner@example.test" : null;
    const html = render("/", identity === "override" ? { authenticatedOverride: true } : {});
    expect(html).toContain('href="/dashboard"');
    expect(html).toContain('href="/account" class="echelon-account-link" aria-label="My account"');
    expect(mobile(html)).toContain("My account</a>");
    expect(html).not.toContain('aria-label="Sign in"');
    expect(html).not.toContain('href="/admin"');
  });

  it("retains the verified admin shortcut", () => {
    state.user = { role: "admin" };
    state.isAuthenticated = true;
    expect(render()).toContain('href="/admin" class="echelon-dashboard-link echelon-admin-link" aria-label="Admin dashboard"');
  });

  it("shows signed-out dashboard actions only in workspaces and preserves sign-in return destinations", () => {
    state.openMenus = true;
    state.search = "tab=overview";
    const html = render("/about");
    expect(html).not.toContain('href="/dashboard"');
    expect(render("/quiz")).toContain('href="/dashboard?course=oit');
    expect(html).toContain('href="/account?next=%2Fabout%3Ftab%3Doverview"');
  });

  it("leaves the caller's Get started action intact", () => {
    expect(render("/", { rightSlot: createElement("a", { href: "#find-course" }, "Get started") })).toContain('<a href="#find-course">Get started</a>');
  });
});
