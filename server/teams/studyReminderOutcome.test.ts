import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { organizations, organizationMembers } from "../../drizzle/schema";
import { createAuditSqlDatabase } from "./auditSqlHarness";
import { orgIntelRouter } from "../routers/orgRouter";
const fixture = vi.hoisted(() => ({ db: null as any, send: vi.fn() }));
vi.mock("../db", () => ({ getDb: async () => fixture.db }));
vi.mock("../email", () => ({ sendTeamEnrollmentEmail: vi.fn(), sendOperatorStudyReminderEmail: fixture.send }));
vi.mock("../analytics", () => ({ trackEvent: vi.fn() }));
vi.mock("../stripe/stripe", () => ({ stripe: {} }));
const context = () => ({ user: null, studentEmail: "manager@example.test", req: { headers: {}, cookies: {} }, res: {} }) as any;
let close: () => void;
beforeEach(async () => {
  const isolated = createAuditSqlDatabase(); fixture.db = isolated.db; close = isolated.close;
  fixture.send.mockReset().mockResolvedValue(undefined);
  await fixture.db.insert(organizations).values({ id: 1, name: "Synthetic utility", managerEmail: "manager@example.test", province: "ontario", tier: "all-access", status: "active", seatsTotal: 2, termEnd: new Date(Date.now() + 86400000), billingType: "invoice" });
  await fixture.db.insert(organizationMembers).values({ orgId: 1, email: "operator@example.test", role: "operator", status: "assigned", courseKey: "class1-water" });
});
afterEach(() => close());
const members = () => fixture.db.select().from(organizationMembers);
describe("real reminder routers preserve honest delivery outcomes", () => {
  it("does not stamp the individual reminder on SMTP rejection", async () => {
    fixture.send.mockRejectedValue(new Error("SMTP unavailable"));
    await expect(orgIntelRouter.createCaller(context()).sendOperatorReminder({ orgId: 1, email: "operator@example.test" })).rejects.toThrow("SMTP unavailable");
    expect((await members())[0]).toMatchObject({ lastRemindedAt: null, unsubscribeToken: null });
  });
  it("does not count failed bulk delivery or stamp a cooldown", async () => {
    fixture.send.mockRejectedValue(new Error("SMTP unavailable"));
    expect(await orgIntelRouter.createCaller(context()).sendBulkReminders({ orgId: 1 })).toEqual({ sent: 0, emails: [] });
    expect((await members())[0]).toMatchObject({ lastRemindedAt: null, unsubscribeToken: null });
  });
  it("stamps and counts successful transport acceptance", async () => {
    expect(await orgIntelRouter.createCaller(context()).sendBulkReminders({ orgId: 1 })).toEqual({ sent: 1, emails: ["operator@example.test"] });
    expect((await members())[0].lastRemindedAt).toBeInstanceOf(Date);
    await expect(orgIntelRouter.createCaller(context()).sendOperatorReminder({ orgId: 1, email: "operator@example.test" })).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
    expect(fixture.send).toHaveBeenCalledTimes(1);
  });
});
