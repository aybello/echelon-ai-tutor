import { drizzle } from "drizzle-orm/mysql2";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "../_core/context";
import { employerAdoptionRouter } from "../routers/employerAdoptionRouter";
import { accountKey, editorKey, employerSummary, preferenceInput, preferenceValues } from "./employerPreferences";

const mocks = vi.hoisted(() => ({ getDb: vi.fn(), access: vi.fn() }));
vi.mock("../db", () => ({ getDb: mocks.getDb }));
vi.mock("../_core/accessService", async importOriginal => ({
  ...await importOriginal<typeof import("../_core/accessService")>(),
  getEntitlementsForIdentity: mocks.access,
}));

const email = "operator@example.test";
const editor = editorKey(accountKey(email));
const preference = {
  situation: "employed" as const, employer: "  North   Shore Water, Inc. ", region: "CA-ON",
  teamsInterest: true, ambassador: true, consent: true as const,
};
const setHeader = vi.fn();
const caller = (ctx: Partial<TrpcContext>) => employerAdoptionRouter.createCaller({ res: { setHeader }, ...ctx } as TrpcContext);
const operator = caller({ studentEmail: email });
const user = { id: 1, email, role: "user" } as TrpcContext["user"];
const admin = { ...user, role: "admin" } as TrpcContext["user"];
const query = vi.fn();
beforeEach(() => {
  vi.resetAllMocks();
  mocks.getDb.mockResolvedValue(drizzle({ query } as never));
  query.mockResolvedValue([[]]);
  mocks.access.mockResolvedValue({ sources: [] });
});

describe("Voluntary workplace profile", () => {
  it("blocks anonymous, applicant-only and conflicting credentials before any SQL", async () => {
    for (const context of [{}, { user, studentEmail: "other@example.test" }, {
      studentEmail: email, assessmentOnlySession: { candidateEmail: email } as TrpcContext["assessmentOnlySession"],
    }]) {
      const blocked = caller(context);
      await expect(blocked.profile()).rejects.toHaveProperty("code");
      await expect(blocked.save({ editor, preference })).rejects.toHaveProperty("code");
      await expect(blocked.remove({ editor })).rejects.toHaveProperty("code");
    }
    expect(mocks.getDb).not.toHaveBeenCalled();
  });
  it("isolates an old form from a different signed-in user, even on deletion", async () => {
    const switched = caller({ studentEmail: "other@example.test" });
    await expect(switched.save({ editor, preference })).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(switched.remove({ editor })).rejects.toMatchObject({ code: "CONFLICT" });
    expect(query).not.toHaveBeenCalled();
  });
  it("only claims Teams access based on active entitlement sources", async () => {
    for (const source of ["org_manager", "purchase", "org_seat", "team_flex"]) {
      mocks.access.mockResolvedValue({ sources: [source] });
      const profile = await caller({ user }).profile();
      expect(profile).toEqual({ editor, preference: null, teamAccess: ["org_seat", "team_flex"].includes(source) });
      expect(query.mock.lastCall?.[1]).toEqual([accountKey(email), 1]);
    }
  });
  it("does not cache personalized responses or return database bindings in errors", async () => {
    query.mockRejectedValueOnce(new Error("synthetic private binding"));
    await expect(operator.profile()).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE", message: "Work profiles unavailable." });
    expect(setHeader).toHaveBeenCalledWith("Cache-Control", "private, no-store");
  });
  it("saves exactly one account-bound record and supports hard removal", async () => {
    await caller({ user }).save({ editor, preference });
    expect(query.mock.calls[0][0].sql).toContain("on duplicate key update");
    expect(query.mock.calls[0][1].slice(0, 4)).toEqual([accountKey(email), "employed", "North Shore Water, Inc.", "CA-ON"]);
    expect(query.mock.calls[0][1]).not.toContain(email);
    await operator.remove({ editor });
    expect(query.mock.calls[1][0].sql).toMatch(/delete from .*where .*accountKey/);
    expect(query.mock.calls[1][1]).toEqual([accountKey(email)]);
  });
  it.each([
    { consent: false }, { email }, { editor }, { region: "CA-CA" }, { employer: "A" }, { employer: email },
    { employer: "North Shore (555) 555-9999" }, { employer: "north.example.com" },
    { employer: "  " }, { employer: "<img>" }, { employer: "x".repeat(121) },
    { situation: "student" }, { situation: "seeking" }, { situation: "skip" },
  ])("rejects unauthorized fields, retained employer details and invalid input %o", bad => {
    expect(preferenceInput.safeParse({ ...preference, ...bad }).success).toBe(false);
  });
  it("supports an ambassador without a workplace and clears answer data after a skip", () => {
    const now = new Date();
    for (const situation of ["student", "seeking", "independent", "skip"] as const) {
      const values = preferenceValues(preferenceInput.parse({ situation, ambassador: true, ...(situation === "skip" ? {} : { consent: true }) }), now);
      expect(values).toMatchObject({ employerKey: null, employer: null, region: null, teamsInterest: false, ambassador: true });
    }
    expect(preferenceValues({ situation: "skip", ambassador: false }, now)).toMatchObject({
      employerKey: null, employer: null, region: null, consentedAt: null, ambassador: false, teamsInterest: false,
    });
  });
});

describe("Employer adoption insights", () => {
  it("protects aggregate data from learner, conflicting and applicant-only sessions", async () => {
    for (const ctx of [{ studentEmail: email }, { user }, { user: admin, studentEmail: "other@example.test" },
      { user: admin, assessmentOnlySession: { candidateEmail: email } as TrpcContext["assessmentOnlySession"] }]) {
      await expect(caller(ctx).insights()).rejects.toMatchObject({ code: "FORBIDDEN" });
    }
    expect(query).not.toHaveBeenCalled();
  });
  it("groups conservative spelling variants within a jurisdiction", () => {
    const key = (employer: string, region: string) => preferenceValues(preferenceInput.parse({ ...preference, employer, region }), new Date()).employerKey;
    const reference = key(preference.employer, "CA-ON");
    expect(key("North-Shore WATER Inc", "CA-ON")).toBe(reference);
    expect(key("North-Shore WATER Inc", "US-NY")).not.toBe(reference);
    expect(key("North Shore Water Inc 2", "CA-ON")).not.toBe(reference);
    expect(key("Vallée d’Or", "CA-QC")).toBe(key("Vallée d'or", "CA-QC"));
  });
  it("hides small workplaces and counts, narrowing subscription name matches by training region", () => {
    const row = { employer: "North Shore Water", region: "CA-ON", operators: 4, paid: 2, interested: 0, ambassadors: 3 };
    const teams = [{ name: "North-shore WATER", province: "ontario" }];
    expect(employerSummary([row, { ...row, operators: 2 }, { ...row, region: "US-NY" }], teams)).toEqual([
      { ...row, teamNameMatch: true, paid: null, interested: null },
      { ...row, region: "US-NY", teamNameMatch: false, paid: null, interested: null },
    ]);
  });
  it("generates aggregate SQL with distinct active buyers and no unconsented rows", async () => {
    query.mockImplementation(({ sql }: { sql: string }) => sql.includes("employer_preferences")
      ? [[["Synthetic utility", "CA-ON", 5, 4, "1", "3"]]]
      : [[["Synthetic utility", "ontario"]]]);
    const totals = await caller({ user: admin }).insights();
    expect(totals).toEqual({ rows: [{ employer: "Synthetic utility", region: "CA-ON", operators: 5, paid: 4,
      interested: null, ambassadors: 3, teamNameMatch: true }], truncated: false, minimumGroup: 3 });
    const sql = query.mock.calls[0][0].sql;
    expect(sql).toMatch(/select distinct SHA2.*refundedAt.*is null.*accessExpiresAt/i);
    expect(sql).toMatch(/consentedAt.*is not null.*group by.*having COUNT\(\*\) >=/i);
    expect(sql).not.toMatch(/courseKey|accountKey.*from .*left join|managerEmail/);
  });
});
