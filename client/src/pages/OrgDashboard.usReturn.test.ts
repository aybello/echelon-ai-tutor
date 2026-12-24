import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import OrgDashboard from "./OrgDashboard";
import { otpSuccessDestination } from "./accountAccess";

const state = vi.hoisted(() => ({ status: "sign-in", checkout: vi.fn(), overview: vi.fn() }));
vi.mock("wouter", () => ({ Link: "a", useLocation: () => ["/team", vi.fn()], useSearch: () => "session_id=cs_live_Synthetic" }));
vi.mock("@/_core/hooks/useLogout", () => ({ useLogout: () => ({ logout: vi.fn() }) }));
vi.mock("@/lib/trpc", () => ({ trpc: new Proxy({}, { get: (_target, namespace) => {
  if (namespace === "useUtils") return () => ({});
  return new Proxy({}, { get: (_object, procedure) => ({
    useMutation: () => ({}),
    useQuery: (input: unknown, options: unknown) => {
      if (procedure === "getOrgOverview") state.overview(options);
      if (procedure !== "checkoutStatus") return {};
      state.checkout(input);
      return { isFetchedAfterMount: true, isSuccess: true, data: { state: state.status } };
    },
  }) });
} }) }));

describe("US Teams return from checkout", () => {
  beforeEach(() => {
    vi.stubGlobal("React", React);
    vi.stubGlobal("window", { location: { host: "echelonpass.com" } });
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });
  it("offers immediate sign-in for a new manager and preserves the order through OTP", () => {
    state.status = "sign-in";
    const html = renderToStaticMarkup(React.createElement(OrgDashboard));
    expect(state.checkout).toHaveBeenCalledWith({ sessionId: "cs_live_Synthetic" });
    expect(state.overview).toHaveBeenCalledWith(expect.objectContaining({ enabled: false }));
    expect(html).toContain("Sign in as manager");
    const href = /href="(\/account\?next=[^"]+)"/.exec(html)![1];
    const next = new URL(href, "https://echelonpass.com").searchParams.get("next")!;
    expect(otpSuccessDestination(next, true)).toBe("/team?session_id=cs_live_Synthetic");
    expect(html).not.toContain("Team plan activated");
  });
  it("does not show another dashboard or claim payment when activation is pending", () => {
    state.status = "pending";
    const html = renderToStaticMarkup(React.createElement(OrgDashboard));
    expect(html).toContain("Check again");
    expect(html).toContain("Contact team support");
    expect(html).not.toContain("Your operators");
    expect(html).not.toContain("Team plan activated");
  });
});
