import { createHash, randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { emailOtpCodes, organizationMembers, organizations, organizationTermUsage, subscriptions } from "../../drizzle/schema";
import { getCourseByKey, getTeamCourseOptions } from "../../shared/courseRegistry";
import { US_TEAM_LIBRARY } from "../../shared/usTeamLibrary";
import { assertAuditIntegrationDatabaseTarget } from "../auditIntegrationGuard";
import { resolveVerifiedIdentity } from "../_core/accessService";
import type { TrpcContext } from "../_core/context";
import { ECHELON_SESSION_COOKIE, readVerifiedEmailFromRequest } from "../_core/emailSession";
import { getDb } from "../db";
import { emailOtpRouter } from "../routers/emailOtpRouter";
import { orgRouter } from "../routers/orgRouter";
import { usTeamRouter } from "../routers/usTeamRouter";
import { wastewaterCourseRouter } from "../routers/wastewaterCourseRouter";
import { validateOrgCourseKeys, subscriptionProvinceForOrg } from "../stripe/subscriptionProducts";
import { hasWastewaterPass } from "../wastewaterCourses/access";
import { VERSION } from "../wastewaterCourses/banks";
import { resolveTeamAccess } from "./resolveTeamAccess";
import { verifiedUsTeamBuyer } from "./usTeamBuyer";
import { paidUsTeam } from "./usTeamAccess";

const mail = vi.hoisted(() => ({ code: vi.fn(), enrollment: vi.fn() }));
vi.mock("../email", () => ({ sendOtpEmail: mail.code, sendTeamEnrollmentEmail: mail.enrollment }));
vi.mock("../learnerSignIn", () => ({ recordLearnerSignIn: vi.fn() }));
vi.mock("../analytics", () => ({ trackEvent: vi.fn() }));
vi.mock("../commercialAvailability", async original => ({
  ...await original<typeof import("../commercialAvailability")>(),
  US_TEAM_COMMERCE_ENABLED: true, US_TEAM_TAX_POLICY: "stripe-automatic",
}));

const enabled = process.env.AUDIT_INTEGRATION_TEST_DB === "1";
if (enabled) assertAuditIntegrationDatabaseTarget(process.env.DATABASE_URL, () => false);
const id = randomUUID();
const managerEmail = id + "@manager.example.test";
const email = id + "@learner.example.test";
const second = id + "@operator.example.test";
const key = "us-ww-treatment";
const contract = {
  province: "united-states", billingType: "stripe-us-12m", seatsTotal: 2,
  name: "Example Utility", managerEmail, tier: "stream-wastewater", status: "active",
  stripeSubscriptionId: "sub_" + id, stripeCustomerId: "cus_" + id,
  termStart: new Date(Date.now() - 60000), termEnd: new Date(Date.now() + 86400000),
};

it("requires real paid term evidence and an explicit annual library", () => {
  const now = new Date();
  expect(paidUsTeam(contract, now)).toBe(true);
  for (const change of [{ termEnd: now }, { termStart: new Date(+now + 1) }, { status: "past_due" },
    { stripeSubscriptionId: null }, { seatsTotal: 1 }, { billingType: "stripe" }, { termStart: null },
    { tier: "class1" }, { stripeCustomerId: null }]) expect(paidUsTeam({ ...contract, ...change }, now)).toBe(false);
  expect(new Set(US_TEAM_LIBRARY["all-access"]).size).toBe(155);
  expect(getTeamCourseOptions(contract.province)).toHaveLength(155);
  for (const [tier, keys] of Object.entries(US_TEAM_LIBRARY)) {
    expect(keys.every(k => getCourseByKey(k)?.isActive)).toBe(true);
    expect(validateOrgCourseKeys(keys, tier, contract.province)).toEqual(keys);
    for (const k of ["future-bank", "oit", "class1-water"]) expect(() => validateOrgCourseKeys([k], tier, contract.province)).toThrow();
  }
  expect(() => subscriptionProvinceForOrg(contract.province)).toThrow();
  expect(() => validateOrgCourseKeys([key], "class1", contract.province)).toThrow();
});

function context(host = "echelonpass.com") {
  const cookies: Record<string, string> = {};
  return {
    user: null, studentEmail: null,
    req: { headers: { host, origin: "https://" + host }, cookies, protocol: "https" },
    res: { setHeader: vi.fn(), clearCookie: vi.fn(), cookie: (k: string, v: string) => { cookies[k] = v; } },
  } as unknown as TrpcContext;
}

async function signIn(address: string) {
  const ctx = context();
  const auth = emailOtpRouter.createCaller(ctx);
  mail.code.mockClear();
  await auth.requestOtp({ email: address });
  const code = mail.code.mock.calls[0][0].code;
  const login = await auth.verifyOtp({ email: address, code });
  expect(login.valid).toBe(true);
  ctx.studentEmail = await readVerifiedEmailFromRequest(ctx.req);
  expect(ctx.studentEmail).toBe(address);
  return ctx;
}

describe.skipIf(!enabled)("isolated buyer and wastewater adapter", () => {
  let db: NonNullable<Awaited<ReturnType<typeof getDb>>>;
  let orgId: number;
  beforeAll(async () => {
    if (process.env.ECHELON_TEST_DATABASE !== "I_UNDERSTAND_THIS_IS_A_DISPOSABLE_LOCAL_DATABASE") throw new Error("Disposable CI database required");
    vi.stubEnv("US_WASTEWATER_RELEASE", VERSION);
    db = (await getDb())!;
    const [insert] = await db.insert(organizations).values(contract);
    orgId = insert.insertId;
  });
  afterAll(async () => {
    vi.unstubAllEnvs();
    if (!orgId) return;
    const key = "us-team:" + createHash("sha256").update("us-team-checkout:" + managerEmail).digest("hex");
    await db.delete(emailOtpCodes).where(inArray(emailOtpCodes.email, [managerEmail, email, key]));
    await db.delete(organizationMembers).where(eq(organizationMembers.orgId, orgId));
    await db.delete(organizationTermUsage).where(eq(organizationTermUsage.orgId, orgId));
    await db.delete(organizations).where(eq(organizations.id, orgId));
  });

  it("verifies checkout only, isolates identity, rejects replay and withholds incomplete offers", async () => {
    const ctx = context();
    const buyer = usTeamRouter.createCaller(ctx);
    const ca = usTeamRouter.createCaller(context("echeloninstitute.ca"));
    expect(await ca.offer()).toBeNull();
    await expect(ca.requestCode({ email })).rejects.toThrow();
    expect((await buyer.offer())?.tiers ?? []).not.toContain("all-access");
    await buyer.requestCode({ email: managerEmail });
    const code = mail.code.mock.calls.at(-1)![0].code;
    const { proof } = await buyer.verifyCode({ email: managerEmail, code });
    await expect(buyer.verifyCode({ email: managerEmail, code })).rejects.toThrow();
    expect(await verifiedUsTeamBuyer(ctx, managerEmail, proof)).toBe(true);
    expect(await verifiedUsTeamBuyer(ctx, email, proof)).toBe(false);
    expect(await verifiedUsTeamBuyer(ctx, managerEmail)).toBe(false);
    ctx.req.cookies[ECHELON_SESSION_COOKIE] = proof;
    expect(await readVerifiedEmailFromRequest(ctx.req)).toBeNull();
    ctx.studentEmail = email;
    expect(await verifiedUsTeamBuyer(ctx, managerEmail, proof)).toBe(false);
  });

  it("opens study tools through a named seat, never through a different stream, identity or lapsed plan", async () => {
    const owner = orgRouter.createCaller(await signIn(managerEmail));
    const overview = await owner.getOrgOverview({ orgId });
    expect(overview.allowedCourseKeys).toContain(key);
    await expect(owner.assignSeats({ orgId, emails: [email, second], courseKeys: [key] })).resolves.toBeTruthy();
    expect(mail.enrollment).toHaveBeenCalledTimes(2);
    expect(mail.enrollment.mock.calls[0][0].loginUrl).toBe("https://echelonpass.com/login");
    await expect(owner.assignSeat({ orgId, email: "extra@example.test", courseKey: key })).rejects.toThrow();
    await owner.updateSeatCourse({ orgId, email, courseKeys: [key] });
    expect(await db.select().from(subscriptions).where(eq(subscriptions.orgId, orgId))).toHaveLength(0);
    const ctx = await signIn(email);
    const identity = resolveVerifiedIdentity(ctx);
    const lessons = wastewaterCourseRouter.createCaller(ctx);
    const access = { ...await lessons.identity(), version: VERSION, key: "us-ww-ny-treatment" } as const;
    const lesson = await lessons.open(access);
    expect(lesson.cards.length).toBeGreaterThan(0);
    expect(lesson.practice.length).toBeGreaterThan(0);
    await expect(lessons.open({ ...access, key: "us-ww-ny-collection" })).rejects.toThrow();
    await expect(orgRouter.createCaller(ctx).assignSeat({ orgId, email, courseKey: key })).rejects.toThrow();
    for (const changed of [{ status: "past_due" }, { status: "cancelled" }, { tier: "stream-water" },
      { termEnd: new Date(Date.now() - 1000) }, { termStart: new Date(Date.now() + 30000) }]) {
      await db.update(organizations).set(changed).where(eq(organizations.id, orgId));
      expect(await hasWastewaterPass(identity, key)).toBe(false);
      expect((await resolveTeamAccess(null, email, key)).hasAccess).toBe(false);
      await expect(lessons.open(access)).rejects.toThrow();
      await db.update(organizations).set(contract).where(eq(organizations.id, orgId));
    }
    vi.stubEnv("US_WASTEWATER_RELEASE", "");
    expect(await hasWastewaterPass(identity, key)).toBe(false);
    await expect(owner.assignSeat({ orgId, email, courseKey: key })).rejects.toThrow();
    vi.stubEnv("US_WASTEWATER_RELEASE", VERSION);
    expect(await hasWastewaterPass(identity, key)).toBe(true);
    await owner.revokeSeat({ orgId, email });
    await expect(lessons.open(access)).rejects.toThrow();
    expect(await hasWastewaterPass({ type: "anonymous" }, key)).toBe(false);
  }, 20000);
});
