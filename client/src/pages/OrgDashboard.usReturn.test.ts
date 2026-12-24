import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import OrgDashboard from "./OrgDashboard";
import { otpSuccessDestination } from "./accountAccess";

const state = vi.hoisted(() => ({ checkout: vi.fn(), overview: vi.fn() }));
vi.mock("wouter", () => ({ Link: "a", useLocation: () => ["/team", vi.fn()], useSearch: () => "session_id=cs_live_Synthetic" }));
vi.mock("@/_core/hooks/useLogout", () => ({ useLogout: () => ({ logout: vi.fn() }) }));
vi.mock("@/lib/trpc", () => ({ trpc: new Proxy({}, { get: (_target, namespace) => {
  if (namespace === "useUtils") return () => ({ client: { usTeam: { checkoutStatus: { query: state.checkout } } } });
  if (namespace === "Provider") return ({ children }: { children: React.ReactNode }) => children;
  return new Proxy({}, { get: (_object, procedure) => ({
    useMutation: () => ({}),
    useQuery: (_input: unknown, options: unknown) => {
      if (procedure === "getOrgOverview") state.overview(options);
      if (procedure === "checkoutStatus") throw new Error("Status must not join a shared query cache");
      return {};
    },
  }) });
} }) }));

describe("US Teams return from checkout", () => {
  beforeEach(() => {
    vi.stubGlobal("React", React);
    vi.stubGlobal("window", { location: { host: "echelonpass.com" } });
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });
  it("preserves immediate sign-in and the order through OTP before client verification", () => {
    const html = renderToStaticMarkup(React.createElement(OrgDashboard));
    // SSR cannot establish the current owner. The direct read starts on mount.
    expect(state.checkout).not.toHaveBeenCalled();
    expect(state.overview).toHaveBeenCalledWith(expect.objectContaining({ enabled: false }));
    expect(html).toContain("Sign in as manager");
    const href = /href="(\/account\?next=[^"]+)"/.exec(html)![1];
    const next = new URL(href, "https://echelonpass.com").searchParams.get("next")!;
    expect(otpSuccessDestination(next, true)).toBe("/team?session_id=cs_live_Synthetic");
    expect(html).not.toContain("Team plan activated");
  });
  it("shows neutral checking, not an existing dashboard or payment claim, before the fresh read", () => {
    const html = renderToStaticMarkup(React.createElement(OrgDashboard));
    expect(html).toContain("Checking your team order");
    expect(html).toContain("Contact team support");
    expect(html).toContain("Please don’t pay again");
    expect(html).not.toContain("Your operators");
    expect(html).not.toContain("Team plan activated");
    expect(state.checkout).not.toHaveBeenCalled();
  });
});
