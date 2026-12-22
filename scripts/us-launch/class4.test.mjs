import test from "node:test";
import assert from "node:assert/strict";
import {
  chmodSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import safety from "../test-safety.cjs";
import { banks, class4Plan } from "./class4-plan.mjs";
import {
  class4Args,
  class4Target,
  loadSnapshot,
  runClass4,
  saveSnapshot,
} from "./class4.mjs";
import { mockBlueprintForBank } from "../../server/mockBlueprint.ts";
import inventory from "../../shared/operatorQuestionCounts.json" with { type: "json" };
import corrections from "../../content/wpi-wastewater-review-2026-12/corrections.json" with { type: "json" };

safety.assertPreloaded();
const config = {
  host: "synthetic.invalid",
  port: 3306,
  database: "synthetic_only",
  ssl: { rejectUnauthorized: true, verifyIdentity: true },
};
const target = class4Target(config);

function fixture() {
  const metadata = banks.map((bankKey, i) => ({
    id: i + 1,
    bankKey,
    modules: '["Other"]',
    moduleTargets: null,
    formulaLinks: null,
    totalQuestions:
      inventory.counts[bankKey.replace("wastewater-coll", "water-coll")],
    contentVersion: 20 + i,
    blueprintVersion: 2,
    minCalcPerMock: 3,
    recallTargetPct: null,
  }));
  const rows = metadata.flatMap(({ bankKey, totalQuestions }, i) => {
    const records = Array.from({ length: totalQuestions }, (_, j) => ({
      id: i * 10000 + j + 1,
      bankKey,
      questionNum: j + 1,
      module: "Other",
      difficulty: null,
      reviewStatus: "approved",
      question: "PRIVATE_SAMPLE",
      options: '["a","b","c","d"]',
      correctIndex: 0,
      explanation: "PRIVATE_EXPLANATION",
      steps: null,
      tip: null,
      isCalc: "no",
      topic: null,
      cognitiveLevel: "application",
    }));
    let p = 0;
    for (const area of mockBlueprintForBank(bankKey, 2025)) {
      for (let n = 0; n < area.total; n++)
        Object.assign(records[p++], {
          module: area.module,
          cognitiveLevel: n < area.recall ? "recall" : "application",
          isCalc: n >= area.total - area.calculations ? "yes" : "no",
        });
    }
    // Enough topic-mapped extras to serve the Missouri pretest pool.
    for (let n = 0; n < 10; n++) records[p++].module = records[0].module;
    for (const edit of corrections.filter(e => e.bankKey === bankKey)) {
      const revised = { ...edit.expected, ...edit.set };
      Object.assign(records[p++], revised, {
        questionNum: edit.questionNum,
        steps: revised.steps && JSON.stringify(revised.steps),
        options: JSON.stringify(revised.options),
      });
    }
    return records;
  });
  return { metadata, rows };
}
function temp(t) {
  const dir = mkdtempSync(join(tmpdir(), "class4-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return name => join(dir, name);
}
function database(failure) {
  const { metadata, rows } = fixture();
  const calls = [];
  let meta = metadata;
  return {
    calls,
    rows,
    query: async sql => calls.push(sql),
    rollback: async () => calls.push("rollback"),
    commit: async () => calls.push("commit"),
    async execute(sql, args) {
      calls.push(sql);
      if (sql.startsWith("SELECT DATABASE()"))
        return [
          [
            {
              selectedSchema: failure === "schema" ? "wrong" : config.database,
            },
          ],
        ];
      if (sql.includes("information_schema"))
        return [
          [
            { storageEngine: "InnoDB" },
            { storageEngine: failure === "engine" ? "MyISAM" : "InnoDB" },
          ],
        ];
      if (sql.startsWith("SELECT")) {
        assert.deepEqual(args, banks);
        if (sql.includes("FROM questions ")) return [structuredClone(rows)];
        assert.match(sql, /FROM question_bank_meta /);
        return [structuredClone(meta)];
      }
      assert.match(
        sql,
        /^UPDATE question_bank_meta SET modules = \?[\s\S]+WHERE id = \? AND bankKey = \? AND blueprintVersion = \? AND contentVersion = \?$/
      );
      const [
        modules,
        moduleTargets,
        blueprintVersion,
        minCalcPerMock,
        recallTargetPct,
        id,
        bankKey,
        version,
        content,
      ] = args;
      const old = meta.find(m => m.bankKey === bankKey);
      assert.deepEqual(
        [old.id, old.blueprintVersion, old.contentVersion],
        [id, version, content]
      );
      meta = meta.map(m =>
        m === old
          ? {
              ...old,
              modules,
              moduleTargets,
              blueprintVersion,
              minCalcPerMock,
              recallTargetPct,
              contentVersion: content + 1,
            }
          : m
      );
      if (failure === "drift") rows[0].topic = "changed";
      return [
        {
          affectedRows: failure === "count" && id === 2 ? 0 : 1,
          warningStatus: failure === "warning" ? 1 : 0,
        },
      ];
    },
  };
}

test("both app selectors, visible legacy filters, joint quotas and pretest forms are checked independently", () => {
  const { metadata, rows } = fixture();
  rows[0].module = "Equipment Operation & Maintenance";
  const { report, snapshot } = class4Plan(target, metadata, rows);
  assert(report.eligible);
  assert(
    report.banks.every(
      b => b.forms && b.strict2025Feasible && !b.strict2025Enabled
    )
  );
  assert.deepEqual(
    snapshot.after.map(m => [
      m.blueprintVersion,
      m.recallTargetPct,
      m.minCalcPerMock,
      m.contentVersion,
    ]),
    [
      [2025, 25, 16, 21],
      [2025, 20, 16, 22],
    ]
  );
  assert.deepEqual(
    snapshot.after.map(m => Object.values(JSON.parse(m.moduleTargets))),
    [
      [28, 42, 15, 15],
      [23, 23, 16, 20, 18],
    ]
  );
  assert(snapshot.after.every(m => JSON.parse(m.modules).includes("Other")));
  assert.doesNotMatch(
    JSON.stringify([report, snapshot]),
    /PRIVATE_|synthetic.invalid|correctIndex/
  );
});

test("either bank can veto the whole upgrade including malformed or mixed versions", () => {
  for (const bank of banks) {
    const { metadata, rows } = fixture();
    const check = () => class4Plan(target, metadata, rows).report;
    const q = rows.find(q => q.bankKey === bank && q.isCalc === "yes");
    q.isCalc = "no";
    assert.equal(check().plan, null);
    assert(
      !check().banks.find(
        b => b.course === bank.replace("wastewater-coll", "water-coll")
      ).strict2025Feasible
    );
    q.isCalc = "yes";
    metadata.find(m => m.bankKey === bank).blueprintVersion = 2025;
    assert(!check().eligible);
    assert.throws(() => class4Plan(target, metadata.slice(1), rows));
  }
  const { metadata, rows } = fixture();
  rows[0].options = "bad";
  assert(!class4Plan(target, metadata, rows).report.eligible);
  rows[0].options = '["a","b","c","d"]';
  const edit = corrections.find(e => e.bankKey === banks[1]);
  const row = rows.find(
    q => q.bankKey === edit.bankKey && q.questionNum === edit.questionNum
  );
  row.question = "changed";
  assert(!class4Plan(target, metadata, rows).report.eligible);
});

test("rollback refuses changed questions, live metadata, target or backup", () => {
  const { metadata, rows } = fixture();
  const { report, snapshot } = class4Plan(target, metadata, rows);
  const restore = { snapshot, original: report.plan };
  const current = structuredClone(snapshot.after);
  const strict = class4Plan(target, current, rows).report;
  assert(
    !strict.eligible &&
      strict.banks.every(b => b.strict2025Enabled && b.strictMetadataMatches)
  );
  assert.throws(() => class4Plan("0".repeat(64), current, rows, restore));
  current[0].recallTargetPct++;
  assert.throws(() => class4Plan(target, current, rows, restore));
  current[0].recallTargetPct--;
  rows[0].tip = "later edit";
  assert.throws(() => class4Plan(target, current, rows, restore));
  rows[0].tip = null;
  snapshot.before[0].modules = '["replacement"]';
  assert.throws(() => class4Plan(target, current, rows, restore));
});

test("read-only plan, exclusive durable backup, two locked updates and exact monotonic rollback", async t => {
  const file = temp(t),
    db = database();
  const dry = await runClass4(db, config);
  assert(!dry.committed && dry.eligible);
  assert.equal(db.calls.at(-1), "rollback");
  assert.match(db.calls[1], /READ ONLY/);
  assert(!db.calls.some(s => s.includes("UPDATE")));
  const backup = file("before.json");
  const backupReference = "synthetic-recovery-point";
  await assert.rejects(runClass4(db, config, { apply: dry.plan, backup }));
  const upgraded = await runClass4(db, config, {
    apply: dry.plan,
    backup,
    backupReference,
  });
  assert(upgraded.committed);
  assert.deepEqual(
    upgraded.banks.map(b => b.contentVersion),
    [21, 22]
  );
  assert.equal(db.calls.filter(s => s.endsWith("FOR UPDATE")).length, 4);
  assert.equal(db.calls.filter(s => s.startsWith("UPDATE ")).length, 2);
  assert.equal(db.calls.at(-1), "commit");
  assert.doesNotMatch(
    readFileSync(backup, "utf8"),
    /PRIVATE_|synthetic.invalid|correctIndex/
  );
  assert.throws(() => saveSnapshot(backup, {}));
  assert.throws(() => loadSnapshot(backup, "0".repeat(64)));
  const committed = JSON.parse(
    readFileSync(backup + ".committed.json", "utf8")
  );
  assert(
    committed.committed &&
      committed.plan === dry.plan &&
      committed.backupReference === backupReference
  );
  const restore = loadSnapshot(backup, dry.plan);
  const next = await runClass4(db, config, { restore });
  assert.notEqual(next.plan, dry.plan);
  assert.equal(next.action, "rollback");
  const reverted = await runClass4(db, config, {
    apply: next.plan,
    backup: file("after.json"),
    backupReference,
    restore,
  });
  assert.deepEqual(
    reverted.banks.map(b => [b.blueprintVersion, b.contentVersion]),
    [
      [2, 22],
      [2, 23],
    ]
  );
  await assert.rejects(runClass4(db, config, { restore }));
  assert.equal(db.calls.at(-1), "rollback");
});

test("rejects stale plan, nontransactional tables, wrong target, post-write drift and partial changes", async t => {
  const file = temp(t);
  for (const failure of [
    "stale",
    "schema",
    "engine",
    "drift",
    "count",
    "warning",
  ]) {
    const db = database(failure);
    const { metadata, rows } = fixture();
    const apply = class4Plan(target, metadata, rows).report.plan;
    if (failure === "stale") db.rows[0].tip = "other";
    await assert.rejects(
      runClass4(db, config, {
        apply,
        backup: file(failure),
        backupReference: "fixture",
      })
    );
    assert.equal(db.calls.at(-1), "rollback");
    assert(!db.calls.includes("commit"));
    if (["schema", "stale", "engine"].includes(failure))
      assert(!db.calls.some(sql => sql.startsWith("UPDATE ")));
  }
});

test("strict production CLI, explicit action approval, verified TLS and private file guards", t => {
  const file = temp(t),
    env = { NODE_ENV: "production" },
    plan = "f".repeat(64);
  const args = ["--active", "--apply", plan, "--backup", file("new.json")];
  assert.throws(() => class4Args([], env));
  assert.throws(() => class4Args(["--active", "--active"], env));
  assert.throws(() => class4Args(["--active"], { ...env, CI: "1" }));
  assert.throws(() => class4Args(args, env));
  assert.throws(() =>
    class4Args(args, {
      ...env,
      ECHELON_CLASS4_APPROVAL: "approved-rollback-" + plan,
    })
  );
  assert.throws(() =>
    class4Args(args, {
      ...env,
      ECHELON_CLASS4_APPROVAL: "approved-upgrade-" + plan,
    })
  );
  assert.equal(
    class4Args(args, {
      ...env,
      ECHELON_CLASS4_BACKUP_REFERENCE: "synthetic-recovery-point",
      ECHELON_CLASS4_APPROVAL: "approved-upgrade-" + plan,
    }).apply,
    plan
  );
  assert.throws(() => class4Target({ ...config, ssl: {} }));
  assert.throws(() => class4Target({ ...config, database: "echelon_ci" }));
  const path = file("snapshot");
  saveSnapshot(path, { action: "upgrade" });
  symlinkSync(path, file("link"));
  assert.throws(() => loadSnapshot(file("link"), plan));
  chmodSync(path, 0o644);
  assert.throws(() => loadSnapshot(path, plan));
});

// Use the actual reviewed expansion packages. The 503 historical items below
// reproduce only the reported aggregate shortfall, never production evidence.
function expansionFixture(staged = false) {
  const { metadata, rows } = fixture();
  const bankKey = banks[1];
  const reviewed = corrections.filter(e => e.bankKey === bankKey);
  const original = rows.filter(q => q.bankKey === banks[0]);
  const template = rows.find(q => q.bankKey === bankKey && q.questionNum === 1);
  const legacy = [];
  const areas = mockBlueprintForBank(bankKey, 2025);
  for (const [i, count] of [45, 207, 45, 87, 119].entries()) {
    for (let n = 0; n < count; n++) {
      legacy.push({
        ...template,
        id: 10001 + legacy.length,
        questionNum: legacy.length + 1,
        module: areas[i].module,
        cognitiveLevel: null,
        isCalc: n < [0, 7, 2, 0, 0][i] ? "yes" : "no",
      });
    }
  }
  const expansion = ["exam-bank-expansion", "exam-bank-gap-1000"].flatMap(
    folder => {
      const file = new URL(
        `../../content/${folder}/wpi-class4-water-coll/additions.json`,
        import.meta.url
      );
      return JSON.parse(readFileSync(file, "utf8"));
    }
  );
  assert.equal(expansion.length, 497);
  return {
    metadata,
    rows: [
      ...original,
      ...legacy,
      ...expansion.map(q => {
        const edit = reviewed.find(e => e.questionNum === q.questionNum);
        const content = edit
          ? { ...edit.expected, ...(staged ? {} : edit.set) }
          : q;
        return {
          id: 20000 + q.questionNum,
          bankKey,
          questionNum: q.questionNum,
          question: content.question,
          options: JSON.stringify(content.options),
          correctIndex: content.correctIndex,
          explanation: content.explanation,
          steps: q.steps ?? null,
          tip: null,
          topic: q.topic,
          module: q.module,
          cognitiveLevel: q.cognitiveLevel,
          isCalc: q.isCalc,
          difficulty: q.difficulty,
          reviewStatus: "approved",
        };
      }),
    ],
  };
}

test("the two Collection upgrades remain independently required before joint activation", async () => {
  const { metadata, rows } = expansionFixture(true);
  const { wastewaterPlans } = await import("./plans.mjs");
  const staged = wastewaterPlans().upgrades.filter(q => q.bankKey === banks[1]);
  assert.equal(staged.length, 2);
  for (const edit of staged) {
    const row = rows.find(
      r => r.bankKey === banks[1] && r.questionNum === edit.questionNum
    );
    Object.assign(row, edit.expected, {
      options: JSON.stringify(edit.expected.options),
    });
  }
  const { report } = class4Plan(target, metadata, rows);
  assert.equal(report.banks[1].corrections.staged, 2);
  assert.equal(report.plan, null);
});

test("strict Collection uses exact reviewed content without reassigning the 503 legacy items", () => {
  const { metadata, rows } = expansionFixture();
  const before = structuredClone(rows);
  const run = () => class4Plan(target, metadata, rows);
  const { report, snapshot } = run();
  const collection = report.banks[1];
  assert.deepEqual(collection.review, {
    expected: 152,
    matched: 152,
    missing: 0,
    changed: 0,
  });
  assert.deepEqual(
    collection.storedAreas.map(a => [
      a.available,
      a.recall,
      a.application,
      a.calculations,
    ]),
    [
      [45, 0, 0, 0],
      [207, 0, 0, 7],
      [45, 0, 0, 2],
      [87, 0, 0, 0],
      [119, 0, 0, 0],
    ]
  );
  assert.deepEqual(
    collection.areas.map(a => [a.recall, a.application, a.calculations]),
    [
      [7, 26, 7],
      [6, 23, 7],
      [4, 20, 4],
      [8, 22, 0],
      [5, 31, 13],
    ]
  );
  assert(
    report.eligible && report.banks.every(b => b.forms && b.projectedBankChecks)
  );
  const modules = JSON.parse(snapshot.after[1].modules);
  assert(
    rows
      .filter(q => q.bankKey === banks[1])
      .every(q => modules.includes(q.module))
  );
  assert.deepEqual(rows, before);
  const pump = rows.find(q => q.bankKey === banks[1] && q.questionNum === 2396);
  for (const [field, value] of Object.entries({
    question: "Changed",
    options: '["1","2","3","4"]',
    explanation: "New",
    steps: null,
    cognitiveLevel: "recall",
    isCalc: "no",
    topic: "Other",
    module: "Other",
    questionNum: 99999,
    reviewStatus: "rejected",
  })) {
    const prior = pump[field];
    pump[field] = value;
    if (field === "reviewStatus") assert.throws(run);
    else assert.equal(run().report.plan, null, field);
    pump[field] = prior;
  }
});

test("every projected calculation matches independently recomputed values and final steps", async () => {
  const { rows } = expansionFixture();
  const { parseLearnerQuestions } =
    await import("../../server/routers/quizRouter.ts");
  const { collectionMockPool } =
    await import("../../server/collectionMockPool.ts");
  const pool = collectionMockPool(
    parseLearnerQuestions(rows.filter(q => q.bankKey === banks[1]))
  );
  const review = JSON.parse(
    readFileSync(
      new URL("../../server/collectionMockReview.json", import.meta.url),
      "utf8"
    )
  );
  const tasks = JSON.parse(
    readFileSync(
      new URL(
        "../../content/wpi-class4-collection/review/task-map.json",
        import.meta.url
      ),
      "utf8"
    )
  );
  const source = new Map(
    rows.filter(q => q.bankKey === banks[1]).map(q => [q.questionNum, q])
  );
  for (const [id, [task, level]] of Object.entries(review)) {
    assert(tasks.groups.some(g => g.key === task));
    assert.equal(source.get(Number(id)).cognitiveLevel, level);
  }
  const answers = {
    2344: 240 / 15,
    2392: (100 * 28) / 32,
    2396: 14400 / 18,
    2542: (0.6 * 18000) / 540,
    2546: (6300 / 15 + 14 * 12) / 60,
    2592: 7300 / 25,
    2600: 14700 / 28,
    2341: 14 * 68,
    2347: (30 * 7200) / 1000,
    2544: 90 - 12 - 45 - 18,
    2548: Math.round((3.1416 * 0.36 * 85 + 24) * 100) / 100,
    2645: 7200 / 1.44,
    2741: (140 * 1500) / 1000 - 65,
    2745: 300 + 180 - 310,
    2498: (396 + 180) / 1800,
    2596: Number((8 * 30 * 0.04 - 6.4).toFixed(1)),
    2649: (100 * 45) / 450,
    2696: 412.5 * 30 * 0.16,
    2342: 850 * 310,
    2349: 272000 + 52000,
    2395: 1.8 * 850000,
    2449: 12600 * 4.5,
    2450: 27200 + 7200,
    2541: 310000 / 620,
    2545: 12 * 485000,
    2549: 380 * (1450 - 890) - 30800,
    2599: 1385100 * 0.65,
    2648: 1180000 / 295,
    2738: 480000 - 306000 - 94000,
    2742: 340000 / 850,
    2746: 667000 + 66700 - 133700,
  };
  assert.equal(pool.length, 152);
  for (const q of pool.filter(q => q.isCalc)) {
    const key = q.options[q.correctIndex];
    assert.equal(q.steps.at(-1).c, key);
    assert.equal(
      parseFloat(key.replace("$", "")),
      answers[q.id],
      "Check Calculation " + q.id
    );
    delete answers[q.id];
  }
  assert.deepEqual(answers, {});
});
