import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { organizations, organizationMembers } from "../../drizzle/schema";
import { createAuditSqlDatabase } from "./auditSqlHarness";
import { orgIntelRouter } from "../routers/orgRouter";
import { registerStudyReminderUnsubscribe } from "./studyReminderUnsubscribe";
import express from "express";
import type { AddressInfo } from "node:net";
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
  it("keeps personal Command Centre runs private even for a verified manager", async () => {
    const caller = orgIntelRouter.createCaller(context());
    await expect(caller.getCommandCohortSummary({ orgId: 1 })).resolves.toEqual({
      available: false, reason: "unattributed_runs",
    });
    await expect(caller.getCommandCohortSummary({ orgId: 55 })).rejects.toThrow();
  });
  it.each(["single", "bulk"])("reserves one token and delivery when %s races a second reminder", async first => {
    const caller = orgIntelRouter.createCaller(context());
    const one = () => caller.sendOperatorReminder({ orgId: 1, email: "operator@example.test" });
    const bulk = () => caller.sendBulkReminders({ orgId: 1 });
    fixture.send.mockImplementationOnce(async () => {
      if (first === "single") await expect(bulk()).resolves.toEqual({ sent: 0, emails: [] });
      else await expect(one()).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
    });
    if (first === "single") await one();
    else await expect(bulk()).resolves.toMatchObject({ sent: 1 });
    expect(fixture.send).toHaveBeenCalledTimes(1);
    const row = (await members())[0];
    expect(new URL(fixture.send.mock.calls[0][0].unsubscribeUrl).searchParams.get("token")).toBe(row.unsubscribeToken);
  });
  it("restores a previous successful delivery and opt-out token on later failure", async () => {
    const previous = new Date("2025-01-01T00:00:00Z");
    await fixture.db.update(organizationMembers).set({ lastRemindedAt: previous, unsubscribeToken: "preserved" });
    fixture.send.mockRejectedValueOnce(new Error("SMTP unavailable"));
    const send = () => orgIntelRouter.createCaller(context()).sendOperatorReminder({ orgId: 1, email: "operator@example.test" });
    await expect(send()).rejects.toThrow("SMTP unavailable");
    expect((await members())[0]).toMatchObject({ lastRemindedAt: previous, unsubscribeToken: "preserved" });
    await expect(send()).resolves.toMatchObject({ success: true });
    expect((await members())[0].unsubscribeToken).toBe("preserved");
  });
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

const inventory = vi.hoisted(() => vi.fn());
vi.mock("../commercialAvailability", async original => ({
  ...await original<typeof import("../commercialAvailability")>(),
  currentUsTeamKeys: inventory,
}));

describe("US manager reminders use the same live assignments as learner access", () => {
  const email = "us-operator@example.test";
  const caller = () => orgIntelRouter.createCaller(context());
  const keys = ["ca-water-treatment-t2", "ca-water-treatment-t3"];
  beforeEach(async () => {
    inventory.mockReset().mockResolvedValue(keys);
    await fixture.db.insert(organizations).values({
      id: 2, name: "US Utility", managerEmail: "manager@example.test", province: "united-states",
      tier: "stream-water", status: "active", seatsTotal: 10, stripeCustomerId: "cus_synthetic",
      stripeSubscriptionId: "sub_synthetic", billingType: "stripe-us-12m",
      termStart: new Date(Date.now() - 86400000), termEnd: new Date(Date.now() + 86400000),
    });
  });
  const seat = (changes = {}) => fixture.db.insert(organizationMembers).values({
    orgId: 2, email, role: "operator", status: "assigned", courseKey: keys[0], courseKeys: JSON.stringify(keys), ...changes,
  });
  it.each(["one", "bulk"])("uses only assigned courses and US links for %s", async mode => {
    await seat();
    if (mode === "one") await caller().sendOperatorReminder({ orgId: 2, email });
    else expect(await caller().sendBulkReminders({ orgId: 2 })).toEqual({ sent: 1, emails: [email] });
    const member = (await members()).find((m: { email: string }) => m.email === email)!;
    expect(member.unsubscribeToken).toBeTruthy();
    expect(fixture.send).toHaveBeenCalledTimes(1);
    expect(fixture.send).toHaveBeenCalledWith(expect.objectContaining({
      email, loginUrl: "https://echelonpass.com/login",
      unsubscribeUrl: "https://echelonpass.com/api/unsubscribe-reminder?token=" + member.unsubscribeToken,
      courseName: expect.stringMatching(/T2.*T3/),
    }));
  });
  it.each([
    { revokedAt: new Date() }, { courseKeys: null }, { courseKeys: "invalid" },
    { courseKeys: JSON.stringify(["oit"]), courseKey: "oit" },
  ])("excludes a revoked or unassigned operator %j", async changes => {
    await seat(changes);
    await expect(caller().sendOperatorReminder({ orgId: 2, email })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect((await caller().sendBulkReminders({ orgId: 2 })).sent).toBe(0);
    expect(fixture.send).not.toHaveBeenCalled();
  });
  it("excludes a reporting-only US team without a current paid term", async () => {
    await seat();
    const { eq } = await import("drizzle-orm");
    await fixture.db.update(organizations).set({ status: "past_due" }).where(eq(organizations.id, 2));
    await expect(caller().sendOperatorReminder({ orgId: 2, email })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller().sendBulkReminders({ orgId: 2 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(fixture.send).not.toHaveBeenCalled();
  });
  it("checks the catalog once and rechecks opt-out before each delivery in a batch", async () => {
    await seat();
    await seat({ email: "another@example.test" });
    await seat({ email: "third@example.test" });
    fixture.send.mockImplementationOnce(async () => {
      const { eq } = await import("drizzle-orm");
      await fixture.db.update(organizationMembers).set({ reminderOptOut: true }).where(eq(organizationMembers.email, "third@example.test"));
    });
    const result = await caller().sendBulkReminders({ orgId: 2 });
    expect(inventory).toHaveBeenCalledTimes(1);
    expect(result.emails.sort()).toEqual(["another@example.test", email].sort());
  });
});

describe("browser and one-click study reminder opt-out", () => {
  it.each(["GET", "POST"])("follows the exact delivered token on %s and leaves other memberships alone", async method => {
    await orgIntelRouter.createCaller(context()).sendOperatorReminder({ orgId: 1, email: "operator@example.test" });
    const unsubscribe = new URL(fixture.send.mock.calls[0][0].unsubscribeUrl);
    expect(unsubscribe.origin).toBe("https://echeloninstitute.ca");
    await fixture.db.insert(organizationMembers).values({
      orgId: 1, email: "separate@example.test", role: "operator", status: "assigned", courseKey: "class1-water",
      unsubscribeToken: "separate",
    });
    const app = express();
    registerStudyReminderUnsubscribe(app);
    const server = await new Promise<ReturnType<typeof app.listen>>(resolve => {
      const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
    });
    try {
      const path = "http://127.0.0.1:" + (server.address() as AddressInfo).port + unsubscribe.pathname;
      const options = { method, body: method === "POST" ? new URLSearchParams({ "List-Unsubscribe": "One-Click" }) : undefined };
      expect((await fetch(path + "?email=operator@example.test", options)).status).toBe(400);
      expect((await fetch(path + "?token=unknown", options)).status).toBe(404);
      expect((await fetch(path + unsubscribe.search + "&token=separate", options)).status).toBe(400);
      const response = await fetch(path + unsubscribe.search + "&email=separate@example.test", options);
      expect(response.status).toBe(200);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      expect(await response.text()).toContain("unsubscribed");
      expect((await fetch(path + unsubscribe.search, options)).status).toBe(200);
      const rows = await members();
      expect(rows.filter((row: { reminderOptOut: boolean }) => row.reminderOptOut).map((row: { email: string }) => row.email))
        .toEqual(["operator@example.test"]);
    } finally {
      await new Promise<void>(resolve => server.close(() => resolve()));
    }
  });
});
