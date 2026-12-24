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
    const card = html.split('data-course-key="us-texas-class-d-water"')[1].split("</article>")[0];
    expect(card).toContain("Covers both water treatment and distribution.");
    expect(card).toContain("practice questions</strong>");
    expect(card).toContain("<small> (as of ");
    expect(card).toContain('href="https://echelonpass.com/courses/us-texas-class-d-water?country=US&amp;state=TX&amp;stream=water-treatment"');
    expect(html).toContain("is not affiliated with or endorsed by WPI, ABC, or any state certifying authority");
    expect(html).toContain("Visit Texas Commission on Environmental Quality (TCEQ)");
    expect(html).toContain("Confirm the class on your TCEQ approval");
    expect(html).not.toContain("do not invent a Texas Collection Class IV");
    expect(html).not.toContain("exploration cap");
    expect(html).not.toContain("Dedicated prep is not available or being sold yet");
  });
});
