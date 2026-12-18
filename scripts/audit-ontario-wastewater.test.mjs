import test from "node:test";
import assert from "node:assert/strict";
import { auditTreatmentBanks, readActiveQuestions } from "./audit-ontario-wastewater.mjs";
import { loadCorrections, planQuestionCorrections } from "./apply-question-corrections.mjs";

const edits = loadCorrections("content/ontario-wastewater-review-2026-12/corrections.json");
const banks = ["class1-wastewater", "class2-wastewater", "class3-wastewater"];
function visible(edit, after = false) {
  const row = after ? { ...edit.expected, ...edit.set } : edit.expected;
  return { bankKey: edit.bankKey, questionNum: edit.questionNum, module: "Practice only",
    ...row, options: JSON.stringify(row.options), steps: JSON.stringify(row.steps ?? null), reviewStatus: "approved" };
}

test("all Ontario corrections are exact, guarded and preserve the original answer positions", () => {
  const rows = edits.map(edit => visible(edit));
  const plan = planQuestionCorrections(new Map(rows.map(row => [row.bankKey + "#" + row.questionNum, row])), edits);
  assert.equal(plan.length, 73);
  for (const [index, change] of plan.entries()) {
    assert.equal(change.after.correctIndex, rows[index].correctIndex);
    assert.equal(change.after.options.length, 4);
    assert.equal(new Set(change.after.options.map(s => s.trim().toLowerCase())).size, 4);
    assert.ok(edits[index].reason.trim());
    assert.notDeepEqual(change.after, edits[index].expected);
  }
  const after = edits.map(edit => visible(edit, true));
  for (const [data, label] of [[rows, "pending"], [after, "applied"]]) {
    const report = auditTreatmentBanks(data);
    assert.deepEqual(report.map(r => r.corrections[label]), [24, 29, 20]);
    assert.ok(report.every(r => !r.corrections.mismatch && !r.canSelectMock && r.invalidContent === 0));
    assert.ok(!JSON.stringify(report).includes(rows[0].question));
  }
  rows[0].options = "invalid";
  rows[1].reviewStatus = "in_review";
  rows[2].reviewStatus = "rejected";
  const [broken] = auditTreatmentBanks(rows);
  assert.equal(broken.corrections.mismatch, 3);
  assert.equal(broken.unparseable, 1);
  assert.equal(broken.visible, 22);
});

test("the active check only reads the three treatment banks and rolls back on failure", async () => {
  for (const fail of [false, true]) {
    const calls = [];
    const db = {
      query: async sql => calls.push(sql),
      execute: async (sql, params) => {
        calls.push("select");
        assert.deepEqual(params, banks);
        assert.match(sql, /^SELECT [^;]+FROM questions WHERE bankKey IN \(\?, \?, \?\) AND reviewStatus IN \('approved', 'unreviewed'\)$/);
        assert.doesNotMatch(sql, /\b(?:email|users|join|orders|licences)\b/i);
        if (fail) throw new Error("test query error");
        return [[]];
      },
      rollback: async () => calls.push("rollback"),
    };
    if (fail) await assert.rejects(readActiveQuestions(db), /test query error/);
    else assert.deepEqual(await readActiveQuestions(db), []);
    assert.deepEqual(calls, ["START TRANSACTION READ ONLY", "select", "rollback"]);
  }
});
