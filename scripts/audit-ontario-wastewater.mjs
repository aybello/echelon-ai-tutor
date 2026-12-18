// node --import tsx scripts/audit-ontario-wastewater.mjs --active
// Only read learner-visible course content. No answers, users or tokens in output.
import { pathToFileURL, fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import mysql from "mysql2/promise";
import { activeScriptConnection } from "./lib/activeScriptConnection.mjs";
import { loadCorrections, reviewedShape } from "./apply-question-corrections.mjs";
import { parseLearnerQuestions } from "../server/routers/quizRouter.ts";
import { mockSpecification, canSnapshotMockSteps, selectMappedMockQuestions } from "../server/mockExamSession.ts";
import { resolveWastewaterMockArea, wastewaterMockPlan } from "../server/wastewaterMockAreaResolver.ts";
import { ontarioWastewaterMockProfile } from "../shared/ontarioWastewaterMock.ts";
import { summariseAnswerLengthBias } from "../server/answerLengthBias.ts";

const courses = ["class1-ww", "class2-ww", "class3-ww"].map(mockSpecification);
const corrections = loadCorrections(fileURLToPath(new URL("../content/ontario-wastewater-review-2026-12/corrections.json", import.meta.url)));

function correctionCounts(bank, byNumber) {
  const result = { pending: 0, applied: 0, mismatch: 0 };
  for (const edit of corrections.filter(c => c.bankKey === bank)) {
    const row = byNumber.get(edit.questionNum);
    if (row) {
      try {
        const current = reviewedShape(row, "steps" in edit.expected);
        if (isDeepStrictEqual(current, edit.expected)) { result.pending++; continue; }
        if (isDeepStrictEqual(current, { ...edit.expected, ...edit.set })) { result.applied++; continue; }
      } catch { /* Missing or malformed content needs inspection. */ }
    }
    result.mismatch++;
  }
  return result;
}

export function auditTreatmentBanks(rows) {
  return courses.map(({ courseKey, bankKey, scoredCount }) => {
    const visible = rows.filter(r => r.bankKey === bankKey && ["approved", "unreviewed"].includes(r.reviewStatus));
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
    const banks = auditTreatmentBanks(await readActiveQuestions(db));
    console.log(JSON.stringify({ checkedUtc: new Date().toISOString(), source: target.description, banks }, null, 2));
    if (banks.some(b => !b.canSelectMock || b.unparseable || b.invalidContent || b.duplicateNumbers
      || b.class1MathMix === false || b.corrections.mismatch || b.corrections.pending || b.lengthBiasFlag)) process.exitCode = 1;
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
