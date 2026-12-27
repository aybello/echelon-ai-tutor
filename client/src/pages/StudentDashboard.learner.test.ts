import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  planPending: false, planError: false,
  search: "course=class1-water", tutorError: false, tutorRows: [] as any[],
  revision: [] as unknown[], countdown: null as unknown,
  view: "progress", plan: undefined as unknown, activation: undefined as unknown,
  planQuery: vi.fn(), revisionQuery: vi.fn(), topicQuery: vi.fn(), activationQuery: vi.fn(), focus: "oit", requests: [] as string[],
}));
vi.mock("react", async importOriginal => {
  const actual = await importOriginal<typeof import("react")>();
  return { ...actual, useState: (initial: unknown) => actual.useState(initial === "study" ? state.view : initial) };
});
vi.mock("wouter", () => ({
  Redirect: ({ to }: { to: string }) => createElement("a", { href: to }, "Redirect"),
  useSearch: () => state.search, useLocation: () => ["/dashboard", vi.fn()],
}));
vi.mock("@/hooks/usePageMeta", () => ({ usePageMeta: vi.fn() }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ user: null, loading: false, isAuthenticated: false }) }));
vi.mock("@/_core/hooks/useLogout", () => ({ useLogout: () => ({ logout: vi.fn(), isPending: false }) }));
vi.mock("@/components/SiteNav", () => ({ default: () => null }));
vi.mock("@/components/StudyHomeCard", () => ({ default: ({ href }: { href: string }) => createElement("a", { href }, "Next action") }));
vi.mock("@/components/Quick10Button", () => ({ default: () => null }));
vi.mock("@/components/GamesCard", () => ({ default: () => null }));
vi.mock("@/components/TutorGuideMark", () => ({ TutorGuideMark: () => null }));
vi.mock("chart.js", () => ({
  Chart: { register: vi.fn() }, CategoryScale: {}, LinearScale: {}, BarElement: {},
  ArcElement: {}, PointElement: {}, LineElement: {}, Tooltip: {}, Legend: {}, Filler: {},
}));
vi.mock("react-chartjs-2", () => ({ Bar: () => null, Doughnut: () => null, Line: () => null }));
vi.mock("@/lib/trpc", () => ({
  trpc: new Proxy({}, {
    get: (_target, namespace) => {
      if (namespace === "useUtils") return () => ({});
      return new Proxy({}, {
        get: (_target, procedure) => ({
          useQuery: (input: unknown, options?: { enabled?: boolean }) => {
            if (options?.enabled !== false) state.requests.push(String(namespace) + "." + String(procedure));
            let data: unknown;
            if (namespace === "dashboardAuth" && procedure === "me") data = { email: "learner-fixture@echelon.test" };
            if (procedure === "topicAccuracy") {
              state.topicQuery(input);
              data = { topics: [{ name: "Pumps & Flow / Safety?", status: "weak", accuracy: 25 }], weakTopics: [], strongTopics: [] };
            }
            if (namespace === "activation" && options?.enabled !== false) { state.activationQuery(input); data = state.activation; }
            if (procedure === "studyFocus") data = { courseKey: state.focus };
            if (procedure === "studyPlan") { state.planQuery(input); data = state.plan; }
            if (procedure === "revisionPlan") { state.revisionQuery(input); data = state.revision; }
            if (procedure === "examCountdown") data = state.countdown;
            if (procedure === "aiSessionHistory") data = state.tutorRows;
            if (["dailyActivity", "recentSessions", "courseBreakdown", "difficultyBreakdown"].includes(String(procedure))) data = [];
            if (procedure === "studyPlan") return { data, isLoading: state.planPending, isError: state.planError };
            return { data, isLoading: false, isError: procedure === "aiSessionHistory" && state.tutorError, refetch: vi.fn() };
          },
          useMutation: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }),
        }),
      });
    },
  }),
}));

import StudentDashboard from "./StudentDashboard";
import { usPracticeScope } from "@/lib/usPracticeScope";
const render = () => renderToStaticMarkup(createElement(StudentDashboard));

beforeEach(() => {
  vi.stubGlobal("React", React);
  state.planPending = false;
  state.planError = false;
  state.search = "course=class1-water";
  state.view = "progress";
  state.plan = undefined;
  state.activation = undefined;
  state.countdown = null;
  state.revision = [];
  state.tutorError = false;
  state.tutorRows = [];
  state.revisionQuery.mockClear();
  state.planQuery.mockClear();
  state.topicQuery.mockClear();
  state.activationQuery.mockClear();
  state.requests = [];
  state.focus = "oit";
});

describe("learner dashboard scoped practice and history", () => {
  it.each([
    ["OR", "wpi-class1-wastewater"], ["NV", "wpi-class4-water-coll"],
    ["AZ", "us-class1-water"], ["AZ", "wpi-class3-water-dist"],
    ["AZ", "wpi-class2-wastewater"], ["AZ", "wpi-class1-water-coll"],
    ["SD", "us-class1-water"], ["SD", "us-class1-water-dist"],
    ["SC", "wpi-class4-water"], ["SC", "wpi-class4-water-dist"], ["SC", "wpi-class4-wastewater"],
  ])(
    "preserves %s on dashboard quiz, mock and recommendation links for %s", (code, key) => {
      state.search = `course=${key}&country=US&state=${code}&token=ignore`;
      state.plan = {
        examType: key, hasData: true, totalMissed: 1,
        recommendations: [{ type: "mock_exam", title: "Mock", action: "Start", actionHref: `/${key}-mock` }],
      };
      const query = `country=US&amp;state=${code}`;
      const progress = render();
      expect(progress).toContain(`href="/account?${query}"`);
      expect(progress).toContain(`href="/${key}-mock?${query}"`);
      expect(progress).toContain(`href="/${key}?topic=Pumps+%26+Flow+%2F+Safety%3F&amp;${query}"`);
      state.view = "study";
      const study = render();
      expect(study).toContain(`href="/${key}-mock?${query}">Next action`);
      expect(study).toContain(`href="/${key}?mode=missed&amp;${query}"`);
      expect(study).not.toContain(`href="/${key}-mock"`);
    },
  );

  it.each([
    ["MD", "abc-water-treatment"], ["NH", "abc-water-treatment"],
    ["NH", "abc-water-distribution"], ["VA", "abc-water-distribution"],
    ["TX", "tx-wastewater-a"], ["TX", "tx-water-b-distribution"],
    ["NY", "ny-water-treatment"], ["NY", "ny-water-distribution"],
  ])("keeps the %s selection through %s dashboard recommendations and review", (code, key) => {
    const course = "/us/practice/" + key;
    const market = "country=US&amp;state=" + code;
    state.search = "course=" + key + "&country=US&state=" + code + "&token=drop";
    state.plan = { examType: key, hasData: true, totalMissed: 1, recommendations: [
      { type: "missed_review", title: "Missed", action: "Review", actionHref: course + "?mode=missed" },
    ] };
    state.view = "study";
    const study = render();
    expect(study).toContain('href="' + course + '?mode=missed&amp;' + market + '">Next action');
    expect(study).toContain('href="/us/mock/' + key + '?' + market + '"');
    state.view = "progress";
    expect(render()).toContain('href="' + course + '?topic=Pumps+%26+Flow+%2F+Safety%3F&amp;' + market + '"');
  });

  it.each(["country=US&state=NY", "country=US&state=TX&state=NY", "country=US&state=TX&province=ON"])(
    "never carries a conflicting selection into Texas practice or its revision plan for %s", query => {
      const key = "tx-water-b-distribution";
      state.search = "course=" + key + "&" + query;
      state.revision = [{ topic: "Practice", concept: "topic", due: true, first: 1, right: 0, mockMisses: 1 }];
      state.plan = { examType: key, hasData: true, totalMissed: 1, recommendations: [
        { type: "missed_review", title: "Missed", action: "Review", actionHref: "/us/practice/" + key + "?mode=missed" },
      ] };
      const study = render();
      expect(study).toContain('href="/us/practice/' + key + '?mode=missed"');
      expect(study).toContain('href="/us/practice/' + key + '?mode=missed&amp;revision=mock"');
      expect(study).not.toMatch(/href="\/us\/(?:mock|practice)\/tx-water-b-distribution[^"]*state=/);
    });

  it.each([
    "country=US&state=VA", "country=US&state=MD&state=NH",
    "country=CA&state=MD", "country=US&state=MD&province=NS", "state=MD",
  ])("does not attach a conflicting state to an ABC treatment recommendation for %s", query => {
    const key = "abc-water-treatment";
    state.search = "course=" + key + "&" + query;
    state.plan = { examType: key, hasData: true, totalMissed: 1, recommendations: [] };
    state.view = "study";
    expect(render()).toContain('href="/us/mock/abc-water-treatment"');
    expect(render()).toContain('href="/us/practice/abc-water-treatment?mode=missed"');
  });

  it.each([
    ["us-class1-water", "HI"], ["us-class1-water-dist", "SD"],
  ])("preserves %s history while restricting actions to the available practice pool", (key, code) => {
    state.search = `course=${key}&country=US&state=${code}`;
    const plan = { examType: key, hasData: true, totalMissed: 0, recommendations: [], availableWeakTopics: [] };
    state.plan = plan;
    const history = render();
    expect(history).toContain("Pumps &amp; Flow / Safety?");
    expect(history).not.toContain("?topic=");
    expect(history).not.toContain("Open a course dashboard from My Courses");
    state.view = "study";
    expect(render()).not.toContain("mode=missed");
    state.plan = { ...plan, totalMissed: 1, availableWeakTopics: ["Pumps & Flow / Safety?"] };
    expect(render()).toContain(`href="/${key}?mode=missed&amp;country=US&amp;state=${code}"`);
    state.view = "progress";
    expect(render()).toContain(`href="/${key}?topic=Pumps+%26+Flow+%2F+Safety%3F&amp;country=US&amp;state=${code}"`);
  });

  it.each(["planPending", "planError"] as const)("keeps topic history without advertising a review while %s", phase => {
    state.search = "course=us-class1-water&country=US&state=HI";
    state[phase] = true;
    const history = render();
    expect(history).toContain("Pumps &amp; Flow / Safety?");
    expect(history).not.toContain("?topic=");
  });

  it.each(["", "&country=US", "&country=US&state=NV", "&country=US&state=OR&state=NV"])(
    "leaves the ordinary Class I treatment mock unchanged without a matching state (%s)", search => {
      state.search = "course=wpi-class1-wastewater" + search;
      state.view = "study";
      expect(render()).toContain('href="/wpi-class1-wastewater-mock"');
    },
  );

  it.each([
    ["class1-water", "/class1-water", "class1-water"],
    ["class1-wastewater", "/class1-ww", "class1-ww"],
    ["wpi-class2-water", "/wpi-class2-water", "wpi-class2-water"],
    ["electrician-309a", "/electrician-309a", "electrician-309a"],
    ["oit", "/quiz", "oit"],
  ])("uses the resolved %s quiz route and encoded topic", (requested, route, canonical) => {
    state.search = `course=${requested}`;
    const html = render();
    expect(html).toContain(`href="${route}?topic=Pumps%20%26%20Flow%20%2F%20Safety%3F"`);
    expect(html).not.toContain('href="/?topic=');
    expect(state.topicQuery).toHaveBeenCalledWith({ courseKey: canonical });
  });

  it.each(["", "course=unknown-course"])("does not give cross-course topics an OIT or primary-focus practice link (%s)", search => {
    state.search = search;
    const html = render();
    expect(html).not.toMatch(/href="[^\"]*\?topic=/);
    expect(html).toContain("Open a course dashboard from My Courses for topic practice.");
    expect(state.topicQuery).toHaveBeenCalledWith(undefined);
  });

  it.each([
    ["course=us-ww-treatment&state=NY&tab=practice&token=drop", "oit", "/us/wastewater/treatment?state=NY&amp;tab=practice"],
    ["course=us-ww-collection&state=TX&tab=mock", "oit", "/us/wastewater/collection?tab=mock"],
    ["", "us-ww-treatment", "/us/wastewater/treatment"],
    ["", "us-ww-collection", "/us/wastewater/collection"],
  ])("sends a signed pass to its workspace without quiz queries (%s, %s)", (search, focus, route) => {
    state.search = search;
    state.focus = focus;
    const html = render();
    expect(html).toContain(`href="${route}"`);
    expect(state.requests).toEqual(search ? ["dashboardAuth.me"] : ["dashboardAuth.me", "dashboard.studyFocus"]);
    expect(html).not.toMatch(/quick10|quiz|diagnostic/i);
  });

  it.each([
    ["us-class1-water", "country=US&state=HI", "?country=US&amp;state=HI"],
    ["us-class1-water-dist", "country=US&state=SD", "?country=US&amp;state=SD"],
    ["wpi-class2-water-dist", "country=US&state=MO", "?country=US&amp;state=MO", "?country=US&amp;state=MO"],
    ["wpi-class3-wastewater", "country=US&state=MO", "?country=US&amp;state=MO", "?country=US&amp;state=MO"],
    ["abc-water-treatment", "country=US&state=MD", "?country=US&amp;state=MD"],
    ["us-class1-water-dist", "country=US&state=MO", ""],
    ["us-class1-water", "country=US&state=HI&state=MO", ""],
    ["wpi-class2-water-dist", "province=AB", "?province=AB", "?province=AB"],
    ["wpi-class2-water-dist", "country=US&state=MO&province=NS", "?province=NS", "?province=NS"],
    ["class1-water", "country=US&state=MO", ""],
    ["wpi-class1-water-coll", "country=CA", "?country=CA", "?country=CA"],
    ["wpi-class2-water-dist", "country=US&state=MO&state=HI", ""],
    ["wpi-class2-water-dist", "province=AB&province=BC", ""],
    ["wpi-class2-water-dist", "country=US&state=MO&province=AB", ""],
    ["us-class1-water", "province=NS", ""],
  ])("retains only the matching study selection through setup for %s (%s)", (courseKey, query, suffix, canadianSuffix = "") => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-01-01T06:00:00Z"));
    vi.stubGlobal("window", { location: { host: "echelonpass.com", hostname: "echelonpass.com" } });
    try {
      state.search = `course=${courseKey}&${query}&token=drop&next=/other`;
      state.activation = { course: { courseKey }, status: "not_started" };
      const path = "/activate/" + courseKey;
      state.plan = { examType: courseKey, hasData: false, totalMissed: 0,
        recommendations: [{ type: "start_practicing", title: "Diagnostic", actionHref: path }] };
      state.view = "study";
      const study = render();
      expect(study).toContain(`href="${path}${suffix}">Next action`);
      expect(study).toContain(`href="${path}${suffix}" style=`);
      state.view = "progress";
      expect(render()).toContain(`href="${path}${suffix}" style=`);
      vi.stubGlobal("window", { location: { host: "echeloninstitute.ca", hostname: "echeloninstitute.ca" } });
      state.view = "study";
      const canadianPage = render();
      expect(canadianPage).toContain(`href="${path}${canadianSuffix}">Next action`);
      expect(canadianPage).toContain(`href="${path}${canadianSuffix}" style=`);
      state.view = "progress";
      expect(render()).toContain(`href="${path}${canadianSuffix}" style=`);
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });

  it.each(["province=AB", "country=CA"])("keeps shared collection mock links Canadian for %s", selection => {
    const key = "wpi-class2-water-coll";
    state.search = "course=" + key + "&" + selection + "&token=drop";
    state.view = "study";
    state.plan = { examType: key, hasData: true, totalMissed: 0, recommendations: [] };
    expect(render()).toContain('href="/' + key + '-mock?' + selection + '"');
  });

  it("requests activation only for the focused quiz on a mixed account", () => {
    state.search = "";
    state.focus = "class1-water";
    render();
    expect(state.activationQuery).toHaveBeenCalledWith({ courseKey: "class1-water" });
  });

  it("labels quiz-only metrics and empty histories without merging game observations", () => {
    const html = render();
    for (const copy of ["Quiz Questions Answered", "Quiz Accuracy", "Quiz-based Readiness Estimate", "Quiz Question Activity (Last 30 Days)", "Recent Quiz Answer Sessions", "Game observations are tracked separately and are not added to quiz accuracy or readiness.", "No quiz answers recorded in this view.", "No quiz answer sessions recorded in this view."]) {
      expect(html).toContain(copy);
    }
    expect(html).not.toContain("No activity yet");
    expect(html).not.toContain("No sessions recorded yet");
  });

  it("discloses the saved-history identity boundary rather than asserting no tutor use exists", () => {
    const html = render();
    expect(html).toContain("No saved AI tutor sessions found for this sign-in.");
    expect(html).toContain("Account and verified-email histories are separate.");
    expect(html).not.toContain("No AI tutor sessions yet");
  });

  it("shows a tutor-history load error rather than the empty-history message", () => {
    state.tutorError = true;
    const html = render();
    expect(html).toContain("Saved tutor history could not load.");
    expect(html).toContain("Retry tutor history");
    expect(html).not.toContain("No saved AI tutor sessions found");
  });

  it("renders returned saved history and marks absent dates as unrecorded", () => {
    state.tutorRows = [{ id: 1, examType: "class1-water", sessionStart: null, messageCount: 4, summary: "Saved fixture tutor session" }];
    const html = render();
    expect(html).toContain("Saved fixture tutor session");
    expect(html).toContain("Date not recorded");
    expect(html).not.toContain("No saved AI tutor sessions found");
  });
});

describe("course-specific revision", () => {
  it("uses distinct US and Canadian revision queries for the same shared bank", () => {
    const courseKey = "wpi-class1-wastewater";
    state.search = "course=" + courseKey + "&country=US&state=AK";
    render();
    expect(state.revisionQuery).toHaveBeenLastCalledWith({ courseKey, usPractice: true });
    state.search = "course=" + courseKey + "&province=AB";
    render();
    expect(state.revisionQuery).toHaveBeenLastCalledWith({ courseKey, usPractice: undefined });
  });
  it.each([
    ["province=AB", "echelonpass.com", "province=AB", undefined],
    ["country=CA", "echelonpass.com", "country=CA", undefined],
    ["country=CA&province=AB", "echelonpass.com", "province=AB", undefined],
    ["country=US", "echeloninstitute.ca", "country=US", true],
    ["country=US&state=AK", "echeloninstitute.ca", "country=US&state=AK", true],
    ["province=NS&country=US&state=AK", "echelonpass.com", "province=NS", undefined],
  ] as const)("keeps the dashboard and quiz pool aligned for %s on %s", (search, host, hint, usPractice) => {
    vi.stubGlobal("window", { location: { hostname: host, host } });
    try {
      const courseKey = "wpi-class1-wastewater";
      state.search = "course=" + courseKey + "&" + search;
      state.revision = [{ topic: "Secondary clarification", concept: "topic", due: true, first: 1, right: 0, mockMisses: 1 }];
      const html = render();
      expect(state.revisionQuery).toHaveBeenLastCalledWith({ courseKey, usPractice });
      expect(state.planQuery).toHaveBeenLastCalledWith({ examType: courseKey, usPractice });
      const links = [...html.matchAll(/href="(\/wpi-class1-wastewater\?[^"]+revision=[^"]+)"/g)];
      expect(links.length).toBeGreaterThanOrEqual(3);
      for (const [, href] of links) {
        const query = href.split("?")[1].replaceAll("&amp;", "&");
        expect(query).toContain(hint);
        expect(usPracticeScope(courseKey, query, host)).toEqual(usPractice);
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it.each(["AK", "GA"])("keeps the %s catalogue state on the main review action without a custom exam format", code => {
    vi.stubGlobal("window", { location: { host: "echelonpass.com" } });
    try {
      state.search = `course=wpi-class1-wastewater&country=US&state=${code}&token=drop`;
      state.revision = [{ topic: "Secondary clarification", concept: "topic", due: true, first: 1, right: 0, mockMisses: 0 }];
      const html = render();
      expect(html).toContain(`href="/wpi-class1-wastewater?topic=Secondary+clarification&amp;skill=topic&amp;revision=fresh&amp;country=US&amp;state=${code}">Next action`);
      expect(html).not.toContain("token=drop");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("links to one fresh calculation with only the valid US context", () => {
    state.search = "course=wpi-class1-wastewater&country=US&state=OR&token=drop";
    state.revision = [{ topic: "Math & flow", concept: "overflow", due: true, first: 5, right: 3, mockMisses: 1 }];
    const html = render();
    expect(html).toContain('href="/wpi-class1-wastewater?topic=Math+%26+flow&amp;skill=overflow&amp;revision=fresh&amp;country=US&amp;state=OR">Next action');
    expect(html).toContain("Latest mock errors");
    expect(html).toContain("Surface overflow rate");
    expect(html).toContain("3D lab");
    expect(html).not.toContain("token=drop");
  });
  it("keeps unrelated bookings out of the final preparation", () => {
    state.countdown = { examName: "oit", examDate: "2030-01-02", daysUntil: 1 };
    expect(render()).not.toContain("Exam-day checklist");
    state.countdown = { examName: "class1-water", examDate: "2030-01-02", daysUntil: 1 };
    const html = render();
    expect(html).toContain('href="#exam-essentials">Next action');
    expect(html).toContain("Exam-day checklist");
    expect(html).not.toContain("Falling Behind");
  });
  it("targets only errors still open from the last scored mock", () => {
    state.revision = [{ topic: "Disinfection", concept: "topic", first: 1, right: 0, mockMisses: 1 }];
    expect(render()).toContain('href="/class1-water?mode=missed&amp;revision=mock">Next action');
    state.revision = [];
    state.plan = { recommendations: [], totalMissed: 12, latestMock: { score: 100, total: 100 } };
    expect(render()).not.toContain("revision=mock");
  });
});

it("keeps the Canadian pool when a learner opens a recommended equipment lesson", () => {
  const key = "wpi-class1-wastewater";
  state.search = "course=" + key + "&country=CA&token=private";
  state.view = "study";
  state.plan = {
    examType: key, hasData: true, totalMissed: 1,
    recommendations: [{
      type: "weak_topic", title: "Clarification", action: "Practise", actionHref: "/" + key,
      lesson: { href: "/equipment-lab?course=" + key + "#clarifier", part: "Tank", topic: "Settling", title: "Clarification", correct: 0, total: 1 },
    }],
  };
  const html = render();
  expect(html).toContain('href="/equipment-lab?course=wpi-class1-wastewater&amp;country=CA#clarifier"');
  expect(html).not.toContain("token=private");
});

describe("shared course study actions on the opposite market's host", () => {
  it.each([
    ["country=US&state=AK", "echeloninstitute.ca", "country=US&state=AK", true],
    ["country=CA&province=AB", "echelonpass.com", "province=AB", undefined],
  ] as const)("opens every recommended practice mode in the dashboard's pool for %s", (market, host, context, expected) => {
    vi.stubGlobal("window", { location: { hostname: host, host } });
    try {
      const key = "wpi-class1-wastewater";
      state.search = "course=" + key + "&" + market + "&token=ignore";
      state.view = "study";
      const filters = ["topic=Pumps+%26+flow", "mode=bookmarked", "mode=low-confidence", "mode=missed"];
      state.plan = {
        examType: key, hasData: true, totalMissed: 1, totalBookmarked: 1, totalLowConf: 1,
        recommendations: ["weak_topic", "bookmarked", "low_confidence", "missed_review"].map((type, i) => ({
          type, title: type, action: "Study", actionHref: "/" + key + "?" + filters[i],
        })),
      };
      const study = render();
      state.view = "progress";
      const html = study + render();
      expect(state.planQuery).toHaveBeenLastCalledWith({ examType: key, usPractice: expected });
      expect(html).toContain(`href="/${key}?${context.replaceAll("&", "&amp;")}"`);
      const links = [...html.matchAll(/href="(\/wpi-class1-wastewater\?[^"]+)"/g)]
        .map(([, href]) => href.split("?")[1].replaceAll("&amp;", "&"));
      for (const filter of filters) {
        const paths = links.filter(query => query.startsWith(filter));
        expect.soft(paths.length, filter).toBeGreaterThan(0);
        for (const path of paths) {
          expect.soft(path).toBe(filter + "&" + context);
          expect.soft(usPracticeScope(key, path, host)).toBe(expected);
        }
      }
    } finally { vi.unstubAllGlobals(); }
  });
});
