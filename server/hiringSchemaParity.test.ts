import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import {
  buildExpectedSchemaContract,
  diffSchemaContracts,
  resolveRepoPath,
  sha256,
  type SchemaIndexContract,
} from "../scripts/db/migrationSafety";

const migrationPath = "drizzle/0089_team_hiring_addon.sql";
const historicalChecksum = "85c07d98a8f63f8d9f5012413094691cf1e87619b989a50f89052523abb68a71";

// Read the actual immutable CREATE TABLE definitions, not a copy of schema.ts.
async function historicalHiringIndexes() {
  const sql = await readFile(resolveRepoPath(migrationPath), "utf8");
  expect(sha256(sql)).toBe(historicalChecksum);
  const tables = new Map<string, SchemaIndexContract[]>();
  for (const table of sql.matchAll(/CREATE TABLE `(hiring_\w+)` \(([\s\S]*?)\) ENGINE=InnoDB;/g)) {
    const indexes = [...table[2].matchAll(/(?:PRIMARY KEY|(?:(UNIQUE)\s+)?KEY\s+`([^`]+)`)\s*\(([^)]+)\)/g)]
      .map(index => ({
        name: index[2] ?? "PRIMARY",
        unique: !index[2] || Boolean(index[1]),
        columns: [...index[3].matchAll(/`([^`]+)`/g)].map(column => column[1]),
      }));
    tables.set(table[1], indexes);
  }
  expect(tables.size).toBe(4);
  return tables;
}

const historicalQueryIndexes = [
  ["hiring_orders", "hiring_orders_org_idx", ["orgId"]],
  ["hiring_terms", "hiring_terms_subscription_idx", ["sourceSubscriptionId"]],
  ["hiring_terms", "hiring_terms_payment_intent_idx", ["sourcePaymentIntentId"]],
  ["hiring_terms", "hiring_terms_org_period_idx", ["orgId", "startsAtMs", "endsAtMs"]],
  ["hiring_events", "hiring_events_org_idx", ["orgId"]],
  ["hiring_events", "hiring_events_invoice_idx", ["invoiceId"]],
] as const;

describe("Hiring schema parity with immutable 0089", () => {
  it.each(historicalQueryIndexes)("declares %s.%s with its historical ordered columns", async (tableName, name, columns) => {
    const historical = await historicalHiringIndexes();
    const expected = { name, unique: false, columns: [...columns] };
    expect(historical.get(tableName)).toContainEqual(expected);
    expect(buildExpectedSchemaContract().tables.find(table => table.name === tableName)?.indexes).toContainEqual(expected);
  });

  it("has zero strict parity errors or warnings for every historical Hiring table", async () => {
    const historical = await historicalHiringIndexes();
    const tables = buildExpectedSchemaContract().tables.filter(table => historical.has(table.name));
    expect(tables).toHaveLength(4);
    expect(diffSchemaContracts(
      { formatVersion: 1, tables },
      { formatVersion: 1, tables: tables.map(table => ({ ...table, indexes: historical.get(table.name)! })) },
    )).toEqual({ errors: [], warnings: [] });
  });

  it.each(["missing", "wrong columns", "wrong uniqueness"])("still rejects a %s historical index", async mutation => {
    const historical = await historicalHiringIndexes();
    const table = buildExpectedSchemaContract().tables.find(table => table.name === "hiring_events")!;
    const indexes = historical.get(table.name)!
      .filter(index => mutation !== "missing" || index.name !== "hiring_events_invoice_idx")
      .map(index => index.name !== "hiring_events_invoice_idx" ? index : {
        ...index,
        ...(mutation === "wrong columns" ? { columns: ["orderId"] } : {}),
        ...(mutation === "wrong uniqueness" ? { unique: true } : {}),
      });
    const diff = diffSchemaContracts(
      { formatVersion: 1, tables: [table] },
      { formatVersion: 1, tables: [{ ...table, indexes }] },
    );
    expect(diff.errors.some(error => error.includes("hiring_events_invoice_idx"))).toBe(true);
  });
});
