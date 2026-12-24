import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildState, codes, transferable } from "./us-practice-extensions.mjs";
import { COLUMNS, mapRow } from "./lib/pennsylvaniaRelease.mjs";
import {
  inspect,
  approval,
  publish,
  requiredRows,
} from "./us-practice-import.mjs";

function fixture({ courses }) {
  let id = 0;
  return {
    questions: courses.flatMap(c =>
      requiredRows(c).map(row => ({
        id: ++id,
        ...row,
        reviewStatus: "approved",
      }))
    ),
    meta: courses.map(c => ({
      bankKey: c.key,
      totalQuestions: c.baseline.length,
      contentVersion: 1,
      modules: JSON.stringify([...new Set(c.baseline.map(r => r.module))]),
    })),
    receipts: [],
  };
}

test("every state assembles from pinned questions, keeps originals and reconciles in isolation", () => {
  let added = 0,
    retained = 0,
    shared = 0;
  const safety = new Map();
  const banks = new Set(),
    fixes = new Map([
      ["de-water-treatment:444", "312.8 lb"],
      ["la-water-distribution:444", "3.83 ft/s"],
    ]);
  assert.equal(codes.length, 28);
  for (const code of codes) {
    const bundle = buildState(code);
    assert.equal(inspect(bundle, fixture(bundle)).state, "ready");
    for (const course of bundle.courses) {
      const { key, provenance, stats } = course;
      assert(!banks.has(key));
      banks.add(key);
      const records = JSON.parse(
        readFileSync(
          new URL(
            "../content/us-banks/" +
              key +
              "/questions/bank-" +
              course.baseline.length +
              ".json",
            import.meta.url
          )
        )
      );
      assert.deepEqual(records, course.baseline);
      assert.equal(stats.retained, records.length);
      assert.equal(stats.calculations, 150);
      assert.equal(stats.total, 500);
      retained += stats.retained;
      added += course.added.length;
      shared += course.shared;
      assert.equal(provenance.length, course.added.length);
      const used = new Set(
        records.filter(q => q.isCalc === "yes").map(pattern)
      );
      for (const [i, row] of course.added.entries()) {
        assert.equal(row.questionNum, records.length + i + 1);
        assert.equal(row.reviewStatus, "unreviewed");
        assert(!/^(ca|tx|fl)-/.test(provenance[i]));
        if (
          row.sourceTitle.startsWith("OSHA 29 CFR ") &&
          row.sourceReference === row.sourceTitle
        ) {
          assert(
            row.sourceUrl.startsWith(
              "https://www.osha.gov/laws-regs/regulations/standardnumber/1910/"
            )
          );
          assert.equal(row.correctAnswer, row.options[row.correctIndex]);
          assert.equal(row.sourceReference, row.sourceTitle);
          const section = row.sourceUrl.split("/").at(-1);
          safety.set(section, (safety.get(section) ?? 0) + 1);
          if (section === "1910.120")
            assert.match(row.correctAnswer, /activate the emergency/i);
          if (section === "1910.134")
            assert.match(row.explanation, /IDLH|pressure-demand/);
          assert.doesNotMatch(
            row.correctAnswer,
            /approach the leak|stop and use the proper leak-detection method/i
          );
        }
        if (row.isCalc === "yes") {
          assert(
            !used.has(pattern(row)),
            key + " repeats calculation wording at " + row.questionNum
          );
          used.add(pattern(row));
        }
        assert.notEqual(
          provenance[i],
          "ky-water-treatment-groundwater:454",
          "Repeat of tank riser item 204 with an incorrect rounding key"
        );
        if (fixes.has(provenance[i])) {
          assert.equal(row.correctAnswer, fixes.get(provenance[i]));
          assert.equal(row.correctAnswer, JSON.parse(row.steps)[2].c);
          fixes.delete(provenance[i]);
        }
      }
    }
  }
  assert.deepEqual(Object.fromEntries(safety), {
    "1910.120": 8,
    1910.134: 8,
    1910.146: 6,
  });
  assert.deepEqual(
    [banks.size, retained, added, shared, fixes.size],
    [92, 22872, 23128, 7526, 0]
  );
});
function pattern(row) {
  return row.question
    .toLowerCase()
    .replace(/(?<![a-z])[-+]?\d[\d,]*(?:\.\d+)?/g, "#");
}
test("no implicit group, path lookup or second course for a Claude-owned state", () => {
  for (const code of ["all", "../PA", "FL", "TX", "CA", "constructor", "PA,AR"])
    assert.throws(() => buildState(code));
});
test("existing holds, missing corrections, occupied IDs and changed content block the state", () => {
  const bundle = buildState("NM");
  const ready = fixture(bundle);
  assert.equal(inspect(bundle, ready).state, "ready");
  const course = bundle.courses.find(c => c.key === "nm-water-treatment");
  const index = ready.questions.findIndex(
    q => q.bankKey === course.key && q.questionNum === 18
  );
  for (const change of [
    { reviewStatus: "held" },
    { questionNum: 500 },
    mapRow(course.baseline[17]),
    { explanation: "unknown change" },
  ]) {
    const input = structuredClone(ready);
    Object.assign(input.questions[index], change);
    assert.equal(inspect(bundle, input).state, "blocked");
  }
  ready.receipts.push({ questionNum: 1 });
  assert.equal(inspect(bundle, ready).state, "blocked");
});
test("approval is bound to the actual reviewed package, reviewer and database", () => {
  const bundle = buildState("AR");
  const env = {
    CONFIRM_REVIEWED_US_PACKAGE: bundle.pkg.packageSha256,
    CONFIRM_US_TARGET: "fixture",
    US_REVIEWER_ID: "test-reviewer",
  };
  assert.throws(() => approval(bundle, "different", env));
  assert.throws(() =>
    approval(bundle, "fixture", { ...env, US_REVIEWER_ID: "" })
  );
  assert.throws(() => approval(buildState("DE"), "fixture", env));
  assert.equal(approval(bundle, "fixture", env), "reviewed:test-reviewer");
});

// In-memory contract for the shared addendum transaction. No external connections.
function connectionFor(data, corrupt = false) {
  let pending;
  return {
    beginTransaction: async () => {
      pending = structuredClone(data);
    },
    commit: async () => {
      Object.assign(data, pending);
      pending = null;
    },
    rollback: async () => {
      pending = null;
    },
    async execute(sql, args) {
      if (sql.includes("GET_LOCK(")) return [[{ acquired: 1 }]];
      if (
        sql.startsWith("SET ") ||
        sql.includes("RELEASE_LOCK") ||
        sql.includes("bankKey NOT IN")
      )
        return [[]];
      if (sql.startsWith("SELECT id,questionNum FROM questions"))
        return [
          pending.questions.filter(
            q => q.bankKey === args[0] && q.questionNum > args[1]
          ),
        ];
      if (sql.startsWith("SELECT") && sql.includes("FROM questions"))
        return [structuredClone(pending.questions)];
      if (
        sql.startsWith("SELECT") &&
        sql.includes("FROM question_content_snapshots")
      )
        return [structuredClone(pending.receipts)];
      if (sql.startsWith("SELECT") && sql.includes("FROM question_bank_meta"))
        return [structuredClone(pending.meta)];
      if (sql.startsWith("INSERT INTO questions")) {
        const fields = [...COLUMNS, "reviewStatus", "reviewedBy", "reviewedAt"];
        for (let i = 0; i < args.length; i += fields.length) {
          pending.questions.push({
            id: pending.questions.length + 1,
            ...Object.fromEntries(fields.map((f, n) => [f, args[i + n]])),
          });
        }
        return [{ affectedRows: args.length / fields.length }];
      }
      if (sql.startsWith("INSERT INTO question_content_snapshots")) {
        for (let i = 0; i < args.length; i += 7) {
          const [
            releaseKey,
            bankKey,
            questionId,
            questionNum,
            ,
            contentHash,
            payload,
          ] = args.slice(i, i + 7);
          pending.receipts.push({
            releaseKey,
            bankKey,
            questionId,
            questionNum,
            contentHash: corrupt ? "bad" : contentHash,
            payload,
          });
        }
        return [{ affectedRows: args.length / 7 }];
      }
      if (sql.startsWith("UPDATE question_bank_meta")) {
        const row = pending.meta.find(r => r.bankKey === args[1]);
        row.totalQuestions = args[0];
        row.contentVersion++;
        return [{ affectedRows: 1 }];
      }
      throw new Error("Unexpected operation " + sql);
    },
  };
}
test("a state appends once, repeats without writing, and rolls back a bad receipt", async () => {
  const bundle = buildState("AR");
  const env = {
    CONFIRM_REVIEWED_US_PACKAGE: bundle.pkg.packageSha256,
    CONFIRM_US_TARGET: "fixture",
    US_REVIEWER_ID: "test-reviewer",
  };
  const data = fixture(bundle),
    before = structuredClone(data);
  await assert.rejects(
    publish(connectionFor(data, true), bundle, "fixture", env)
  );
  assert.deepEqual(data, before);
  const first = await publish(connectionFor(data), bundle, "fixture", env);
  assert.equal(first.inserted, 250);
  assert.deepEqual(data.questions.slice(0, 250), before.questions);
  assert.equal(data.receipts.length, 250);
  assert.equal(data.meta[0].contentVersion, 2);
  assert.equal(inspect(bundle, data).state, "already-published");
  assert.equal(
    (await publish(connectionFor(data), bundle, "fixture", env)).inserted,
    0
  );
  data.receipts[1].questionId++;
  assert.equal(inspect(bundle, data).state, "blocked");
});

test("a general source cannot carry another state's exam rules to a new bank", () => {
  const row = {
    sourceUrl: "https://www.epa.gov/sdwa",
    question: "Which reading will the operator compare?",
    explanation: "Compare the gauge with a reference instrument.",
    options: ["Suction", "Discharge", "Static", "Differential"],
    module: "Pumping and pressure",
  };
  assert.equal(transferable(row), true);
  for (const difference of [
    { question: "When does this licence expire?" },
    { options: [...row.options, "West Virginia"] },
    { explanation: "In New Mexico the reporting deadline is different." },
    { module: "Certification overview" },
    { sourceUrl: "https://example.test/" },
  ])
    assert.equal(transferable({ ...row, ...difference }), false);
});
