import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getAllCourses, resolveCourseKey } from "@shared/courseRegistry";
import * as courseRegistry from "@shared/courseRegistry";
import { statePracticeBank } from "@shared/pennsylvaniaBanks";
import { courseProvinceHref } from "@shared/funnelNavigation";
import { nyGradePaths, nyPracticeHref } from "@shared/nyGradePractice";
import { nyStudyPageHref } from "@shared/nyStudyPages";
import { waterPracticeRoutes, waterPracticeHref } from "@shared/usWaterPractice";
import { usPracticeNavigation } from "./usPracticeNavigation";
import { US_STATE_CONFIGS, usCatalogueCourses, usCourseHref } from "@shared/usExamRouting";
import { getActiveWorkspaceTab, getCourseForPath, getCourseWorkspaceTabs, getFormulaStudyLinks } from "./courseNavigation";

const state = vi.hoisted(() => ({ search: "", menuOpen: false, signedIn: false, courseKey: "" }));
vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    useState: (initial: unknown) => actual.useState(state.menuOpen && initial === false ? true : initial),
  };
});
vi.mock("@/lib/trpc", () => ({
  trpc: { dashboardAuth: { me: { useQuery: () => ({ data: null }) } } },
}));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ isAuthenticated: state.signedIn }) }));
vi.mock("@/hooks/usePageMeta", () => ({ usePageMeta: vi.fn() }));
vi.mock("wouter", () => ({
  useSearch: () => state.search,
  useParams: () => ({ courseKey: state.courseKey }),
  Link: ({ children, ...props }: { children: React.ReactNode; href: string }) => createElement("a", props, children),
}));

import SiteNav from "../components/SiteNav";
import { CourseTabs } from "../components/MachinistCoursePresentation";
import { courseSuiteRegistry, courseSuiteTabs } from "@shared/courseSuite";
import FormulasUsClass1 from "../pages/FormulasUsClass1";
import FormulasUsTexasClassD from "../pages/FormulasUsTexasClassD";
import UsFormulaSheet from "../pages/UsFormulaSheet";
import FormulasWpiClass1 from "../pages/FormulasWpiClass1";
import FormulasWpiClass1Ww from "../pages/FormulasWpiClass1Ww";
import FormulasWpiClass2 from "../pages/FormulasWpiClass2";
import FormulasWpiClass2Ww from "../pages/FormulasWpiClass2Ww";
import FormulasWpiClass3 from "../pages/FormulasWpiClass3";
import FormulasWpiClass3Ww from "../pages/FormulasWpiClass3Ww";
import FormulasWpiClass4 from "../pages/FormulasWpiClass4";
import FormulasWpiClass4Ww from "../pages/FormulasWpiClass4Ww";

beforeEach(() => {
  state.search = "";
  state.courseKey = "";
  state.menuOpen = false;
  state.signedIn = false;
  vi.stubGlobal("React", React);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
const renderNav = (currentPath: string) => renderToStaticMarkup(createElement(SiteNav, { currentPath }));

const sharedCourses = getAllCourses().filter(course => course.isActive && course.formulaPath &&
  getAllCourses().some(other => other.isActive && other.courseKey !== course.courseKey && other.formulaPath === course.formulaPath));

describe("New York study grades", () => {
  it.each(nyGradePaths)("retains the $id study grade on its pass card without changing mock format", selection => {
    const wastewater = selection.stream.startsWith("wastewater-");
    const key = wastewater ? selection.stream.replace("wastewater-", "us-ww-") : "ny-" + selection.stream;
    const course = resolveCourseKey(key)!;
    const context = wastewater ? "state=NY" : "country=US&state=NY";
    state.signedIn = true;
    state.search = context + "&grade=" + selection.grade.toLowerCase() + "&token=ignored";
    const nav = renderNav(course.quizPath).replaceAll("&amp;", "&");
    expect(nav).toContain('href="/us/courses?' + context + "&stream=" + selection.stream
      + "&usProduct=" + key + "&grade=" + selection.grade + '#course-prices"');
    expect(nav).not.toContain("ignored");
    if (!wastewater) {
      for (const panel of ["", "panel=notes&", "panel=tutor&"]) {
        expect(nav).toContain('href="' + course.quizPath + "?" + panel + context + "&grade=" + selection.grade + '"');
      }
      // Both drinking water mocks are general practice. A grade would block the exam.
      expect(nav).toContain('href="' + course.mockExamPath + "?" + context + '"');
    }
  });

  it("drops ambiguous or unrelated New York grades from the study links", () => {
    for (const suffix of ["&grade=C", "&stream=water-distribution", "&usProduct=ny-water-distribution",
      "&country=CA", "&state=NY", "&province=ON", "&lesson=abc-water-treatment", "&product=other", "&course=other"]) {
      state.search = "country=US&state=NY&grade=C" + suffix;
      const nav = renderNav("/us/practice/ny-water-treatment").replaceAll("&amp;", "&");
      const links = [...nav.matchAll(/href="([^"]+)"/g)].map(m => m[1]);
      expect(links.filter(link => /^\/us\/(courses|practice)/.test(link) && link.includes("grade=")), suffix).toEqual([]);
    }
  });
});

describe("shared course toolbar", () => {
  const tools = ["practice", "mock", "flashcards"];
  function checkToolbar(html: string, active: string, context: string) {
    const mobile = html.slice(html.indexOf('class="echelon-course-tabs-mobile"'));
    expect(html.match(/class="echelon-course-bar(?: |")/g), context).toHaveLength(1);
    for (const markup of [html.slice(0, html.length - mobile.length), mobile]) {
      expect([...markup.matchAll(/data-tool="([^"]+)"/g)].slice(0, 3).map(item => item[1]), context).toEqual(tools);
      expect([...markup.matchAll(/aria-current="page" data-tool="([^"]+)"/g)].map(item => item[1]), context).toEqual([active]);
    }
  }

  it("keeps every active routed exam on the same desktop and phone study controls", () => {
    for (const course of getAllCourses().filter(c => c.isActive && !courseRegistry.wastewaterStreamForProduct(c.courseKey))) {
      const tabs = getCourseWorkspaceTabs(course).filter(tab => tools.includes(tab.kind));
      expect(tabs.map(t => t.kind), course.courseKey).toEqual(tools);
      for (const tab of tabs) {
        const { pathname, search } = new URL(tab.href, "https://echelon.invalid");
        state.search = search.slice(1);
        expect(getCourseForPath(pathname, search)?.courseKey, tab.href).toBe(course.courseKey);
        checkToolbar(renderNav(pathname), tab.kind, tab.href);
      }
    }
  });

  it("keeps signed wastewater editions and 429A on those same controls", () => {
    for (const course of courseSuiteRegistry.definitions) {
      for (const page of ["practice", "mock", "flashcards"] as const) {
        const html = renderToStaticMarkup(createElement(CourseTabs, {
          tabs: courseSuiteTabs(course.locale), page, onChange: () => {},
          identity: { region: course.access.label, name: course.displayName, mark: null },
        }));
        checkToolbar(html, page, course.key);
      }
    }
  });
});

describe("game access from the study workspace", () => {
  it("resolves every available Games tab back to its exact course and marks it current", () => {
    for (const course of getAllCourses().filter(item => item.isActive)) {
      const games = getCourseWorkspaceTabs(course).filter(tab => tab.kind === "games");
      if (course.examFamily === "qc-state" || course.courseKey === "electrician-309a") {
        expect(games, course.courseKey).toHaveLength(0);
        continue;
      }
      expect(games, course.courseKey).toHaveLength(1);
      const url = new URL(games[0].href, "https://echelon.invalid");
      url.searchParams.append("course", "unrelated");
      const path = url.pathname + url.search;
      expect(getCourseForPath(path)?.courseKey, path).toBe(course.courseKey);
      expect(getActiveWorkspaceTab(path, course)).toBe("games");
    }
  });

  it.each(["us-ww-treatment", "us-ww-collection"])("keeps the selected New York workspace tab for %s", key => {
    const course = resolveCourseKey(key)!;
    for (const tab of getCourseWorkspaceTabs(course)) {
      const url = new URL(tab.href, "https://echelon.invalid");
      url.searchParams.set("state", "NY");
      expect(getActiveWorkspaceTab(url.pathname, course, url.search), tab.href).toBe(tab.kind);
      expect(getActiveWorkspaceTab(url.pathname + url.search + "#details", course), tab.href).toBe(tab.kind);
    }
    expect(getActiveWorkspaceTab(course.quizPath, course, "?tab=games&tab=mock")).toBe("practice");
    state.search = "state=NY&tab=games";
    const nav = renderNav(course.quizPath);
    expect(nav).toContain('href="' + course.quizPath + '?tab=games&amp;state=NY" class="echelon-course-tab is-active" aria-current="page"');
  });

  it("links Limited Surface Water from desktop and mobile to its own practice games", () => {
    state.menuOpen = true;
    state.search = "province=ON";
    const nav = renderNav("/limited-surface-water");
    expect(nav.match(/href="\/limited-surface-water-games\?province=ON"/g)).toHaveLength(2);
    expect(nav).not.toContain("/courses/limited-surface-water/interactive");
  });

  it.each(["/us/games/oit", "/courses/tx-wastewater-d/interactive", "/courses/electrician-309a/interactive",
    "/us/games/tx-wastewater-d/extra", "/courses/limited-surface-water/interactive"])(
    "does not advertise a different game system for %s", path => expect(getCourseForPath(path)).toBeUndefined(),
  );
});

describe("independent US bank tools", () => {
  it("renders canonical formulas and classic drills on desktop and opened mobile menus", () => {
    state.menuOpen = true;
    for (const key of ["de-water-treatment", "abc-wastewater-collection", "ca-water-treatment-t1", "ca-water-distribution-d1", "ca-wastewater-collection-csm1"]) {
      const course = resolveCourseKey(key)!;
      expect(course.isActive).toBe(true);
      const html = renderNav(course.quizPath);
      expect(html).toContain(`href="/us/games/${key}`);
      expect(html).toContain(`href="/us/formula/${key}?course=${key}`);
      expect(html).not.toContain(`href="/courses/${key}/interactive`);
    }
  });

  it("suppresses games for an inactive clone through both resolver boundaries without retiring the real entry", () => {
    const original = resolveCourseKey("de-water-treatment")!;
    const inactive = { ...original, aliases: [...original.aliases], isActive: false };
    const realGet = courseRegistry.getCourseByKey;
    const realResolve = courseRegistry.resolveCourseKey;
    vi.spyOn(courseRegistry, "getCourseByKey").mockImplementation(key => key === inactive.courseKey ? inactive : realGet(key));
    vi.spyOn(courseRegistry, "resolveCourseKey").mockImplementation(key => key === inactive.courseKey ? inactive : realResolve(key));
    expect(getCourseWorkspaceTabs(inactive).some(tab => tab.kind === "games")).toBe(false);
    expect(getAllCourses().find(course => course.courseKey === original.courseKey)).toBe(original);
    expect(original.isActive).toBe(true);
  });

  it("round-trips new California formulas without Canadian, unknown, or alias query overrides", () => {
    for (const key of ["ca-water-treatment-t1", "ca-water-distribution-d1", "ca-wastewater-collection-csm1"]) {
      const course = resolveCourseKey(key)!;
      const tabs = getCourseWorkspaceTabs(course);
      expect(tabs.find(tab => tab.kind === "games")?.href).toBe(`/us/games/${key}`);
      const formula = tabs.find(tab => tab.kind === "formulas")!;
      expect(formula.href).toBe(`/us/formula/${key}?course=${key}`);
      expect(getCourseForPath(formula.href)?.courseKey).toBe(key);
      for (const queryKey of ["future-product", "class1-water", "class1-wastewater", "wpi-class1-wastewater-coll"]) {
        expect(getCourseForPath(course.quizPath, `course=${queryKey}`)?.courseKey).toBe(key);
        expect(getCourseForPath(`/us/formula/${queryKey}`, `course=${key}`)).toBeUndefined();
      }
    }
  });
});

describe("validated shared formula context", () => {
  it("round-trips every shared formula course without a first-match fallback", () => {
    expect(sharedCourses).toHaveLength(18);
    for (const course of sharedCourses) {
      const tab = getCourseWorkspaceTabs(course).find(item => item.kind === "formulas")!;
      expect(new URL(tab.href, "https://echelon.invalid").searchParams.get("course")).toBe(course.courseKey);
      expect(getCourseForPath(tab.href)?.courseKey).toBe(course.courseKey);
      expect(getCourseForPath(course.formulaPath!)).toBeUndefined();
      expect(getCourseForPath(course.formulaPath!, "course=unknown")).toBeUndefined();
      expect(getCourseForPath(course.formulaPath!, "course=class1-water")).toBeUndefined();
      expect(getCourseForPath(course.formulaPath!, `course=${course.courseKey}&course=unknown`)).toBeUndefined();
    }
  });

  it("canonicalizes a registered collection alias only on its own formula sheet", () => {
    expect(getCourseForPath("/formulas-wpi-class1-ww/", "course=wpi-class1-wastewater-coll")?.courseKey).toBe("wpi-class1-water-coll");
    expect(getCourseForPath("/formulas-wpi-class1", "course=wpi-class1-water-coll")).toBeUndefined();
    expect(getCourseForPath("/formulas-us-class1", "course=wpi-class1-water-dist")).toBeUndefined();
  });

  it("never changes practice/mock/flashcards or unrelated pages from query context", () => {
    const distribution = resolveCourseKey("wpi-class1-water-dist")!;
    const treatment = resolveCourseKey("wpi-class1-water")!;
    for (const path of [treatment.quizPath, treatment.mockExamPath, treatment.flashcardPath!]) {
      expect(getCourseForPath(path, `course=${distribution.courseKey}`)?.courseKey).toBe(treatment.courseKey);
    }
    expect(getCourseForPath("/about", "course=wpi-class1-water-dist")).toBeUndefined();
    expect(getCourseForPath("/formulas", "course=wpi-class1-water-dist")).toBeUndefined();
    expect(getCourseForPath("/formulas-water1", "course=wpi-class1-water-dist")?.courseKey).toBe("class1-water");
  });

  it("retains canonical course identity through existing province and US link helpers", () => {
    const course = resolveCourseKey("wpi-class1-water-dist")!;
    const formulaHref = getCourseWorkspaceTabs(course).find(tab => tab.kind === "formulas")!.href;
    const canadian = courseProvinceHref(formulaHref, course.courseKey, "AB", "province=AB");
    expect(canadian).toBe("/formulas-wpi-class1?course=wpi-class1-water-dist&province=AB");
    const us = courseProvinceHref(formulaHref, course.courseKey, undefined, "country=US&state=CA");
    expect(us).toBe("/formulas-wpi-class1?course=wpi-class1-water-dist&country=US&state=CA");
    expect(getCourseForPath(us)?.courseKey).toBe(course.courseKey);
    expect(getFormulaStudyLinks("/formulas-wpi-class1", new URL(us, "https://echelon.invalid").search).practiceHref)
      .toBe("/wpi-class1-water-dist?country=US&state=CA");
  });

  it("renders course-specific desktop and mobile tools for distribution and collection", () => {
    for (const key of ["wpi-class1-water-dist", "wpi-class1-water-coll", "us-class1-water-dist"]) {
      const course = resolveCourseKey(key)!;
      state.search = `course=${key}`;
      state.menuOpen = true;
      const html = renderNav(course.formulaPath!);
      expect(html).toContain(`${course.displayName} study tools`);
      expect(html).toContain(`${course.displayName} mobile study tools`);
      expect(html).toContain(`href="${course.quizPath}?`);
      expect(html).toContain(`href="/courses/${key}/interactive`);
      expect(html).toContain(`href="/dashboard?course=${key}`);
      expect(html).not.toContain("Shared formula resource");
    }
  });

  it("renders an honest shared resource without unrelated course tools when context is absent or invalid", () => {
    for (const search of ["", "course=unknown", "course=class1-water", "course=wpi-class1-water-coll"]) {
      state.search = search;
      const html = renderNav("/formulas-wpi-class1");
      expect(html).toContain("Shared formula resource");
      expect(html).not.toContain('aria-label="WPI Class I Water Treatment study tools"');
      expect(html).not.toContain("echelon-course-tab ");
      expect(html).not.toContain('href="/wpi-class1-water?');
    }
  });

  it("does not resolve a query course on a nonmatching rendered page", () => {
    state.search = "course=wpi-class1-water-dist";
    expect(renderNav("/class1-water")).toContain("Class 1 Water Treatment study tools");
    expect(renderNav("/about")).not.toContain("echelon-course-bar");
    state.search = "course=wpi-class1-water-coll";
    expect(renderNav("/dashboard")).toContain("WPI Class I Wastewater Collection study tools");
  });
});

describe("shared formula pages' own course-return buttons", () => {
  it("round-trips every listed US state and course through its formula sheet", () => {
    for (const region of Object.values(US_STATE_CONFIGS)) {
      for (const course of usCatalogueCourses(region)) {
        if (!course.formulaPath) continue;
        const url = new URL(usCourseHref(course, "formula", region.code)!, "https://echelon.invalid");
        const links = getFormulaStudyLinks(url.pathname, url.search);
        expect(links.course?.courseKey, url.href).toBe(course.courseKey);
        expect(links.practiceHref).toBe(usCourseHref(course, "practice", region.code));
        expect(links.mockHref).toBe(usCourseHref(course, "mock", region.code));
      }
    }
  });

  it.each([
    [FormulasWpiClass2, "wpi-class2-water-dist", "AK"],
    [FormulasWpiClass1Ww, "wpi-class1-water-coll", "AK"],
    [FormulasUsClass1, "us-class1-water-dist", "AK"],
    [FormulasUsClass1, "us-class1-water", "AK"],
    [FormulasUsTexasClassD, "us-texas-class-d-water", "TX"],
    [UsFormulaSheet, "tx-wastewater-d", "TX"],
  ] as const)("keeps US practice and mock buttons on the selected course and state %#", (Component, key, code) => {
    const course = resolveCourseKey(key)!;
    state.search = usCourseHref(course, "formula", code)!.split("?")[1];
    state.courseKey = key;
    const body = renderToStaticMarkup(createElement(Component)).split("</header>")[1];
    expect(body).toContain(`href="${course.quizPath}?country=US&amp;state=${code}"`);
    expect(body).toContain(`href="${course.mockExamPath}?country=US&amp;state=${code}"`);
  });

  it.each([FormulasWpiClass1Ww, FormulasWpiClass2Ww, FormulasWpiClass3Ww, FormulasWpiClass4Ww].map(
    (Component, index) => [Component, index + 1] as const,
  ))("shows stream-specific US wastewater formulas and a reversible metric option for class %#", (Component, n) => {
    for (const code of ["AZ", "AK"] as const) {
      for (const suffix of ["water-coll", "wastewater"]) {
        const course = resolveCourseKey(`wpi-class${n}-${suffix}`)!;
        state.search = usCourseHref(course, "formula", code)!.split("?")[1];
        const sheet = () => renderToStaticMarkup(createElement(Component)).split("</header>")[1];
        const html = sheet();
        expect(html).toContain("US customary units");
        expect(html).toContain("lesson=" + course.courseKey);
        expect(html.includes("Wet-Well Pump-Down Time")).toBe(suffix === "water-coll");
        expect(html.includes("Sludge Volume Index")).toBe(suffix === "wastewater");
        expect(html).toContain("units=metric");
        state.search += "&units=metric";
        const metric = sheet();
        expect(metric).toContain("Return to US customary formulas");
        expect(metric).toContain(`href="${course.quizPath}?country=US&amp;state=${code}"`);
        state.search = `course=${course.courseKey}&province=AB`;
        expect(sheet()).not.toContain("Return to US customary formulas");
      }
    }
  });

  it("keeps generic US formula sheets unassigned when course context is missing or invalid", () => {
    state.search = "country=US&state=AK&course=class1-water";
    const body = renderToStaticMarkup(createElement(FormulasUsClass1)).split("</header>")[1];
    expect(body).toContain("Treatment Practice");
    expect(body).toContain("Distribution Practice");
    expect(body).toContain('href="/us-class1-water?country=US&amp;state=AK"');
    expect(body).toContain('href="/us-class1-water-dist?country=US&amp;state=AK"');
    expect(body).not.toContain('href="/class1-water');
    expect(getFormulaStudyLinks("/formulas-wpi-class2", state.search).practiceHref).toBe("/us/courses?state=AK");
  });

  it("never carries a conflicting state, course or province into a state bank", () => {
    const path = "/us/formula/tx-wastewater-d";
    const study = getFormulaStudyLinks(path, "country=US&state=CA&course=ca-wastewater-treatment");
    expect(study.practiceHref).toBe("/us/practice/tx-wastewater-d?country=US");
    expect(study.mockHref).toBe("/us/mock/tx-wastewater-d?country=US");
    expect(getFormulaStudyLinks(path, "country=US&state=TX&province=NS").practiceHref).toBe("/pricing?province=NS");
  });

  it.each([
    [FormulasWpiClass1, "wpi-class1-water-dist"],
    [FormulasWpiClass1Ww, "wpi-class1-water-coll"],
    [FormulasWpiClass2, "wpi-class2-water-dist"],
    [FormulasWpiClass2Ww, "wpi-class2-water-coll"],
    [FormulasWpiClass3, "wpi-class3-water-dist"],
    [FormulasWpiClass3Ww, "wpi-class3-water-coll"],
    [FormulasWpiClass4, "wpi-class4-water-dist"],
    [FormulasWpiClass4Ww, "wpi-class4-water-coll"],
  ] as const)("keeps formula page %# return buttons on its originating course", (Component, key) => {
    const course = resolveCourseKey(key)!;
    state.search = `course=${key}&province=AB`;
    const html = renderToStaticMarkup(createElement(Component));
    // Includes the in-page buttons, not just SiteNav's workspace links.
    const body = html.split("</header>")[1];
    expect(body).toContain(`href="${course.quizPath}?province=AB"`);
    expect(body).toContain(`href="${course.mockExamPath}?province=AB"`);
    const treatmentKey = key.replace("water-dist", "water").replace("water-coll", "wastewater");
    expect(body).not.toContain(`href="/${treatmentKey}"`);
    expect(body).not.toContain(`href="/${treatmentKey}-mock"`);
  });

  it("uses the catalogue rather than silently starting a treatment course without context", () => {
    const body = renderToStaticMarkup(createElement(FormulasWpiClass1)).split("</header>")[1];
    expect(body).not.toContain('href="/wpi-class1-water"');
    expect(body).not.toContain('href="/wpi-class1-water-mock"');
    expect(body).toContain('href="/wpi"');
    expect(body).toContain("Choose a course →");
    expect(getFormulaStudyLinks("/formulas-us-class1", "").practiceHref).toBe("/us/courses");
  });
});

describe("exact state-course badges", () => {
  it.each([
    ["newea-collection-grade-1", "NEWEA Collection Systems Grade I (New Hampshire)"],
    ["abc-water-treatment", "Multi-State Water Treatment (WPI/ABC)"],
    ["abc-water-distribution", "Multi-State Water Distribution (WPI/ABC)"],
    ["abc-wastewater-treatment", "Multi-State Wastewater Treatment (WPI/ABC)"],
    ["abc-wastewater-collection", "Multi-State Wastewater Collection (WPI/ABC)"],
  ])("keeps the full program name when %s has no state prefix", (key, name) => {
    const html = renderNav(resolveCourseKey(key)!.quizPath);
    expect(html).toContain(`title="${name}"`);
    expect(html).toContain(`<small>United States · US units</small><span>${name}</span>`);
  });

  it.each([
    ["us-texas-class-d-water", "Texas / Class D Water", "Texas", "Class D Water"],
    ["fl-water-distribution-l3", "Florida / Water Distribution Level 3", "Florida · Level 3", "Water Distribution"],
    ["pa-class-e-water-distribution", "Pennsylvania / Class E Water Distribution", "Pennsylvania", "Class E Water Distribution"],
    ["pa-wastewater-collection-e4", "Pennsylvania / Wastewater Collection (Class E, Subclass 4)", "Pennsylvania", "Wastewater Collection (Class E, Subclass 4)"],
    ["ca-water-distribution-d1", "California / Water Distribution Grade D1", "California · Grade D1", "Water Distribution"],
    ["ca-wastewater-treatment-iv", "California / Wastewater Treatment Operator, Grade IV", "California · Grade IV", "Wastewater Treatment Operator"],
  ])("labels %s from its own metadata, not a different query state", (key, label, region, program) => {
    state.search = "country=US&state=CA";
    const course = resolveCourseKey(key)!;
    for (const path of [course.quizPath, course.mockExamPath, course.flashcardPath!]) {
      const html = renderNav(path);
      expect(html).toContain(`title="${label}"`);
      const units = path === course.quizPath && statePracticeBank(key) ? " · US units" : "";
      expect(html).toContain(`<small>${region}${units}</small><span>${program}</span>`);
      if (key !== "us-texas-class-d-water") expect(html).not.toContain("Texas / Class D Water");
    }
  });
});

describe("employer claim funnel without removing personal navigation", () => {
  it("suppresses individual pricing in desktop and opened mobile claim navigation", () => {
    state.menuOpen = true;
    for (const signedIn of [false, true]) {
      state.signedIn = signedIn;
      for (const path of ["/course-pass/claim", "/course-pass/claim?token=synthetic", "/teams", "/team/training-hours"]) {
        const html = renderNav(path);
        expect(html).toContain("echelon-mobile-actions");
        expect(html).not.toContain('href="/pricing');
        expect(html).not.toContain("echelon-pricing-link");
        expect(html).not.toContain("echelon-mobile-pricing-link");
        expect(html).toContain(signedIn ? "My account" : "Sign in");
      }
    }
  });

  it("preserves legitimate personal account and individual plan paths elsewhere", () => {
    state.menuOpen = true;
    state.signedIn = true;
    for (const path of ["/account", "/account?billing=personal", "/activate/class1-water", "/course-pass/claim-unrelated", "/"]) {
      const html = renderNav(path);
      expect(html).toContain('href="/pricing"');
      expect(html).toContain('href="/account"');
      expect(html).toContain("My account");
    }
  });
});

describe("US lesson and practice navigation", () => {
  const path = "/us/courses";
  const tools = (url: string, hash = "") => usPracticeNavigation(path, url.split("?")[1], hash);

  it("returns every New York study tool to the same grade and source without adding paid tools", () => {
    for (const selection of nyGradePaths) {
      for (const mode of ["course", "sample"] as const) {
        const quiz = nyPracticeHref(selection, mode);
        const workspace = tools(quiz + "&token=synthetic")!;
        expect(workspace.active).toBe("practice");
        expect(workspace.tabs.map(t => t.kind)).toEqual(["practice", "plan", "case", "equipment"]);
        for (const tool of workspace.tabs.slice(1)) {
          if (tool.kind === "practice") throw new Error("Unexpected duplicate practice link");
          const target = nyStudyPageHref(selection, tool.kind, mode === "course" ? { from: "course" } : {});
          expect(tool.href).toBe(target);
          const reading = tools(target)!;
          expect(reading.active).toBe(tool.kind);
          expect(reading.tabs[0].href).toBe(quiz);
        }
      }
    }
  });

  it("shows the same course bar on desktop and mobile and highlights the active reading page", () => {
    state.menuOpen = true;
    state.search = "state=NY&stream=wastewater-treatment&grade=3A&practice=equipment&from=course&section=2";
    const html = renderNav(path);
    expect(html).toContain("echelon-site-header is-learning");
    const bar = html.split('class="echelon-course-bar"')[1].split('class="echelon-menu-backdrop"')[0];
    expect(bar).toContain("<span>New York · Grade 3A</span>");
    expect(bar).toContain("<small>Wastewater treatment</small>");
    for (const label of ["Practice", "Study plan", "Worked case", "Equipment"]) {
      expect(bar.split(">" + label + "</span>")).toHaveLength(3);
    }
    expect(bar).toContain('practice=plan&amp;section=2&amp;from=course');
    expect(bar).toContain('class="echelon-course-tab is-active" aria-current="page"');
    expect(bar).toContain('class="echelon-mobile-tool-link is-active" aria-current="page"');
    expect(bar).not.toMatch(/Mock Exam|Flashcards|AI Tutor|Bookmarks|timer/);
  });

  it("brings every water unit back to its own lesson and reopens that unit from the course bar", () => {
    for (const water of waterPracticeRoutes) {
      const href = waterPracticeHref(water);
      for (const index of [1, 2, 3, 4]) {
        const hash = "#water-unit-" + index;
        const quiz = href + "&practice=guide-" + index;
        const navigation = tools(quiz + "&next=/account&token=synthetic")!;
        expect(navigation.tabs.map(tab => tab.href)).toEqual([quiz, href + hash]);
        const reading = tools(href, hash)!;
        expect(reading.active).toBe("plan");
        expect(reading.tabs[0].href).toBe(quiz);
      }
    }
  });

  it.each([
    ["state=AK&stream=wastewater-treatment&lesson=wwsp", "#free-exercises"],
    ["state=TX&stream=wastewater-treatment&lesson=tx-wastewater-d", "#free-exercises"],
    ["state=VA&stream=wastewater-treatment&lesson=wpi-class1-wastewater", "#free-exercises"],
    ["state=NH&stream=wastewater-collection&grade=II", "#free-study"],
    ["state=AR&stream=wastewater-collection", "#free-study"],
  ])("preserves just the original guide for %s", (query, anchor) => {
    const guide = path + "?" + query;
    const quiz = guide + "&practice=guide-1";
    const navigation = tools(quiz + "&token=synthetic")!;
    expect(navigation.active).toBe("practice");
    expect(navigation.tabs.map(tab => tab.href)).toEqual([quiz, guide + anchor]);
    if (query.includes("lesson=")) expect(tools(guide)?.tabs[0].href).toBe(quiz);
  });

  it.each([
    "state=NY&stream=wastewater-treatment&grade=1",
    "state=NY&stream=wastewater-treatment&grade=1&grade=2&practice=sample",
    "state=NY&stream=wastewater-collection&grade=1A&practice=plan",
    "state=TX&stream=wastewater-treatment&lesson=wwsp",
    "state=AK&stream=wastewater-treatment&lesson=wwsp&practice=guide-2",
    "state=MD&stream=water-treatment&lesson=abc-water-treatment&practice=guide-5",
    "state=MD&stream=water-treatment&lesson=abc-water-treatment&practice=guide-1&practice=guide-2",
    "state=AR&stream=wastewater-collection&practice=guide-1&country=CA",
    "state=NH&stream=wastewater-collection&grade=5&practice=guide-1",
  ])("does not add a course workspace to the catalogue or invalid study URL %s", query => {
    expect(usPracticeNavigation(path, query)).toBeUndefined();
  });

  it("keeps regional study menus on dedicated US courses and shared courses with explicit US context", () => {
    state.menuOpen = true;
    expect(renderNav("/us-class1-water")).toContain('href="/us/resources"');
    expect(renderNav("/wpi-class3-water")).not.toContain('href="/us/resources"');
    state.search = "country=US&state=AK";
    expect(renderNav("/wpi-class3-water")).toContain('href="/us/resources?state=AK"');
    expect(renderNav("/class1-water")).not.toContain('href="/us/resources?state=AK"');
  });
});
