import { describe, expect, it, vi, beforeEach } from "vitest";
import { getTableName } from "drizzle-orm";
import { recruitmentSendInput } from "../../shared/recruitmentAssessment";
import { recruitmentDelivery } from "../../drizzle/schema";
import type { TrpcContext } from "../_core/context";

const mock = vi.hoisted(() => ({
  manager: vi.fn(), seat: vi.fn(), db: vi.fn(), form: vi.fn(), send: vi.fn(), sources: vi.fn(),
}));
vi.mock("./access", async original => ({
  ...await original<typeof import("./access")>(), recruitmentManager: mock.manager, assertRecruitmentSeat: mock.seat,
}));
vi.mock("./store", () => ({ recruitmentDb: mock.db, readRecruitmentAssessment: mock.form }));
vi.mock("./questions", () => ({ assertRecruitmentSourcesVisible: mock.sources }));
vi.mock("../email", () => ({ sendRecruitmentInvitationEmail: mock.send }));
import { sendInvitation, invitationDelivery } from "./delivery";

const assignmentId = "11111111-1111-4111-8111-111111111111";
const assessmentId = "22222222-2222-4222-8222-222222222222";
const input = { orgId: 7, assignmentId, assessmentId, expectedRevision: 0, previousAttemptId: null };
const email = "manager@example.test";
const ctx = { user: null, studentEmail: email, req: {}, res: {} } as unknown as TrpcContext;

function fixture(overrides: Record<string, unknown> = {}, prior: object[] = []) {
  const now = Date.now();
  const org = { id: 7, managerEmail: email, name: "Fixture", province: "ontario", tier: "all-access", billingType: "stripe",
    status: "active", termStart: new Date(now - 1000), termEnd: new Date(now + 86_400_000) };
  const row = { id: assignmentId, orgId: 7, assessmentId, candidateEmail: "candidate@example.test", memberId: null,
    accessKind: "applicant", grantId: "grant", status: "invited", revision: 0, expiresAtMs: now + 900_000, startedAtMs: null, ...overrides };
  const grant = { id: "grant", orgId: 7, state: "active", paymentState: "active", startsAtMs: now - 1000, endsAtMs: now + 800_000, used: 10, quota: 10 };
  const tables: Record<string, object[]> = {
    organizations: [org], recruitment_assignments: [row], hiring_terms: [grant], recruitment_invitation_delivery: prior,
  };
  let inTransaction = false;
  const writes: string[] = [];
  const stamps: Record<string, unknown>[] = [];
  const tx = {
    select: () => ({ from: (table: Parameters<typeof getTableName>[0]) => {
      let rows = tables[getTableName(table)] ?? [];
      const chain = {
        where: () => chain, limit: () => chain, for: () => chain, orderBy: () => chain,
        innerJoin: () => { rows = []; return chain; },
        then: (resolve: (value: object[]) => unknown) => resolve(rows),
      };
      return chain;
    }}),
    insert: (table: typeof recruitmentDelivery) => ({ values: (data: Record<string, unknown>) => {
      writes.push(getTableName(table)); stamps.push(data);
    }}),
  };
  mock.manager.mockResolvedValue(org);
  mock.form.mockResolvedValue({ id: assessmentId, orgId: 7, courseKey: "class2-water", expiresAtMs: row.expiresAtMs, timeLimitMinutes: 5 });
  mock.db.mockResolvedValue({
    transaction: async (handler: (value: typeof tx) => Promise<unknown>) => {
      inTransaction = true;
      const result = await handler(tx);
      inTransaction = false;
      return result;
    },
    update: (table: typeof recruitmentDelivery) => ({ set: (data: Record<string, unknown>) => ({ where: () => {
      stamps.push(data); writes.push(getTableName(table));
    }})}),
  });
  mock.send.mockImplementation(async () => { if (inTransaction) throw new Error("uncommitted attempt"); });
  return { row, grant, writes, stamps };
}

describe("manager-initiated assessment mail", () => {
  beforeEach(() => { vi.resetAllMocks(); });
  it("never accepts a client-selected recipient or arbitrary message", () => {
    expect(recruitmentSendInput.parse(input)).toEqual(input);
    for (const field of ["candidateEmail", "to", "body", "url", "expiresAtMs"]) {
      expect(recruitmentSendInput.safeParse({ ...input, [field]: "other" }).success).toBe(false);
    }
  });
  it("reuses the existing grant at full quota and commits before contacting mail", async () => {
    const { grant, stamps, writes } = fixture();
    await expect(sendInvitation(ctx, input)).resolves.toEqual({ state: "accepted" });
    expect(mock.send).toHaveBeenCalledWith({ email: "candidate@example.test", organization: "Fixture", assignmentId, deadline: grant.endsAtMs });
    expect(stamps.map(s => s.state)).toEqual(["pending","accepted"]);
    expect(writes).toEqual(["recruitment_invitation_delivery", "recruitment_invitation_delivery"]);
  });
  it("recovers a reviewed send after the cooldown without resetting the timer", async () => {
    const previous = { id: assessmentId, assignmentId, startedAtMs: Date.now() - 600_000, state: "uncertain" };
    const startedAtMs = Date.now() - 100_000;
    fixture({ status: "active", startedAtMs }, [previous]);
    expect(await invitationDelivery(ctx, 7, assessmentId)).toEqual([previous]);
    await expect(sendInvitation(ctx, input)).rejects.toMatchObject({ code: "CONFLICT" });
    await sendInvitation(ctx, { ...input, previousAttemptId: previous.id });
    expect(mock.send).toHaveBeenCalledTimes(1);
    expect(mock.send).toHaveBeenCalledWith(expect.objectContaining({ assignmentId, deadline: startedAtMs + 300_000 }));
  });
  it("throttles replays and does not retry uncertain transport acceptance", async () => {
    fixture({}, [{ id: assessmentId, startedAtMs: Date.now() }]);
    await expect(sendInvitation(ctx, { ...input, previousAttemptId: assessmentId })).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
    fixture();
    mock.send.mockRejectedValueOnce(new Error("synthetic"));
    await expect(sendInvitation(ctx, input)).resolves.toEqual({ state: "uncertain" });
    expect(mock.send).toHaveBeenCalledTimes(1);
  });
  it.each([{ revision: 1 }, { status: "revoked" }, { status: "submitted" }, { expiresAtMs: 1234 }, { candidateEmail: "invalid" }])("blocks unusable attempts %o", async patch => {
    const { writes } = fixture(patch);
    await expect(sendInvitation(ctx, input)).rejects.toThrow();
    expect(writes).toEqual([]);
    expect(mock.send).not.toHaveBeenCalled();
  });
  it("rechecks manager, applicant, source and seat permissions", async () => {
    const { grant } = fixture();
    grant.state = "expired";
    await expect(sendInvitation(ctx, input)).rejects.toThrow();
    fixture({ memberId: 23, grantId: null, accessKind: "training-seat" });
    for (const gate of [mock.manager, mock.sources, mock.seat]) {
      gate.mockRejectedValueOnce(new Error("denied"));
      await expect(sendInvitation(ctx, input)).rejects.toThrow("denied");
    }
    expect(mock.send).not.toHaveBeenCalled();
  });
});
