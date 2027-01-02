import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  search: "course=class1-water", tutorError: false, tutorRows: [] as any[],
  revision: [] as unknown[], countdown: null as unknown,
  view: "progress", plan: undefined as unknown,
  topicQuery: vi.fn(), activationQuery: vi.fn(), focus: "oit", requests: [] as string[],
  passes: [] as { productKey: string; endsAt: Date | null; state: "active" | "ended" }[], unlocked: [] as string[],
  shared: [] as string[], owner: "", courses: [] as string[], byTrade: {} as Record<string, string>, queries: {} as Record<string, unknown>,
}));
vi.mock("wouter", () => ({
  Redirect: ({ to }: { to: string }) => createElement("a", { href: to }, "Redirect"),
  useSearch: () => state.view === "progress" ? state.search + "&view=progress" : state.search, useLocation: () => ["/dashboard", vi.fn()],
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
            state.queries[String(procedure)] = input;
            let data: unknown;
            if (namespace === "quick10" && procedure === "courses" && state.courses.length) data = {
              courses: state.courses.map(courseKey => ({ courseKey, displayName: resolveCourseKey(courseKey)!.displayName })),
              currentCourseKey: state.focus, currentByTrade: state.byTrade,
            };
            if (namespace === "dashboardAuth" && procedure === "me") data = { email: "learner-fixture@echelon.test" };
            if (procedure === "topicAccuracy") {
              state.topicQuery(input);
              data = { topics: [{ name: "Pumps & Flow / Safety?", status: "weak", accuracy: 25 }], weakTopics: [], strongTopics: [] };
            }
            if (namespace === "activation" && options?.enabled !== false) state.activationQuery(input);
            if (procedure === "studyFocus") data = { courseKey: state.focus };
            if (procedure === "studyPlan") data = state.plan;
            if (procedure === "revisionPlan") data = state.revision;
            if (procedure === "examCountdown") data = state.countdown;
            if (procedure === "aiSessionHistory") data = state.tutorRows;
            if (namespace === "auth" && procedure === "me") data = null;
            if (procedure === "myPassTerms" && options?.enabled !== false) data = { learner: state.owner, passes: state.passes, openCourses: state.unlocked, sharedCourses: state.shared };
            if (["dailyActivity", "recentSessions", "courseBreakdown", "difficultyBreakdown"].includes(String(procedure))) data = [];
            return { data, isLoading: false, isError: procedure === "aiSessionHistory" && state.tutorError, refetch: vi.fn() };
          },
          useMutation: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }),
        }),
      });
    },
  }),
}));

import { resolveCourseKey } from "@shared/courseRegistry";
import StudentDashboard from "./StudentDashboard";
const render = () => renderToStaticMarkup(createElement(StudentDashboard));

beforeEach(() => {
  vi.stubGlobal("React", React);
  state.search = "course=class1-water";
  state.view = "progress";
  state.plan = undefined;
  state.countdown = null;
  state.revision = [];
  state.tutorError = false;
  state.tutorRows = [];
  state.topicQuery.mockClear();
  state.activationQuery.mockClear();
  state.requests = [];
  state.focus = "oit";
  state.passes = [];
  state.unlocked = [];
  state.shared = [];
  state.owner = "email:learner-fixture@echelon.test";
  state.courses = [];
  state.byTrade = {};
  state.queries = {};
});

describe("one trade at a time", () => {
  const figures = ["overview", "topicAccuracy", "recentSessions", "dailyActivity", "courseBreakdown", "difficultyBreakdown", "aiSessionHistory"];
  const options = (html: string) => Array.from(html.split('id="active-study-course"')[1].split("</select>")[0].matchAll(/value="([^"]+)"/g), m => m[1]);

  it("counts only the trade on screen, for every figure", () => {
    state.search = "";
    state.courses = ["oit", "class1-water", "electrician-309a"];
    const water = render();
    for (const name of figures) expect(state.queries[name], name).toEqual({ trade: "water" });
    expect(water).toContain("include all your water &amp; wastewater courses.");
    expect(options(water)).toEqual(["oit", "class1-water"]);

    state.focus = "electrician-309a";
    const electrician = render();
    for (const name of figures) expect(state.queries[name], name).toEqual({ trade: "electrician" });
    expect(electrician).toContain("include all your electrician courses.");
    expect(options(electrician)).toEqual(["electrician-309a"]);
  });

  it("keeps a chosen course's own figures inside its trade", () => {
    state.search = "course=electrician-309a";
    state.courses = ["oit", "electrician-309a"];
    render();
    for (const name of ["overview", "topicAccuracy", "recentSessions"]) expect(state.queries[name], name).toEqual({ courseKey: "electrician-309a" });
    for (const name of ["dailyActivity", "difficultyBreakdown", "aiSessionHistory"]) expect(state.queries[name], name).toEqual({ trade: "electrician" });
  });

  it("offers the switch only to someone with two trades", () => {
    state.search = "";
    state.courses = ["oit", "class1-water"];
    expect(render()).not.toContain("My trades");
    state.courses = ["oit", "electrician-309a"];
    const html = render();
    const trades = html.split('aria-label="My trades"')[1].split('class="dashboard-course-switch"')[0];
    expect(Array.from(trades.matchAll(/aria-pressed="(true|false)"/g), m => m[1])).toEqual(["true", "false"]);
    expect(trades).toMatch(/Water &amp; wastewater[\s\S]*Electrician/);
  });

  it("asks for an exam result only when it knows which exam", () => {
    state.search = "";
    state.focus = "";
    const html = render();
    expect(html).not.toContain("Did you write your official exam?");
    expect(state.requests).not.toContain("dashboard.myExamOutcome");
    state.focus = "class1-water";
    expect(render()).toContain("Did you write your official exam?");
  });

  it("leaves operator training out of an electrician's shortcuts", () => {
    for (const [focus, shown] of [["electrician-309a", false], ["tx-journeyman-electrician", false], ["class1-water", true]] as const) {
      state.search = "course=" + focus;
      const html = render();
      for (const href of ["/continuing-education?view=learning", "/training-hours"]) expect(html.includes(`href="${href}"`), focus).toBe(shown);
    }
  });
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
    ["wpi-class3-water", "country=US&state=WA", "echeloninstitute.ca"],
    ["wpi-class1-wastewater", "country=US", "echeloninstitute.ca"],
    ["wpi-class3-water", "country=CA", "echelonpass.com"],
  ])("keeps the chosen practice pool for %s (%s) on %s", (key, market, host) => {
    vi.stubGlobal("window", { location: { hostname: host, host } });
    try {
      state.search = "course=" + key + "&" + market + "&token=ignore";
      state.view = "study";
      const html = render().replaceAll("&amp;", "&");
      expect(html).toContain('href="/' + key + '?' + market + '">Next action');
      expect(html).toContain('href="/' + key + '?mode=missed&' + market + '"');
      expect(html).toContain('href="/' + key + '-mock?' + market + '"');
      expect(html).not.toContain("token=ignore");
      expect(html).not.toContain("/offline-practice/index.html");
    } finally { vi.unstubAllGlobals(); }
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
    expect(state.topicQuery).toHaveBeenCalledWith({ trade: "water" });
    expect(html).toContain("Quiz totals and topics include all your water &amp; wastewater courses.");
    expect(html).toContain('href="/dashboard?course=oit&amp;view=progress">Show only this course');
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
  beforeEach(() => { state.view = "study"; });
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

describe("when access ends", () => {
  const DAY = 24 * 60 * 60 * 1000;
  const inDays = (days: number) => new Date(Date.now() + days * DAY - 60_000);

  it("shows the date beside the course, without a countdown while it is far away", () => {
    state.passes = [{ productKey: "class1-water", endsAt: new Date("2031-03-03T12:00:00Z"), state: "active" }];
    const html = render();
    expect(html).toContain("access until March 3, 2031");
    expect(html).not.toMatch(/days? left/);
    expect(html).not.toContain("Your pass has ended");
    expect(state.requests).toContain("access.myPassTerms");
  });

  it.each([[10, "10 days left"], [1, "1 day left"]])("counts down in the last 30 days (%s)", (days, copy) => {
    state.passes = [{ productKey: "class1-water", endsAt: inDays(days), state: "active" }];
    expect(render()).toContain(copy);
  });

  it("says nothing for a pass that has no end date or belongs to another course", () => {
    state.passes = [
      { productKey: "class1-water", endsAt: null, state: "active" },
      { productKey: "oit", endsAt: inDays(5), state: "active" },
    ];
    expect(render()).not.toContain("access until");
  });

  it("names an ended pass with its end date and a renewal link", () => {
    state.passes = [
      { productKey: "class1-water", endsAt: inDays(200), state: "active" },
      { productKey: "oit", endsAt: new Date("2026-06-15T12:00:00Z"), state: "ended" },
    ];
    state.unlocked = ["class1-water"];
    const html = render();
    expect(html).toContain("Your pass has ended");
    expect(html).toContain("This pass ended on June 15, 2026.");
    expect(html).toMatch(/<a class="ended-passes-action" href="\/pricing\?product=oit[^"]*">Renew for 12 months · CA\$\d+<\/a>/);
  });

  it("shows neither a date nor a renewal from an answer that belongs to another learner", () => {
    state.owner = "email:someone-else@echelon.test";
    state.passes = [
      { productKey: "class1-water", endsAt: inDays(10), state: "active" },
      { productKey: "oit", endsAt: new Date("2026-06-15T12:00:00Z"), state: "ended" },
    ];
    const html = render();
    expect(html).not.toContain("access until");
    expect(html).not.toContain("June 15, 2026");
  });

  it("does not count down a pass while a team also keeps the course open", () => {
    state.passes = [{ productKey: "class1-water", endsAt: inDays(10), state: "active" }];
    state.unlocked = state.shared = ["class1-water"];
    expect(render()).not.toContain("access until");
  });

  it("does not call a pass ended while its course is open another way", () => {
    state.passes = [{ productKey: "oit", endsAt: new Date("2026-06-15T12:00:00Z"), state: "ended" }];
    state.unlocked = ["oit", "class1-water"];
    expect(render()).not.toContain("Your pass has ended");
  });
});

describe("offline practice pack", () => {
  const offline = "/offline-practice/index.html";
  it("is offered beside a Canadian course", () => {
    expect(render()).toContain(offline);
  });
  it.each(["course=fl-water-treatment-c", "course=wpi-class1-wastewater&country=US&state=OR"])("is not offered beside a US course, whose exam is not in metric units (%s)", search => {
    state.search = search;
    expect(render()).not.toContain(offline);
  });
  it("is not offered on the US site", () => {
    vi.stubGlobal("window", { location: { host: "echelonpass.com" } });
    try { expect(render()).not.toContain(offline); } finally { vi.unstubAllGlobals(); vi.stubGlobal("React", React); }
  });
});

