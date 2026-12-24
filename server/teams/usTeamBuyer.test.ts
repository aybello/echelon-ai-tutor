import { afterEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "../_core/context";
import { usTeamRouter } from "../routers/usTeamRouter";
import { issueUsTeamProof, verifiedUsTeamBuyer } from "./usTeamBuyer";

const mocks = vi.hoisted(() => ({
  rows: vi.fn(),
  insert: vi.fn().mockResolvedValue([{ insertId: 1 }]),
  mail: vi.fn().mockResolvedValue({ messageId: "synthetic" }),
}));
vi.mock("nodemailer", () => {
  const api = {
    createTransport: () => ({ sendMail: mocks.mail }),
    createTestAccount: async () => ({ user: "u", pass: "p" }),
    getTestMessageUrl: () => "",
  };
  return { default: api, ...api };
});
vi.mock("../_core/env", async original => {
  const module = await original<typeof import("../_core/env")>();
  return { ...module, ENV: { ...module.ENV, cookieSecret: "synthetic-test-secret", smtpHost: "localhost",
    smtpUser: "synthetic@example.invalid", smtpPass: "synthetic" } };
});
vi.mock("../db", () => ({
  getDb: async () => ({
    insert: () => ({ values: mocks.insert }),
    select: () => ({ from: () => ({ innerJoin: () => ({ where: () => ({ limit: mocks.rows }) }) }) }),
  }),
}));
vi.mock("../commercialAvailability", async original => ({
  ...await original<typeof import("../commercialAvailability")>(),
  US_TEAM_COMMERCE_ENABLED: true,
  US_TEAM_TAX_POLICY: "stripe-automatic",
}));

const manager = "manager@example.invalid";
const assessmentOnlySession: TrpcContext["assessmentOnlySession"] = {
  typ: "assessment-only", assignmentId: "83692511-6107-4de7-83ae-c92e1153d5df", candidateEmail: manager,
  courseKey: "ny-water-treatment", exp: Math.floor(Date.now() / 1000) + 600,
};
function visitor(host = "echelonpass.com", origin = "https://echelonpass.com") {
  return { user: null, studentEmail: null, req: { headers: { host, origin } }, res: { setHeader: vi.fn() } } as unknown as TrpcContext;
}
afterEach(() => { vi.clearAllMocks(); vi.useRealTimers(); });

describe("US Teams manager verification", () => {
  it("uses a separate code namespace and sends checkout instructions, without a login or a payment", async () => {
    const visitorClient = usTeamRouter.createCaller(visitor());
    expect(await visitorClient.requestCode({ email: manager })).toEqual({ sent: true });
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({
      email: expect.stringMatching(/^us-team:[a-f0-9]{64}$/), codeHash: expect.stringMatching(/^[a-f0-9]{64}$/),
    }));
    const [mail] = mocks.mail.mock.calls[0];
    expect(mail.to).toBe(manager);
    expect(mail.subject).toContain("manager email");
    expect(mail.subject).not.toMatch(/\d{6}/);
    expect(mail.html).toContain('lang="en-US"');
    for (const content of [mail.text, mail.html]) {
      expect(content).toContain("US Teams checkout page");
      expect(content).toContain("10 minutes");
      expect(content).toMatch(/\b\d{6}\b/);
      expect(content).not.toMatch(/login page|access your courses/i);
    }
  });
  it("does not issue a code on another site, for a conflicting origin, or to a signed-in visitor", async () => {
    for (const ctx of [
      visitor("echeloninstitute.ca", "https://echeloninstitute.ca"),
      visitor("echelonpass.com", "https://echeloninstitute.ca"), visitor("echelonpass.com", ""),
      { ...visitor(), studentEmail: manager }, { ...visitor(), assessmentOnlySession },
    ]) {
      await expect(usTeamRouter.createCaller(ctx).requestCode({ email: manager })).rejects.toMatchObject({ code: "FORBIDDEN" });
    }
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.mail).not.toHaveBeenCalled();
  });
  it("returns only a signed owner's exact active US organization for the paid session", async () => {
    const sessionId = "cs_live_Synthetic";
    const status = (ctx: TrpcContext) => usTeamRouter.createCaller(ctx).checkoutStatus({ sessionId });
    const ctx = { ...visitor(), studentEmail: manager };
    await expect(status(visitor("echeloninstitute.ca", "https://echeloninstitute.ca")))
      .rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await status(visitor())).toEqual({ state: "sign-in" });
    expect(await status({ ...ctx, assessmentOnlySession })).toEqual({ state: "sign-in" });
    expect(mocks.rows).not.toHaveBeenCalled();
    const org = {
      id: 15, province: "united-states", billingType: "stripe-us-12m", tier: "all-access", managerEmail: manager,
      status: "active", stripeCustomerId: "cus_synthetic", stripeSubscriptionId: "sub_synthetic", seatsTotal: 2,
      termStart: new Date(Date.now() - 60_000), termEnd: new Date(Date.now() + 60_000),
    };
    for (const rows of [[], [{ org, sessionId: sessionId.toLowerCase() }], [{ org, sessionId }, { org, sessionId }],
      [{ sessionId, org: { ...org, status: "past_due" } }], [{ sessionId, org: { ...org, managerEmail: "other@example.invalid" } }]]) {
      mocks.rows.mockResolvedValueOnce(rows);
      expect(await status(ctx)).toEqual({ state: "pending" });
    }
    mocks.rows.mockResolvedValueOnce([{ org, sessionId }]);
    expect(await status(ctx)).toEqual({ state: "ready", orgId: 15 });
    expect(ctx.res.setHeader).toHaveBeenCalledWith("Cache-Control", "private, no-store");
  });
  it("checks proof ownership and expiry and never bypasses an existing identity", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const proof = await issueUsTeamProof(manager);
    expect(await verifiedUsTeamBuyer(visitor(), manager.toUpperCase(), proof)).toBe(true);
    expect(await verifiedUsTeamBuyer(visitor(), "other@example.invalid", proof)).toBe(false);
    expect(await verifiedUsTeamBuyer({ ...visitor(), studentEmail: "other@example.invalid" }, manager, proof)).toBe(false);
    expect(await verifiedUsTeamBuyer({ ...visitor(), assessmentOnlySession }, manager, proof)).toBe(false);
    for (const email of [null, "other@example.invalid"]) {
      const user = { email } as TrpcContext["user"];
      expect(await verifiedUsTeamBuyer({ ...visitor(), user, studentEmail: manager }, manager, proof)).toBe(false);
    }
    const tooLong = "x".repeat(320) + "@example.invalid";
    expect(await verifiedUsTeamBuyer({ ...visitor(), studentEmail: tooLong }, tooLong)).toBe(false);
    vi.setSystemTime(Date.now() + 16 * 60_000);
    expect(await verifiedUsTeamBuyer(visitor(), manager, proof)).toBe(false);
    expect(await verifiedUsTeamBuyer({ ...visitor(), studentEmail: manager }, manager)).toBe(true);
  });
});
