import { US_SHARED_WPI_PRICES } from "../shared/products";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import mysql from "mysql2/promise";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { purchases } from "../drizzle/schema";
import { purchaseReadCurrency } from "./purchaseCurrencySql";
import { LEGACY_CAD_TRANSITION_PRICES } from "./stripe/legacyUsdCheckout";

const enabled = process.env.PURCHASE_CURRENCY_MYSQL_TEST === "1";
let connection: mysql.Connection | undefined;
beforeAll(async () => {
  if (!enabled) return;
  if (process.env.DATABASE_URL !== "mysql://root:root@127.0.0.1:3306/echelon_ci") throw new Error("Pinned disposable fixture required");
  connection = await mysql.createConnection(process.env.DATABASE_URL);
  // Connection-local temporary tables shadow any permanent fixture tables.
  await connection.query("CREATE TEMPORARY TABLE purchases (productKey VARCHAR(64), stripeSessionId VARCHAR(128), amountCAD INT)");
  await connection.query("CREATE TEMPORARY TABLE purchase_email_outbox (stripeSessionId VARCHAR(255) UNIQUE, payload TEXT)");
});
afterAll(async () => { await connection?.end(); });

describe.skipIf(!enabled)("real MySQL receipt currency projection", () => {
  it("separates old CAD, new USD, missing and malformed receipts without reclassifying history", async () => {
    const fixtures: Array<{ key: string; session: string; cents: number; currency: "cad" | "usd"; payload?: string }> = [];
    for (const key of [...Object.keys(LEGACY_CAD_TRANSITION_PRICES), ...Object.keys(US_SHARED_WPI_PRICES)]) {
      fixtures.push(
        { key, session: `${key}-old`, cents: 14900, currency: "cad" },
        { key, session: `${key}-new`, cents: 12900, currency: "usd", payload: JSON.stringify({ paymentCurrency: "usd" }) },
        { key, session: `${key}-discount`, cents: 9900, currency: "usd", payload: JSON.stringify({ paymentCurrency: "usd" }) },
        { key, session: `${key}-cad-receipt`, cents: 14900, currency: "cad", payload: JSON.stringify({ paymentCurrency: "cad" }) },
        { key, session: `${key}-bad`, cents: 14900, currency: "cad", payload: "not JSON" },
      );
    }
    fixtures.push({ key: "tx-water-a", session: "native-usd", cents: 22900, currency: "usd" },
      { key: "oit", session: "legacy-cad", cents: 4900, currency: "cad" });
    for (const row of fixtures) {
      await connection!.execute("INSERT INTO purchases VALUES (?, ?, ?)", [row.key, row.session, row.cents]);
      if (row.payload !== undefined) await connection!.execute("INSERT INTO purchase_email_outbox VALUES (?, ?)", [row.session, row.payload]);
    }
    const dialect = new MySqlDialect();
    const query = dialect.sqlToQuery(sql`SELECT ${purchases.stripeSessionId} AS session, ${purchaseReadCurrency} AS currency FROM ${purchases}`);
    const [rows] = await connection!.execute<mysql.RowDataPacket[]>(query.sql, query.params as string[]);
    for (const fixture of fixtures) expect(rows.find(row => row.session === fixture.session)?.currency).toBe(fixture.currency);
    // Account/admin select the expression directly. Drizzle renders that shape
    // differently from raw SQL and nested revenue aggregates.
    const direct = await drizzle(connection!).select({ session: purchases.stripeSessionId, currency: purchaseReadCurrency }).from(purchases);
    for (const fixture of fixtures) expect(direct.find(row => row.session === fixture.session)?.currency, fixture.session).toBe(fixture.currency);
    // MySQL temporary tables cannot be referenced twice in one statement.
    // Each aggregate executes the same production projection once.
    for (const currency of ["cad", "usd"] as const) {
      const sums = dialect.sqlToQuery(sql`SELECT SUM(CASE WHEN ${purchaseReadCurrency} = ${currency} THEN ${purchases.amountCAD} ELSE 0 END) AS total FROM ${purchases}`);
      const [totals] = await connection!.execute<mysql.RowDataPacket[]>(sums.sql, sums.params as string[]);
      expect(Number(totals[0].total)).toBe(fixtures.filter(row => row.currency === currency).reduce((sum, row) => sum + row.cents, 0));
    }
  });
});
