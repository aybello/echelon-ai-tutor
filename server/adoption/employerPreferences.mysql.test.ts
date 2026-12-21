import { createRequire } from "node:module";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { organizationMembers, organizations, purchases } from "../../drizzle/schema";
import type { TrpcContext } from "../_core/context";
import { getDb } from "../db";
import { employerAdoptionRouter } from "../routers/employerAdoptionRouter";

vi.mock("../db", () => ({ getDb: vi.fn() }));

// Guarded, session-scoped shadows on a separately provisioned disposable DB.
const enabled = process.env.ECHELON_CREW_MYSQL === "1";
let connection: mysql.Connection | undefined;
function client(email: string, admin = false) {
  return employerAdoptionRouter.createCaller({
    studentEmail: admin ? null : email, user: admin ? { email, id: 1, role: "admin" } : null,
    req: {} as TrpcContext["req"], res: Object.assign({} as TrpcContext["res"], { setHeader: vi.fn() }),
  } as TrpcContext);
}

describe.skipIf(!enabled)("Work profile and employer report on disposable MySQL", () => {
  beforeAll(async () => {
    const safety = createRequire(import.meta.url)("../../scripts/test-safety.cjs");
    safety.assertPreloaded();
    safety.assertUrl(process.env.DATABASE_URL);
    if (process.env.JWT_SECRET !== "test-only-not-for-production") throw new Error("Expected the test signing key.");
    connection = await mysql.createConnection(process.env.DATABASE_URL!);
    for (const table of ["employer_preferences", "purchases", "subscriptions", "organizations", "organization_members", "team_flex_licences"]) {
      const [[row]] = await connection.query<mysql.RowDataPacket[]>("SHOW CREATE TABLE ??", [table]);
      await connection.query(row["Create Table"].replace(/^CREATE TABLE /, "CREATE TEMPORARY TABLE "));
    }
    vi.mocked(getDb).mockResolvedValue(drizzle(connection) as unknown as NonNullable<Awaited<ReturnType<typeof getDb>>>);
  });
  afterAll(async () => { await connection?.end(); });

  it("respects consent, counts buyers once, suppresses small groups and withdraws profiles", async () => {
    const db = (await getDb())!;
    const manager = client("admin@example.test", true);
    const users = Array.from({ length: 5 }, (_, i) => {
      const email = "operator-" + i + "@example.test";
      return { email, caller: client(email) };
    });
    const employer = "Synthetic Valley Utility";
    const future = new Date(Date.now() + 86_400_000);
    const [org] = await db.insert(organizations).values({ name: employer, province: "ontario",
      managerEmail: "manager@example.test", seatsTotal: 5, termEnd: future });
    await db.insert(organizationMembers).values({ orgId: org.insertId, email: users[0].email, courseKey: "oit" });
    for (const [index, { email, caller }] of users.entries()) {
      const { preference, editor, teamAccess } = await caller.profile();
      expect(preference).toBeNull();
      expect(teamAccess).toBe(index === 0);
      await caller.save({ editor, preference: {
        situation: "employed", employer: index === 1 ? employer.toUpperCase() : employer,
        region: "CA-ON", consent: true, teamsInterest: index < 3, ambassador: index < 2,
      } });
      // Only three active buyers. Repeat purchases cannot inflate opt-ins.
      await db.insert(purchases).values([0, 1].map(n => ({
        email, amountCAD: 4900, productKey: "oit", productName: "Training", stripeSessionId: "cs_test_profile_" + index + "_" + n,
        status: index === 3 ? "refunded" : "active", accessExpiresAt: index === 4 ? new Date(1_000_000_000_000) : future,
      })));
    }
    await expect(users[1].caller.insights()).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect((await users[1].caller.profile()).teamAccess).toBe(false);
    expect((await manager.insights()).rows).toEqual([{
      employer: expect.stringMatching(/^synthetic valley utility$/i), region: "CA-ON",
      operators: 5, paid: 3, interested: 3, ambassadors: null, teamNameMatch: true,
    }]);
    const first = users[0].caller;
    await first.save({ editor: (await first.profile()).editor, preference: { situation: "skip", ambassador: false } });
    expect((await first.profile()).preference).toEqual({ situation: "skip", employer: null, region: null, teamsInterest: false, ambassador: false });
    expect((await manager.insights()).rows).toMatchObject([{ operators: 4, paid: null, interested: null }]);
    for (const { caller } of users.slice(1, 3)) {
      await caller.remove({ editor: (await caller.profile()).editor });
      expect((await caller.profile()).preference).toBeNull();
    }
    expect((await manager.insights()).rows).toEqual([]);
  }, 20_000);
});
