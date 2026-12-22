import test from "node:test";
import assert from "node:assert/strict";
import { wastewaterPlans } from "./us-launch/plans.mjs";
import { auditWastewater, readAudit } from "./audit-us-wastewater.ts";
import { mockBlueprintForBank } from "../server/mockBlueprint.ts";
import inventory from "../shared/operatorQuestionCounts.json" with { type: "json" };
import corrections from "../content/wpi-wastewater-review-2026-12/corrections.json" with { type: "json" };

const banks = [
  ...[1, 2, 3, 4].flatMap(n => [`wpi-class${n}-wastewater`, `wpi-class${n}-wastewater-coll`]),
  "ms-wastewater-treatment", "ms-wastewater-collection",
  ...["d", "treatment-c", "b", "a", "collection-i", "collection-ii", "collection-iii"].map(n => "tx-wastewater-" + n),
];
const edits = corrections.filter(e => banks.includes(e.bankKey));
function row(bankKey, i) {
  return {
    bankKey, questionNum: i + 1, module: "Practice", reviewStatus: "approved",
    question: "PRIVATE_PROMPT_" + i, options: '["one","two","three","four"]', correctIndex: 0,
    explanation: "PRIVATE_SOLUTION", steps: null, cognitiveLevel: "application", isCalc: "no",
  };
}
function revised(edit, apply) {
  const item = apply ? { ...edit.expected, ...edit.set } : edit.expected;
  return { ...row(edit.bankKey, 0), ...item, questionNum: edit.questionNum, steps: item.steps && JSON.stringify(item.steps), options: JSON.stringify(item.options) };
}
const meta = banks.map(bankKey => ({
  bankKey, moduleTargets: null, blueprintVersion: bankKey.startsWith("wpi-class4") ? 2025 : 1,
}));
function fixture(bank) {
  const course = bank.startsWith("wpi-") ? bank.replace("wastewater-coll", "water-coll") : bank;
  const rows = Array.from({ length: inventory.counts[course] }, (_, i) => row(bank, i));
  let pos = 0;
  for (const area of mockBlueprintForBank(bank, 2025) ?? []) {
    for (let i = 0; i < area.total; i++) Object.assign(rows[pos++], {
      module: area.module, cognitiveLevel: i < area.recall ? "recall" : "application",
      isCalc: i >= area.total - area.calculations ? "yes" : "no",
    });
  }
  if (!pos && bank.startsWith("wpi-")) {
    const sample = bank.endsWith("-coll") ? "wpi-class4-wastewater-coll" : "wpi-class4-wastewater";
    for (const area of mockBlueprintForBank(sample, 2025)) {
      for (let i = 0; i < 50; i++) rows[pos++].module = area.module;
    }
  }
  for (const edit of edits.filter(e => e.bankKey === bank)) rows[pos++] = revised(edit, true);
  return rows;
}

test("all 17 individual products pass with matching usable inventory, mock coverage and nine applied proposals", () => {
  const rows = banks.flatMap(fixture);
  rows[0].reviewStatus = "unreviewed";
  rows.push({ ...rows[0], reviewStatus: "in_review" }, { ...rows[0], reviewStatus: "rejected" });
  const report = auditWastewater(rows, meta);
  assert.equal(report.length, 17);
  const independent = report.filter(b => b.courseKey.startsWith("ms-"));
  assert.equal(independent.length, 2);
  assert.ok(independent.every(b => b.published === 250 && b.regionalDraws.length === 0 && !("usTopicDraw" in b)));
  const paths = report.flatMap(b => b.regionalDraws);
  assert.deepEqual(["NV", "SC", "GA", "OR", "VA", "MS"].map(state => paths.filter(d => d.state === state).length), [7, 6, 4, 8, 4, 4]);
  assert.ok(paths.every(d => d.complete));
  assert.ok(report.filter(b => b.strict2025Enabled).flatMap(b => b.regionalDraws).every(d => d.mix === "2025 WPI"));
  assert.equal(report.reduce((n, b) => n + b.unreviewed, 0), 1);
  assert.equal(report.reduce((n, b) => n + b.corrections.applied, 0), 9);
  assert.deepEqual(report.filter(b => !b.passed), []);
  assert.doesNotMatch(JSON.stringify(report), /PRIVATE_|one|solution|prompt|options|correctIndex/i);
});

test("pending and changed corrections block release, as do duplicate, malformed or missing rows", () => {
  const rows = edits.map(e => revised(e, false));
  assert.equal(auditWastewater(rows, meta).reduce((n, b) => n + b.corrections.pending, 0), 9);
  rows[0].question = "new wording";
  rows[1].options = "bad JSON";
  rows[2].reviewStatus = "rejected";
  rows.push(rows[0]);
  const report = auditWastewater(rows, meta);
  assert.equal(report.reduce((n, b) => n + b.corrections.mismatch, 0), 3);
  assert.equal(report.reduce((n, b) => n + b.duplicateNumbers, 0), 1);
  assert.equal(report.reduce((n, b) => n + b.visible - b.usable, 0), 1);
  assert.ok(report.every(b => !b.commerciallyEligible && !b.passed));
});

test("Class IV version 2 can draw generically while strict quotas remain inactive or infeasible", () => {
  for (const bank of ["wpi-class4-wastewater", "wpi-class4-wastewater-coll"]) {
    const rows = fixture(bank);
    const key = bank.replace("-wastewater-coll", "-water-coll");
    const result = (version, moduleTargets = null) => auditWastewater(rows, [
      { bankKey: bank, blueprintVersion: version, moduleTargets },
    ]).find(b => b.courseKey === key);
    const legacy = result(2);
    assert.equal(legacy.blueprintVersion, 2);
    assert.equal(legacy.mockDraw, true);
    assert.equal(legacy.strict2025Enabled, false);
    assert.equal(legacy.strict2025Feasible, true);
    assert.equal(legacy.passed, false);
    if (bank === "wpi-class4-wastewater") {
      assert.equal(result(2, '{"Treatment Process":20,"Treatment Process Evaluation & Adjustment":22}').moduleTargetsMet, true);
    }
    const strict = result(2025);
    assert.ok(strict.strict2025Enabled && strict.strict2025Feasible && strict.passed);
    rows.find(q => q.isCalc === "yes").isCalc = "no";
    const shortage = result(2);
    assert.ok(shortage.mockDraw && !shortage.strict2025Feasible && !shortage.passed);
    assert.equal(result(2025).mockDraw, false);
  }
});

test("missing pretest items, malformed targets and quota backfill fail the audit", () => {
  const bank = "wpi-class4-wastewater";
  const rows = fixture(bank);
  const result = (data, metadata = meta) => auditWastewater(data, metadata).find(b => b.courseKey === bank);
  assert.equal(result(rows.slice(0, 109)).mockDraw, false);
  assert.equal(result(rows.slice(0, 110)).mockDraw, true);
  assert.equal(result(rows.slice(0, 110)).passed, false);
  assert.equal(result(rows.slice(0, 109)).strict2025Feasible, false);
  const tx = "tx-wastewater-d";
  const backfilled = auditWastewater(fixture(tx), [{ bankKey: tx, blueprintVersion: 1, moduleTargets: '{"Other":2}' }])
    .find(b => b.courseKey === tx);
  assert.ok(backfilled.mockDraw && !backfilled.moduleTargetsMet && !backfilled.passed);
  for (const moduleTargets of ['["invalid"]', "{", '{"Practice":-1}']) {
    const report = auditWastewater(fixture(tx), [{ bankKey: tx, blueprintVersion: 1, moduleTargets }]);
    assert.equal(report.find(b => b.courseKey === tx).mockDraw, false);
  }
  assert.ok(auditWastewater(fixture(tx), []).every(b => !b.passed));
});

test("reads only two scoped tables in a read-only snapshot and rolls back on success or error", async () => {
  for (const fail of [false, true]) {
    const calls = [];
    const db = {
      query: async sql => calls.push(sql),
      execute: async (sql, params) => {
        assert.deepEqual([...params].sort(), [...banks].sort());
        assert.match(sql, /^SELECT [^;]+ FROM (?:questions|question_bank_meta) WHERE bankKey IN \(\?(?:, \?){16}\)/);
        assert.doesNotMatch(sql, /;|\b(join|email|users|orders|purchases|update|insert|delete|reviewedBy)\b/i);
        calls.push("select");
        if (fail && sql.includes("FROM questions ")) throw new Error("synthetic failure");
        return [[]];
      },
      rollback: async () => calls.push("rollback"),
    };
    if (fail) await assert.rejects(readAudit(db), /synthetic failure/);
    else assert.equal((await readAudit(db)).length, banks.length);
    assert.deepEqual(calls, ["SET TRANSACTION ISOLATION LEVEL REPEATABLE READ",
      "START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY", "select", "select", "rollback"]);
  }
});

test("a complete generic mock can still be short on a US practice topic", () => {
  const key = "wpi-class1-wastewater";
  const rows = fixture(key);
  for (const r of rows) if (r.module === "Laboratory Analysis") r.module = "Other";
  const report = auditWastewater(rows, meta).find(item => item.courseKey === key);
  assert.equal(report.mockDraw, true);
  assert.deepEqual(report.shortTopics, ["Laboratory analysis"]);
  assert.equal(report.usTopicDraw, false);
  assert.equal(report.passed, false);
});

test("the Georgia equipment target can be short even when the 2025 Class I draw succeeds", () => {
  const bank = "wpi-class1-wastewater";
  const rows = fixture(bank);
  const equipment = rows.filter(r => r.module.startsWith("Equipment"));
  for (const row of equipment.slice(45)) row.module = "Other";
  const report = auditWastewater(rows, meta).find(item => item.courseKey === bank);
  assert.equal(report.usTopicDraw, true);
  assert.equal(report.regionalDraws.find(draw => draw.state === "SC").complete, true);
  assert.deepEqual(report.regionalDraws.find(draw => draw.state === "GA").shortTopics, ["Equipment"]);
  assert.equal(report.passed, false);
});

test("earlier WPI changes remain on hold and solution drift cannot pass as staged", () => {
  const rows = wastewaterPlans().upgrades.map(e => revised(e, false));
  const report = auditWastewater(rows, meta);
  assert.equal(report.reduce((n, b) => n + b.corrections.staged, 0), 9);
  assert.equal(report.reduce((n, b) => n + b.corrections.applied, 0), 0);
  const volume = rows.find(r => r.questionNum === 2291);
  volume.steps = null;
  assert.equal(auditWastewater(rows, meta).reduce((n, b) => n + b.corrections.mismatch, 0), 1);
});
