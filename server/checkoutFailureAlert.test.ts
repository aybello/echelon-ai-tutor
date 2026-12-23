import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./_core/notification", () => ({ notifyOwner: vi.fn() }));

const MINUTE = 60_000;
const START = Date.parse("2026-12-23T12:00:00Z");

describe("alerts when buyers cannot reach the payment page", () => {
  let report: typeof import("./checkoutFailureAlert").reportCheckoutFailure;
  const send = vi.fn(async (_payload: { title: string; content: string }) => true);
  beforeEach(async () => {
    vi.resetModules(); send.mockClear();
    ({ reportCheckoutFailure: report } = await import("./checkoutFailureAlert"));
  });

  it("alerts at once, then stays quiet for 30 minutes and counts what it held back", async () => {
    const fail = (minutes: number) => report("stripe.createCheckoutSession", { code: "SERVICE_UNAVAILABLE", cause: undefined }, { now: START + minutes * MINUTE, send });
    expect(await fail(0)).toBe(true);
    expect(await fail(5)).toBe(false);
    expect(await fail(29)).toBe(false);
    expect(await fail(31)).toBe(true);
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[1][0].content).toContain("3 times");
  });

  it("passes on error codes but never a provider message that may hold an email", async () => {
    const cause = Object.assign(new Error("No such customer: buyer@example.test"), { type: "StripeAuthenticationError", code: "api_key_expired" });
    await report("stripe.createTeamCheckout", { code: "INTERNAL_SERVER_ERROR", cause }, { now: START, send });
    const { content } = send.mock.calls[0][0];
    expect(content).toContain("StripeAuthenticationError / api_key_expired");
    expect(content).toContain("a team plan");
    expect(content).not.toContain("example.test");
  });

  it("ignores answers meant for the buyer and every other request", async () => {
    await report("stripe.createCheckoutSession", { code: "PRECONDITION_FAILED", cause: undefined }, { now: START, send });
    await report("stripe.createCheckoutSession", { code: "INTERNAL_SERVER_ERROR", cause: Object.assign(new Error("x"), { code: "email_invalid" }) }, { now: START, send });
    await report("dashboard.overview", { code: "INTERNAL_SERVER_ERROR", cause: undefined }, { now: START, send });
    await report(undefined, { code: "INTERNAL_SERVER_ERROR", cause: undefined }, { now: START, send });
    expect(send).not.toHaveBeenCalled();
  });

  it("never throws into the buyer's request when the alert cannot be sent", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(report("teamFlex.createOrder", { code: "INTERNAL_SERVER_ERROR", cause: undefined }, { now: START, send: async () => { throw new Error("down"); } })).resolves.toBe(false);
    quiet.mockRestore();
  });

  it("is connected to the live API and names real procedures", () => {
    expect(readFileSync("server/_core/index.ts", "utf8")).toContain("reportCheckoutFailure(path, error)");
    const routers = ["stripeRouter", "teamFlexRouter", "hiringRouter"].map(name => readFileSync(`server/routers/${name}.ts`, "utf8")).join("\n");
    for (const name of Array.from(readFileSync("server/checkoutFailureAlert.ts", "utf8").matchAll(/"\w+\.(create\w+)":/g), match => match[1])) {
      expect(routers).toMatch(new RegExp(`\\b${name}: publicProcedure`));
    }
  });
});
