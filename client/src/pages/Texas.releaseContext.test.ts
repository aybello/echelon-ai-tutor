import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/trpc", () => ({ trpc: {
  dashboardAuth: { me: { useQuery: () => ({ data: null }) } },
  stripe: {
    getCommercialAvailability: { useQuery: () => ({ data: { products: [] }, isLoading: false, isError: false }) },
    checkAccess: { useQuery: () => ({ data: { hasAccess: false } }) },
    createCheckoutSession: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
  },
} }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ isAuthenticated: false }) }));
vi.mock("@/hooks/usePageMeta", () => ({ usePageMeta: vi.fn() }));
vi.mock("wouter", () => ({
  Link: ({ children, ...props }: { children: React.ReactNode; href: string }) => createElement("a", props, children),
  useSearch: () => "country=US&state=TX", useParams: () => ({ slug: "texas" }),
  useLocation: () => ["/us/states/texas", vi.fn()],
}));
import SiteNav from "../components/SiteNav";
import USStatePage from "./USStatePage";
beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("window", { location: { host: "echelonpass.com" } });
});
afterEach(() => vi.unstubAllGlobals());

describe("Texas published course identity", () => {
  it.each(["/us-texas-class-d-water", "/us-texas-class-d-water-mock", "/us-texas-class-d-water-flashcards", "/formulas-us-texas-class-d-water"])("keeps %s in Texas/US rather than Ontario or Class I", currentPath => {
    const html = renderToStaticMarkup(createElement(SiteNav, { currentPath }));
    expect(html).toContain("Texas / Class D Water");
    // The US domain uses its own root as the course navigation home.
    expect(html).toContain('aria-label="Echelon Institute home" href="/"');
    expect(html).not.toContain("Ontario</small>");
    expect(html).not.toContain("US Class I</small>");
    expect(html).not.toContain("province=BC");
  });
  it("marks the offered local course available but does not claim other Texas credentials exist", () => {
    const html = renderToStaticMarkup(createElement(USStatePage));
    // Class D is one combined treatment/distribution card, not a duplicate in each stream.
    expect(html.match(/data-course-key="us-texas-class-d-water"/g)).toHaveLength(1);
    expect(html).toContain("Texas-specific preparation");
    expect(html).toContain("Covers Texas water treatment and water distribution");
    expect(html).toContain("original questions based on the public TCEQ Class D topic scope");
    expect(html).toContain("practice questions</strong>");
    expect(html).toContain("<small> (as of ");
    expect(html).toContain("is not endorsed by TCEQ");
    for (const path of ["/us-texas-class-d-water", "/us-texas-class-d-water-mock", "/us-texas-class-d-water-flashcards"]) {
      expect(html).toContain(`href="${path}?country=US&amp;state=TX"`);
    }
    expect(html).toContain("State-specific / no shared course.");
    expect(html).toContain("Confirm the class on your TCEQ approval");
    expect(html).toContain("Unlisted credentials need a separate review.");
    expect(html).not.toContain("do not invent a Texas Collection Class IV");
    expect(html).not.toContain("exploration cap");
    expect(html).toContain("This course pass is not available to buy right now. Your free preview is still open.");
    expect(html).not.toContain("Dedicated prep is not available or being sold yet");
  });
});
