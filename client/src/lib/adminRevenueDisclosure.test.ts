import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  tab: "insights", data: undefined as any, kpis: undefined as any, business: undefined as any, loading: false, error: null as Error | null,
}));
vi.mock("react", async original => {
  const actual = await original<typeof import("react")>();
  return { ...actual, useState: (initial: unknown) => actual.useState(initial === "insights" ? h.tab : initial) };
});
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ user: { role: "admin", name: "Fixture admin" }, loading: false }) }));
vi.mock("@/hooks/usePageMeta", () => ({ usePageMeta: vi.fn() }));
vi.mock("@/const", () => ({ getLoginUrl: () => "/login" }));
vi.mock("wouter", () => ({ Link: ({ children }: any) => React.createElement("span", null, children) }));
vi.mock("@/components/SiteNav", () => ({ ECHELON_LOGO_URL: "/fixture-logo.svg" }));
vi.mock("@/components/AdminLearnerActivity", () => ({ default: () => null, useLearnerActivityRefresh: () => ({ refresh: vi.fn(), isRefreshing: false }) }));
vi.mock("@/components/AdminGamesActivity", () => ({ default: () => null }));
vi.mock("@/components/AdminFeatureRequests", () => ({ default: () => null }));
vi.mock("@/components/PurchaseEmailDelivery", () => ({ default: () => null }));
vi.mock("@/components/ChangelogManager", () => ({ default: () => null }));
vi.mock("@/components/ManagedDeskAdmin", () => ({ default: () => null }));
vi.mock("@/lib/trpc", () => {
  const procedures = new Proxy({}, { get: (_, name) => name === "founder" ? {
    report: { useQuery: () => ({ data: undefined, isLoading: false, isFetching: false, error: null }) },
  } : ({
    useQuery: () => ({ data: name === "stats" ? h.data : name === "getProductKpis" ? h.kpis : name === "getBusinessRevenue" ? h.business : undefined, isLoading: name === "stats" && h.loading,
      isFetching: false, error: name === "stats" ? h.error : null, refetch: vi.fn() }),
    useMutation: () => ({ mutate: vi.fn() }),
  }) });
  return { trpc: { admin: procedures, productPulse: procedures, useUtils: () => ({}) } };
});
import Admin from "../pages/Admin";
import { previewResult } from "../../../prototypes/ui-ux-preview/fixtures";

const disclosure = "Hiring add-on payments are not included; this is not a complete cash/receipts reconciliation.";
const caveat = "Not net of refunds, disputes or fees.";
const stats = {
  totalRevenueCAD: 175, totalRevenueUSD: 129, purchaseCount: 1, subscriptionCount: 1,
  revenueBreakdown: { purchasesCAD: 100, subscriptionsCAD: 25, teamFlexAddedCAD: 50,
    teamFlexGrossCAD: 60, teamFlexAlreadyCountedCAD: 10, paidFlexOrders: 1, flexLicencesSold: 2 },
};
beforeEach(() => { vi.stubGlobal("React", React); h.tab = "insights"; h.data = stats; h.kpis = undefined; h.business = undefined; h.loading = false; h.error = null; });
afterEach(() => vi.unstubAllGlobals());

for (const tab of ["insights", "revenue"]) {
  describe(`Admin ${tab} revenue scope`, () => {
    for (const state of ["loaded", "unavailable", "loading", "error"]) {
      it(`renders the Hiring exclusion and cash/refund caveats when ${state}`, () => {
        h.tab = tab;
        if (state !== "loaded") h.data = undefined;
        h.loading = state === "loading";
        h.error = state === "error" ? new Error("fixture unavailable") : null;
        const html = renderToStaticMarkup(React.createElement(Admin));
        const scope = tab === "insights"
          ? html.match(/<article[^>]*><h2>Recorded order value<\/h2>[\s\S]*?<\/article>/)?.[0]
          : html.match(/<section aria-label="[^"]*revenue[^"]*"[\s\S]*?<\/section>/)?.[0];
        expect(scope).toBeDefined();
        expect(scope).toContain(disclosure);
        expect(scope).toContain(caveat);
        expect(scope).not.toContain("Reconciled recorded revenue");
        expect(scope).toMatch(/individual purchases|Individual purchases/);
        expect(scope).toContain("subscriptions");
        expect(scope).toMatch(/team orders|team payments/);
        if (state === "loaded") {
          expect(scope).toContain("CA$175.00");
          expect(scope).toContain("US$129.00");
          expect(scope).not.toContain("CA$304.00");
        }
        if (tab === "insights") {
          // The scope warning must be visible without opening the definition.
          expect(scope!.split("<details")[0]).toContain(disclosure);
          expect(scope).toContain("deduplicated");
        } else {
          expect(scope).toContain("known recovery backfill duplicates removed");
          expect(scope).toContain("duplicate-detection cross-check and is not added again");
        }
      });
    }
  });
}

describe("Admin paid-course report disclosure", () => {
  for (const denied of [0, 2]) {
    it(`keeps the report ${denied ? "open for denied access" : "closed without denied access"} and preserves coverage limitations`, () => {
      h.kpis = previewResult("admin.getProductKpis", {});
      h.kpis.commercial = { ...h.kpis.commercial, accessCohortSize: 4, learningActivated: 2, learningActivationRate: 50,
        paidCourses: { paidOrders: 7, unobserved: 3, denied, overdue: 2 - denied, waiting: 0,
          review: [{ purchaseId: 19, productKey: "class1-water", reason: denied ? "denied" : "overdue" }] } };
      const html = renderToStaticMarkup(React.createElement(Admin));
      const report = html.match(/<details class="admin-report-details"[^>]*><summary>Paid course starts[\s\S]*?<\/section><\/details>/)?.[0];
      expect(report).toBeDefined();
      const openingTag = report!.slice(0, report!.indexOf(">") + 1);
      if (denied) {
        expect(openingTag).toContain('open=""');
        expect(report).toContain('role="alert"');
        expect(report).toContain("Access denied on the most recent check for 2 paid passes.");
        expect(report).toContain('<details open="">');
      } else {
        expect(openingTag).not.toContain("open=");
        expect(report).not.toContain('role="alert"');
      }
      expect(report).toContain("3 of 7 active individual orders have no recorded check.");
      expect(report).toContain("They are excluded from the rate.");
      expect(report).toContain("A missing answer alone does not establish a lockout.");
      expect(report).toContain("Review purchases");
    });
  }
});

it.each(["insights", "revenue"])("reports US Flex orders in dollars of the original currency on %s", tab => {
  h.tab = tab;
  h.kpis = previewResult("admin.getProductKpis", {});
  h.kpis.teamPipeline = { ...h.kpis.teamPipeline, valueAwaitingPaymentCAD: 100, valueAwaitingPaymentUSD: 246.40 };
  h.business = { ...previewResult("admin.getBusinessRevenue", {}), paidRevenueCAD: 60, paidRevenueUSD: 89.99,
    abandonedValueCAD: 100, abandonedValueUSD: 246.40,
    orders: [{ id: 1, currency: "usd", status: "paid", licences: 2, paidCents: 8999, createdAt: new Date() },
      { id: 2, currency: "usd", status: "pending", licences: 2, beforeTaxCents: 24640, createdAt: new Date() }] };
  h.data = { ...stats, totalRevenueUSD: 218.99, revenueBreakdown: { ...stats.revenueBreakdown, purchasesUSD: 129,
    teamFlexGrossUSD: 89.99, teamFlexAddedUSD: 89.99, teamFlexAlreadyCountedUSD: 0 } };
  const html = renderToStaticMarkup(React.createElement(Admin));
  expect(html).toContain("US$218.99");
  expect(html).toContain("US$129.00");
  expect(html).toContain("US$89.99");
  expect(html).toContain("US$246.40");
  expect(html).not.toContain("CA$89.99");
  expect(html).not.toContain("CA$246.40");
});
