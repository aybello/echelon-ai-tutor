import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { useAuth } from "./useAuth";

const { loginUrl, query, effects } = vi.hoisted(() => ({
  loginUrl: vi.fn(() => "https://oauth.example.test/app-auth"),
  query: vi.fn(),
  effects: [] as Array<() => void>,
}));

vi.mock("@/const", () => ({ getLoginUrl: loginUrl }));
vi.mock("@/lib/trpc", () => ({ trpc: { auth: { me: { useQuery: query } } } }));
vi.mock("./useLogout", () => ({ useLogout: () => ({ isPending: false }) }));
vi.mock("react", async importOriginal => ({
  ...await importOriginal<typeof import("react")>(),
  useEffect: (fn: () => void) => effects.push(fn),
}));

function mount(options?: Parameters<typeof useAuth>[0], data: unknown = null, isLoading = false) {
  const location = { pathname: "/", href: "/" };
  vi.stubGlobal("window", { location });
  query.mockReturnValue({ data, isLoading });
  function PublicPage() {
    const { isAuthenticated } = useAuth(options);
    return isAuthenticated ? "Learner" : "Guest";
  }
  renderToStaticMarkup(createElement(PublicPage));
  expect(loginUrl).not.toHaveBeenCalled();
  effects.splice(0).forEach(run => run());
  return location;
}

afterEach(() => {
  effects.length = 0;
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

it("can render public pages without OAuth configuration or refreshing the OAuth cookie", () => {
  expect(mount({ lazy: true }).href).toBe("/");
  expect(mount().href).toBe("/");
  expect(loginUrl).not.toHaveBeenCalled();
});

it("waits for authentication and leaves signed-in learners on their page", () => {
  expect(mount({ redirectOnUnauthenticated: true }, null, true).href).toBe("/");
  expect(mount({ redirectOnUnauthenticated: true }, { id: 1 }).href).toBe("/");
  expect(loginUrl).not.toHaveBeenCalled();
});

it("respects explicit destinations and builds the default URL only for an actual login", () => {
  expect(mount({ redirectOnUnauthenticated: true, redirectPath: "/login/otp" }).href).toBe("/login/otp");
  expect(mount({ redirectOnUnauthenticated: true }).href).toBe("https://oauth.example.test/app-auth");
  expect(loginUrl).toHaveBeenCalledTimes(1);
});
