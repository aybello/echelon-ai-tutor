// node --import tsx scripts/audit-ontario-wastewater.mjs --active
// Only read learner-visible course content. No answers, users or tokens in output.
import { pathToFileURL, fileURLToPath } from "node:url";
import mysql from "mysql2/promise";
import { activeScriptConnection } from "./lib/activeScriptConnection.mjs";
import { differingReviewedFields, loadCorrections, planQuestionCorrections } from "./apply-question-corrections.mjs";
import { parseLearnerQuestions } from "../server/routers/quizRouter.ts";
import { mockSpecification, canSnapshotMockSteps, selectMappedMockQuestions } from "../server/mockExamSession.ts";
import { resolveWastewaterMockArea, wastewaterMockPlan } from "../server/wastewaterMockAreaResolver.ts";
import { ontarioWastewaterMockProfile } from "../shared/ontarioWastewaterMock.ts";
import { summariseAnswerLengthBias } from "../server/answerLengthBias.ts";

const courses = ["class1-ww", "class2-ww", "class3-ww"].map(mockSpecification);
const corrections = loadCorrections(fileURLToPath(new URL("../content/ontario-wastewater-review-2026-12/corrections.json", import.meta.url)));

function correctionCounts(bank, byNumber) {
  const result = { pending: 0, applied: 0, mismatch: 0, calculationFlagMismatch: 0 };
  for (const edit of corrections.filter(c => c.bankKey === bank)) {
    const row = byNumber.get(edit.questionNum);
    if (row) {
      try {
        const revised = { ...edit.expected, ...edit.set };
        // In this reviewed set only, every calculation has a worked solution.
        if (row.isCalc !== (revised.steps?.length ? "yes" : "no")) result.calculationFlagMismatch++;
        if (!differingReviewedFields(row, edit.expected).length) { result.pending++; continue; }
        if (!differingReviewedFields(row, revised).length) { result.applied++; continue; }
      } catch { /* Missing or malformed content needs inspection. */ }
    }
    result.mismatch++;
  }
  return result;
}

const visibleRow = row => ["approved", "unreviewed"].includes(row.reviewStatus);
const key = row => `${row.bankKey}#${row.questionNum}`;

export function auditTreatmentBanks(rows) {
  return courses.map(({ courseKey, bankKey, scoredCount }) => {
    const visible = rows.filter(r => r.bankKey === bankKey && visibleRow(r));
    const byNumber = new Map(visible.map(r => [r.questionNum, r]));
    const pool = parseLearnerQuestions(visible).map(q => ({
      ...q, questionNum: q.id,
      blueprintObjective: byNumber.get(q.id).blueprintObjective,
      reviewStatus: byNumber.get(q.id).reviewStatus,
    }));
    const invalid = pool.filter(q => !q.question.trim() || !q.explanation?.trim() || !canSnapshotMockSteps(q.steps)
      || q.options.some(o => !o.trim()) || new Set(q.options.map(o => o.trim().toLowerCase())).size !== 4);
    const { targets } = ontarioWastewaterMockProfile(bankKey);
    const areaOf = q => resolveWastewaterMockArea(bankKey, q);
    const areas = Object.entries(targets).map(([area, required]) => {
      const eligible = pool.filter(q => areaOf(q) === area);
      return { area, required, available: eligible.length, taggedCalculations: eligible.filter(q => q.isCalc).length };
    });
    const plan = wastewaterMockPlan(bankKey, pool, targets);
    let canSelectMock = false;
    try {
      const selected = selectMappedMockQuestions(pool, plan.targets, scoredCount, plan.bucket);
      canSelectMock = new Set(selected.map(q => q.id)).size === scoredCount;
    } catch { /* Report all three classes even if one has insufficient coverage. */ }
    const bias = summariseAnswerLengthBias(pool);
    const edits = correctionCounts(bankKey, byNumber);
    return {
      courseKey, visible: visible.length, unparseable: visible.length - pool.length,
      duplicateNumbers: visible.length - byNumber.size, invalidContent: invalid.length,
      corrections: edits, canSelectMock, areas,
      ...(courseKey === "class1-ww" ? { class1MathMix: plan.class1MathMix } : {}),
      longestAnswerCorrect: bias.longestCorrect, lengthBiasFlag: bias.failsThreshold,
    };
  });
}

/** Project one exact, complete candidate in memory. Keep live classification and review metadata. */
export function treatmentReport(rows) {
  const banks = auditTreatmentBanks(rows);
  if (banks.some(b => b.duplicateNumbers || b.invalidContent || b.unparseable ||
    b.corrections.mismatch || b.corrections.calculationFlagMismatch || b.corrections.applied)) {
    return { banks, projectedBanks: null };
  }
  const visible = rows.filter(visibleRow);
  const plan = planQuestionCorrections(new Map(visible.map(row => [key(row), row])), corrections);
  const proposed = new Map(plan.map(edit => [edit.key, edit.after]));
  const projected = visible.map(row => {
    const after = proposed.get(key(row));
    if (!after) return row;
    return {
      ...row, ...after, options: JSON.stringify(after.options),
      steps: after.steps == null ? null : JSON.stringify(after.steps),
    };
  });
  return { banks, projectedBanks: auditTreatmentBanks(projected) };
}

export async function readActiveQuestions(connection) {
  await connection.query("START TRANSACTION READ ONLY");
  try {
    const [rows] = await connection.execute(
      `SELECT bankKey, questionNum, module, difficulty, question, options, correctIndex,
              explanation, steps, tip, isCalc, topic, cognitiveLevel, blueprintObjective, reviewStatus
         FROM questions WHERE bankKey IN (?, ?, ?) AND reviewStatus IN ('approved', 'unreviewed')`,
      courses.map(course => course.bankKey),
    );
    return rows;
  } finally {
    await connection.rollback();
  }
}

async function main() {
  if (process.argv.length !== 3 || process.argv[2] !== "--active") {
    console.error("Specify --active to read the configured application database.");
    process.exitCode = 2;
    return;
  }
  const target = activeScriptConnection();
  const db = await mysql.createConnection(target.options);
  try {
    const report = treatmentReport(await readActiveQuestions(db));
    const source = target.external ? "external database" : "managed platform database";
    console.log(JSON.stringify({ checkedUtc: new Date().toISOString(), source, ...report }, null, 2));
    if (report.banks.some(b => !b.canSelectMock || b.unparseable || b.invalidContent || b.duplicateNumbers
      || b.class1MathMix === false || b.corrections.mismatch || b.corrections.pending
      || b.corrections.calculationFlagMismatch || b.lengthBiasFlag)) process.exitCode = 1;
  } finally {
    await db.end();
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main().catch(() => {
    console.error("Ontario wastewater audit failed. No readiness conclusion is available.");
    process.exitCode = 2;
  });
}
