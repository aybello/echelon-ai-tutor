import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import type { TrpcContext } from "./_core/context";
import { appRouter } from "./routers";
import { getDb } from "./db";
import { organizationMembers, organizations, teamFlexLicences } from "../drizzle/schema";

const { sendCoursePassInvitationEmail } = vi.hoisted(() => ({
  sendCoursePassInvitationEmail: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./email", () => ({ sendCoursePassInvitationEmail }));

function makeCtx(studentEmail: string): TrpcContext {
  return {
    user: null,
    studentEmail,
    req: { protocol: "https", headers: { host: "echeloninstitute.ca", origin: "https://echeloninstitute.ca" }, cookies: {} } as any,
    res: { clearCookie: () => {}, cookie: () => {} } as any,
  };
}

const RUN_ID = Date.now().toString(36);
const MANAGER = `course-pass-manager-${RUN_ID}@echelon-test.invalid`;
const OPERATOR = `course-pass-operator-${RUN_ID}@echelon-test.invalid`;
let db: NonNullable<Awaited<ReturnType<typeof getDb>>>;
let orgId = 0;
let licenceId = 0;

beforeAll(async () => {
  if (!process.env.DATABASE_URL) {
    if (process.env.ECHELON_RUN_ISOLATED_INTEGRATION_TESTS === "true") {
      throw new Error("Team Flex recovery checks require the disposable MySQL fixture");
    }
    return;
  }
  const connection = await getDb();
  if (!connection) throw new Error("Could not open the disposable Team Flex fixture");
  db = connection;

  const now = new Date();
  const [org] = await db.insert(organizations).values({
    name: `Course Pass Lifecycle Test ${RUN_ID}`,
    province: "ontario",
    tier: "all-access",
    seatsTotal: 0,
    managerEmail: MANAGER,
    termStart: now,
    termEnd: new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000),
    billingType: "invoice",
    status: "active",
  });
  orgId = Number((org as any).insertId);

  await db.insert(organizationMembers).values({
    orgId,
    email: MANAGER,
    role: "manager",
    status: "assigned",
  });

  const [licence] = await db.insert(teamFlexLicences).values({
    orderItemId: 9_900_000,
    organizationId: orgId,
    courseKey: "class4-wastewater",
    termMonths: 6,
    status: "unused",
    activationDeadline: new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000),
  });
  licenceId = Number((licence as any).insertId);
});

afterAll(async () => {
  if (!db || !orgId) return;
  await db.delete(teamFlexLicences).where(eq(teamFlexLicences.organizationId, orgId)).catch(() => {});
  await db.delete(organizationMembers).where(eq(organizationMembers.orgId, orgId)).catch(() => {});
  await db.delete(organizations).where(eq(organizations.id, orgId)).catch(() => {});
});

describe("Team Flex Course Pass lifecycle", () => {
  it("skips gracefully when the database is unavailable", () => {
    if (!process.env.DATABASE_URL) return;
    expect(db).toBeTruthy();
  });

  it("takes a paid unused Course Pass from manager preview through invitation, claim, activation, and operator access", async () => {
    if (!db) return;
    const manager = appRouter.createCaller(makeCtx(MANAGER));
    const operator = appRouter.createCaller(makeCtx(OPERATOR));

    const initialInventory = await manager.teamFlex.listLicences({ orgId });
    expect(initialInventory).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: licenceId, courseKey: "class4-wastewater", status: "unused" }),
    ]));

    await expect(manager.teamFlex.inviteLicence({ licenceId, operatorEmail: OPERATOR, orgId }))
      .resolves.toEqual({ invitationSent: true });
    expect(sendCoursePassInvitationEmail).toHaveBeenCalledWith(expect.objectContaining({
      email: OPERATOR,
      courseName: expect.any(String),
      termMonths: 6,
      claimUrl: expect.stringContaining("/course-pass/claim?token="),
    }));

    const invitationPayload = sendCoursePassInvitationEmail.mock.calls[0]?.[0];
    const token = new URL(invitationPayload.claimUrl).searchParams.get("token");
    expect(token).toMatch(/^[a-f0-9]{64}$/i);

    const invitation = await operator.teamFlex.getInvitation({ token: token! });
    expect(invitation).toMatchObject({ licenceId, courseKey: "class4-wastewater", termMonths: 6 });

    await expect(operator.teamFlex.claimInvitation({ token: token! }))
      .resolves.toMatchObject({ licenceId, courseKey: "class4-wastewater" });

    const afterClaim = await operator.teamFlex.myLicences();
    expect(afterClaim).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: licenceId, status: "assigned", invitedEmail: OPERATOR }),
    ]));

    // Keep the clock beyond the rounding boundary while the actual database
    // stores TIMESTAMP(0), so network latency cannot hide a future-start bug.
    const activationTime = new Date(Math.floor(Date.now() / 1000) * 1000 + 750);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(activationTime);
    try {
      const activated = await operator.teamFlex.activateLicence({ licenceId });
      expect(activated).toMatchObject({ licenceId, courseKey: "class4-wastewater" });
      expect(activated.startsAt.getTime()).toBeLessThanOrEqual(activationTime.getTime());
      expect(activated.startsAt.getUTCMilliseconds()).toBe(0);
      expect(activated.accessEndsAt.getTime()).toBeGreaterThan(activated.startsAt.getTime());
      expect(activated.reportingEndsAt.getTime()).toBeGreaterThan(activated.accessEndsAt.getTime());
      await expect(operator.stripe.checkAccess({ examType: "class4-ww" }))
        .resolves.toMatchObject({ hasAccess: true });
      const repeated = await operator.teamFlex.activateLicence({ licenceId });
      expect(repeated).toEqual(activated);
    } finally {
      vi.useRealTimers();
    }

    const finalOperatorAccess = await operator.teamFlex.myLicences();
    expect(finalOperatorAccess).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: licenceId, status: "active", courseKey: "class4-wastewater" }),
    ]));
    const finalManagerInventory = await manager.teamFlex.listLicences({ orgId });
    expect(finalManagerInventory).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: licenceId, status: "active", invitedEmail: OPERATOR }),
    ]));
  });

  it("reserves only one pass and issues one invitation for concurrent duplicate cohorts", async () => {
    if (!db) return;
    const manager = appRouter.createCaller(makeCtx(MANAGER)).teamFlex;
    const recipient = `bulk-${RUN_ID}@echelon-test.invalid`;
    const courseKey = "class1-water";
    // Give both requests room to succeed if the locked inventory check regresses.
    await db.insert(teamFlexLicences).values([1, 2].map(index => ({
      orderItemId: 9_900_000 + index, organizationId: orgId, courseKey, termMonths: 6,
      status: "unused" as const, activationDeadline: new Date(Date.now() + 86_400_000),
    })));
    const row = { clientRowId: "first", operatorEmail: recipient, courseKey };
    const inventory = async () => (await manager.listLicences({ orgId })).filter(pass => pass.courseKey === courseKey);
    sendCoursePassInvitationEmail.mockClear();
    const invalid = await manager.bulkInviteLicences({
      orgId, rows: [row, { ...row, clientRowId: "second", operatorEmail: recipient.toUpperCase() },
        { ...row, clientRowId: "third", operatorEmail: "Email" }],
    });
    expect(invalid.preview.valid).toBe(false);
    expect(invalid.results).toHaveLength(0);
    expect((await inventory()).filter(pass => pass.status === "unused")).toHaveLength(2);
    expect(sendCoursePassInvitationEmail).not.toHaveBeenCalled();

    const send = () => manager.bulkInviteLicences({ orgId, rows: [row] });
    const results = await Promise.all([send(), send()]);
    expect(results.flatMap(result => result.results)).toEqual([
      expect.objectContaining({ invitationSent: true, operatorEmail: recipient }),
    ]);
    expect(results.find(result => !result.preview.valid)?.preview.rows[0].errorCode).toBe("duplicate_assignment");
    expect((await send()).results).toHaveLength(0);
    expect(sendCoursePassInvitationEmail).toHaveBeenCalledTimes(1);
    const passes = await inventory();
    expect(passes.filter(pass => pass.invitedEmail === recipient && pass.status === "invited")).toHaveLength(1);
    expect(passes.filter(pass => pass.status === "unused")).toHaveLength(1);
  });
});
