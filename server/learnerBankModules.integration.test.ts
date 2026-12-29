import { drizzle } from "drizzle-orm/mysql2";
import mysql, { type Connection } from "mysql2/promise";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { resolveCourseKey } from "../shared/courseRegistry";
import { getDb } from "./db";
import { quizRouter } from "./routers/quizRouter";
import { assertLearnerIntegrationDatabaseTarget } from "./learnerIntegrationGuard";

vi.mock("./db", async original => ({
  ...await original<typeof import("./db")>(),
  getDb: vi.fn(),
}));

const suite = process.env.LEARNER_INTEGRATION_TEST_DB === "1" ? describe : describe.skip;
let db: Connection;

suite("learner bank module metadata", () => {
  beforeAll(async () => {
    assertLearnerIntegrationDatabaseTarget(process.env.DATABASE_URL);
    db = await mysql.createConnection(process.env.DATABASE_URL!);
    for (const table of ["question_bank_meta", "questions"]) {
      const [definition] = await db.query<any[]>(`SHOW CREATE TABLE ${table}`);
      await db.query(String(definition[0]["Create Table"]).replace(/^CREATE TABLE /, "CREATE TEMPORARY TABLE "));
    }
  });

  afterAll(async () => { if (db) await db.end(); });

  beforeEach(async () => {
    vi.mocked(getDb).mockResolvedValue(drizzle(db) as any);
    await db.execute("DELETE FROM questions");
    await db.execute("DELETE FROM question_bank_meta");
  });

  // Keep the intended 14 courses independent of the runtime eligibility filter.
  // Collection course keys use "water-coll", whereas storage uses "wastewater-coll".
  const sharedCourses = [1, 2, 3, 4].flatMap(grade => [
    `wpi-class${grade}-wastewater`, `wpi-class${grade}-water-coll`,
    ...(grade === 1 ? [] : [`wpi-class${grade}-water`, `wpi-class${grade}-water-dist`]),
  ]);
  it.each(sharedCourses)("counts the same visible shared WPI rows as U.S. practice and preserves the Canadian bank for %s", async courseKey => {
    const bankKey = courseKey.replace("-water-coll", "-wastewater-coll");
    expect(resolveCourseKey(courseKey)?.questionBankKey).toBe(bankKey);
    await db.execute(
      "INSERT INTO question_bank_meta (bankKey, modules, totalQuestions, contentVersion) VALUES (?, ?, ?, ?)",
      [bankKey, JSON.stringify(["Filtration", "Local rules", "Held"]), 99, 1],
    );
    const rows = [
      ["Filtration", "Calculate loading", "Calculation", "yes", "approved"],
      ["Filtration", "Check the filter", "Description", "no", "unreviewed"],
      ["Local rules", "Read a permit", "Ontario example", "no", "approved"],
      ["Local rules", "Canadian regulations", "Other example", "yes", "unreviewed"],
      ["Held", "Review draft", "Unpublished", "yes", "in_review"],
      ["Held", "Rejected draft", "Unpublished", "no", "rejected"],
    ];
    for (const [i, [module, question, explanation, calc, status]] of rows.entries()) {
      await db.execute(
        `INSERT INTO questions (bankKey, questionNum, module, question, options, correctIndex, explanation, isCalc, reviewStatus)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [bankKey, 9200 + i, module, question, '["A","B","C","D"]', 0, explanation, calc, status],
      );
    }
    const caller = quizRouter.createCaller({ user: null, req: { headers: {} }, res: {} } as any);
    const us = await caller.getBankMeta({ bankKey, usPractice: true });
    expect(us).toMatchObject({ modules: ["Filtration"], totalQuestions: 2 });
    expect(JSON.stringify(us)).not.toMatch(/Calculate loading|Canadian regulations|permit|explanation|correctIndex|options/);
    expect(await caller.getCourseInventory({ courseKey, usPractice: true }))
      .toMatchObject({ totalQuestions: 2, calculationQuestions: 1, conceptualCards: 1 });
    expect(await caller.getBankMeta({ bankKey }))
      .toMatchObject({ modules: ["Filtration", "Local rules"], totalQuestions: 4 });
    expect(await caller.getCourseInventory({ courseKey }))
      .toMatchObject({ totalQuestions: 4, calculationQuestions: 2, conceptualCards: 2 });
  });

  it("counts only drawable shared U.S. questions without refilling the fixed sample or hiding Canadian topics", async () => {
    const bankKey = "wpi-class2-water";
    await db.execute(
      "INSERT INTO question_bank_meta (bankKey, modules, totalQuestions, contentVersion) VALUES (?, ?, ?, ?)",
      [bankKey, JSON.stringify(["Filtration", "Broken", "Regional"]), 99, 1],
    );
    const valid = '["A","B","C","D"]';
    for (let i = 0; i < 20; i++) {
      // The first 15 slots include all three invalid rows and one region-specific
      // question. Valid questions outside those slots are never free replacements.
      const module = i < 3 ? "Broken" : i === 3 ? "Regional" : "Filtration";
      await db.execute(
        `INSERT INTO questions (bankKey, questionNum, module, question, options, correctIndex, steps, explanation, isCalc, reviewStatus)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved')`,
        [bankKey, 9500 + i, module, i === 3 ? "Québec requirements" : `Synthetic row ${i}`,
          i === 0 ? '["A","B","C"]' : valid, i === 1 ? 4 : 0, i === 2 ? "broken" : null,
          "Synthetic explanation", i < 5 ? "yes" : "no"],
      );
    }
    const caller = quizRouter.createCaller({ user: null, req: { headers: {}, cookies: {} }, res: {} } as any);
    const scope = { bankKey, usPractice: true } as const;
    const page = await caller.getRandomQuestions(scope);
    const preview = await caller.getQuestions(scope);
    const expected = Array.from({ length: 11 }, (_, i) => 9504 + i);
    expect(page).toMatchObject({ locked: true, total: 11, hasMore: false });
    expect(page.questions.map(q => q.id).sort((a, b) => a - b)).toEqual(expected);
    expect(preview.questions.map(q => q.id)).toEqual(expected);
    expect.soft(preview).toMatchObject({ locked: true, total: 16 });
    expect.soft(await caller.getBankMeta(scope)).toMatchObject({ modules: ["Filtration"], totalQuestions: 16 });
    expect.soft(await caller.getCourseInventory({ courseKey: bankKey, usPractice: true }))
      .toMatchObject({ totalQuestions: 16, calculationQuestions: 1, conceptualCards: 15 });
    expect((await caller.getQuestions({ bankKey })).questions.map(q => q.id)).toContain(9503);
  });

  it.each(["wpi-class2-water", "wpi-class4-wastewater"])(
    "uses only stored, visible chapters when the chapter list has an invalid shape for %s",
    async bankKey => {
      const class4 = bankKey === "wpi-class4-wastewater";
      const chapter = class4 ? "Treatment Process" : "Filtration";
      const title = class4 ? "Treatment Process Evaluation & Adjustment" : chapter;
      await db.execute(
        "INSERT INTO question_bank_meta (bankKey, modules, totalQuestions, contentVersion) VALUES (?, ?, ?, ?)",
        [bankKey, "[]", 99, 1],
      );
      for (const [i, module] of [chapter, "Local rules", "Held"].entries()) {
        await db.execute(
          `INSERT INTO questions (bankKey, questionNum, module, question, options, correctIndex, explanation, isCalc, reviewStatus)
           VALUES (?, ?, ?, ?, ?, 0, ?, 'no', ?)`,
          [bankKey, 9600 + i, module, i === 1 ? "What do Ontario regulations require?" : "Synthetic test",
            '["A","B","C","D"]', "Fixture explanation", i === 2 ? "in_review" : "approved"],
        );
      }
      const caller = quizRouter.createCaller({ user: null, req: { headers: {} }, res: {} } as any);
      for (const invalid of [null, {}, "Filtration", [title, null], [false, title]]) {
        await db.execute("UPDATE question_bank_meta SET modules = ? WHERE bankKey = ?", [JSON.stringify(invalid), bankKey]);
        const us = await caller.getBankMeta({ bankKey, usPractice: true });
        expect(us).toMatchObject({ modules: [title], totalQuestions: 1 });
        const ca = await caller.getBankMeta({ bankKey });
        expect(ca?.modules.slice().sort()).toEqual([title, "Local rules"].sort());
        expect(ca?.totalQuestions).toBe(2);
      }
    },
  );

  it("does not expose stale Class 1 Wastewater module labels or stale question totals", async () => {
    const bankKey = "class1-wastewater";
    const staleMetadata = [
      "Wastewater Characteristics & Preliminary Treatment",
      "Primary Treatment",
      "Secondary Treatment",
    ];
    await db.execute(
      "INSERT INTO question_bank_meta (bankKey, modules, totalQuestions, contentVersion) VALUES (?, ?, ?, ?)",
      [bankKey, JSON.stringify(staleMetadata), 815, 1],
    );
    await db.execute(
      `INSERT INTO questions (bankKey, questionNum, module, question, options, correctIndex, explanation, isCalc, reviewStatus)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [bankKey, 1, "Wastewater Treatment", "Fixture question", '["A","B","C","D"]', 0, "Fixture explanation", "no", "approved"],
    );

    const caller = quizRouter.createCaller({ user: null, req: { headers: {} }, res: {} } as any);
    const meta = await caller.getBankMeta({ bankKey });

    expect(meta?.modules).toEqual(["Wastewater Treatment"]);
    expect(meta?.totalQuestions).toBe(1);
  });

  it("keeps a curated module ordering only when each displayed label has learner-visible questions", async () => {
    const bankKey = "class1-water";
    const modules = ["Disinfection", "Distribution"];
    await db.execute(
      "INSERT INTO question_bank_meta (bankKey, modules, totalQuestions, contentVersion) VALUES (?, ?, ?, ?)",
      [bankKey, JSON.stringify(modules), 2, 1],
    );
    for (const [questionNum, module] of [[1, "Distribution"], [2, "Disinfection"]] as const) {
      await db.execute(
        `INSERT INTO questions (bankKey, questionNum, module, question, options, correctIndex, explanation, isCalc, reviewStatus)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [bankKey, questionNum, module, `Fixture ${questionNum}`, '["A","B","C","D"]', 0, "Fixture explanation", "no", "approved"],
      );
    }

    const caller = quizRouter.createCaller({ user: null, req: { headers: {} }, res: {} } as any);
    const meta = await caller.getBankMeta({ bankKey });

    expect(meta?.modules).toEqual(modules);
  });

  it("does not expose metadata module filters when the bank has no learner-visible questions", async () => {
    const bankKey = "class2-wastewater";
    await db.execute(
      "INSERT INTO question_bank_meta (bankKey, modules, totalQuestions, contentVersion) VALUES (?, ?, ?, ?)",
      [bankKey, JSON.stringify(["Primary Treatment"]), 1, 1],
    );
    await db.execute(
      `INSERT INTO questions (bankKey, questionNum, module, question, options, correctIndex, explanation, isCalc, reviewStatus)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [bankKey, 1, "Primary Treatment", "Held fixture", '["A","B","C","D"]', 0, "Fixture explanation", "no", "in_review"],
    );

    const caller = quizRouter.createCaller({ user: null, req: { headers: {} }, res: {} } as any);
    const meta = await caller.getBankMeta({ bankKey });

    expect(meta?.modules).toEqual([]);
  });
});
