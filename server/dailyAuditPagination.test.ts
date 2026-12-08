import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { learnerVisibleQuestionFilter } from "./questionGovernance";
// @ts-ignore Standalone ESM audit helpers are tested directly without a build step.
import { publishedQuestionPage, scanPublishedQuestions } from "../scripts/lib/dailyAudit.mjs";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as typeof import("node:sqlite");
// SQLite and MySQL both resolve a bare ORDER BY id to the selected output alias.
// Execute the real generated SQL, not a mock that sorts correctly regardless of SQL.
const visibilityQuery = new MySqlDialect().sqlToQuery(learnerVisibleQuestionFilter());
const visibility = { sql: visibilityQuery.sql, params: visibilityQuery.params as string[] };
const affected = [
  ["oit", 1234], ["class2-water", 1000], ["class2-wastewater", 1000],
  ["class2-water-dist", 1000], ["class2-wastewater-coll", 1006],
] as const;
const serializedOptions = JSON.stringify(["a", "b", "c", "d"]);
function fixture() {
  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE questions (id INTEGER PRIMARY KEY, questionNum INTEGER, bankKey TEXT, reviewStatus TEXT,
    module TEXT, question TEXT, options TEXT, correctIndex INTEGER, explanation TEXT, steps TEXT);
    CREATE TABLE certification_questions (id INTEGER PRIMARY KEY, bankItemNumber INTEGER, bankVersionId INTEGER,
    contentStatus TEXT, publicEligibility INTEGER, module TEXT, question TEXT, options TEXT, correctIndex INTEGER, explanation TEXT, steps TEXT);`);
  const insert = db.prepare("INSERT INTO questions VALUES (?,?,?,?,?,?,?,?,?,?)");
  for (const [bankIndex, [bankKey, count]] of affected.entries()) {
    for (let index = 0; index < count; index++) {
      insert.run(10_000 + bankIndex * 20_000 + index * 3, count - index, bankKey, "unreviewed", "Water", "Fixture question?", serializedOptions, 0, "Fixture explanation.", null);
    }
    // These rows must never leak across the imported learner-publication filter.
    for (const [index, reviewStatus] of ["in_review", "rejected"].entries()) {
      insert.run(10_000 + bankIndex * 20_000 + count * 3 + index, 9000 + index, bankKey, reviewStatus, "Water", "Hidden?", serializedOptions, 0, "Hidden explanation.", null);
    }
  }
  const insertBeta = db.prepare("INSERT INTO certification_questions VALUES (?,?,?,?,?,?,?,?,?,?,?)");
  for (let index = 0; index < 1006; index++) {
    insertBeta.run(40_000 + index * 7, 1006 - index, 17, "beta_approved", 1, "Electrical", "Beta fixture?", serializedOptions, 0, "Beta explanation.", null);
  }
  insertBeta.run(1, 1, 18, "beta_approved", 1, "Electrical", "Wrong version?", serializedOptions, 0, "Not eligible.", null);
  insertBeta.run(2, 2, 17, "in_review", 1, "Electrical", "Draft?", serializedOptions, 0, "Not eligible.", null);
  insertBeta.run(3, 3, 17, "beta_approved", 0, "Electrical", "Private?", serializedOptions, 0, "Not eligible.", null);
  db.exec("PRAGMA query_only=ON");
  return db;
}

describe("daily audit physical SQL keyset traversal", () => {
  it.each(affected)("counts every visible %s row exactly once: %i", async (bankKey, count) => {
    const db = fixture();
    try {
      const seen: { rowId: number; id: number }[] = [];
      const pages: number[] = [];
      const query = async (sql: string, params: (string | number)[]) => {
        expect(sql.trim()).toMatch(/^SELECT /);
        expect(sql).toContain("questions.id>? ORDER BY questions.id LIMIT 500");
        const rows = db.prepare(sql).all(...params) as { rowId: number; id: number }[];
        pages.push(rows.length); seen.push(...rows); return rows;
      };
      expect(await scanPublishedQuestions(query, { bankKey, visibility })).toEqual({ total: count, invalid: 0, samples: [] });
      expect(pages).toEqual(count === 1000 ? [500, 500, 0] : [500, 500, count - 1000, 0]);
      expect(new Set(seen.map(row => row.rowId)).size).toBe(count);
      expect(seen.map(row => row.id)).toEqual(Array.from({ length: count }, (_, index) => count - index));
      expect(db.prepare(`SELECT COUNT(*) AS n FROM questions WHERE bankKey=? AND (${visibility.sql})`).get(bankKey, ...visibility.params)?.n).toBe(count);
      expect(() => db.exec("DELETE FROM questions")).toThrow(/readonly/i);
    } finally { db.close(); }
  });

  it.each(affected)("negative control reproduces alias-sort traversal failure for %s", async (bankKey) => {
    const db = fixture();
    try {
      const query = async (sql: string, params: (string | number)[]) => db.prepare(sql.replace("ORDER BY questions.id", "ORDER BY id")).all(...params);
      await expect(scanPublishedQuestions(query, { bankKey, visibility })).rejects.toThrow(/pagination/);
    } finally { db.close(); }
  });

  it("traverses beta physical IDs without changing bankItemNumber or publication eligibility", async () => {
    const db = fixture();
    try {
      const seen: { rowId: number; id: number }[] = [];
      const query = async (sql: string, params: number[]) => {
        expect(sql).toContain("certification_questions.id>? ORDER BY certification_questions.id LIMIT 500");
        const rows = db.prepare(sql).all(...params) as { rowId: number; id: number }[]; seen.push(...rows); return rows;
      };
      expect(await scanPublishedQuestions(query, { betaId: 17 })).toEqual({ total: 1006, invalid: 0, samples: [] });
      expect(new Set(seen.map(row => row.rowId)).size).toBe(1006);
      expect(seen.map(row => row.id)).toEqual(Array.from({ length: 1006 }, (_, index) => 1006 - index));
    } finally { db.close(); }
  });

  it("keeps values bound and requires the authoritative visibility filter", () => {
    const bankKey = "oit' OR 1=1 --";
    const page = publishedQuestionPage({ bankKey, visibility, lastId: 999 });
    expect(page.sql).not.toContain(bankKey);
    expect(page.params).toEqual([bankKey, ...visibility.params, 999]);
    expect(() => publishedQuestionPage({ bankKey })).toThrow(/visibility/);
    for (const lastId of [-1, NaN, Infinity, 1.2]) expect(() => publishedQuestionPage({ bankKey, visibility, lastId })).toThrow(/cursor/);
  });

  it("reports the learner ID in defects, never the physical key", async () => {
    const rows = [{ rowId: 12345, id: 0, module: "Water", question: "Fixture?", options: serializedOptions, correctIndex: 0, explanation: "Fixture." }];
    let pages = 0;
    const result = await scanPublishedQuestions(async () => pages++ ? [] : rows, { bankKey: "oit", visibility });
    expect(result).toEqual({ total: 1, invalid: 1, samples: ["question 0: invalid bank-scoped question id"] });
  });

  it.each([NaN, Infinity, -1, 0, 1.5, "not-a-number"])("rejects invalid physical row ID %j", async (rowId) => {
    await expect(scanPublishedQuestions(async () => [{ rowId }], { bankKey: "oit", visibility })).rejects.toThrow(/pagination/);
  });

  it("rejects repeated/out-of-order physical IDs rather than silently double-counting", async () => {
    await expect(scanPublishedQuestions(async () => [{ rowId: 20 }, { rowId: 19 }], { bankKey: "oit", visibility })).rejects.toThrow(/pagination/);
    await expect(scanPublishedQuestions(async () => [{ rowId: 20 }, { rowId: 20 }], { bankKey: "oit", visibility })).rejects.toThrow(/pagination/);
  });
});
