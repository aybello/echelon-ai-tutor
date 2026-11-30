import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import {
  buildExpectedSchemaContract,
  diffExactSchemaContracts,
  findDestructiveSql,
  loadManifest,
  loadSchemaContract,
  resolveRepoPath,
  sha256,
} from "../scripts/db/migrationSafety";
import { postBaselineTables } from "../scripts/db/resetForwardMigrationRehearsal";

describe("Product Pulse forward migration (in memory; no database)", () => {
  it("leaves no unregistered current-schema table behind during baseline reset", async () => {
    const manifest = await loadManifest();
    const baseline = await loadSchemaContract(manifest.baseline.contract);
    const baselineNames = new Set(baseline.tables.map(table => table.name));
    const resetNames = new Set(await postBaselineTables());
    const survivors = buildExpectedSchemaContract().tables.filter(
      table => !baselineNames.has(table.name) && !resetNames.has(table.name),
    );
    const diff = diffExactSchemaContracts(baseline, {
      formatVersion: 1,
      tables: [...baseline.tables, ...survivors],
    });
    expect(diff.errors).toEqual([]);
    expect(resetNames.has("product_pulse_responses")).toBe(true);
  });

  it("pins an additive, proposed Pulse migration with the exact columns and indexes", async () => {
    const manifest = await loadManifest();
    const migration = manifest.migrations.find(entry => entry.tag === "0091_product_pulse_responses");
    expect(migration).toMatchObject({
      version: 91,
      proposedOnly: true,
      standaloneApply: { tables: ["product_pulse_responses"] },
      verifierAllowMissingTables: ["product_pulse_responses"],
    });
    if (!migration) throw new Error("Missing Product Pulse migration");
    const sql = await readFile(resolveRepoPath(migration.file), "utf8");
    expect(sha256(sql)).toBe(migration.sha256);
    expect(findDestructiveSql(sql)).toEqual([]);
    const table = buildExpectedSchemaContract().tables.find(entry => entry.name === "product_pulse_responses")!;
    for (const column of table.columns) {
      expect(sql).toContain(`\`${column.name}\` ${column.type}${column.nullable ? " NULL" : " NOT NULL"}${column.autoIncrement ? " AUTO_INCREMENT" : ""}`);
    }
    expect(sql).toContain("PRIMARY KEY (`id`)");
    for (const index of table.indexes.filter(entry => entry.name !== "PRIMARY")) {
      expect(sql).toContain(`KEY \`${index.name}\` (${index.columns.map(column => `\`${column}\``).join(", ")})`);
    }
    expect(sql).toContain("`context` enum('learner','manager','manager_learner','unknown') NOT NULL DEFAULT 'unknown'");
    expect(sql).toContain("`createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP");
    expect(sql).toContain("ENGINE=InnoDB");
  });
});
