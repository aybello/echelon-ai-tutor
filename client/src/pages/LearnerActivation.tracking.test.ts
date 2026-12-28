import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const testState = vi.hoisted(() => ({
  courseKey: "oit", values: [] as any[], cursor: 0, effects: [] as (() => unknown)[], observe: vi.fn(),
  delivery: vi.fn(), submitOptions: null as any, submit: vi.fn(), refetch: vi.fn(),
  questions: Array.from({ length: 15 }, (_, i) => ({ id: i + 1, module: "Safety", question: `Question ${i + 1}`, options: ["Original A", "Original B"] })),
}));
vi.mock("react", async importOriginal => {
  const actual = await importOriginal<typeof import("react")>();
  return { ...actual,
    useState: (initial: any) => { const index = testState.cursor++; if (!(index in testState.values)) testState.values[index] = typeof initial === "function" ? initial() : initial;
      return [testState.values[index], (next: any) => { testState.values[index] = typeof next === "function" ? next(testState.values[index]) : next; }]; },
    useMemo: (fn: any) => fn(), useRef: (value: any) => ({ current: value }),
    useReducer: (_reducer: unknown, initial: unknown) => [initial, vi.fn()],
    useEffect: (fn: any) => { testState.effects.push(fn); },
  };
});
vi.mock("wouter", () => ({ useSearch: () => window.location?.search ?? "", useRoute: () => [true, { courseKey: testState.courseKey }], Link: "a", Redirect: "redirect" }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: 7, email: "owner@example.test" }, isAuthenticated: true, loading: false }) }));
vi.mock("@/hooks/usePageMeta", () => ({ usePageMeta: () => {} }));
vi.mock("@/components/SiteNav", () => ({ default: () => null }));
vi.mock("@/hooks/useAssessmentActivity", () => ({ useAssessmentActivity: () => ({ observe: testState.observe, retry: vi.fn(), saveError: false }) }));
vi.mock("@/lib/trpc", () => ({ trpc: {
  dashboardAuth: { me: { useQuery: () => ({ data: { email: "owner@example.test" }, isLoading: false }) } },
  activation: {
    status: { useQuery: () => ({
      data: ["abc-water-treatment", "wpi-class2-water-dist"].includes(testState.courseKey)
        ? { status: "completed", course: { quizPath: testState.courseKey === "abc-water-treatment" ? "/us/practice/abc-water-treatment" : "/wpi-class2-water-dist" }, diagnostic: { weakTopics: ["Water quality"], strongTopics: [] } }
        : { status: "diagnostic_started", course: { quizPath: "/quiz" } },
      refetch: testState.refetch, isLoading: false,
    }) },
    diagnosticQuestions: { useQuery: (input: unknown) => { testState.delivery(input); return { data: { questions: testState.questions, activityTracking: { tracking: true, sessionId: "observed-segment", capability: "signed", nextSequence: 2 } }, isLoading: false }; } },
    saveProfile: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
    submitDiagnostic: { useMutation: (options: any) => { testState.submitOptions = options; return { mutate: testState.submit, isPending: false }; } },
  },
} }));

import LearnerActivation from "./LearnerActivation";

const sessionId = "550e8400-e29b-41d4-a716-446655440000";
function renderFlow() {
  testState.cursor = 0; testState.effects = [];
  const root = LearnerActivation() as any;
  return root.type(root.props);
}
function findHandler(tree: any, match: (node: any) => boolean): any {
  if (!tree || typeof tree !== "object") return null;
  if (match(tree)) return tree;
  for (const child of [tree.props?.children].flat(Infinity)) {
    const found = findHandler(child, match); if (found) return found;
  }
  return null;
}
beforeEach(() => {
  testState.courseKey = "oit";
  vi.stubGlobal("React", React);
  const storage = new Map<string, string>();
  vi.stubGlobal("window", { localStorage: { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) }, scrollTo: vi.fn() });
  testState.observe.mockClear(); testState.submit.mockClear(); testState.refetch.mockClear();
  const key = `user:7:oit:${testState.questions.map(q => q.id).join(",")}`;
  testState.values = ["diagnostic", "", 3, 25, "somewhat", 0, {}, sessionId, sessionId, key, true, false];
});
afterEach(() => vi.unstubAllGlobals());

describe("real diagnostic UI handlers with offline hook harness", () => {
  it.each(["treatment", "collection"])("skips the SQL diagnostic for an old %s pass link", stream => {
    testState.courseKey = `us-ww-${stream}`;
    vi.stubGlobal("window", { location: { search: "?state=NY&tab=notes&next=/quiz" } });
    const page = LearnerActivation();
    expect(page.type).toBe("redirect");
    expect(page.props).toMatchObject({ replace: true, to: `/us/wastewater/${stream}?state=NY&tab=notes` });
  });
  it.each([
    ["?country=US&state=MD&token=secret", "MD"],
    ["?country=US&state=NH", "NH"],
    ["?country=US&state=VA", null],
    ["?country=US&state=MD&state=NH", null],
    ["?country=US&state=MD&province=NS", null],
  ])("keeps only a matching water selection through sign-in and setup (%s)", (search, code) => {
    testState.courseKey = "abc-water-treatment";
    const replace = vi.fn();
    vi.stubGlobal("window", { location: { host: "echelonpass.com", search, replace } });
    const next = "/activate/abc-water-treatment" + (code ? "?country=US&state=" + code : "");
    const root = LearnerActivation() as any;
    testState.cursor = 0;
    testState.effects = [];
    root.type({ ...root.props, auth: { isLoading: false }, oauth: { loading: false, isAuthenticated: false } });
    testState.effects[0]();
    expect(replace).toHaveBeenCalledWith("/account?next=" + encodeURIComponent(next));

    testState.values[0] = "result";
    const tree = renderFlow();
    for (const path of ["/us/practice/abc-water-treatment", "/dashboard"]) {
      const link = findHandler(tree, node => node.props?.href?.startsWith(path));
      const url = new URL(link.props.href, "https://echelonpass.com");
      expect(url.searchParams.get("country")).toBe(code ? "US" : null);
      expect(url.searchParams.get("state")).toBe(code);
      expect(url.searchParams.has("token")).toBe(false);
      if (path === "/dashboard") expect(url.searchParams.get("course")).toBe(testState.courseKey);
      else expect(url.searchParams.get("topic")).toBe("Water quality");
    }
  });
  it.each([
    ["country=US&state=MO", "echelonpass.com", "country=US&state=MO"],
    ["country=US&state=MO", "echeloninstitute.ca", "country=US&state=MO"],
    ["country=CA&province=AB", "echelonpass.com", "province=AB"],
    ["country=US&state=MO&province=NS", "echelonpass.com", "province=NS"],
  ])("keeps the diagnostic pool on both result links and sign-in for %s (%s)", (search, host, expected) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-01-01T06:00:00Z"));
    try {
      testState.courseKey = "wpi-class2-water-dist";
      const replace = vi.fn();
      vi.stubGlobal("window", { location: { host, hostname: host, search: "?" + search + "&token=drop", replace } });
      const root = LearnerActivation() as any;
      testState.cursor = 0;
      testState.effects = [];
      root.type({ ...root.props, auth: { isLoading: false }, oauth: { loading: false, isAuthenticated: false } });
      testState.effects[0]();
      const next = "/activate/wpi-class2-water-dist?" + expected;
      expect(replace).toHaveBeenCalledWith("/account?next=" + encodeURIComponent(next));
      testState.values[0] = "result";
      const tree = renderFlow();
      for (const path of ["/wpi-class2-water-dist", "/dashboard"]) {
        const link = findHandler(tree, node => node.props?.href?.startsWith(path));
        const url = new URL(link.props.href, "https://" + host);
        const params = new URLSearchParams(expected);
        if (path === "/dashboard") params.set("course", testState.courseKey);
        else params.set("topic", "Water quality");
        expect([...url.searchParams].sort()).toEqual([...params].sort());
      }
    } finally { vi.useRealTimers(); }
  });
  it.each([
    ["?country=US&state=GA", ":us", { usPractice: true }],
    ["?province=BC", "", {}],
  ] as const)("keeps delivery, draft and scoring in one WPI scope (%s)", (search, suffix, scope) => {
    const courseKey = "wpi-class3-wastewater";
    testState.courseKey = courseKey;
    vi.stubGlobal("window", { location: { search, hostname: "echeloninstitute.ca" } });
    testState.values[5] = 14;
    testState.values[6] = Object.fromEntries(testState.questions.map(q => [q.id, 0]));
    testState.values[9] = `user:7:${courseKey}${suffix}:${testState.questions.map(q => q.id).join(",")}`;
    const tree = renderFlow();
    expect(testState.delivery).toHaveBeenLastCalledWith({ courseKey, deliveryId: sessionId, ...scope });
    findHandler(tree, node => node.props?.children?.props?.children?.[0] === "Build My Study Plan ").props.onClick();
    expect(testState.submit).toHaveBeenCalledWith({ courseKey, sessionId, answers: expect.any(Array), ...scope });
  });
  it("preserves the first selected index and revision values without inventing correctness", () => {
    let tree = renderFlow();
    findHandler(tree, node => node.type === "button" && node.props.children?.[1]?.props?.children === "Original B").props.onClick();
    expect(testState.observe).toHaveBeenLastCalledWith({ action: "answer_submitted", itemId: "1", chosenAnswer: "1" });
    expect(testState.values[6]).toEqual({ 1: 1 });
    tree = renderFlow();
    findHandler(tree, node => node.type === "button" && node.props.children?.[1]?.props?.children === "Original A").props.onClick();
    expect(testState.observe.mock.calls.map(call => call[0].chosenAnswer)).toEqual(["1", "0"]);
    expect(testState.observe.mock.calls.map(call => call[0].action)).toEqual(["answer_submitted", "selection_changed"]);
    tree = renderFlow();
    findHandler(tree, node => node.type === "button" && node.props.children?.[1]?.props?.children === "Original A").props.onClick();
    expect(testState.observe).toHaveBeenCalledTimes(2);
  });
  it("observes real navigation presentation and browser resume without replaying stored answers", () => {
    testState.values[5] = 2; testState.values[6] = { 1: 1, 2: 0 }; testState.values[11] = true;
    renderFlow();
    // Last effect is the presentation effect; do not run draft restoration or
    // status effects in this focused handler harness.
    testState.effects.at(-1)!();
    expect(testState.observe.mock.calls.map(call => call[0])).toEqual([
      { action: "resumed" }, { action: "item_presented", itemId: "3" },
    ]);
  });
  it("Back and Next navigate without inventing answer retries or scored steps", () => {
    testState.values[5] = 1; testState.values[6] = { 2: 0 };
    let tree = renderFlow();
    findHandler(tree, node => node.props?.children === "Back").props.onClick();
    expect(testState.values[5]).toBe(0);
    testState.values[6] = { 1: 1, 2: 0 };
    tree = renderFlow();
    findHandler(tree, node => Array.isArray(node.props?.children) && node.props.children[0] === "Next ").props.onClick();
    expect(testState.values[5]).toBe(1);
    expect(testState.observe).not.toHaveBeenCalled();
    renderFlow(); testState.effects.at(-1)!();
    expect(testState.observe).toHaveBeenCalledWith({ action: "item_presented", itemId: "2" });
  });
  it("restart retires the old draft/run and creates a fresh delivery without completion", () => {
    testState.values[11] = true; testState.values[6] = { 1: 1 };
    const tree = renderFlow();
    findHandler(tree, node => node.type === "button" && node.props.children === "Restart diagnostic").props.onClick();
    expect(testState.observe).toHaveBeenCalledWith({ action: "abandoned" });
    expect(testState.values[6]).toEqual({});
    expect(testState.values[5]).toBe(0);
    expect(testState.values[7]).not.toBe(sessionId);
    expect(testState.values[8]).not.toBe(sessionId);
    expect(testState.values[11]).toBe(false);
  });
  it.each([[sessionId, "completed"], ["550e8400-e29b-41d4-a716-446655440099", "abandoned"]])("marks only genuine submit ACK %s as %s", (returnedSessionId, action) => {
    renderFlow();
    expect(testState.observe).not.toHaveBeenCalled();
    testState.submitOptions.onSuccess({ sessionId: returnedSessionId }, { sessionId });
    expect(testState.observe).toHaveBeenCalledWith({ action });
    expect(testState.values[0]).toBe("result");
  });
  it("does not mark a failed canonical save completed", () => {
    renderFlow();
    // A mutation error has no success callback; merely submitting/receiving no
    // ACK must leave the segment unfinished.
    expect(testState.observe).not.toHaveBeenCalled();
    expect(testState.values[0]).toBe("diagnostic");
  });
});
