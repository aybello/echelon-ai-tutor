import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as courseRegistry from "../shared/courseRegistry";
import { US_STATE_PRACTICE_BANKS } from "../shared/pennsylvaniaBanks";
import { isSharedUSBank } from "../shared/usStudyContext";
const m = vi.hoisted(() => ({ access: vi.fn(), byEmail: vi.fn(), verify: vi.fn() }));
vi.mock("./_core/access", async original => ({ ...await original<typeof import("./_core/access")>(), resolveAccess: m.access, resolveAccessByEmail: m.byEmail }));
vi.mock("./_core/subscriptionToken", () => ({ verifySubscriptionToken: m.verify }));
vi.mock("./db", () => ({ getDb: vi.fn() }));
import { stripeRouter } from "./routers/stripeRouter";
const hash = (identity: string) => createHash("sha256").update(identity).digest("hex");
const caller = (user: any = null, studentEmail: string | null = null) => stripeRouter.createCaller({ user, studentEmail, req: {}, res: {} } as any);
const paid = new Set<string>();
beforeEach(() => {
  vi.clearAllMocks();
  paid.clear();
  paid.add("a@example.test:qc-opa").add("a@example.test:qc-ord");
  m.access.mockImplementation(async (user, examType) => {
    const isOwner = user?.openId === "fixture-owner";
    return { hasAccess: isOwner || user?.role === "admin" || paid.has(`${user?.email}:${examType}`), isOwner };
  });
  m.byEmail.mockImplementation(async (email, examType) => ({ hasAccess: paid.has(`${email}:${examType}`) }));
  m.verify.mockImplementation(async token => {
    if (token === "restore-a") return { email: "a@example.test", examTypes: ["qc-opa", "qc-ord"] };
    if (token === "revoked") return { email: "revoked@example.test", examTypes: ["qc-opa", "qc-ord"] };
    return null;
  });
});
describe("US mock recovery without a local email hint", () => {
  const courses = new Set([
    "mi-wastewater-treatment", "nc-water-treatment", "us-class1-water-dist", "pa-water-treatment",
    "us-class1-water", "us-texas-class-d-water",
    ...US_STATE_PRACTICE_BANKS.map(bank => bank.courseKey),
    ...courseRegistry.getAllCourses().filter(course => course.isActive && isSharedUSBank(course.questionBankKey))
      .map(course => course.courseKey),
  ]);
  it.each([...courses])(
    "checks the %s pass before returning an owner for a restored token or verified cookie", async examType => {
      const email = "a@example.test";
      paid.add(email + ":" + examType);
      m.verify.mockResolvedValue({ email, examTypes: [examType] });
      const expected = { hasAccess: true, isOwner: false, recoveryOwner: hash("email:" + email) };
      expect(await caller().checkAccess({ examType, accessToken: "restore-a" })).toStrictEqual(expected);
      expect(await caller(null, email).checkAccess({ examType })).toStrictEqual(expected);
      expect(await caller().checkAccess({ examType, email })).toStrictEqual({ hasAccess: false, isOwner: false });
      paid.clear();
      expect(await caller().checkAccess({ examType, accessToken: "restore-a" })).toStrictEqual({ hasAccess: false, isOwner: false });
    });
});

describe("Quebec paid mock recovery owner proof", () => {
  it.each(["qc-opa", "qc-ord"])("returns the exact owner used by signed %s mocks for a rechecked restore token", async examType => {
    const result = await caller().checkAccess({ examType, accessToken: "restore-a", email: "wrong@example.test" });
    expect(result).toStrictEqual({ hasAccess: true, isOwner: false, recoveryOwner: hash("email:a@example.test") });
    expect(m.byEmail).toHaveBeenCalledWith("a@example.test", examType);
    expect(JSON.stringify(result)).not.toContain("a@example.test");
  });
  it.each([undefined, "invalid", "revoked"])("does not produce owner proof from email or token %s", async accessToken => {
    const result = await caller().checkAccess({ examType: "qc-opa", accessToken, email: "a@example.test" });
    expect(result).toStrictEqual({ hasAccess: false, isOwner: false });
    if (accessToken === "revoked") expect(m.byEmail).toHaveBeenCalledWith("revoked@example.test", "qc-opa");
    else expect(m.byEmail).not.toHaveBeenCalled();
  });
  it.each([
    { examType: "qc-opa", id: 17, email: "verified@example.test", role: "user", openId: "fixture-learner" },
    { examType: "qc-opa", id: 18, email: "admin@example.test", role: "admin", openId: "fixture-admin" },
    { examType: "qc-ord", id: 19, email: "owner@example.test", role: "user", openId: "fixture-owner" },
  ])("requires the verified account's own $examType entitlement for $email", async ({ examType, ...user }) => {
    const account = caller(user, "a@example.test");
    const input = { examType, accessToken: "restore-a" };
    expect(await account.checkAccess(input)).toStrictEqual({ hasAccess: false, isOwner: false });
    expect(m.access).toHaveBeenCalledWith({ id: user.id, email: user.email }, examType);
    paid.add(`${user.email}:${examType}`);
    expect(await account.checkAccess(input)).toStrictEqual({ hasAccess: true, isOwner: false, recoveryOwner: hash(`user:${user.id}`) });
    expect(m.verify).not.toHaveBeenCalled();
    expect(m.byEmail).not.toHaveBeenCalled();

    const isOwner = user.openId === "fixture-owner";
    expect(await account.checkAccess({ examType: "class1-water" })).toStrictEqual({ hasAccess: isOwner || user.role === "admin", isOwner });
  });
  it("uses the verified OTP owner and never lets another token override its denial", async () => {
    paid.add("verified@example.test:qc-ord");
    const approved = await caller(null, "verified@example.test").checkAccess({ examType: "qc-ord", accessToken: "restore-a" });
    expect(approved).toStrictEqual({ hasAccess: true, isOwner: false, recoveryOwner: hash("email:verified@example.test") });
    paid.delete("verified@example.test:qc-ord");
    const denied = await caller(null, "verified@example.test").checkAccess({ examType: "qc-ord", accessToken: "restore-a" });
    expect(denied).toStrictEqual({ hasAccess: false, isOwner: false });
    expect(m.verify).not.toHaveBeenCalled();
  });
  it("denies an inactive QC course before considering privilege, entitlement or token", async () => {
    const lookup = courseRegistry.resolveCourseKey;
    // Supply an inactive snapshot for one read, without changing the registry entry.
    const read = vi.spyOn(courseRegistry, "resolveCourseKey").mockImplementationOnce(key => {
      const course = lookup(key);
      return course ? { ...course, isActive: false } : course;
    });
    try {
      const buyer = caller({ id: 20, email: "a@example.test", role: "admin", openId: "fixture-owner" });
      expect(await buyer.checkAccess({ examType: "qc-ord", accessToken: "restore-a" })).toStrictEqual({ hasAccess: false, isOwner: false });
      expect(m.access).not.toHaveBeenCalled();
      expect(m.byEmail).not.toHaveBeenCalled();
      expect(m.verify).not.toHaveBeenCalled();
    } finally { read.mockRestore(); }
  });
  it("omits owner proof if the token no longer resolves a practice identity after the live check", async () => {
    m.verify.mockResolvedValueOnce({ email: "a@example.test", examTypes: ["qc-opa"] }).mockResolvedValueOnce(null);
    const result = await caller().checkAccess({ examType: "qc-opa", accessToken: "restore-a" });
    expect(m.byEmail).toHaveBeenCalledWith("a@example.test", "qc-opa");
    expect(result).not.toHaveProperty("recoveryOwner");
  });
  it("does not change the non-Quebec response contract", async () => {
    expect(await caller().checkAccess({ examType: "oit" })).toEqual({ hasAccess: false, isOwner: false });
  });
});
