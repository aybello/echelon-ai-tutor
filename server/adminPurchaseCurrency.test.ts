import { US_SHARED_WPI_PRICES } from "../shared/products";
import { describe, expect, it, vi } from "vitest";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { purchases, subscriptions, teamFlexOrders } from "../drizzle/schema";
import { USD_NATIVE_PURCHASE_KEYS } from "../shared/purchaseCurrency";
const mocks = vi.hoisted(() => ({ getDb: vi.fn() }));
vi.mock("./db", () => mocks);
import { adminRouter } from "./routers/admin";

describe("admin native currency totals", () => {
  it("renders disjoint CAD/USD SQL and never adds USD to CAD order value", async () => {
    const dialect = new MySqlDialect();
    const observed: Array<{ table: unknown; fields: any; where?: any }> = [];
    mocks.getDb.mockResolvedValue({ select(fields: any) {
      const entry: { table: unknown; fields: any; where?: any } = { table: null, fields }; observed.push(entry);
      const q = { from(table: unknown) { entry.table = table; return q; }, where(where: any) { entry.where = where; return q; },
        then(resolve: any, reject: any) {
          const result = fields.cnt ? [{ cnt: 0, avg: 0 }]
            : entry.table === purchases && fields.totalUSD ? [{ total: 4900, totalUSD: 12900 }]
            : entry.table === subscriptions ? [{ total: 2000 }]
            : entry.table === teamFlexOrders ? [{ amountCents: 9900, stripeId: "pi_team", managerEmail: "manager@echelon.test", licences: 1 }]
            : [];
          return Promise.resolve(result).then(resolve, reject);
        } };
      return q;
    } });
    const caller = adminRouter.createCaller({ req: {} as never, res: {} as never, user: { id: 1, role: "admin" } as never, studentEmail: null });
    const stats = await caller.stats();
    expect(stats.totalRevenueCAD).toBe(69);
    expect(stats.revenueBreakdown.teamFlexGrossCAD).toBe(0);
    expect(stats.totalRevenueUSD).toBe(129);
    expect(stats.revenueBreakdown.purchasesCAD).toBe(49);
    const query = observed.find(entry => entry.fields.totalUSD)!;
    const cad = dialect.sqlToQuery(query.fields.total);
    const usd = dialect.sqlToQuery(query.fields.totalUSD);
    expect(cad.sql).toContain("THEN 0 ELSE `purchases`.`amountCAD` END");
    expect(usd.sql).toContain("THEN `purchases`.`amountCAD` ELSE 0 END");
    expect(cad.params).toEqual(["us-class1-water", "us-class1-water-dist", "us-texas-class-d-water", ...Object.keys(US_SHARED_WPI_PRICES), ...USD_NATIVE_PURCHASE_KEYS]);
    expect(usd.params).toEqual(cad.params);
    expect(usd.sql).toContain("JSON_EXTRACT");
    expect(usd.sql).toContain("purchase_email_outbox");
    const filter = dialect.sqlToQuery(query.where);
    expect(filter.sql).toContain("`purchases`.`refundedAt` IS NULL");
    expect(filter.sql).toContain("NOT LIKE");
    expect(filter.sql).toContain("`purchases`.`amountCAD` > ?");
  });
});
