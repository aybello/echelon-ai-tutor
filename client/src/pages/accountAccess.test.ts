import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { wastewaterPaths, wastewaterProductKey } from "@shared/wastewaterPaths";
import { waterPracticeRoutes } from "@shared/usWaterPractice";
import { getAllCourses, getCourseByKey } from "@shared/courseRegistry";
import { matchedUSCourses, sharedUSCourses, US_STATE_CONFIGS } from "@shared/usExamRouting";
import { readTutorStudyLocale } from "@shared/usStudyContext";
import { getFormulaStudyLinks } from "@/lib/courseNavigation";
import { managerAccountDestination } from "@/lib/managerAccountRoute";
import { billingStudyReturn, billingStudySuffix, otpSuccessDestination, purchasedCourseNavigation, sanitizeAccountNext, sharedWpiStudyLinks } from "./accountAccess";

const state = vi.hoisted(() => ({
  slots: [] as unknown[], cursor: 0, search: "", oauth: false, otp: null as string | null,
  courses: [] as string[], manager: false, subscriptions: [] as any[],
  options: {} as Record<string, any>, serverLogout: vi.fn(), toastError: vi.fn(),
  mutations: {} as Record<string, ReturnType<typeof vi.fn>>,
  notify: vi.fn(), queryClient: { cancelQueries: vi.fn(), clear: vi.fn() },
}));
vi.mock("react", async importOriginal => ({
  ...await importOriginal<typeof import("react")>(),
  useState: (initial: unknown) => {
    const index = state.cursor++;
    if (!(index in state.slots)) state.slots[index] = typeof initial === "function" ? initial() : initial;
    return [state.slots[index], (value: unknown) => {
      state.slots[index] = typeof value === "function" ? value(state.slots[index]) : value;
    }];
  },
  useEffect: vi.fn(), useLayoutEffect: vi.fn(), useRef: (initial: unknown) => ({ current: initial }),
}));
// This direct-invocation harness mocks React hooks. Language reactivity is tested
// with the real provider and browser in siteLanguage.browser.test.ts.
vi.mock("@/lib/siteLanguage", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/siteLanguage")>(),
  useT: () => (english: string, _french: string) => english,
}));
vi.mock("wouter", () => ({
  Link: ({ children, ...props }: any) => React.createElement("a", props, children),
  useSearch: () => state.search,
}));
vi.mock("@/_core/hooks/useAuth", async () => {
  const { useLogout } = await import("@/_core/hooks/useLogout");
  return { useAuth: () => ({ isAuthenticated: state.oauth, logout: useLogout().logout }) };
});
vi.mock("@tanstack/react-query", () => ({ useQueryClient: () => state.queryClient }));
vi.mock("@shared/identityChange", () => ({
  IDENTITY_CHANGE_EVENT_KEY: "echelon.identity-change.event", notifyIdentityChange: () => state.notify(),
}));
vi.mock("sonner", () => ({ toast: { error: (...args: unknown[]) => state.toastError(...args) } }));
vi.mock("@/hooks/usePageMeta", () => ({ usePageMeta: vi.fn() }));
vi.mock("@/components/SiteNav", () => ({ default: () => null }));
vi.mock("@/components/LandingNav", () => ({ default: () => null }));
vi.mock("@/components/ExamDateTracker", () => ({ default: () => null }));
vi.mock("@/components/GamesPassButton", () => ({ default: () => null }));
vi.mock("@/components/PurchaseExamDatePrompt", () => ({ default: () => null }));
vi.mock("@/lib/googleAds", () => ({ adsMeasurement: () => null }));
vi.mock("../../../server/_core/env", () => ({ ENV: { isProduction: false } }));
vi.mock("../../../server/_core/access", () => ({ normalizeEmail: (email: string) => email.trim().toLowerCase() }));
vi.mock("@/lib/trpc", () => ({
  trpc: new Proxy({}, { get: (_target, namespace) => new Proxy({}, { get: (_target, procedure) => ({
    useQuery: () => {
      let data: unknown;
      if (namespace === "dashboardAuth") data = { email: state.otp };
      if (namespace === "access") data = { isManager: state.manager, accessibleCourses: state.courses.map(courseKey => ({ courseKey })), purchasedProductKeys: state.courses };
      if (namespace === "stripe" && procedure === "getMyPurchases") data = { purchases: [], unlockedExamTypes: state.courses };
      if (namespace === "stripe" && procedure === "operatorReceipts") data = [{
        id: 1, course: "Archived practice pass", createdAt: new Date("2025-06-01"), status: "paid", amount: 4900, currency: "cad",
      }];
      if (namespace === "stripe" && String(procedure).includes("getMySubscriptions")) data = { subscriptions: state.subscriptions, unlockedExamTypes: [] };
      if (namespace === "flashcard") data = { progress: {} };
      if (namespace === "teamFlex" && procedure === "myLicences") data = [];
      return { data, isFetching: false, isFetchedAfterMount: true, isError: false };
    },
    useMutation: (options: unknown) => {
      const key = `${String(namespace)}.${String(procedure)}`;
      state.options[key] = options;
      const mutate = state.mutations[key] ??= vi.fn();
      return { mutate, mutateAsync: state.serverLogout, isPending: false };
    },
  }) }) }),
}));

import { AccountContent } from "./Account";
const Account = () => AccountContent({ isCurrent: () => true, returning: false });
import OtpLogin from "./OtpLogin";
import { PurchaseConfirmation } from "./PurchaseSuccess";
const PurchaseSuccess = () => PurchaseConfirmation({ isCurrent: () => true, returning: false });
import { clearIdentityCookies } from "../../../server/_core/logout";
import { COOKIE_NAME } from "@shared/const";

function storage(initial: Record<string, string> = {}): Storage {
  const values = new Map(Object.entries(initial));
  return {
    get length() { return values.size; }, key: index => [...values.keys()][index] ?? null,
    getItem: key => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value); },
    removeItem: key => { values.delete(key); }, clear: () => values.clear(),
  };
}
function render(page: () => React.ReactElement) {
  state.cursor = 0;
  return page();
}
function html(page: () => React.ReactElement) { return renderToStaticMarkup(render(page)); }
function elements(tree: React.ReactNode): React.ReactElement<any>[] {
  if (Array.isArray(tree)) return tree.flatMap(elements);
  if (!React.isValidElement<{ children?: React.ReactNode }>(tree)) return [];
  return [tree, ...elements(tree.props.children)];
}
const receipt = (overrides = {}) => ({
  paid: true, productKey: "class3-water-dist", email: "learner@example.test", requiresSignIn: true,
  accessExpiresAt: new Date("2030-01-01"), fulfillmentPending: false, purchaseCurrent: null, ...overrides,
});
function verifiedPurchase(overrides = {}) {
  render(PurchaseSuccess);
  state.options["stripe.verifySession"].onSuccess(receipt(overrides));
  return html(PurchaseSuccess);
}

beforeEach(() => {
  vi.resetAllMocks(); vi.useFakeTimers();
  state.slots = []; state.cursor = 0; state.search = ""; state.oauth = false; state.otp = null;
  state.courses = []; state.manager = false; state.subscriptions = []; state.options = {}; state.mutations = {};
  const local = storage({ echelon_trial_email: "learner@example.test", echelon_access_token: "old", theme: "light" });
  const session = storage({ "echelon.session": "old" });
  vi.stubGlobal("React", React); vi.stubGlobal("localStorage", local);
  vi.stubGlobal("window", { localStorage: local, sessionStorage: session, location: {
    search: "?session_id=cs_fixture&product=oit", href: "", replace: vi.fn(), assign: vi.fn(),
  } });
  state.serverLogout.mockResolvedValue({ success: true });
  state.queryClient.cancelQueries.mockResolvedValue(undefined);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("canonical purchased-course destinations", () => {
  it("shows a paid receipt after expiry without granting access or routing the learner to Teams", () => {
    state.search = "billing=personal";
    state.otp = "buyer@example.test";
    const result = html(Account);
    expect(result).toContain("Archived practice pass");
    expect(result).toContain("Download PDF");
    expect(result).toContain("No active individual passes");
    expect(result).not.toContain("Return to team dashboard");
    expect(result).not.toContain("learner@example.test");
  });
  it("keeps receipts hidden until the buyer signs in", () => {
    state.search = "billing=personal";
    const result = html(Account);
    expect(result).not.toContain("Archived practice pass");
    expect(result).not.toContain("Download PDF");
  });
  it.each([true, false])("allows a verified buyer to get payment evidence independent of current access (%s)", current => {
    const result = verifiedPurchase({ requiresSignIn: false, purchaseCurrent: current, receiptPurchaseId: 24 });
    expect(result).toContain("Download PDF");
    expect(result).toContain("/account?billing=personal");
  });
  it("routes a guest through sign-in without providing a download", () => {
    const result = verifiedPurchase({ email: "", requiresSignIn: true });
    expect(result).toContain("Sign in with your checkout email to get your receipt");
    expect(result).not.toContain("Download PDF");
  });
  it.each([{ freeOrder: true }, { fulfillmentPending: true }, { requiresSignIn: false, purchaseCurrent: false }])(
    "does not advertise a receipt on a free, pending or reversed confirmation", overrides => {
      expect(verifiedPurchase(overrides)).not.toContain("Need a receipt for work?");
    },
  );
  it.each([
    ["AZ", matchedUSCourses(US_STATE_CONFIGS.AZ).map(course => course.courseKey)],
    ["SD", ["us-class1-water", "us-class1-water-dist"]],
    ["SC", ["wpi-class4-water", "wpi-class4-water-dist", "wpi-class4-wastewater"]],
  ] as const)("keeps the %s format through the US account and shared formula sheet", (code, eligible) => {
    window.location.host = "echelonpass.com";
    state.otp = "learner@example.test";
    state.search = `country=US&state=${code}&token=ignore`;
    if (code === "AZ") expect(eligible).toHaveLength(16);
    state.courses = [...eligible, "wpi-class1-water", "wpi-class1-water-dist", "us-texas-class-d-water"];
    if (code !== "AZ") state.courses.push("wpi-class4-water-coll");
    const links = elements(render(Account)).map(item => item.props.href).filter(Boolean);
    for (const key of eligible) {
      const course = getCourseByKey(key)!;
      const context = `country=US&state=${code}`;
      const formula = `course=${key}&${context}`;
      expect(links).toContain(`${course.quizPath}?${context}`);
      expect(links).toContain(`${course.mockExamPath}?${context}`);
      expect(links).toContain(`${course.flashcardPath}?${context}`);
      expect(links).toContain(`${course.formulaPath}?${formula}`);
      const study = getFormulaStudyLinks(course.formulaPath!, formula);
      expect(study.practiceHref).toBe(`${course.quizPath}?${context}`);
      expect(study.mockHref).toBe(`${course.mockExamPath}?${context}`);
    }
    if (code !== "AZ") expect(links).toContain("/wpi-class4-water-coll-mock?country=US");
    expect(links).toContain("/wpi-class1-water-mock");
    expect(links).toContain("/wpi-class1-water-dist-mock");
    expect(links).toContain("/us-texas-class-d-water-mock");
  });

  it.each(["", "country=US", "country=US&state=SC", "country=US&state=SD&state=SC"])(
    "keeps Class I water links unchanged without a matching regional selection (%s)", search => {
      window.location.host = "echelonpass.com";
      state.otp = "learner@example.test";
      state.search = search;
      state.courses = ["us-class1-water", "us-class1-water-dist"];
      const links = elements(render(Account)).map(item => item.props.href);
      for (const key of state.courses) {
        expect(links).toContain(`/${key}`);
        expect(links).toContain(`/${key}-mock`);
      }
    },
  );

  it.each(["OR", "NV"])("retains %s only on eligible wastewater passes in a mixed US account", code => {
    window.location.host = "echelonpass.com";
    state.otp = "learner@example.test";
    state.search = `country=US&state=${code}&next=%2Fdashboard&token=ignore`;
    state.courses = ["wpi-class1-wastewater", "wpi-class2-wastewater", "wpi-class4-water-coll", "wpi-class2-water"];
    const links = elements(render(Account)).map(item => item.props.href).filter(Boolean);
    for (const key of state.courses) {
      const course = getCourseByKey(key)!;
      const eligible = key !== "wpi-class2-water" && !(code === "NV" && key === "wpi-class1-wastewater");
      const context = "country=US" + (eligible ? `&state=${code}` : "");
      expect(links).toContain(`${course.quizPath}?${context}`);
      expect(links).toContain(`${course.mockExamPath}?${context}`);
    }
  });

  it.each(["state=OR", "country=US&state=NV&state=OR", "country=US&state=OR&province=NS", "country=US&country=CA&state=NV"])(
    "ignores ambiguous or incomplete regional hints on a US account (%s)", search => {
      window.location.host = "echelonpass.com";
      state.otp = "learner@example.test";
      state.search = search;
      state.courses = ["wpi-class2-wastewater"];
      const links = elements(render(Account)).map(item => item.props.href);
      expect(links).toContain("/wpi-class2-wastewater-mock?country=US");
    },
  );

  it("restores US tutor context for every shared WPI course on the US account page", () => {
    window.location.host = "www.echelonpass.com";
    state.otp = "learner@example.test";
    const shared = sharedUSCourses().filter(course => course.examFamily === "western");
    expect(shared.length).toBeGreaterThan(0);
    state.courses = shared.map(course => course.courseKey);
    const links = elements(render(Account)).map(item => item.props.href).filter(Boolean);
    for (const course of shared) {
      for (const path of [course.quizPath, course.mockExamPath, course.flashcardPath]) {
        expect(links).toContain(`${path}?country=US`);
      }
      const formula = links.find(href => href.startsWith(`${course.formulaPath}?`) &&
        new URLSearchParams(href.split("?")[1]).get("course") === course.courseKey);
      expect(formula, course.courseKey).toBeTruthy();
      const study = getFormulaStudyLinks(course.formulaPath!, formula.split("?")[1]);
      expect(study.practiceHref).toBe(`${course.quizPath}?country=US`);
    }
  });
  it.each([true, false])("keeps the verified WPI course and US context after checkout (OTP %s)", requiresSignIn => {
    window.location.host = "echelonpass.com:443";
    window.location.search = "?session_id=cs_fixture&product=oit&state=TX&next=https://example.invalid";
    const productKey = "wpi-class2-wastewater";
    const markup = verifiedPurchase({ productKey, requiresSignIn, purchaseCurrent: !requiresSignIn });
    for (const path of ["/wpi-class2-wastewater", "/wpi-class2-wastewater-mock"]) {
      const destination = `${path}?country=US`;
      const href = requiresSignIn ? `/login/otp?next=${encodeURIComponent(destination)}` : destination;
      expect(markup).toContain(`href="${href}"`);
      const next = requiresSignIn ? new URLSearchParams(href.split("?")[1]).get("next")! : href;
      expect(readTutorStudyLocale(productKey, otpSuccessDestination(next, false).split("?")[1])).toEqual({ usCountry: "US" });
    }
  });
  it.each(["echeloninstitute.ca", "echelonpass.com.invalid", "echelonpass.com:8080"])(
    "ignores US URL hints on %s for account and purchase links", host => {
      window.location.host = host;
      state.search = "country=US&state=AZ";
      window.location.search = "?session_id=cs_fixture&" + state.search;
      const productKey = "wpi-class2-water";
      state.otp = "learner@example.test";
      state.courses = [productKey];
      expect(html(Account)).toContain('href="/wpi-class2-water"');
      state.slots = [];
      expect(verifiedPurchase({ productKey })).toContain('href="/login/otp?next=%2Fwpi-class2-water"');
    },
  );
  it("leaves Canadian-only WPI and Ontario courses unchanged on a US account", () => {
    window.location.host = "echelonpass.com";
    state.otp = "learner@example.test";
    state.courses = ["wpi-class1-water", "wpi-class1-water-dist", "class2-water"];
    const markup = html(Account);
    for (const key of state.courses) expect(markup).toContain(`href="${getCourseByKey(key)!.quizPath}"`);
  });
  it.each([1, 2, 3, 4].flatMap(level => [`class${level}-water-dist`, `class${level}-wastewater-coll`]))("uses the registry paths and label for %s", key => {
    const course = getCourseByKey(key)!;
    const navigation = purchasedCourseNavigation(key)!;
    expect(navigation.courseKey).toBe(key);
    expect(navigation.links).toEqual([
      { label: `${course.displayName} — Practice Quiz`, path: course.quizPath },
      { label: `${course.displayName} — Mock Exam`, path: course.mockExamPath },
    ]);
    expect(navigation.links.every(link => link.path !== "/quiz")).toBe(true);
  });
  it("keeps every canonical course destination in sync without granting access", () => {
    for (const course of getAllCourses()) {
      const navigation = purchasedCourseNavigation(course.productKey);
      expect(navigation?.links[0].path).toBe(course.quizPath);
      expect(navigation?.links[1].path).toBe(course.mockExamPath);
    }
    for (const unknown of ["", "not-a-product", "__proto__", "class1", "bundle-water"]) {
      expect(purchasedCourseNavigation(unknown)).toBeNull();
    }
  });
  it.each([true, false])("bypasses study setup for a verified multi-state pass (OTP %s)", requiresSignIn => {
    window.location.host = "echelonpass.com";
    window.location.search = "?session_id=cs_fixture&product=oit&state=TX";
    const markup = verifiedPurchase({ productKey: "us-ww-treatment", requiresSignIn, purchaseCurrent: !requiresSignIn, checkoutState: "NY", receiptPurchaseId: requiresSignIn ? undefined : 24 });
    expect(markup).toContain('href="/account?billing=personal&amp;country=US&amp;state=NY&amp;billingCourse=us-ww-treatment"');
    for (const tab of ["practice", "mock"]) {
      const href = `/us/wastewater/treatment?state=NY&tab=${tab}`;
      expect(markup).toContain(requiresSignIn ? `/login/otp?next=${encodeURIComponent(href)}` : href.replace("&", "&amp;"));
    }
    expect(markup).not.toMatch(/activate\/|Continue to Study Setup|state=TX/);
  });
  it("keeps a guest on the browsed edition without returning account metadata", () => {
    window.location.host = "echelonpass.com";
    window.location.search = "?session_id=cs_fixture&studyState=NY";
    const guest = { productKey: "us-ww-collection", requiresSignIn: true, purchaseCurrent: null };
    expect(verifiedPurchase(guest)).toContain(encodeURIComponent("/us/wastewater/collection?state=NY&tab=practice"));
    for (const hint of ["TX", "NY&studyState=CT", "CA"]) {
      window.location.search = "?session_id=cs_fixture&studyState=" + hint;
      expect(verifiedPurchase(guest)).toContain(encodeURIComponent("/us/wastewater/collection"));
      expect(verifiedPurchase(guest)).not.toContain("state%3D");
    }
  });
  it.each([
    ["abc-water-treatment", "MD"], ["abc-water-treatment", "NH"],
    ["abc-water-distribution", "NH"], ["abc-water-distribution", "VA"],
  ])("returns %s / %s buyers to practice, mock and study setup after sign-in", (productKey, code) => {
    window.location.host = "echelonpass.com";
    window.location.search = "?session_id=cs_fixture&studyState=" + code;
    const guest = verifiedPurchase({ productKey, requiresSignIn: true, email: "" });
    window.location.search = "?session_id=cs_fixture&studyState=" + (code === "NH" ? "MD" : "NH");
    const buyer = verifiedPurchase({ productKey, requiresSignIn: false, purchaseCurrent: true, checkoutState: code, receiptPurchaseId: 24 });
    for (const tool of ["practice", "mock"]) {
      const href = `/us/${tool}/${productKey}?country=US&state=${code}`;
      expect(guest).toContain(`href="/login/otp?next=${encodeURIComponent(href)}"`);
      expect(buyer).toContain(`href="${href.replace("&", "&amp;")}"`);
    }
    for (const markup of [guest, buyer]) {
      expect(markup).toContain(`href="/account?billing=personal&amp;country=US&amp;state=${code}&amp;billingCourse=${productKey}"`);
      expect(markup).toContain(`href="/activate/${productKey}?country=US&amp;state=${code}"`);
    }
  });
  it.each(["us-class1-water", "wpi-class2-water-dist", "wpi-class4-wastewater"])(
    "preserves Missouri practice, timed mock and setup links for %s after guest checkout", productKey => {
      vi.setSystemTime(new Date("2027-01-01T06:00:00Z"));
      window.location.host = "www.echelonpass.com:443";
      window.location.search = "?session_id=cs_fixture&studyState=MO&next=https://example.invalid&token=private";
      const guest = verifiedPurchase({ productKey, requiresSignIn: true, email: "" });
      const buyer = verifiedPurchase({ productKey, requiresSignIn: false, purchaseCurrent: true, checkoutState: "MO" });
      const course = getCourseByKey(productKey)!;
      for (const path of [course.quizPath, course.mockExamPath]) {
        const href = path + "?country=US&state=MO";
        expect(guest).toContain(`href="/login/otp?next=${encodeURIComponent(href)}"`);
        expect(buyer).toContain(`href="${href.replace("&", "&amp;")}"`);
      }
      for (const markup of [guest, buyer]) {
        expect(markup).toContain(`href="/activate/${productKey}?country=US&amp;state=MO"`);
        expect(markup).not.toMatch(/example.invalid|token=private/);
      }
    },
  );

  it("keeps Alaska timing on guest checkout, authenticated return and setup for a shared WPI pass", () => {
    const productKey = "wpi-class2-water-coll";
    const course = getCourseByKey(productKey)!;
    window.location.host = "echelonpass.com";
    window.location.search = "?session_id=cs_fixture&studyState=AK";
    const guest = verifiedPurchase({ productKey, requiresSignIn: true, email: "" });
    for (const path of [course.quizPath, course.mockExamPath]) {
      expect(guest).toContain(encodeURIComponent(path + "?country=US&state=AK"));
    }
    expect(guest).toContain(`href="/activate/${productKey}?country=US&amp;state=AK"`);
    window.location.search = "?session_id=cs_fixture&studyState=TX";
    expect(verifiedPurchase({ productKey, requiresSignIn: true, email: "" })).not.toContain("state%3DTX");
    expect(verifiedPurchase({ productKey, requiresSignIn: false, purchaseCurrent: true, checkoutState: "AK" }))
      .toContain(course.mockExamPath + "?country=US&amp;state=AK");
  });

  it("drops early, duplicate, off-site and mismatched Missouri return hints", () => {
    const host = "echelonpass.com";
    const key = "wpi-class2-water-dist";
    for (const [authority, productKey, hint, time] of [
      [host, key, "MO", "2027-01-01T05:59:59.999Z"],
      [host, key, "MO&studyState=AZ"],
      [host, "us-class1-water-dist", "MO"],
      [host, "wpi-class4-water-coll", "MO"],
      [host, "mo-water-distribution", "MO"],
      ["echeloninstitute.ca", key, "MO"],
      ["echelonpass.com.invalid", key, "MO"],
    ]) {
      vi.setSystemTime(new Date(time ?? "2027-01-01T06:00:00Z"));
      window.location.host = authority;
      window.location.search = "?session_id=cs_fixture&studyState=" + hint;
      const guest = verifiedPurchase({ productKey, requiresSignIn: true, email: "" });
      expect(guest).not.toMatch(/state%3DMO|state=MO/);
    }
  });
  it("ignores duplicate, nonparticipating and off-site guest hints on a shared water pass", () => {
    for (const [host, hint] of [["echelonpass.com", "VA"], ["echelonpass.com", "MD&studyState=NH"], ["echeloninstitute.ca", "MD"]]) {
      window.location.host = host;
      window.location.search = "?session_id=cs_fixture&studyState=" + hint;
      const markup = verifiedPurchase({ productKey: "abc-water-treatment", requiresSignIn: true, email: "" });
      expect(markup).toContain(encodeURIComponent("/us/practice/abc-water-treatment"));
      expect(markup).not.toMatch(/state%3D|state=/);
    }
  });
  it("uses the verified product, not the URL hint, and preserves each OTP course next", () => {
    const markup = verifiedPurchase({ email: "", purchaseCurrent: null, accessExpiresAt: null });
    expect(markup).toContain("check current access");
    expect(markup).toContain("No payment is needed to check access.");
    expect(markup).not.toContain("You do not need to purchase again.");
    expect(markup).not.toMatch(/unlimited practice through|permanent-access terms|does not provide current access/i);
    expect(markup).toContain('href="/login/otp?next=%2Fclass3-water-dist"');
    expect(markup).toContain('href="/login/otp?next=%2Fclass3-water-dist-mock"');
    expect(markup).toContain('href="/activate/class3-water-dist"');
    expect(markup).toContain("Class 3 Water Distribution and Supply");
    expect(markup).not.toContain('next=%2Fquiz');
    state.options["stripe.verifySession"].onError();
    expect(html(PurchaseSuccess)).toContain("Payment Successful!");
    expect(html(PurchaseSuccess)).toContain("%2Fclass3-water-dist");
  });
  it.each([
    { expiry: new Date('2030-01-01T00:00:00Z'), terms: 'unlimited practice through' },
    { expiry: null, terms: 'permanent-access terms remain unchanged' },
  ])('opens current signed-in courses with $terms', ({ expiry, terms }) => {
    const markup = verifiedPurchase({ requiresSignIn: false, email: 'buyer@echelon.test', productKey: 'class2-wastewater-coll', purchaseCurrent: true, accessExpiresAt: expiry });
    expect(markup).toContain(terms);
    expect(markup).toContain('href="/class2-wastewater-coll"');
    expect(markup).toContain('href="/class2-wastewater-coll-mock"');
    expect(markup).toContain('href="/activate/');
  });

  it.each([null, new Date('2030-01-01T00:00:00Z')])('routes a non-current recorded receipt to account (expiry %s)', accessExpiresAt => {
    const markup = verifiedPurchase({ requiresSignIn: false, email: 'buyer@echelon.test', purchaseCurrent: false, accessExpiresAt });
    expect(markup).toContain('Your payment has been recorded.');
    expect(markup).toContain('This purchase does not provide current access.');
    expect(markup).toContain('href="/account"');
    expect(markup).not.toContain('href="/class3-water-dist');
    expect(markup).not.toContain('next=%2Fclass3-water-dist');
    expect(markup).not.toContain('/activate/');
    expect(markup).not.toMatch(/unlimited practice through|permanent-access terms/i);
  });
  it.each(["", "unknown-product"])("falls back to account, never OIT or setup, for %s", productKey => {
    const markup = verifiedPurchase({ productKey });
    expect(markup).toContain('href="/login/otp?next=%2Faccount"');
    expect(markup).toContain("contact support");
    expect(markup).not.toContain("/activate/");
    expect(markup).not.toContain("%2Fquiz");
  });
  it("keeps pending fulfillment from presenting course access or study setup", () => {
    const markup = verifiedPurchase({ fulfillmentPending: true });
    expect(markup).toContain("Your payment is confirmed");
    expect(markup).not.toContain("/activate/");
    expect(markup).not.toContain("%2Fclass3-water-dist");
  });
});

describe("verified OTP destinations and neutral inbox instructions", () => {
  it.each(["/recruitment/11111111-1111-4111-8111-111111111111", "/account", "/recruitment/not-an-id"])(
    "binds canonical recruitment destination only through request, verification and resend (%s)", next => {
      window.location.search = `?email=applicant%40example.test&next=${encodeURIComponent(next)}`;
      let tree = render(OtpLogin);
      elements(tree).find(element => element.type === "form")!.props.onSubmit({ preventDefault: vi.fn() });
      const scope = next.endsWith("11111111-1111-4111-8111-111111111111") ? { assignmentId: "11111111-1111-4111-8111-111111111111" } : {};
      expect(state.mutations["emailOtp.requestOtp"]).toHaveBeenLastCalledWith({ email: "applicant@example.test", ...scope, locale: "en" });
      state.options["emailOtp.requestOtp"].onSuccess({ sent: true });
      tree = render(OtpLogin);
      const pasteTarget = elements(tree).find(element => element.props.onPaste)!;
      pasteTarget.props.onPaste({ preventDefault: vi.fn(), clipboardData: { getData: () => "314159" } });
      expect(state.mutations["emailOtp.verifyOtp"]).toHaveBeenLastCalledWith({ email: "applicant@example.test", code: "314159", ...scope });
      tree = render(OtpLogin);
      elements(tree).find(element => element.type === "form")!.props.onSubmit({ preventDefault: vi.fn() });
      expect(state.mutations["emailOtp.verifyOtp"]).toHaveBeenLastCalledWith({ email: "applicant@example.test", code: "314159", ...scope });
      elements(tree).find(element => element.type === "button" && String(element.props.children).startsWith("Resend"))!.props.onClick();
      expect(state.mutations["emailOtp.requestOtp"]).toHaveBeenLastCalledWith({ email: "applicant@example.test", ...scope, locale: "en" });
    },
  );

  it("defaults learners to account and managers to team while keeping explicit destinations", () => {
    expect(otpSuccessDestination("", false)).toBe("/account");
    expect(otpSuccessDestination("", true)).toBe("/team");
    for (const next of ["/class4-water-dist", "/class2-wastewater-coll-mock", "/team/billing", "/account?billing=personal"]) {
      expect(otpSuccessDestination(next, false)).toBe(next);
      expect(otpSuccessDestination(next, true)).toBe(next);
    }
    expect(managerAccountDestination("next=%2Fteam%2Fbilling")).toBe("/team/billing");
    expect(managerAccountDestination("billing=personal")).toBeNull();
  });
  it.each(["https://example.test", "//example.test", "/\\example.test", "/%5cexample.test", "/%2fexample.test", "/\n/other", "/%0d%0aother", "/bad%", "/javascript:bad"])("rejects unsafe next %j", next => {
    expect(sanitizeAccountNext(next)).toBe("");
    expect(otpSuccessDestination(next, false)).toBe("/account");
  });
  it.each([
    ["", false, "/account", "Go to My Account"],
    ["", true, "/team", "Go to Team Dashboard"],
    ["/class2-wastewater-coll", false, "/class2-wastewater-coll", "Continue"],
    ["/team/billing", true, "/team/billing", "Go to Team Dashboard"],
    ["/account?billing=personal", true, "/account?billing=personal", "Go to My Account"],
  ] as const)("uses the same hard destination for timer and success action (%s, manager %s)", (next, isManager, destination, label) => {
    window.location.search = `?next=${encodeURIComponent(next)}`;
    render(OtpLogin);
    state.options["emailOtp.verifyOtp"].onSuccess({ valid: true, isManager, email: "learner@example.test", examTypes: [] });
    const markup = html(OtpLogin);
    expect(markup).toContain(`href="${destination.replaceAll("&", "&amp;")}"`);
    expect(markup).toContain(label);
    vi.advanceTimersByTime(2500);
    expect(window.location.assign).toHaveBeenCalledWith(destination);
  });
  it("uses purchase/invitation email and never promises delivery for an unknown account", () => {
    const entry = html(OtpLogin);
    expect(entry).toContain("email used at checkout or invited by your team");
    expect(entry).toContain("If it matches an eligible account");
    expect(entry).not.toContain("instantly");
    state.options["emailOtp.requestOtp"].onSuccess({ sent: true });
    const code = html(OtpLogin);
    expect(code).toContain("Check your inbox for a six-digit sign-in code");
    expect(code).toContain("If no code arrives");
    expect(code).not.toContain("We sent");
  });
  it("Account forwards a safe explicit course next through OTP", () => {
    state.search = "?next=%2Fclass4-water-dist";
    const form = elements(render(Account)).find(element => element.type === "form")!;
    form.props.onSubmit({ preventDefault: vi.fn() });
    expect(window.location.href).toBe("/login/otp?email=learner%40example.test&next=%2Fclass4-water-dist");
  });
});

describe("account switching reuses the existing complete logout", () => {
  it.each(["oauth", "email"] as const)("clears %s identity from both active and empty account switch buttons", async identity => {
    for (const active of [false, true]) {
      state.slots = []; state.cursor = 0;
      state.oauth = identity === "oauth"; state.otp = identity === "email" ? "learner@example.test" : null;
      state.courses = active ? ["class2-water"] : [];
      localStorage.setItem("echelon_subscription_email", "learner@example.test");
      localStorage.setItem("echelon_access_token", "old");
      window.sessionStorage.setItem("echelon.session", "old");
      const button = elements(render(Account)).find(element => element.type === "button" && element.props.children === "Sign out and use a different email")!;
      expect(button).toBeTruthy();
      await button.props.onClick();
      expect(state.serverLogout).toHaveBeenCalled();
      expect(state.queryClient.cancelQueries).toHaveBeenCalled();
      expect(state.queryClient.clear).toHaveBeenCalled();
      expect(localStorage.getItem("echelon_subscription_email")).toBeNull();
      expect(localStorage.getItem("echelon_access_token")).toBeNull();
      expect(window.sessionStorage.getItem("echelon.session")).toBeNull();
      expect(localStorage.getItem("theme")).toBe("light");
      expect(window.location.replace).toHaveBeenCalledWith("/account");
      state.oauth = false; state.otp = null; state.slots = [];
      expect(html(Account)).toContain("Sign In with Code");
    }
  });
  it("does not claim to switch email when server logout fails", async () => {
    state.otp = "learner@example.test";
    state.serverLogout.mockRejectedValue(Error("offline"));
    const button = elements(render(Account)).find(element => element.type === "button" && element.props.children === "Sign out and use a different email")!;
    await button.props.onClick();
    expect(state.toastError).toHaveBeenCalled();
    expect(state.queryClient.clear).not.toHaveBeenCalled();
    expect(localStorage.getItem("echelon_access_token")).toBe("old");
    expect(window.location.replace).not.toHaveBeenCalled();
  });
  it("the unchanged logout endpoint clears OAuth and verified-email cookies", () => {
    const clearCookie = vi.fn();
    clearIdentityCookies({ protocol: "https", headers: {} } as any, { clearCookie } as any);
    expect(clearCookie).toHaveBeenCalledWith(COOKIE_NAME, expect.objectContaining({ path: "/", secure: true }));
    expect(clearCookie).toHaveBeenCalledWith("echelon_dashboard_session", { path: "/" });
    const source = readFileSync(new URL("../../../server/routers.ts", import.meta.url), "utf8");
    expect(source).toMatch(/logout: publicProcedure\.mutation\([\s\S]*?clearIdentityCookies\(ctx\.req, ctx\.res\)/);
  });
  it("describes inactive access accurately and labels Ontario without EOCP", () => {
    state.otp = "learner@example.test";
    expect(html(Account)).toContain("No active passes or subscriptions");
    expect(html(Account)).toContain("Access may have expired or become inactive");
    expect(html(Account)).not.toContain("No purchases found");
    state.courses = ["class2-water"];
    state.subscriptions = [{ id: 1, orgId: null, tier: "class1", province: "ontario", currentPeriodEnd: new Date("2030-01-01") }];
    expect(html(Account)).toContain("Ontario");
    expect(html(Account)).not.toContain("EOCP");
  });
});

describe("personal receipts and state-specific study links", () => {
  const authority = "echelonpass.com";
  const key = "wpi-class2-water-coll";
  const scope = "billing=personal&country=US&state=AZ&billingCourse=" + key;

  it.each(wastewaterPaths)("resumes $code $stream from the receipt after sign-in and still offers the state directory", ({ stream, code }) => {
    window.location.host = authority;
    const key = wastewaterProductKey(stream);
    const suffix = "&country=US&state=" + code + "&billingCourse=" + key;
    expect(billingStudySuffix(key, code, authority)).toBe(suffix);
    expect(billingStudyReturn("billing=personal" + suffix + "&session_id=private", authority)).toBe(suffix);
    state.search = "billing=personal" + suffix;
    state.otp = "learner@example.test";
    state.courses = ["us-ww-treatment", "us-ww-collection"];
    const links = elements(render(Account)).map(item => item.props.href).filter(Boolean);
    const path = "/us/wastewater/" + stream;
    expect(links).toContain(path);
    for (const tab of ["practice", "mock", "flashcards", "notes", "games"]) {
      expect(links).toContain(path + "?state=" + code + "&tab=" + tab);
    }
    const other = stream === "treatment" ? "collection" : "treatment";
    expect(links.some(link => link.startsWith("/us/wastewater/" + other) && link.includes("state="))).toBe(false);
    expect(links.some(link => link.includes("private") || link.includes("billingCourse="))).toBe(false);
  });

  it.each(["echelonpass.com", "echeloninstitute.ca"])("opens owned Québec tools independently of a signed wastewater return on %s", host => {
    window.location.host = host;
    state.otp = "learner@example.test";
    state.courses = ["us-ww-treatment", "class2-water", "qc-opa", "legacy-pass", "qc-ow3"];
    const path = "/us/wastewater/treatment";
    state.search = "next=" + encodeURIComponent(path + "?state=NY&tab=practice&grade=3A");
    const links = elements(render(Account)).map(item => item.props.href).filter(Boolean);
    expect(links.filter(href => href.startsWith("/quebec/"))).toEqual([
      "/quebec/pratique/qc-opa", "/quebec/examen/qc-opa", "/quebec/cartes/qc-opa",
    ]);
    expect(links).toContain("/class2-water");
    expect(links).toContain(path);
    if (host === "echelonpass.com") {
      expect(links).toContain(path + "?state=NY&tab=mock&grade=3A");
    } else {
      expect(links.some(href => href.includes("state="))).toBe(false);
    }
    const markup = html(Account);
    expect(markup).toContain("(OPA)");
    expect(markup).not.toContain(">qc-opa<");
    expect(markup).toContain(">legacy-pass<");
  });

  it("opens Québec tools only for owned active courses and keeps other passes separate", () => {
    state.otp = "learner@example.test";
    state.courses = ["class2-water", "qc-opa", "legacy-pass", "qc-ow3"];
    const links = elements(render(Account)).map(item => item.props.href).filter(Boolean);
    expect(links.filter(href => href.startsWith("/quebec/"))).toEqual([
      "/quebec/pratique/qc-opa", "/quebec/examen/qc-opa", "/quebec/cartes/qc-opa",
    ]);
    expect(links).toContain("/class2-water");
    const markup = html(Account);
    expect(markup).toContain("(OPA)");
    expect(markup).not.toContain(">qc-opa<");
    expect(markup).toContain(">legacy-pass<");
  });

  it("uses the active Québec registry for owned courses, including personal billing", () => {
    state.otp = "learner@example.test";
    state.search = "billing=personal";
    const active = getAllCourses().filter(course => course.examFamily === "qc-state" && course.isActive);
    expect(active.length).toBeGreaterThan(0);
    state.courses = active.map(course => course.courseKey);
    const links = elements(render(Account)).map(item => item.props.href).filter(Boolean);
    for (const course of active) {
      expect(links).toContain(course.quizPath);
      expect(links).toContain(course.mockExamPath);
      if (course.flashcardPath) expect(links).toContain(course.flashcardPath);
    }
  });

  it.each(wastewaterPaths)("keeps the $code $stream account return separate from personal billing", ({ stream, code }) => {
    window.location.host = authority;
    state.otp = "learner@example.test";
    state.courses = ["us-ww-treatment", "us-ww-collection"];
    const path = "/us/wastewater/" + stream;
    const grade = code === "NY" ? "&grade=" + (stream === "treatment" ? "3A" : "2") : "";
    state.search = "next=" + encodeURIComponent(path + "?state=" + code + "&tab=practice" + grade);
    const links = elements(render(Account)).map(item => item.props.href).filter(Boolean);
    expect(links).toContain(path);
    for (const tab of ["practice", "mock", "flashcards", "notes", "games"]) {
      expect(links).toContain(path + "?state=" + code + "&tab=" + tab + grade);
    }
    expect(links.some(link => link.includes("state=") && !link.startsWith(path + "?"))).toBe(false);
  });

  it("rejects ambiguous, unrelated or non-US account returns", () => {
    state.otp = "learner@example.test";
    state.courses = ["us-ww-treatment"];
    const path = "/us/wastewater/treatment?state=NY&tab=practice";
    const good = "next=" + encodeURIComponent(path + "&grade=3A");
    for (const search of [good + "&" + good, good + "&province=ON", good + "&billingCourse=us-ww-treatment",
      "next=" + encodeURIComponent(path + "&state=NY"), "next=" + encodeURIComponent(path + "&grade=5A"),
      "next=" + encodeURIComponent(path.replace("treatment", "collection")), good]) {
      window.location.host = search === good ? "echeloninstitute.ca" : authority;
      state.search = search;
      const links = elements(render(Account)).map(item => item.props.href).filter(Boolean);
      expect(links.some(link => link.includes("state="))).toBe(false);
    }
  });

  it.each(waterPracticeRoutes)("restores the $state guide only for the purchased $courseKey", ({ courseKey, state: code, stream }) => {
    const suffix = "&country=US&state=" + code + "&billingCourse=" + courseKey;
    window.location.host = "www.echelonpass.com";
    expect(billingStudySuffix(courseKey, code, window.location.host)).toBe(suffix);
    expect(billingStudyReturn("billing=personal" + suffix, window.location.host)).toBe(suffix);
    state.search = "billing=personal" + suffix;
    state.otp = "learner@example.test";
    state.courses = ["abc-water-treatment", "abc-water-distribution"];
    const links = elements(render(Account)).map(item => item.props.href).filter(Boolean);
    expect(links.filter(link => link.includes("lesson="))).toEqual([
      `/us/courses?state=${code}&stream=${stream}&lesson=${courseKey}`,
    ]);
    const course = getCourseByKey(courseKey)!;
    for (const path of [course.quizPath, course.mockExamPath, course.flashcardPath].filter(Boolean)) {
      expect(links).toContain(path + "?country=US&state=" + code);
    }
    if (course.formulaPath) expect(links).toContain(course.formulaPath + "?country=US&state=" + code + "&course=" + courseKey);
    const other = courseKey.endsWith("treatment") ? "abc-water-distribution" : "abc-water-treatment";
    expect(links).toContain(getCourseByKey(other)!.quizPath);
  });

  it.each([
    ["us-ww-treatment", "VA"], ["us-ww-collection", "TX"], ["abc-water-treatment", "VA"],
    ["abc-water-distribution", "MD"], ["class1-water", "NH"], ["tx-water-a", "TX"],
  ])("ignores unsupported billing state for %s / %s", (key, code) => {
    expect(billingStudySuffix(key, code, authority)).toBe("");
    expect(billingStudyReturn("billing=personal&country=US&state=" + code + "&billingCourse=" + key, authority)).toBe("");
  });

  it.each(["us-ww-treatment", "abc-water-treatment"])("keeps an ambiguous or non-US receipt for %s unscoped", key => {
    const search = "billing=personal&country=US&state=MD&billingCourse=" + key;
    expect(billingStudySuffix(key, "MD", "echeloninstitute.ca")).toBe("");
    expect(billingStudyReturn(search, "echeloninstitute.ca")).toBe("");
    window.location.host = authority;
    state.otp = "learner@example.test";
    state.courses = [key];
    for (const extra of ["&province=ON", "&state=MD", "&billingCourse=" + key, "&country=US"]) {
      state.search = search + extra;
      expect(billingStudyReturn(state.search, authority)).toBe("");
      const hrefs = elements(render(Account)).map(item => item.props.href);
      expect(hrefs).toContain(getCourseByKey(key)!.quizPath);
      expect(hrefs.some(href => href?.includes("lesson="))).toBe(false);
    }
  });

  it("retains only validated study context and scopes it to the purchased pass", () => {
    const suffix = billingStudySuffix(key, "AZ", authority);
    expect("billing=personal" + suffix).toBe(scope);
    const search = scope + "&email=private&session_id=secret&next=%2Fteam&token=secret";
    expect(billingStudyReturn(search, authority)).toBe(suffix);
    expect(sharedWpiStudyLinks(key, authority, search)?.mockPath).toBe("/wpi-class2-water-coll-mock?country=US&state=AZ");
    expect(sharedWpiStudyLinks("wpi-class3-water-coll", authority, search)?.mockPath).toBe("/wpi-class3-water-coll-mock?country=US");
  });

  it("retains Alaska timing for a shared course outside the regional format list", () => {
    const search = scope.replace("AZ", "AK");
    expect("billing=personal" + billingStudyReturn(search, authority)).toBe(search);
    expect(sharedWpiStudyLinks(key, authority, search)?.mockPath).toBe("/wpi-class2-water-coll-mock?country=US&state=AK");
  });

  it.each([
    scope + "&billingCourse=" + key, scope + "&state=TX", scope + "&country=US",
    scope + "&province=BC", scope.replace("AZ", "ZZ"), scope.replace("AZ", "TX"),
    scope.replace("US", "CA"), scope.replace(key, "tx-water-a"), scope.replace(key, "missing"),
    "billing=personal&country=US&state=AZ",
  ])("does not carry an ambiguous or unsupported selection into sign-in (%s)", search => {
    expect(billingStudyReturn(search, authority)).toBe("");
  });

  it.each(["echeloninstitute.ca", "example.test", undefined])("leaves billing unchanged on %s", host => {
    expect(billingStudySuffix(key, "AZ", host)).toBe("");
    expect(billingStudyReturn(scope, host)).toBe("");
  });
});
