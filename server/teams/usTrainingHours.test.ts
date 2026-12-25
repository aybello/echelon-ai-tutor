import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { learningActivitySessions, organizationMembers, organizations, trainingAttestations } from "../../drizzle/schema";
import { createAuditSqlDatabase } from "./auditSqlHarness";
import { trainingRouter } from "../routers/trainingRouter";
import type { TrpcContext } from "../_core/context";

const fixture = vi.hoisted(() => ({ db: null as any }));
vi.mock("../db", () => ({ getDb: async () => fixture.db }));
vi.mock("../analytics", () => ({ trackEvent: vi.fn() }));
vi.mock("../stripe/stripe", () => ({ stripe: {} }));
const manager = "owner@example.test";
const operatorEmail = "operator@example.test";
const caller = (studentEmail = manager) => trainingRouter.createCaller({
  user: null, studentEmail, req: { headers: {}, cookies: {} }, res: {},
} as unknown as TrpcContext);
const dates = { from: new Date(Date.now() - 86400000), to: new Date(Date.now() + 86400000) };
const scope = { orgId: 1, ...dates, operatorEmail, courseKey: "ca-water-treatment-t2" };
const signed = { ...scope, instructorName: "Example Instructor", instructorContact: "trainer@example.test",
  learningObjectives: "Understand treatment technology", signedByName: "Example Manager", signedRole: "Manager",
  signerAuthority: "manager_acknowledgement", structuredAndJobRelatedConfirmed: true, confirmed: true } as const;
let close: () => void;
beforeEach(async () => {
  const isolated = createAuditSqlDatabase();
  fixture.db = isolated.db;
  close = isolated.close;
  for (const id of [1, 2, 3]) {
    await fixture.db.insert(organizations).values({
      id, name: "Utility " + id, managerEmail: id === 3 ? "other@example.test" : manager,
      province: id === 2 ? "ontario" : "united-states", billingType: id === 2 ? "stripe" : "stripe-us-12m",
      tier: "all-access", status: "active", seatsTotal: 2, termStart: dates.from, termEnd: dates.to,
      stripeCustomerId: "cus_example_" + id, stripeSubscriptionId: "sub_example_" + id,
    });
    const courseKey = id === 2 ? "class1-water" : scope.courseKey;
    await fixture.db.insert(organizationMembers).values({ orgId: id, role: "operator", status: "assigned",
      email: operatorEmail, name: "Operator " + id, courseKey, courseKeys: JSON.stringify([courseKey]) });
    await fixture.db.insert(learningActivitySessions).values({
      sessionKey: randomUUID(), studentEmail: operatorEmail, orgId: id, courseKey,
      activityType: "quiz", topic: "Topic " + id, activeSeconds: 1000 * id, status: "completed",
      startedAt: new Date(), completedAt: new Date(),
    });
  }
});
afterEach(() => close());

describe("training hours remain scoped to the selected employer", () => {
  it("binds summary, operator record, CSV and saved snapshot to the same US team", async () => {
    const api = caller();
    expect(await api.managerSummary({ ...dates, orgId: 1 })).toMatchObject({
      orgId: 1, usTeam: true, orgName: "Utility 1", activeSeconds: 1000,
    });
    expect(await api.managerOperatorReport(scope)).toMatchObject({
      operatorName: "Operator 1", activeSeconds: 1000, supervisorReview: null,
    });
    const csv = (await api.managerCsv(scope)).csv;
    expect(csv).toContain("Topic 1");
    expect(csv).not.toContain("Topic 3");
    const record = await api.attest(signed);
    const { snapshot } = await api.attestedReport({ reportId: record.reportId });
    expect(snapshot).toMatchObject({ orgId: 1, attestationKind: "manager_acknowledgement",
      summary: { activeSeconds: 1000, supervisorReview: null } });
    expect(JSON.stringify(snapshot)).not.toContain("America/Toronto");
    await expect(caller("other@example.test").attestedReport({ reportId: record.reportId })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("rejects Ontario authority selections for US teams and keeps existing Canadian calculations", async () => {
    const api = caller();
    await expect(api.attest({ ...signed, signerAuthority: "oro" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(await fixture.db.select().from(trainingAttestations)).toHaveLength(0);
    const canadian = { ...signed, orgId: 2, courseKey: "class1-water" };
    const record = await api.attest({ ...canadian, signerAuthority: "oro" });
    const { snapshot } = await api.attestedReport({ reportId: record.reportId });
    expect(snapshot).toMatchObject({ orgId: 2, attestationKind: "ojt_attestation",
      summary: { activeSeconds: 2000, supervisorReview: { supervisorReviewSeconds: 1800 } } });
  });
  it("cannot use the selected organization to cross a manager boundary", async () => {
    const api = caller();
    await expect(api.managerSummary(dates)).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(api.managerSummary({ ...dates, orgId: 3 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(api.managerOperatorReport({ ...scope, orgId: 3 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(api.managerCsv({ ...scope, orgId: 3 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(api.attest({ ...signed, orgId: 3 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await fixture.db.select().from(trainingAttestations)).toHaveLength(0);
  });
});
