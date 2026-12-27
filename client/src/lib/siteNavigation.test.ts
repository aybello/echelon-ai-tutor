import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const authState = vi.hoisted(() => ({
  user: null as { role: string } | null,
  isAuthenticated: false,
  email: null as string | null,
  search: "",
  useAuth: vi.fn(),
}));
vi.mock("@/lib/trpc", () => ({
  trpc: { dashboardAuth: { me: { useQuery: () => ({ data: { email: authState.email } }) } } },
}));
vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: (options?: unknown) => {
    authState.useAuth(options);
    return { user: authState.user, isAuthenticated: authState.isAuthenticated };
  },
}));
vi.mock("wouter", () => ({
  useSearch: () => authState.search,
  Link: ({ children, ...props }: { children: React.ReactNode; href: string }) =>
    createElement("a", props, children),
}));

import SiteNav, { COURSE_LINKS, NAV_LINKS, RESOURCE_LINKS } from "../components/SiteNav";

const PRIMARY_LABELS = [
  "Courses",
  "Continuing education",
  "Teams",
  "US",
  "Resources",
];

// The existing Vitest configuration uses the classic JSX transform.
beforeEach(() => {
  vi.stubGlobal("React", React);
  authState.user = null;
  authState.isAuthenticated = false;
  authState.email = null;
  authState.search = "";
  authState.useAuth.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

function renderNavigation(
  currentPath: string,
  variant: "marketing" | "learning" = "marketing"
): string {
  return renderToStaticMarkup(createElement(SiteNav, { currentPath, variant }));
}

function desktopLinks(
  currentPath: string,
  variant: "marketing" | "learning"
): string {
  const html = renderNavigation(currentPath, variant);
  return html
    .split('<div class="echelon-desktop-links">')[1]
    .split('<div class="echelon-nav-actions">')[0];
}

function expectLabelsInOrder(html: string, labels: string[]) {
  let previousIndex = -1;
  for (const label of labels) {
    const index = html.indexOf(`>${label}`, previousIndex + 1);
    expect(
      index,
      `Expected ${label} after the previous primary item`
    ).toBeGreaterThan(previousIndex);
    previousIndex = index;
  }
}

describe("primary navigation hierarchy", () => {
  it.each([
    ["treatment", "MA", "6C", "mock"], ["collection", "MA", "III", "notes"],
    ["treatment", "SD", "SP", "practice"], ["collection", "SD", "general", "mock"],
    ["treatment", "NY", "3A", "flashcards"], ["collection", "WY", "2", "games"],
  ])("keeps the signed %s edition %s %s on the header account and dashboard links", (stream, state, grade, tab) => {
    vi.stubGlobal("window", { location: { host: "echelonpass.com", hash: "" } });
    authState.email = "learner@example.test";
    const path = "/us/wastewater/" + stream;
    const search = `state=${state}&tab=${tab}&grade=${grade}`;
    authState.search = search + "&token=ignored&next=ignored";
    const html = renderNavigation(path);
    expect(html).toContain('href="/account?next=' + encodeURIComponent(path + "?" + search) + '"');
    expect(html).toContain('href="/dashboard?course=us-ww-' + stream + "&amp;" + search.replaceAll("&", "&amp;") + '"');
    expect(html).not.toContain("ignored");
  });

  it("keeps unsupported wastewater grades out of the header and requires one U.S. edition", () => {
    authState.isAuthenticated = true;
    vi.stubGlobal("window", { location: { host: "echelonpass.com", hash: "" } });
    const path = "/us/wastewater/collection";
    authState.search = "state=SD&tab=mock&grade=SP";
    expect(renderNavigation(path)).toContain('href="/account?next=' + encodeURIComponent(path + "?state=SD&tab=mock") + '"');
    expect(renderNavigation(path)).not.toContain("grade=SP");
    for (const search of ["", "state=SD&state=MA", "state=ZZ", "state=MA&country=CA", "state=MA&province=ON"]) {
      authState.search = search;
      expect(renderNavigation(path)).toContain('href="/account"');
    }
    vi.stubGlobal("window", { location: { host: "echeloninstitute.ca", hash: "" } });
    authState.search = "state=MA&tab=mock&grade=III";
    expect(renderNavigation(path)).toContain('href="/account"');
  });

  it.each([
    ["AZ", "us-class1-water-dist"], ["AZ", "wpi-class2-water"],
    ["AZ", "wpi-class4-wastewater"], ["AZ", "wpi-class3-water-coll"],
    ["SD", "us-class1-water"], ["SD", "us-class1-water-dist"],
    ["SC", "wpi-class4-water"], ["SC", "wpi-class4-water-dist"], ["SC", "wpi-class4-wastewater"],
  ])("keeps the %s format across the account, dashboard and mock tabs for %s", (code, key) => {
    vi.stubGlobal("window", { location: { host: "echelonpass.com", hash: "" } });
    authState.isAuthenticated = true;
    authState.user = { role: "user" };
    authState.search = `country=US&state=${code}&token=ignored`;
    const html = renderNavigation(`/${key}`, "learning");
    const context = `country=US&amp;state=${code}`;
    expect(html).toContain(`href="/account?${context}"`);
    expect(desktopLinks(`/${key}`, "learning")).toContain(`href="/account?${context}"`);
    expect(html).toContain(`href="/${key}-mock?${context}"`);
    expect(html).toContain(`href="/dashboard?course=${key}&amp;${context}"`);
  });

  it("carries only an active Missouri match from My courses on the US site", () => {
    vi.useFakeTimers();
    try {
      vi.stubGlobal("window", { location: { host: "echelonpass.com", hash: "" } });
      authState.email = "learner@example.test";
      authState.search = "country=US&state=MO&token=ignored";
      const courses = () => desktopLinks("/wpi-class2-water-dist-flashcards", "learning");
      vi.setSystemTime(new Date("2027-01-01T05:59:59Z"));
      expect(courses()).toContain('href="/account"');
      vi.setSystemTime(new Date("2027-01-01T06:00:00Z"));
      expect(courses()).toContain('href="/account?country=US&amp;state=MO"');
      expect(desktopLinks("/us-class1-water-dist", "learning")).toContain('href="/account"');
      vi.stubGlobal("window", { location: { host: "echeloninstitute.ca", hash: "" } });
      expect(courses()).toContain('href="/account"');
    } finally {
      vi.useRealTimers();
    }
  });

  it("returns signed-in learners to their regional wastewater passes with only the validated state context", () => {
    vi.stubGlobal("window", { location: { host: "echelonpass.com", hash: "" } });
    authState.isAuthenticated = true;
    authState.user = { role: "user" };
    authState.search = "country=US&state=NV&token=ignored";
    expect(renderNavigation("/wpi-class2-wastewater-mock", "learning")).toContain('href="/account?country=US&amp;state=NV"');
    expect(renderNavigation("/wpi-class1-wastewater-mock", "learning")).toContain('href="/account"');
  });

  it("uses the approved mobile priority order without duplicating regional course links", () => {
    expect(NAV_LINKS).toEqual([
      { label: "Courses", href: "/#courses" },
      { label: "Teams", href: "/teams" },
      { label: "Partnerships", href: "/partnerships" },
      { label: "Jobs", href: "/jobs" },
      { label: "Blog", href: "/blog" },
      { label: "US", href: "/us" },
    ]);
  });

  it("keeps all grouped course destinations available to mobile navigation", () => {
    expect(COURSE_LINKS).toEqual([
      { label: "429A Machinist · Free", href: "/machinist-429a", description: "115 practice questions and a separate 135-question mock" },
      { label: "Ontario courses", href: "/#courses", description: "Operator certification preparation" },
      { label: "Western Canada", href: "/wpi", description: "WPI and provincial preparation" },
      { label: "309A Electrician", href: "/electrician-309a", description: "Ontario Certificate of Qualification preparation" },
    ]);
  });

  it("does not duplicate Partnerships inside Resources", () => {
    expect(RESOURCE_LINKS.some((link) => link.href === "/partnerships")).toBe(false);
  });

  it("keeps the approved public primary order before the account actions", () => {
    expectLabelsInOrder(desktopLinks("/about", "marketing"), PRIMARY_LABELS);
  });

  it("keeps the same public destinations available alongside My courses in learning mode", () => {
    const links = desktopLinks("/class1-water", "learning");
    expect(links).toContain("My courses");
    expectLabelsInOrder(links, ["My courses", ...PRIMARY_LABELS.slice(1)]);
  });

  it("keeps secondary links out of the main row and retains the direct employer route", () => {
    const links = desktopLinks("/about", "marketing");
    for (const href of ["/partnerships", "/blog", "/jobs"]) expect(links).not.toContain(`href="${href}"`);
    expect(links).toContain('href="/teams"');
    expect(desktopLinks("/teams", "marketing")).toContain('href="/partnerships"');
  });
});

describe("Pricing funnel protection", () => {
  it("shows individual Pricing as a right-side conversion action for learner routes", () => {
    const html = renderNavigation("/");
    expect(html).toContain(
      '<a href="/pricing" class="echelon-pricing-link">Pricing</a>'
    );
  });

  it("marks learner Pricing as current only on its own route", () => {
    expect(renderNavigation("/pricing")).toContain(
      '<a href="/pricing" class="echelon-pricing-link is-active" aria-current="page">Pricing</a>'
    );
    expect(renderNavigation("/pricing-other")).not.toContain(
      'href="/pricing" class="echelon-pricing-link is-active"'
    );
  });

  it("does not advertise or link individual Pricing on employer routes", () => {
    for (const route of ["/teams", "/teams/renewal", "/teams?tab=annual", "/team", "/team/training-hours", "/team?tab=reporting"]) {
      expect(renderNavigation(route)).not.toContain('href="/pricing"');
    }
    expect(renderNavigation("/teams-unrelated")).toContain('href="/pricing"');
  });
});

describe("admin navigation visibility", () => {
  it("shows a direct, labelled admin shortcut for a verified admin", () => {
    authState.user = { role: "admin" };
    authState.isAuthenticated = true;
    const html = renderNavigation("/");
    expect(html).toContain('href="/admin" class="echelon-dashboard-link echelon-admin-link" aria-label="Admin dashboard"');
    expect(html).toContain("<span>Admin</span>");
    expect(renderNavigation("/admin")).toContain('aria-label="Admin dashboard" aria-current="page"');
  });
  it("does not grant the shortcut to learners, anonymous users or email-only sessions", () => {
    for (const user of [null, { role: "user" }]) {
      authState.user = user;
      authState.email = "learner@example.com";
      expect(renderNavigation("/")).not.toContain('href="/admin"');
      expect(renderNavigation("/")).toContain("<span>Dashboard</span>");
    }
  });
  it("resolves the role on a fresh page instead of relying on a prior learner-page cache", () => {
    renderNavigation("/");
    expect(authState.useAuth).toHaveBeenCalledWith(undefined);
  });
  it("keeps an admin on the employer funnel without linking individual pricing", () => {
    authState.user = { role: "admin" };
    authState.isAuthenticated = true;
    const html = renderNavigation("/teams");
    expect(html).toContain('href="/admin"');
    expect(html).not.toContain('href="/pricing"');
  });
});

describe("primary navigation active state", () => {
  for (const { label, href } of [
    { label: "Partnerships", href: "/partnerships" },
    { label: "Continuing education", href: "/continuing-education" },
  ]) {
    it(`marks ${label} as current only on its own route family`, () => {
      for (const route of [href, `${href}/sample`, `${href}?page=2`]) {
        expect(desktopLinks(route, "marketing")).toContain(
          `<a href="${href}" class="echelon-nav-link is-active" aria-current="page">${label}</a>`
        );
      }
      for (const route of ["/", `${href}-unrelated`]) {
        expect(desktopLinks(route, "marketing")).not.toContain(
          `href="${href}" class="echelon-nav-link is-active"`
        );
      }
    });
  }

  it.each(["/jobs", "/blog"])("highlights Resources for %s and its children", route => {
    for (const path of [route, route + "/article"]) {
      expect(desktopLinks(path, "marketing")).toMatch(/echelon-resources"><button[^>]*is-active[^>]*>Resources/);
    }
    expect(desktopLinks(route + "-unrelated", "marketing")).not.toMatch(/echelon-resources"><button[^>]*is-active/);
  });

  it.each(["/teams", "/teams/sample", "/teams?page=2", "/us/teams"])("uses employer navigation rather than a learner Teams tab on %s", route => {
    const html = renderNavigation(route);
    expect(desktopLinks(route, "marketing")).toContain(`href="${route.startsWith("/us/") ? "/us/teams" : "/teams"}" class="echelon-nav-link">Team training</a>`);
    expect(html).toContain('href="/team"');
    expect(html).not.toContain('class="echelon-pricing-link');
    expect(html).not.toContain('class="echelon-nav-link is-active" aria-current="page">Teams');
  });

  it.each(["/", "/about", "/us", "/us/states"])("uses US as a clean cross-domain country switch on %s, not a local active tab", route => {
    const links = desktopLinks(route, "marketing");
    expect(links).toContain('href="https://echelonpass.com/" referrerPolicy="no-referrer" class="echelon-nav-link">US</a>');
    expect(links).not.toContain('href="/us"');
    expect(links).not.toMatch(/aria-current="page">US<\/a>/);
  });
});
