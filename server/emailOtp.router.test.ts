import { createHash } from "crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";
import { emailOtpCodes, purchases } from "../drizzle/schema";

type OtpRow = {
  id: number;
  email: string;
  codeHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  attempts: number;
  createdAt: Date;
};

const receiptEmail = "operator@example.test";
const assignmentId = "52282847-e904-468d-bb40-dd3d5a85398c";
function paidOrder() {
  return {
    id: 12, email: receiptEmail, productKey: "oit", amountCAD: 12900,
    stripeSessionId: "cs_test_personal", stripePaymentIntentId: "pi_personal" as string | null,
    status: "active", accessExpiresAt: new Date(Date.now() - 1000) as Date | null, refundedAt: null as Date | null,
    createdAt: new Date(Date.now() - 40_000_000_000), currency: "cad",
  };
}

const state = vi.hoisted(() => ({
  purchases: [] as ReturnType<typeof paidOrder>[],
  invite: false,
  issueApplicant: vi.fn(),
  issueToken: vi.fn(async () => "access-token"),
  rows: [] as OtpRow[],
  nextId: 1,
  selectedId: null as number | null,
  lastInsertedHash: null as string | null,
  hasAccess: true,
  billingOwner: false,
  sendOtpEmail: vi.fn(),
  issueSession: vi.fn(async () => undefined),
  trackEvent: vi.fn(async () => undefined),
}));

function hashCode(code: string): string {
  return createHash("sha256").update(code).digest("hex");
}

function createMockDb() {
  return {
    // This fixture covers delivery/resend behavior, not database concurrency.
    transaction: async (run: (tx: unknown) => Promise<unknown>) => run(createMockDb()),
    insert: () => ({
      values: async (values: Pick<OtpRow, "email" | "codeHash" | "expiresAt">) => {
        const id = state.nextId++;
        state.lastInsertedHash = values.codeHash;
        state.rows.push({
          id,
          ...values,
          usedAt: null,
          attempts: 0,
          createdAt: new Date(1_800_000_000_000 + id),
        });
      },
    }),
    update: () => ({
      set: (values: Partial<Pick<OtpRow, "usedAt" | "attempts">>) => ({
        where: async () => {
          if (values.attempts !== undefined && state.selectedId !== null) {
            const selected = state.rows.find((row) => row.id === state.selectedId);
            if (selected) selected.attempts += 1;
            return [{ affectedRows: 1 }];
          }

          if (values.usedAt) {
            if (state.selectedId !== null) {
              const selected = state.rows.find((row) => row.id === state.selectedId);
              if (selected) selected.usedAt = values.usedAt ?? null;
            } else {
              for (const row of state.rows) {
                if (!row.usedAt) row.usedAt = values.usedAt ?? null;
              }
            }
          }
          return [{ affectedRows: 1 }];
        },
      }),
    }),
    delete: () => ({
      where: async () => {
        state.rows = state.rows.filter((row) => row.codeHash !== state.lastInsertedHash);
      },
    }),
    select: () => ({
      from: (table: unknown) => table === purchases ? ({
        // Include non-matching rows to exercise the identity and payment guards.
        where: async () => state.purchases,
        leftJoin: () => ({ where: () => ({ orderBy: async () => state.purchases }) }),
      }) : table !== emailOtpCodes ? ({
        where: () => ({ orderBy: () => ({ limit: async () => state.invite ? [{ id: assignmentId }] : [] }), limit: async () => [] }),
      }) : ({
        where: () => ({
          orderBy: () => ({
            limit: () => ({
              for: async () => {
                const [latest] = [...state.rows]
                  .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id);
                state.selectedId = latest?.id ?? null;
                // Reads are snapshots. An UPDATE cannot mutate the returned row.
                return latest ? [{ ...latest }] : [];
              },
            }),
          }),
        }),
      }),
    }),
  };
}

vi.mock("./db", () => ({
  getDb: vi.fn(async () => createMockDb()),
}));

vi.mock("./_core/access", () => ({
  normalizeEmail: (email: string) => email.trim().toLowerCase(),
  resolveEntitlementsByEmail: vi.fn(async (email: string) => ({
    email,
    hasAnyAccess: state.hasAccess,
    isManager: state.hasAccess,
    unlockedExamTypes: [],
    purchasedProductKeys: [],
    activeSubscriptionRows: [],
    sources: state.hasAccess ? ["org_manager"] : [],
  })),
}));

vi.mock("./teams/billingIdentity", () => ({
  hasRecoverableTeamBilling: vi.fn(async () => state.billingOwner),
}));

vi.mock("./email", () => ({
  sendOtpEmail: state.sendOtpEmail,
}));

vi.mock("./_core/subscriptionToken", () => ({ issueSubscriptionToken: state.issueToken }));
vi.mock("./recruitment/service", () => ({ issueApplicantCapabilityForOtp: state.issueApplicant }));

vi.mock("./_core/emailSession", () => ({
  issueVerifiedEmailSessionCookie: state.issueSession,
  verifiedSessionMaxAge: ({ isManager }: { isManager: boolean }) => isManager ? "one day" : "thirty days",
  clearVerifiedEmailSessionCookie: (res: TrpcContext["res"]) => res.clearCookie("echelon_dashboard_session", { path: "/" }),
}));

vi.mock("./analytics", () => ({
  trackEvent: state.trackEvent,
}));

const { emailOtpRouter } = await import("./routers/emailOtpRouter");

function makeCtx(): TrpcContext {
  return {
    user: null,
    studentEmail: null,
    req: { protocol: "https", headers: {}, cookies: {} } as TrpcContext["req"],
    res: { cookie: vi.fn(), clearCookie: vi.fn() } as unknown as TrpcContext["res"],
  };
}

beforeEach(() => {
  state.purchases = [];
  state.invite = false;
  state.issueApplicant.mockReset();
  state.issueToken.mockClear();
  state.rows = [];
  state.nextId = 1;
  state.selectedId = null;
  state.lastInsertedHash = null;
  state.hasAccess = true;
  state.billingOwner = false;
  state.sendOtpEmail.mockReset().mockResolvedValue(undefined);
  state.issueSession.mockClear();
  state.trackEvent.mockClear();
});

describe("emailOtp router delivery and resend safety", () => {
  it("does not report success until SMTP accepts the message", async () => {
    let acceptDelivery: (() => void) | undefined;
    state.sendOtpEmail.mockImplementation(() => new Promise<void>((resolve) => {
      acceptDelivery = resolve;
    }));

    const caller = emailOtpRouter.createCaller(makeCtx());
    let settled = false;
    const request = caller.requestOtp({ email: "Manager@Example.Test" })
      .finally(() => { settled = true; });

    await vi.waitFor(() => expect(state.sendOtpEmail).toHaveBeenCalledOnce());
    expect(settled).toBe(false);

    acceptDelivery?.();
    await expect(request).resolves.toEqual({ sent: true });
    expect(settled).toBe(true);
  });

  it("invalidates earlier unused codes when a new code is requested", async () => {
    const caller = emailOtpRouter.createCaller(makeCtx());

    await caller.requestOtp({ email: "manager@example.test" });
    await caller.requestOtp({ email: "manager@example.test" });

    expect(state.rows).toHaveLength(2);
    expect(state.rows.filter((row) => row.usedAt === null)).toHaveLength(1);
    expect(state.rows[0].usedAt).toBeInstanceOf(Date);
    expect(state.rows[1].usedAt).toBeNull();
  });

  it("removes an undelivered code and returns an actionable error", async () => {
    state.sendOtpEmail.mockRejectedValueOnce(new Error("SMTP rejected recipient"));
    const caller = emailOtpRouter.createCaller(makeCtx());

    await expect(caller.requestOtp({ email: "manager@example.test" }))
      .rejects.toMatchObject({
        code: "INTERNAL_SERVER_ERROR",
        message: "We couldn't send your login code. Please try again in a moment.",
      });
    expect(state.rows).toHaveLength(0);
  });

  it("verifies the newest active code when multiple rows exist", async () => {
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    state.rows.push(
      {
        id: 1,
        email: "manager@example.test",
        codeHash: hashCode("111111"),
        expiresAt,
        usedAt: null,
        attempts: 0,
        createdAt: new Date("2026-08-28T16:00:00Z"),
      },
      {
        id: 2,
        email: "manager@example.test",
        codeHash: hashCode("222222"),
        expiresAt,
        usedAt: null,
        attempts: 0,
        createdAt: new Date("2026-08-28T16:01:00Z"),
      },
    );

    const caller = emailOtpRouter.createCaller(makeCtx());
    const result = await caller.verifyOtp({ email: "manager@example.test", code: "222222" });

    expect(result).toMatchObject({ valid: true, email: "manager@example.test", isManager: true });
    expect(result).not.toHaveProperty("personalBilling");
    expect(state.rows[0].usedAt).toBeNull();
    expect(state.rows[1].usedAt).toBeInstanceOf(Date);
    expect(state.issueSession).toHaveBeenCalledOnce();
  });

  it("lets a lapsed billing owner complete OTP without restoring expired learner access", async () => {
    state.hasAccess = false;
    state.billingOwner = true;
    const caller = emailOtpRouter.createCaller(makeCtx());
    await expect(caller.requestOtp({ email: "lapsed-manager@example.test" })).resolves.toEqual({ sent: true });
    expect(state.sendOtpEmail).toHaveBeenCalledOnce();
    const sentCode = state.sendOtpEmail.mock.calls[0][0].code;
    const result = await caller.verifyOtp({ email: "lapsed-manager@example.test", code: sentCode });
    expect(result).toMatchObject({ valid: true, isManager: true, examTypes: [], accessToken: "" });
    expect(result).not.toHaveProperty("personalBilling");
    expect(state.issueSession).toHaveBeenCalledOnce();
  });

  it("keeps the neutral response for an email without entitlements", async () => {
    state.hasAccess = false;
    const caller = emailOtpRouter.createCaller(makeCtx());

    await expect(caller.requestOtp({ email: "unknown@example.com" })).resolves.toEqual({ sent: true });
    expect(state.sendOtpEmail).not.toHaveBeenCalled();
    expect(state.rows).toHaveLength(0);
  });
});

describe("personal receipt recovery", () => {
  beforeEach(() => {
    state.hasAccess = false;
    state.purchases = [paidOrder()];
  });

  it("keeps billing-only requests out of exam follow-up eligibility", async () => {
    const { canReceiveEmailOtp } = await import("./auth/emailOtpEligibility");
    const { getDb } = await import("./db");
    expect(await canReceiveEmailOtp(await getDb(), receiptEmail, { hasAnyAccess: false, isManager: false })).toBe(false);
  });

  it("lets a verified past buyer view only their receipts without issuing a course or manager token", async () => {
    const ctx = makeCtx();
    const caller = emailOtpRouter.createCaller(ctx);
    state.purchases.push({ ...paidOrder(), id: 18, email: "another@example.test" });
    await expect(caller.requestOtp({ email: "Operator@example.test" })).resolves.toEqual({ sent: true });
    expect(state.sendOtpEmail).toHaveBeenCalledOnce();
    expect(state.issueSession).not.toHaveBeenCalled();
    const code = state.sendOtpEmail.mock.calls[0][0].code;
    const attempt = { email: receiptEmail, code };
    await expect(caller.verifyOtp({ ...attempt, assignmentId })).resolves.toMatchObject({
      valid: false, reason: "wrong_code", attemptsRemaining: 4,
    });
    expect(state.issueSession).not.toHaveBeenCalled();
    const result = await caller.verifyOtp(attempt);
    expect(result).toMatchObject({
      valid: true, sessionKind: "verified-email", email: receiptEmail, isManager: false, examTypes: [], accessToken: "", personalBilling: true,
    });
    expect(state.issueSession).toHaveBeenCalledWith(ctx.res, receiptEmail, "one day");
    expect(state.issueApplicant).not.toHaveBeenCalled();
    expect(state.issueToken).not.toHaveBeenCalled();
    await expect(caller.verifyOtp(attempt)).resolves.toEqual({ valid: false, reason: "expired" });
    expect(state.issueSession).toHaveBeenCalledOnce();
    const { listOperatorReceipts } = await import("./stripe/operatorReceipt");
    await expect(listOperatorReceipts(ctx)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(listOperatorReceipts({ ...ctx, studentEmail: receiptEmail })).resolves.toEqual([
      expect.objectContaining({ id: 12, status: "paid", amount: 12900 }),
    ]);
  });

  it.each([
    { status: "refunded" }, { status: "disputed" }, { status: "revoked" }, { refundedAt: new Date() },
    { email: "another@example.test" }, { amountCAD: 0 }, { productKey: "unknown" }, { stripeSessionId: "manual_grant" },
    { stripePaymentIntentId: "invalid" }, { accessExpiresAt: null }, { accessExpiresAt: new Date(Date.now() + 86400000) },
  ])("returns neutral success and sends no code for ineligible evidence %j", async details => {
    state.purchases = [{ ...paidOrder(), ...details }];
    await expect(emailOtpRouter.createCaller(makeCtx()).requestOtp({ email: receiptEmail })).resolves.toEqual({ sent: true });
    expect(state.sendOtpEmail).not.toHaveBeenCalled();
    expect(state.rows).toHaveLength(0);
  });

  it("never turns a receipt code into a manager or learner token after a change of status", async () => {
    const caller = emailOtpRouter.createCaller(makeCtx());
    await caller.requestOtp({ email: receiptEmail });
    const code = state.sendOtpEmail.mock.calls[0][0].code;
    state.billingOwner = true;
    state.hasAccess = true;
    await expect(caller.verifyOtp({ email: receiptEmail, code })).resolves.toMatchObject({
      valid: true, isManager: false, examTypes: [], accessToken: "",
    });
    expect(state.issueToken).not.toHaveBeenCalled();
  });

  it("rechecks receipt eligibility after the single-use code is consumed", async () => {
    const caller = emailOtpRouter.createCaller(makeCtx());
    await caller.requestOtp({ email: receiptEmail });
    const code = state.sendOtpEmail.mock.calls[0][0].code;
    state.purchases[0].status = "refunded";
    await expect(caller.verifyOtp({ email: receiptEmail, code })).resolves.toEqual({ valid: false, reason: "expired" });
    expect(state.rows[0].usedAt).toBeInstanceOf(Date);
    expect(state.issueSession).not.toHaveBeenCalled();
    expect(state.issueToken).not.toHaveBeenCalled();
  });

  it("keeps personal receipts outside the assignment and assessment-only recovery paths", async () => {
    const ctx = makeCtx();
    const ordinary = emailOtpRouter.createCaller(ctx);
    const assessment = emailOtpRouter.createCaller({ ...ctx, assessmentOnlySession: {
      typ: "assessment-only", assignmentId, candidateEmail: receiptEmail, courseKey: "oit", exp: 2_000_000_000,
    } });
    await expect(ordinary.requestOtp({ email: receiptEmail, assignmentId })).resolves.toEqual({ sent: true });
    await expect(assessment.requestOtp({ email: receiptEmail })).resolves.toEqual({ sent: true });
    expect(state.sendOtpEmail).not.toHaveBeenCalled();
    await ordinary.requestOtp({ email: receiptEmail });
    const code = state.sendOtpEmail.mock.calls[0][0].code;
    await expect(assessment.verifyOtp({ email: receiptEmail, code })).resolves.toMatchObject({ valid: false });
    expect(state.issueSession).not.toHaveBeenCalled();
    expect(state.issueToken).not.toHaveBeenCalled();
  });

  it.each([assignmentId, undefined])("preserves an applicant’s original scope for invitation %s", async id => {
    state.invite = true;
    const caller = emailOtpRouter.createCaller(makeCtx());
    await caller.requestOtp({ email: receiptEmail, assignmentId: id });
    const code = state.sendOtpEmail.mock.calls[0][0].code;
    if (id) {
      await expect(caller.verifyOtp({ email: receiptEmail, code })).resolves.toMatchObject({ valid: false, reason: "wrong_code" });
      expect(state.issueSession).not.toHaveBeenCalled();
    }
    const applicant = await caller.verifyOtp({ email: receiptEmail, code, assignmentId: id });
    expect(applicant).toMatchObject({
      valid: true, sessionKind: "assessment-only", accessToken: "", examTypes: [], isManager: false,
    });
    expect(applicant).not.toHaveProperty("personalBilling");
    expect(state.issueApplicant).toHaveBeenCalledWith(expect.objectContaining({ studentEmail: receiptEmail }), id);
    expect(state.issueSession).not.toHaveBeenCalled();
    expect(state.issueToken).not.toHaveBeenCalled();
  });

  it("never falls back to receipt recovery for a revoked unbound invitation", async () => {
    state.invite = true;
    const caller = emailOtpRouter.createCaller(makeCtx());
    await caller.requestOtp({ email: receiptEmail });
    const code = state.sendOtpEmail.mock.calls[0][0].code;
    state.invite = false;
    state.issueApplicant.mockRejectedValueOnce(new Error("Invitation revoked"));
    await expect(caller.verifyOtp({ email: receiptEmail, code })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(state.issueSession).not.toHaveBeenCalled();
    expect(state.issueToken).not.toHaveBeenCalled();
  });
});
