import { describe, expect, it, vi } from "vitest";
import { drizzle } from "drizzle-orm/mysql-proxy";
import { purchaseReadColumns, purchases, purchaseEmailOutbox, stripeEventLog } from "../../drizzle/schema";
import { assertIndividualPaymentSchemaReady, IndividualPaymentSchemaError, verifyIndividualPaymentSchema } from "./paymentSchemaReadiness";

const requiredColumns = {
  stripe_event_log: ["id", "stripeEventId", "eventType", "stripeObjectId", "orgId", "status", "dbProcessed", "emailDelivered", "analyticsProcessed", "attemptCount", "processingToken", "processingStartedAt", "lastError", "createdAt", "completedAt"],
  purchases: ["id", "userId", "email", "productKey", "productName", "amountCAD", "stripeSessionId", "stripePaymentIntentId", "province", "utmSource", "utmMedium", "utmCampaign", "referralSource", "phone", "customerName", "status", "accessExpiresAt", "refundedAt", "welcomeEmailSentAt", "createdAt"],
  purchase_email_outbox: ["id", "stripeSessionId", "payload", "status", "attempts", "availableAt", "leaseToken", "sentAt", "createdAt"],
};
const tables = Object.keys(requiredColumns) as (keyof typeof requiredColumns)[];
const expectedProbes = tables.map(table => `SELECT ${requiredColumns[table].map(column => `\`${column}\``).join(", ")} FROM \`${table}\` LIMIT 0`);

function projectedColumns(statement: string) {
  const match = /^SELECT (.+) FROM `([a-z_]+)` LIMIT 0$/.exec(statement);
  expect(match).not.toBeNull();
  return { table: match![2], columns: match![1].split(", ").map(column => column.slice(1, -1)) };
}

// Compilation only. Calling the proxy is forbidden: no driver, connection or SQL execution.
const compiler = drizzle(async () => { throw new Error("Schema regression must never execute SQL"); });
const purchaseInsert = compiler.insert(purchases).values({
  userId: undefined, email: "buyer@echelon.test", phone: "+16135550100", customerName: "Synthetic Buyer",
  productKey: "oit", productName: "OIT Practice Pass", amountCAD: 4900,
  stripeSessionId: "cs_synthetic_schema", stripePaymentIntentId: "pi_synthetic_schema",
  accessExpiresAt: new Date("2030-03-01T12:00:00Z"),
}).toSQL();
const ledgerInsert = compiler.insert(stripeEventLog).values({
  stripeEventId: "payment_state_synthetic", stripeObjectId: "pi_synthetic_schema",
  eventType: "individual.payment_state", status: "clear", dbProcessed: true, emailDelivered: true,
}).toSQL();
const outboxInsert = compiler.insert(purchaseEmailOutbox).values({ stripeSessionId: "cs_synthetic_schema", payload: "{}" }).toSQL();
function insertColumns(statement: string) {
  const match = /^insert into `[a-z_]+` \((.+?)\) values /.exec(statement);
  expect(match).not.toBeNull();
  return match![1].split(", ").map(column => column.slice(1, -1));
}

describe("individual payment schema readiness", () => {
  it("executes exactly three named-column read-only LIMIT 0 probes", async () => {
    const query = vi.fn().mockResolvedValue([]);
    await verifyIndividualPaymentSchema(query);
    expect(query.mock.calls.map(([statement]) => statement)).toEqual(expectedProbes);
  });

  it("covers actual compiled individual INSERTs, defaulted columns and purchase lookups", async () => {
    const query = vi.fn().mockResolvedValue([]);
    await verifyIndividualPaymentSchema(query);
    const actual = Object.fromEntries(query.mock.calls.map(([statement]) => {
      const { table, columns } = projectedColumns(String(statement));
      return [table, columns];
    }));
    for (const [table, insert] of [["purchases", purchaseInsert], ["stripe_event_log", ledgerInsert], ["purchase_email_outbox", outboxInsert]] as const) {
      expect(actual[table]).toEqual(expect.arrayContaining(insertColumns(insert.sql)));
    }
    expect(actual.purchases).toEqual(expect.arrayContaining(Object.values(purchaseReadColumns).map(column => column.name)));
    // The retired marker is not an application read, but pinned Drizzle still names it in INSERT DEFAULT.
    expect(Object.keys(purchaseReadColumns)).not.toContain("welcomeEmailSentAt");
    expect(insertColumns(purchaseInsert.sql)).toContain("welcomeEmailSentAt");
    expect(actual.purchases).not.toContain("paymentCurrency");
  });

  it.each(tables.flatMap((table, index) => requiredColumns[table].map(missing => ({ table, missing, calls: index + 1 }))))(
    "rejects a schema missing $table column $missing without leaking driver details", async ({ table, missing, calls }) => {
      const query = vi.fn(async (statement: string) => {
        const projection = projectedColumns(statement);
        if (projection.table === table && projection.columns.includes(missing)) {
          throw new Error(`Driver-private detail: unknown ${table}.${missing}`);
        }
        return [];
      });
      await expect(verifyIndividualPaymentSchema(query)).rejects.toMatchObject({
        name: "IndividualPaymentSchemaError", message: "Individual payment persistence schema is not ready",
      });
      expect(query).toHaveBeenCalledTimes(calls);
    },
  );

  it("does not repeatedly query a healthy database during the short checkout window", async () => {
    const db = { execute: vi.fn().mockResolvedValue([]) } as any;
    await assertIndividualPaymentSchemaReady(db, 1_000);
    await assertIndividualPaymentSchemaReady(db, 2_000);
    expect(db.execute).toHaveBeenCalledTimes(3);
    await assertIndividualPaymentSchemaReady(db, 31_000);
    expect(db.execute).toHaveBeenCalledTimes(6);
  });

  it("never treats a failed probe as a cached success", async () => {
    const db = { execute: vi.fn().mockRejectedValue(new Error("missing")) } as any;
    await expect(assertIndividualPaymentSchemaReady(db, 1_000)).rejects.toBeInstanceOf(IndividualPaymentSchemaError);
    await expect(assertIndividualPaymentSchemaReady(db, 2_000)).rejects.toBeInstanceOf(IndividualPaymentSchemaError);
    expect(db.execute).toHaveBeenCalledTimes(2);
  });
});
