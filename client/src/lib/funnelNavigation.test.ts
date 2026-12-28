import * as React from "react";
import { createElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildPricingHref, courseProvinceHref, signInHref, usCoursePassHref } from "@shared/funnelNavigation";
import { getStateByCode, usCatalogueCourses, usCourseHref } from "@shared/usExamRouting";
import { usCourseDetailHref } from "@shared/usStateSeo";
import { ALL_PRODUCTS, PRODUCT_STUDY_PATHS } from "@shared/products";

const state = vi.hoisted(() => ({ search: "", path: "/pricing", isUS: false, ready: true, products: [] as { key: string; questionCount: number }[] }));
vi.mock("wouter", () => ({
  Link: ({ children, ...props }: { children: React.ReactNode; href: string }) => createElement("a", props, children),
  useSearch: () => state.search,
  useLocation: () => [state.path, vi.fn()],
}));
vi.mock("@/lib/trpc", () => ({
  trpc: new Proxy({}, { get: (_target, namespace) => namespace === "useUtils" ? () => ({client:{}}) : new Proxy({}, { get: (_target, procedure) => ({
    useQuery: () => namespace === "stripe" && procedure === "getCommercialAvailability"
      ? { data: state.ready ? { products: state.products } : undefined, isLoading: !state.ready, isError: false }
      : namespace === "stripe" && procedure === "checkAccess" && state.path === "/pricing" && state.isUS
      ? { data: { hasAccess: false }, isLoading: false, isError: false }
      : { data: undefined, isLoading: false },
    useMutation: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }),
  }) }) }),
}));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ isAuthenticated: false }) }));
vi.mock("@/hooks/useGeoRegion", () => ({ useGeoRegion: () => ({ isUS: state.isUS, region: "ca" }) }));
vi.mock("@/hooks/usePageMeta", () => ({ usePageMeta: vi.fn() }));
vi.mock("@/lib/marketingAnalytics", () => ({ getMarketingAttribution: () => ({ source: "direct", device: "desktop" }) }));
vi.mock("@/lib/anonymousAnalytics", () => ({ getAnonymousAnalyticsId: () => "synthetic-visitor-id" }));
vi.mock("@/lib/previewMode", () => ({ isPreviewModeActive: () => false }));
vi.mock("@/components/CheckoutContactModal", () => ({ default: () => null }));
vi.mock("@/components/NotifyModal", () => ({ default: () => null }));

import SiteNav from "@/components/SiteNav";
import { otpSuccessDestination, sanitizeAccountNext } from "@/pages/accountAccess";
import CourseFinder from "@/components/CourseFinder";
import PurchaseGate from "@/components/PurchaseGate";
import Pricing from "@/pages/Pricing";
import Partnerships from "@/pages/Partnerships";

beforeEach(() => {
  state.search = ""; state.path = "/pricing"; state.isUS = false; state.ready = true;
  state.products = ALL_PRODUCTS.map(product => ({ key: product.key, questionCount: 400 }));
  vi.stubGlobal("React", React);
  vi.stubGlobal("window", { location: { pathname: "/pricing", search: "", origin: "https://echelon.example.test" } });
});
afterEach(() => vi.unstubAllGlobals());
const render = (component: React.ComponentType<any>, props = {}) => renderToStaticMarkup(createElement(QueryClientProvider, { client: new QueryClient() }, createElement(component, props)));

function selectedPricingArea() {
  return render(Pricing).split('<select id="individual-course-picker"')[1].split('<div style="display:none"')[0];
}

describe("rendered funnel navigation", () => {
  it("keeps the unfiltered WPI count out of the US course finder", () => {
    state.search = "state=NV&stream=wastewater-collection&usProduct=wpi-class1-water-coll";
    const html = render(CourseFinder, { country: "us" });
    expect(html).toContain('value="wpi-class1-water-coll" selected=""');
    expect(html).not.toMatch(/[0-9,]+<\/b> practice questions|[0-9,]+ practice questions/);
    state.search = "province=BC&track=water-treatment&product=wpi-class3-water";
    expect(render(CourseFinder)).toMatch(/[0-9,]+ practice questions/);
  });

  it.each(["ON", "BC", "AB", "SK", "MB", "NS"])("restores finder province %s and its exact course link from the URL", province => {
    const product = province === "ON" ? "class3-water" : "wpi-class3-water";
    state.path = "/"; state.search = `province=${province}&track=water-treatment&product=${product}`;
    const html = render(CourseFinder);
    expect(html).toContain(`<option value="${province.toLowerCase()}" selected="">`);
    expect(html).toContain(`<option value="${product}" selected="">`);
    expect(html).toContain(`href="/pricing?product=${product}&amp;province=${province}"`);
  });

  // Quebec uses its French landing and exact direct purchase control, not the
  // Ontario/Western pricing selector. Native USD offers have their own tests.
  it.each(ALL_PRODUCTS.filter(product => (product.currency ?? "cad") === "cad" && !product.key.startsWith("qc-")))("renders the canonical preview and CAD price for $key", product => {
    const province = product.key.startsWith("wpi-") ? "BC" : "ON";
    state.search = `product=${product.key}&province=${province}`;
    (window.location as any).search = `?${state.search}`;
    const html = selectedPricingArea();
    expect(html).toContain(`<option value="${product.key}" selected="">`);
    expect(html).toContain(`href="${PRODUCT_STUDY_PATHS[product.key].quizPath}?province=${province}"`);
    expect(html).toContain(`CA$${product.priceCAD / 100}`);
    expect(html.includes("One-time payment · 12 months access")).toBe(true);
    expect(render(Pricing).includes("12 months of access from successful payment")).toBe(true);
  });

  it("keeps the selected course count distinct from the currently offered catalogue", () => {
    state.search = "product=oit&province=ON";
    state.products = [
      { key: "oit", questionCount: 1234 },
      { key: "class2-water", questionCount: 1087 },
      { key: "wpi-class4-water", questionCount: 2999 },
    ];
    const html = selectedPricingArea();
    expect(html).toContain("2,321 verified questions across 2 currently available courses");
    expect(html).toContain("1,234 verified practice questions");
    const included = render(Pricing).split('<div class="trust-grid">')[1];
    expect(included).toContain("1,234 practice questions");
    expect(included).not.toContain("2,321 practice questions");
    expect(html).not.toMatch(/2,999|1,000\+ practice questions/);
  });

  it.each(["us-class1-water", "us-class1-water-dist"])("separates the %s bank size from the mock’s scored count", key => {
    state.search = `product=${key}&province=BC&country=US`;
    state.products = [{ key, questionCount: 487 }];
    const html = selectedPricingArea();
    expect(html).toContain("487 verified practice questions");
    expect(html).toContain("Timed mock with 100 scored questions");
    expect(html).not.toContain("100-question timed mock");
    expect(html).not.toContain("200 original practice questions");
  });

  it.each(["qc-opa", "qc-ord"])("does not misrepresent %s as an Ontario pricing selection", key => {
    state.search = `product=${key}&province=ON`;
    (window.location as any).search = `?${state.search}`;
    expect(selectedPricingArea()).not.toContain(`<option value="${key}"`);
    expect(selectedPricingArea()).toContain('<option value="" selected="">');
  });

  it("offers the dedicated US courses only under an explicit US context", () => {
    // A Canadian WPI selection must never surface a dedicated US course.
    state.search = "province=BC";
    (window.location as any).search = "?province=BC";
    const canadianWpi = selectedPricingArea();
    expect(canadianWpi).not.toContain('value="us-class1-water"');
    expect(canadianWpi).toContain('value="wpi-class1-water"');
    // An Ontario selection must never surface a dedicated US course either.
    state.search = "province=ON";
    (window.location as any).search = "?province=ON";
    const ontario = selectedPricingArea();
    expect(ontario).not.toContain('value="us-class1-water"');
    // A dedicated US pass replaces only the same WPI stream and class.
    state.search = "province=BC&country=US&state=WA";
    (window.location as any).search = "?province=BC&country=US&state=WA";
    const us = selectedPricingArea();
    expect(us).toContain('value="us-class1-water"');
    expect(us).toContain('value="us-class1-water-dist"');
    expect(us).not.toContain('value="wpi-class1-water"');
    expect(us).not.toContain('value="wpi-class1-water-dist"');
    for (const key of ["wpi-class2-water", "wpi-class2-water-dist", "wpi-class1-wastewater", "wpi-class1-water-coll"]) {
      expect(us).toContain(`value="${key}"`);
    }
  });

  it("keeps a requested course unselected while loading or unavailable, never choosing an unrelated offer", () => {
    state.search = "product=wpi-class3-water&province=BC";
    state.ready = false;
    expect(selectedPricingArea()).toContain("Checking the verified question banks available for purchase");
    state.ready = true; state.products = [{ key: "oit", questionCount: 400 }];
    const html = selectedPricingArea();
    expect(html).toContain("Your requested course is not currently open for purchase");
    expect(html).not.toContain("Get OIT Pass");
  });

  it("returns a signed-out buyer to the selected US course price after email verification", () => {
    state.path = "/us/courses";
    state.search = "state=TX&stream=water-distribution&usProduct=us-texas-class-d-water&token=synthetic";
    window.location.hash = "#course-prices";
    const html = render(SiteNav, { currentPath: state.path });
    const href = html.match(/href="(\/account\?next=[^"]+)"/)?.[1];
    expect(href).toBeTruthy();
    const next = new URL(href!, "https://echelon.example.test").searchParams.get("next")!;
    expect(otpSuccessDestination(sanitizeAccountNext(next), false))
      .toBe("/us/courses?state=TX&stream=water-distribution&usProduct=us-texas-class-d-water#course-prices");
  });

  it("returns a Texas Class D distribution learner to the same quiz from the signed-in price", () => {
    const key = "us-texas-class-d-water";
    const origin = "https://echelonpass.com";
    const query = "country=US&state=TX&stream=water-distribution";
    const link = new URL(buildPricingHref(key, null, query), origin);
    vi.stubGlobal("window", { location: link });
    state.path = link.pathname;
    state.search = link.search.slice(1) + "&token=private";
    state.isUS = true;
    const html = render(SiteNav, { currentPath: state.path });
    const href = html.match(/href="(\/account\?next=[^"]+)"/)?.[1];
    expect(href).toBeTruthy();
    const next = new URL(href!, origin).searchParams.get("next")!;
    const returned = otpSuccessDestination(sanitizeAccountNext(next), false);
    expect(returned).toBe(`/pricing?product=${key}&${query}`);
    state.search = returned.split("?")[1];
    const price = render(Pricing);
    expect(price).toContain("Buy course pass · US$129");
    expect(price).toContain(`href="/${key}?${query.replaceAll("&", "&amp;")}"`);
  });

  it.each(["IL", "KS", "MN"])("returns to the %s combined water preview and its distribution offer after sign-in", code => {
    const key = code.toLowerCase() + "-water-supply";
    const region = getStateByCode(code)!;
    const course = usCatalogueCourses(region, "water-distribution").find(item => item.courseKey === key)!;
    const resume = (href: string) => {
      const url = new URL(href, "https://echelonpass.com");
      state.path = url.pathname;
      state.search = url.search.slice(1) + "&token=private&next=%2Fdashboard";
      const html = render(SiteNav, { currentPath: state.path });
      const link = html.match(/href="(\/account\?next=[^"]+)"/)?.[1];
      expect(link).toBe(signInHref(state.path + "?" + state.search));
      const next = new URL(link!, url.origin).searchParams.get("next")!;
      return otpSuccessDestination(sanitizeAccountNext(next), false);
    };
    const practice = usCourseHref(course, "practice", region.code, "water-distribution")!;
    const returned = resume(practice);
    expect(returned).toBe(practice);
    const offer = usCoursePassHref(key, returned.split("?")[1]);
    expect(offer).toBe(`/us/courses?country=US&state=${code}&stream=water-distribution&usProduct=${key}#course-prices`);
    const detail = new URL(usCourseDetailHref(key, region, "water-distribution")!);
    const resumedDetail = resume(detail.href);
    expect(resumedDetail).toBe(detail.pathname + detail.search);
    expect(courseProvinceHref(course.quizPath, key, null, resumedDetail.split("?")[1])).toBe(practice);
  });

  it("does not carry distribution through sign-in on unrelated or ambiguous routes", () => {
    const path = "/us/practice/ks-water-supply";
    const context = "?country=US&state=KS&stream=water-distribution";
    for (const destination of [
      path + context + "&stream=water-treatment", path + context + "&province=ON",
      path + context + "&state=IL", path + context + "&country=CA", path + "?state=KS&stream=water-distribution",
      path + "?country=US&state=MN&stream=water-distribution", path + "?country=US&state=KS&stream=water-treatment",
      "/us/mock/ks-water-supply" + context, "/us/practice/ks-wastewater-treatment" + context,
      "/courses/il-water-supply" + context, "/courses/ks-water-supply/interactive" + context,
      path + "?country=CA&state=KS&stream=water-distribution", "/dashboard" + context + "&course=ks-water-supply",
    ]) {
      expect(signInHref(destination), destination).not.toContain("stream%3D");
    }
  });

  it("renders safe sign-in and dashboard destinations from the current course", () => {
    state.search = "province=AB&token=synthetic&next=%2Faccount";
    const html = render(SiteNav, { currentPath: "/wpi-class3-water" });
    expect(html).toContain('href="/account?next=%2Fwpi-class3-water%3Fprovince%3DAB"');
    expect(html).toContain('href="/dashboard?course=wpi-class3-water&amp;province=AB"');
    expect(html).not.toContain("token%3D");
  });

  it.each([false, true])("renders an actual selectable catalogue for the gate, US=%s", isUS => {
    state.isUS = isUS;
    const html = render(PurchaseGate, { examType: "class3-ww", productKey: "class3-ww", children: createElement("p", {}, "Synthetic preview") });
    expect(html).toContain(`href="${isUS ? "/us/courses" : "/#courses"}"`);
    expect(html).toContain("Browse other courses");
  });

  it("renders the partnership form without falsely claiming a mail draft was sent", () => {
    const html = render(Partnerships);
    expect(html).toContain("Send Partnership Inquiry");
    expect(html).not.toContain("Message sent");
    expect(html).not.toContain("Your email client should have opened");
  });
});

describe("scoped UI/source wiring contracts", () => {
  it("uses tRPC persistence with an explicit retry and no mailto transport in the submit handler", () => {
    const source = readFileSync(new URL("../pages/Partnerships.tsx", import.meta.url), "utf8");
    const handler = source.split("const handleSubmit")[1].split("  return (")[0];
    expect(source).toContain("trpc.contact.partnership.useMutation()");
    expect(handler).toContain("await sendInquiry.mutateAsync(inquiryRef.current)");
    expect(handler.indexOf("await sendInquiry.mutateAsync")).toBeLessThan(handler.indexOf("setSubmitted(true)"));
    expect(handler).not.toContain("fetch(");
    expect(handler).not.toContain("mailto:");
    expect(source).toContain("Retry inquiry");
  });
  it("retains the dashboard query and the selected plan when returning from checkout", () => {
    const dashboard = readFileSync(new URL("../pages/StudentDashboard.tsx", import.meta.url), "utf8");
    const stripe = readFileSync(new URL("../../../server/routers/stripeRouter.ts", import.meta.url), "utf8");
    expect(dashboard).toContain("useSearch()");
    expect(dashboard).toContain("signInHref(dashboardDestination)");
    expect(stripe).toContain("individualCheckoutCancelPath(product.key, ctx.req.headers.referer, appBaseUrl)");
    expect(stripe).toContain(
      'cancel_url: `${appBaseUrl}/teams?plan=${input.termMonths === 6 ? "six-month" : "annual"}&seats=${input.seats}&tier=${input.tier}&region=${input.province}`'
    );
  });
});
