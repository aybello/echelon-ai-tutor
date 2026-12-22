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
  const upgraded = await runClass4(db, config, { apply: dry.plan, backup });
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
  const restore = loadSnapshot(backup, dry.plan);
  const next = await runClass4(db, config, { restore });
  assert.notEqual(next.plan, dry.plan);
  assert.equal(next.action, "rollback");
  const reverted = await runClass4(db, config, {
    apply: next.plan,
    backup: file("after.json"),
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
      runClass4(db, config, { apply, backup: file(failure) })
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
  assert.equal(
    class4Args(args, {
      ...env,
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
