import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ search: "billing=personal", oauth: false, otp: "dual-owner@example.test" as string | null, manager: true, subscriptions: [] as any[], purchases: [] as string[], queryCalls: [] as any[] }));
vi.mock("wouter", () => ({ Link: ({ children, ...props }: { children: React.ReactNode; href: string }) => createElement("a", props, children), useSearch: () => state.search }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ isAuthenticated: state.oauth, logout: vi.fn() }) }));
vi.mock("@/hooks/usePageMeta", () => ({ usePageMeta: vi.fn() }));
vi.mock("@/components/SiteNav", () => ({ default: () => null }));
vi.mock("@/components/ExamDateTracker", () => ({ default: () => null }));
vi.mock("@/components/GamesPassButton", () => ({ default: () => null }));
vi.mock("@/lib/trpc", () => ({
  trpc: new Proxy({}, { get: (_target, namespace) => namespace === "useUtils"
    ? () => ({ auth: { me: { invalidate: vi.fn() } }, dashboardAuth: { me: { invalidate: vi.fn() } } })
    : new Proxy({}, { get: (_target, procedure) => ({
    useQuery: (_input: unknown, options: unknown) => {
      state.queryCalls.push({ namespace, procedure, options });
      let data: unknown;
      if (namespace === "auth" && procedure === "me") data = state.oauth ? { id: 1 } : null;
      if (namespace === "dashboardAuth") data = state.otp ? { email: state.otp } : null;
      if (namespace === "access" && procedure === "myPassTerms" && (state.oauth || state.otp)) data = {
        learner: state.oauth ? "user:1" : `email:${state.otp}`,
        passes: [], openCourses: [...state.purchases, "class4-ww"], sharedCourses: ["class4-ww"],
      };
      if (namespace === "access" && procedure === "auditMyEntitlements") data = { isManager: state.manager, purchasedProductKeys: state.purchases, accessibleCourses: [{ courseKey: "class4-ww" }], activeSubscriptions: state.subscriptions };
      if (namespace === "stripe" && procedure === "getMyPurchases") data = { purchases: [], unlockedExamTypes: [] };
      if (namespace === "stripe" && String(procedure).includes("getMySubscriptions")) data = { subscriptions: state.subscriptions, unlockedExamTypes: ["class4-ww"] };
      if (namespace === "flashcard") data = { progress: {} };
      return { data, isFetching: false };
    },
    useMutation: () => ({ mutate: vi.fn(), isPending: false }),
  }) }) }),
}));
import { getCourseByKey } from "@shared/courseRegistry";
import { US_COMMERCIAL_RELEASE_KEYS } from "@shared/usCommercialRelease";
import { AccountContent as Account } from "./Account";
const accountSource = readFileSync(new URL("./Account.tsx", import.meta.url), "utf8");
const teamSource = readFileSync(new URL("./OrgDashboard.tsx", import.meta.url), "utf8");
const render = () => renderToStaticMarkup(createElement(Account, { isCurrent: () => true, returning: false }));

beforeEach(() => {
  state.search = "billing=personal"; state.oauth = false; state.otp = "dual-owner@example.test"; state.manager = true;
  state.purchases = []; state.queryCalls = [];
  state.subscriptions = [
    { id: 1, tier: "class1", province: "ontario", orgId: null, currentPeriodEnd: new Date("2030-01-01") },
    { id: 2, tier: "all-access", province: "ontario", orgId: 41, currentPeriodEnd: new Date("2030-01-01") },
  ];
  vi.stubGlobal("React", React);
  vi.stubGlobal("window", { location: { search: "?billing=personal", replace: vi.fn() } });
  vi.stubGlobal("localStorage", { getItem: () => "dual-owner@example.test", setItem: vi.fn() });
});
afterEach(() => vi.unstubAllGlobals());

describe("personal billing UI without changing team membership or terms", () => {
  it("renders the explicit personal view for a verified OTP manager", () => {
    const html = render();
    expect(html).toContain("Individual Billing &amp; Passes");
    expect(html).toContain("nothing is transferred");
    expect(html).toContain('href="/team"');
    expect(html).toContain("Manage Subscription");
    expect(html).toContain("Active Individual Subscriptions");
    expect(html).not.toContain("Opening your team dashboard");
  });
  it("shows direct personal subscriptions and excludes the organization's all-access subscription", () => {
    const html = render();
    expect(html).toContain("Class 1 All-Access");
    expect(html).not.toContain("All-Access Pass");
    expect(html).not.toContain("Class 4 Wastewater Treatment Pass");
    expect(html.match(/Manage Subscription →/g)).toHaveLength(1);
  });
  it("still shows personal pass purchases without transferring team access", () => {
    state.purchases = ["class2-water"];
    expect(render()).toContain("Class 2 Water Treatment Pass");
    expect(render()).not.toContain("Class 4 Wastewater Treatment Pass");
  });
  it.each([
    ["us-class1-water", "US Class I Water Treatment Practice Pass", "/us-class1-water"],
    ["us-class1-water-dist", "US Class I Water Distribution Practice Pass", "/us-class1-water-dist"],
    ["us-texas-class-d-water", "Texas Class D Water Practice Pass", "/us-texas-class-d-water"],
  ])("restores %s with a usable U.S. study action", (productKey, label, path) => {
    state.purchases = [productKey];
    const html = render();
    expect(html).toContain("US Operator Certification Passes");
    expect(html).toContain(label);
    expect(html).toContain(`href="${path}"`);
    expect(html).toContain("Mock Exam");
  });
  it.each(US_COMMERCIAL_RELEASE_KEYS)("restores native USD %s into its own usable course card", productKey => {
    state.purchases = [productKey]; state.subscriptions = [];
    const course = getCourseByKey(productKey)!;
    const html = render();
    expect(html).toContain("US Operator Certification Passes");
    expect(html).toContain(`href="${course.quizPath}"`);
    expect(html).toContain(`href="${course.mockExamPath}"`);
    expect(html).not.toContain("Other Passes");
    expect(html).not.toContain('href="/quiz"');
  });
  it.each(["treatment", "collection"])("opens %s in the state picker with workspace tools", stream => {
    state.purchases = [`us-ww-${stream}`];
    state.subscriptions = [];
    const html = render();
    for (const tab of ["", "?tab=mock", "?tab=flashcards", "?tab=notes", "?tab=games"]) {
      expect(html).toContain(`href="/us/wastewater/${stream}${tab}"`);
    }
    expect(state.queryCalls.find(call => call.namespace === "flashcard").options.enabled).toBe(false);
    expect(html).not.toContain('href="/quiz"');
  });
  it("makes the personal empty state distinct from missing Team access", () => {
    state.subscriptions = [];
    const html = render();
    expect(html).toContain("No active individual passes or subscriptions");
    expect(html).toContain("Team licences and billing are separate");
    expect(html).not.toContain("Class 4 Wastewater Treatment Pass");
  });
  it("ordinary manager Account visits still take the team redirect path", () => {
    state.search = "";
    expect(render()).toContain("Opening your team dashboard");
    expect(render()).not.toContain("Manage Subscription");
  });
  it.each(["billing=Personal", "billing=personal&billing=team", "billing=personal&orgId=41"])("invalid query %s cannot bypass the manager route", search => {
    state.search = search;
    expect(render()).toContain("Opening your team dashboard");
  });
  it("the personal query never substitutes for verified authentication", () => {
    state.oauth = false; state.otp = null; state.manager = false;
    const html = render();
    expect(html).toContain("Sign In with Code");
    expect(html).not.toContain("Manage Subscription");
  });
  it("OAuth accounts do not enable the secondary OTP subscription query", () => {
    state.oauth = true;
    expect(render()).toContain("Manage Subscription");
    expect(state.queryCalls.find(call => call.procedure === "getMySubscriptionsForEmailSession").options.enabled).toBe(false);
  });
  it("Account always sends personal scope and validates the redirect through the helper", () => {
    expect(accountSource).toContain('createBillingPortal.mutate(\n      { scope: "personal" }');
    expect(accountSource).toContain("const managerDestination = managerAccountDestination(search)");
    expect(accountSource).toContain("if (!isManager || managerDestination === null) return");
    expect(accountSource).toContain("if (isManager && !isPersonalBilling)");
    expect(accountSource).toContain('const rawNext = isPersonalBilling ? "/account?billing=personal"');
  });
  it("Team keeps normal and recovery manager journeys on employer support without personal-billing diversions", () => {
    const recovery = teamSource.split("if (overviewQuery.error) {")[1].split("const overview = overviewQuery.data!;")[0];
    const dashboard = teamSource.split("const overview = overviewQuery.data!;")[1];
    expect(teamSource).not.toContain("/account?billing=personal");
    expect(teamSource).not.toContain("Individual billing &amp; passes");
    expect(recovery).toMatch(/<a href="mailto:abello@echeloninstitute\.ca"[^>]*>Contact team support<\/a>/);
    expect(dashboard).toMatch(/<a href="mailto:abello@echeloninstitute\.ca"[^>]*>Team support<\/a>/);
  });
  it("normal and recovery Team billing calls stay explicitly team-scoped", () => {
    expect(teamSource).toContain('billingPortal.mutate({ scope: "team", orgId: overview.orgId })');
    expect(teamSource).toContain('billingPortal.mutate({ ...orgInput, scope: "team" })');
    expect(teamSource).not.toContain("billingPortal.mutate(orgInput)");
  });
});

describe("sign-in intent and receipt recovery", () => {
  it.each([["next=%2Fteam", "Sign in to manage your team"], ["billing=personal", "Sign in for your receipts"]])("explains %s before asking for a code", (search, title) => {
    state.search = search;
    state.oauth = false;
    state.otp = null;
    const markup = render();
    expect(markup).toContain(title);
    expect(markup).toContain(search.startsWith("next") ? "Team access / Account" : "My purchases / Receipts");
    expect(markup).not.toContain("Learner access / Account");
    expect(markup).not.toContain("Browse Practice Passes");
    expect(markup).not.toContain("View your current passes");
  });
  it.each(["", "next=%2Fteams", "next=%2Fteam&next=%2Fteam", "next=https%3A%2F%2Fexample.test"])("keeps ordinary sign-in for %s", search => {
    state.search = search;
    state.otp = null;
    const markup = render();
    expect(markup).toMatch(/<h1[^>]*>Sign in<\/h1>/);
    expect(markup).toContain("Enter the email you bought with, or the one your team invited.");
    expect(markup).not.toContain("Sign in to manage your team");
    expect(markup).not.toContain("Sign in for your receipts");
  });
  it("keeps an empty personal receipt history above optional promotions", () => {
    const markup = render();
    expect(markup).toContain("No individual receipts yet");
    expect(markup.indexOf("No individual receipts yet")).toBeLessThan(markup.indexOf("Operator community"));
  });
});
