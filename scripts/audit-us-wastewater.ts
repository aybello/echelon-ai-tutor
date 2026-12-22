// node --import tsx scripts/audit-us-wastewater.ts --active
// Aggregate content checks only. Never print SQL errors, row fields, hosts or credentials.
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import mysql, { type Connection, type RowDataPacket } from "mysql2/promise";
import { activeDatabaseSettings } from "../server/db";
import { databasePoolOptions } from "../server/_core/databaseTls";
import { selectCommercialAvailability } from "../server/commercialAvailability";
import { mockBlueprintForBank, normalizeWpiClass4Module, selectBlueprintQuestions, WPI_CLASS4_BANK, WPI_COLLECTION_BLUEPRINT } from "../server/mockBlueprint";
import { canSnapshotMockSteps, mockSpecification, selectMockQuestions } from "../server/mockExamSession";
import { parseLearnerQuestions } from "../server/routers/quizRouter";
import { collectionMockPool } from "../server/collectionMockPool";
import { REGIONAL_WASTEWATER_STATES } from "../shared/usWastewaterRegionalOutline";
import { usWastewaterMock } from "../shared/usWastewaterMock";
import { wastewaterTopicDraw } from "../server/usWastewaterPracticeDraw";
import { getActiveIndividualProductByKey } from "../shared/products";
import { getReleasedUSProduct } from "../shared/usCommercialRelease";
import inventory from "../shared/operatorQuestionCounts.json";
import { wastewaterPlans } from "./us-launch/plans.mjs";
import { reviewedShape } from "./apply-question-corrections.mjs";

const keys = [
  "wpi-class1-wastewater", "wpi-class2-wastewater", "wpi-class3-wastewater", "wpi-class4-wastewater",
  "wpi-class1-water-coll", "wpi-class2-water-coll", "wpi-class3-water-coll", "wpi-class4-water-coll",
  "tx-wastewater-d", "tx-wastewater-treatment-c", "tx-wastewater-b", "tx-wastewater-a",
  "ms-wastewater-treatment", "ms-wastewater-collection",
  "tx-wastewater-collection-i", "tx-wastewater-collection-ii", "tx-wastewater-collection-iii",
] as const;
const bankKeys = keys.map(k => k.startsWith("wpi-") ? k.replace("-water-coll", "-wastewater-coll") : k);
type Row = Parameters<typeof parseLearnerQuestions>[0][number] & { reviewStatus: string };
type Meta = { bankKey: string; moduleTargets: string | null; blueprintVersion: number };
type Edit = { bankKey: string; questionNum: number; expected: object; set: object };

function correctionCounts(edits: Edit[], upgrades: Edit[], bank: string, rows: Map<number, Row>) {
  const counts = { applied: 0, pending: 0, staged: 0, mismatch: 0 };
  for (const edit of edits.filter(e => e.bankKey === bank)) {
    try {
      const row = rows.get(edit.questionNum);
      if (!row || !Number.isInteger(row.correctIndex) || row.steps === undefined) {
        counts.mismatch++;
        continue;
      }
      const current = reviewedShape(row, true);
      const previous = upgrades.find(e => e.bankKey === bank && e.questionNum === edit.questionNum);
      if (previous && isDeepStrictEqual(current, previous.expected)) { counts.staged++; continue; }
      if (isDeepStrictEqual(current, edit.expected)) { counts.pending++; continue; }
      if (isDeepStrictEqual(current, { ...edit.expected, ...edit.set })) { counts.applied++; continue; }
    } catch { /* Absent or malformed rows require review. */ }
    counts.mismatch++;
  }
  return counts;
}

// Distinguish a complete generic draw from one that fills every declared
// module target. The running selector backfills shortages from the whole bank.
function checkDraw(key: string, bank: string, pool: ReturnType<typeof parseLearnerQuestions>, meta?: Meta) {
  const failed = { mockDraw: false, moduleTargetsMet: false };
  if (!meta || !Number.isSafeInteger(meta.blueprintVersion) || meta.blueprintVersion < 1) return failed;
  try {
    const spec = mockSpecification(key);
    if (spec.bankKey !== bank) return failed;
    const blueprint = mockBlueprintForBank(bank, meta.blueprintVersion);
    if (blueprint === WPI_COLLECTION_BLUEPRINT) pool = collectionMockPool(pool);
    const raw: Record<string, number> = blueprint || meta.moduleTargets == null ? {} : JSON.parse(meta.moduleTargets);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return failed;
    const targets: Record<string, number> = Object.create(null);
    for (const [name, count] of Object.entries(raw)) {
      if (!Number.isSafeInteger(count) || count < 0) return failed;
      const module = bank === WPI_CLASS4_BANK ? normalizeWpiClass4Module(name) : name;
      targets[module] = (targets[module] ?? 0) + count;
    }
    const random = () => 0.5;
    const draw = blueprint ? selectBlueprintQuestions(pool, blueprint, spec.scoredCount, random)
      : selectMockQuestions(pool, targets, spec.scoredCount, random);
    const scored = new Set(draw.map(q => q.id));
    if (scored.size !== spec.scoredCount) return failed;
    const extras = selectMockQuestions(pool.filter(q => !scored.has(q.id)), {}, spec.count - spec.scoredCount, random);
    const mockDraw = new Set([...scored, ...extras.map(q => q.id)]).size === spec.count;
    const moduleTargetsMet = Object.entries(targets).every(([name, count]) =>
      draw.filter(q => q.module === name).length >= count);
    return { mockDraw, moduleTargetsMet };
  } catch { return failed; }
}

export function auditWastewater(rows: Row[], metadata: Meta[]) {
  const plans = wastewaterPlans();
  const edits: Edit[] = plans.edits.filter((e: Edit) => bankKeys.includes(e.bankKey));
  if (edits.length !== 9) throw new Error("Wastewater correction scope changed");
  return keys.map((courseKey, i) => {
    const bank = bankKeys[i];
    const visible = rows.filter(r => r.bankKey === bank && ["approved", "unreviewed"].includes(r.reviewStatus));
    const byNumber = new Map(visible.map(r => [r.questionNum, r]));
    const parsed = parseLearnerQuestions(visible);
    const pool = parsed.filter(q => q.id > 0 && q.module.trim() && q.question.trim() && q.explanation?.trim()
      && canSnapshotMockSteps(q.steps) && q.options.every(o => o.trim())
      && new Set(q.options.map(o => o.trim().toLowerCase())).size === 4);
    const product = courseKey.startsWith("wpi-") ? getActiveIndividualProductByKey(courseKey) : getReleasedUSProduct(courseKey);
    const commerciallyEligible = !!product &&
      selectCommercialAvailability([product], new Map([[bank, visible.length]])).length === 1;
    const metas = metadata.filter(m => m.bankKey === bank);
    const meta = metas.length === 1 ? metas[0] : undefined;
    const blueprintVersion = meta && Number.isSafeInteger(meta.blueprintVersion) ? meta.blueprintVersion : null;
    const { mockDraw, moduleTargetsMet } = checkDraw(courseKey, bank, pool, meta);
    const strict = courseKey.startsWith("wpi-class4-") ? {
      strict2025Enabled: blueprintVersion === 2025 && !!mockBlueprintForBank(bank, 2025),
      strict2025Feasible: !!mockBlueprintForBank(bank, 2025) &&
        checkDraw(courseKey, bank, pool, { bankKey: bank, blueprintVersion: 2025, moduleTargets: null }).mockDraw,
    } : undefined;
    // Check the 2025 target set once for all WPI courses (AZ, AK and
    // the states using 2025 study references), then check the distinct regional paths.
    // No WPI subject quotas apply to the separate Texas or Mississippi products.
    let usTopicMix: { usTopicDraw: boolean; shortTopics: string[] } | undefined;
    if (courseKey.startsWith("wpi-")) {
      try {
        const draw = wastewaterTopicDraw(courseKey, "AZ", pool, 100, () => 0.5);
        usTopicMix = { usTopicDraw: draw?.selected?.length === 100, shortTopics: draw?.missing ?? [] };
      } catch {
        usTopicMix = { usTopicDraw: false, shortTopics: [] };
      }
    }
    const regionalDraws = courseKey.startsWith("wpi-") ? REGIONAL_WASTEWATER_STATES.flatMap(state => {
      const profile = usWastewaterMock(courseKey, state);
      if (!profile) return [];
      // A governed Class IV blueprint always takes precedence, including
      // for a state whose linked study document uses historical counts.
      const governed = strict?.strict2025Enabled === true;
      const mix = governed ? "2025 WPI" : profile.edition;
      if (governed) return [{ state, mix, complete: mockDraw, shortTopics: [] as string[] }];
      try {
        const draw = wastewaterTopicDraw(courseKey, state, pool, 100, () => 0.5);
        return [{ state, mix, complete: draw?.selected?.length === 100, shortTopics: draw?.missing ?? [] }];
      } catch {
        return [{ state, mix, complete: false, shortTopics: [] as string[] }];
      }
    }) : [];
    const published = inventory.counts[courseKey];
    const corrections = correctionCounts(edits, plans.upgrades, bank, byNumber);
    const duplicateNumbers = visible.length - byNumber.size;
    const passed = commerciallyEligible && visible.length === published && pool.length === published &&
      !duplicateNumbers && mockDraw && moduleTargetsMet && (!usTopicMix || usTopicMix.usTopicDraw) &&
      regionalDraws.every(draw => draw.complete) &&
      (!strict || (strict.strict2025Enabled && strict.strict2025Feasible)) &&
      !corrections.pending && !corrections.staged && !corrections.mismatch;
    return {
      courseKey, published, visible: visible.length, usable: pool.length, duplicateNumbers, commerciallyEligible,
      unreviewed: visible.filter(r => r.reviewStatus === "unreviewed").length,
      unparseable: visible.length - parsed.length, invalid: parsed.length - pool.length,
      metadataPresent: !!meta, blueprintVersion, mockDraw, moduleTargetsMet, ...usTopicMix, regionalDraws, ...strict, corrections, passed,
    };
  });
}

export async function readAudit(db: Pick<Connection, "query" | "execute" | "rollback">) {
  const slots = bankKeys.map(() => "?").join(", ");
  await db.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ");
  await db.query("START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY");
  try {
    const [metadata] = await db.execute<(Meta & RowDataPacket)[]>(
      `SELECT bankKey, moduleTargets, blueprintVersion FROM question_bank_meta WHERE bankKey IN (${slots})`, bankKeys);
    const [rows] = await db.execute<(Row & RowDataPacket)[]>(
      `SELECT id, bankKey, questionNum, module, difficulty, question, options, correctIndex,
              explanation, steps, tip, isCalc, topic, cognitiveLevel, reviewStatus
         FROM questions WHERE bankKey IN (${slots}) AND reviewStatus IN ('approved', 'unreviewed')
         ORDER BY bankKey, questionNum`, bankKeys);
    return auditWastewater(rows, metadata);
  } finally {
    await db.rollback();
  }
}

async function main() {
  if (process.argv.length !== 3 || process.argv[2] !== "--active") {
    console.error("Specify --active alone for the read-only wastewater audit.");
    process.exitCode = 2;
    return;
  }
  const settings = activeDatabaseSettings();
  if (!settings.connectionString) throw new Error("No active database");
  const { connectionLimit, queueLimit, waitForConnections, ...options } = databasePoolOptions(settings.connectionString, settings);
  const db = await mysql.createConnection(options);
  try {
    const banks = await readAudit(db);
    console.log(JSON.stringify({ checkedUtc: new Date().toISOString(), source: settings.label, banks }, null, 2));
    if (banks.some(b => !b.passed)) process.exitCode = 1;
  } finally { await db.end(); }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main().catch(() => {
    console.error("Wastewater audit failed. No readiness conclusion is available.");
    process.exitCode = 2;
  });
}
