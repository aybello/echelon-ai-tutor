/**
 * Caller-level tests for updateTeamSeats seat floors. All DB and Stripe access is
 * mocked; a stale webhook mirror must never authorize lowering live seats.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import { organizations, organizationTermUsage, teamFlexLicences } from "../drizzle/schema";

const stripeMocks = vi.hoisted(() => ({ retrieve: vi.fn(), update: vi.fn() }));
vi.mock("./db", () => ({ getDb: vi.fn() }));
vi.mock("./stripe/stripe", () => ({ stripe: { subscriptions: stripeMocks } }));
import { getDb } from "./db";

const NOW = new Date("2026-10-17T16:00:00Z");
const ORG = {
  id: 1,
  name: "Test Org",
  seatsTotal: 10,
  managerEmail: "manager@example.com",
  createdAt: new Date("2026-01-01"),
  stripeSubscriptionId: "sub_test_abc",
  termStart: new Date("2026-01-01"),
  termEnd: new Date("2027-01-01"),
  status: "active",
};

function makeDb(opts: {
  managerOrgId?: number | null;
  org?: typeof ORG | null;
  licencesUsed?: number;
} = {}) {
  const { managerOrgId = 1, org = ORG, licencesUsed = 5 } = opts;
  const dialect = new MySqlDialect();
  let inTransaction = false;
  let rowLocked = false;
  const lock = vi.fn((mode: string) => {
    if (!inTransaction || mode !== "update") throw new Error("Expected a transaction-scoped FOR UPDATE lock");
    rowLocked = true;
  });
  const select = (transactional: boolean) => vi.fn(() => ({
    from: vi.fn((table: unknown) => {
      let condition: any;
      let limit: number | undefined;
      const result = () => {
        if (transactional && !inTransaction) throw new Error("Transaction query escaped its callback");
        const { sql, params } = dialect.sqlToQuery(condition);
        let resultRows: any[];
        if (table === organizations) {
          if (transactional && (!rowLocked || limit !== 1)) throw new Error("Organization must be locked with limit(1)");
          const matches = org && (sql.includes("`managerEmail`") ? params[0] === org.managerEmail : params[0] === org.id);
          resultRows = managerOrgId && matches ? [{ ...org }] : [];
        } else if (table === organizationTermUsage) {
          if (!transactional || !rowLocked) throw new Error("Usage must be read after the transaction lock");
          expect(params[0]).toBe(org?.id);
          resultRows = [{ cnt: licencesUsed }];
        } else if (table === teamFlexLicences) {
          resultRows = [];
        } else {
          throw new Error("Unexpected mocked table");
        }
        return limit === undefined ? resultRows : resultRows.slice(0, limit);
      };
      const query = {
        where: vi.fn((value: any) => { condition = value; return query; }),
        limit: vi.fn((value: number) => { limit = value; return query; }),
        for: vi.fn((mode: string) => {
          if (!transactional || table !== organizations) throw new Error("Lock must target the organization within a transaction");
          lock(mode); return query;
        }),
        then: (resolve: any, reject: any) => Promise.resolve().then(result).then(resolve, reject),
      };
      return query;
    }),
  }));
  const tx = { select: select(true), update: vi.fn(), insert: vi.fn(), delete: vi.fn() };
  const db = {
    select: select(false), update: vi.fn(), insert: vi.fn(), delete: vi.fn(),
    transaction: vi.fn(async (run: (transaction: typeof tx) => Promise<unknown>) => {
      if (inTransaction) throw new Error("Unexpected nested transaction");
      inTransaction = true; rowLocked = false;
      try { return await run(tx); }
      finally { inTransaction = false; }
    }),
  };
  return { ...db, tx, lock };
}
let db: ReturnType<typeof makeDb>;
function installDb(opts: Parameters<typeof makeDb>[0] = {}) {
  db = makeDb(opts);
  vi.mocked(getDb).mockResolvedValue(db as any);
}
function noWrites() {
  expect(stripeMocks.update).not.toHaveBeenCalled();
  for (const target of [db, db.tx]) {
    expect(target.update).not.toHaveBeenCalled();
    expect(target.insert).not.toHaveBeenCalled();
    expect(target.delete).not.toHaveBeenCalled();
  }
}
function liveRead() {
  expect(db.transaction).toHaveBeenCalledTimes(1);
  expect(db.lock).toHaveBeenCalledTimes(1);
  expect(db.lock).toHaveBeenCalledWith("update");
  expect(db.tx.select).toHaveBeenCalledTimes(2);
  expect(stripeMocks.retrieve).toHaveBeenCalledTimes(1);
  expect(stripeMocks.retrieve).toHaveBeenCalledWith("sub_test_abc");
  expect(db.lock.mock.invocationCallOrder[0]).toBeLessThan(stripeMocks.retrieve.mock.invocationCallOrder[0]);
}
function makeCtx(email = "manager@example.com"): TrpcContext {
  return {
    user: { id: 1, email, openId: "x", name: "M", loginMethod: "manus", role: "user", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(), phone: null, province: null },
    studentEmail: null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}
const caller = () => appRouter.createCaller(makeCtx());

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  installDb();
  stripeMocks.retrieve.mockResolvedValue({ items: { data: [{ id: "si_test_abc", quantity: 10 }] } });
  stripeMocks.update.mockResolvedValue({});
});
afterEach(() => vi.useRealTimers());

describe("updateTeamSeats — seat floor validation", () => {
  it("rejects a seat count below the five-seat annual minimum", async () => {
    await expect(caller().stripe.updateTeamSeats({ seats: 4 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(db.transaction).not.toHaveBeenCalled();
    expect(stripeMocks.retrieve).not.toHaveBeenCalled();
    noWrites();
  });

  it("rejects a reduction below licencesUsedThisTerm before a Stripe read", async () => {
    installDb({ licencesUsed: 8 });
    await expect(caller().stripe.updateTeamSeats({ seats: 7 })).rejects.toThrow("already been used this term");
    expect(db.lock).toHaveBeenCalledWith("update");
    expect(db.tx.select).toHaveBeenCalledTimes(2);
    expect(stripeMocks.retrieve).not.toHaveBeenCalled();
    noWrites();
  });

  it("rejects any reduction below current seatsTotal even if above licencesUsed", async () => {
    installDb({ licencesUsed: 3 });
    await expect(caller().stripe.updateTeamSeats({ seats: 8 })).rejects.toThrow("Seat reductions take effect at renewal");
    liveRead();
    noWrites();
  });

  it("returns unchanged=true only after confirming the live quantity", async () => {
    await expect(caller().stripe.updateTeamSeats({ seats: 10 })).resolves.toEqual({ success: true, seats: 10, unchanged: true });
    liveRead();
    noWrites();
  });

  it("throws UNAUTHORIZED when no manager account is found", async () => {
    installDb({ managerOrgId: null });
    await expect(caller().stripe.updateTeamSeats({ seats: 15 })).rejects.toThrow("No manager account found");
    expect(db.transaction).not.toHaveBeenCalled();
    expect(stripeMocks.retrieve).not.toHaveBeenCalled();
    noWrites();
  });

  it("throws INTERNAL_SERVER_ERROR when DB is unavailable", async () => {
    vi.mocked(getDb).mockResolvedValue(null);
    await expect(caller().stripe.updateTeamSeats({ seats: 15 })).rejects.toThrow("Database unavailable");
    expect(db.transaction).not.toHaveBeenCalled();
    expect(stripeMocks.retrieve).not.toHaveBeenCalled();
    noWrites();
  });

  describe("stale DB 10 versus live Stripe 20", () => {
    beforeEach(() => {
      stripeMocks.retrieve.mockResolvedValue({ items: { data: [{ id: "si_test_abc", quantity: 20 }] } });
    });
    it.each([15, 10])("blocks requested %i without any Stripe POST", async seats => {
      await expect(caller().stripe.updateTeamSeats({ seats })).rejects.toThrow("Seat reductions take effect at renewal");
      liveRead();
      noWrites();
    });
    it("returns requested 20 as unchanged without a lower write", async () => {
      await expect(caller().stripe.updateTeamSeats({ seats: 20 })).resolves.toEqual({ success: true, seats: 20, unchanged: true });
      liveRead();
      noWrites();
    });
    it("writes requested 25 only as an increase with proration", async () => {
      await expect(caller().stripe.updateTeamSeats({ seats: 25 })).resolves.toEqual({ success: true, seats: 25 });
      liveRead();
      expect(stripeMocks.update).toHaveBeenCalledTimes(1);
      expect(stripeMocks.update).toHaveBeenCalledWith("sub_test_abc", {
        items: [{ id: "si_test_abc", quantity: 25 }], proration_behavior: "create_prorations",
      });
      expect(db.update).not.toHaveBeenCalled();
      expect(db.tx.update).not.toHaveBeenCalled();
    });
  });
});
