// Explicit read-only Manus operation. No customer tables or private export files.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, realpathSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { wastewaterVersion } from "../../shared/wastewaterPaths.ts";
import { reviewedSelects, verifyWastewaterPlan } from "./plans.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));

export function requireActiveTarget(env) {
  assert.equal(env.NODE_ENV, "production");
  if (env.DEPLOYMENT_ENV) assert.equal(env.DEPLOYMENT_ENV, "production");
  assert(
    !env.CI && !env.ECHELON_TEST_DATABASE && !env.AUDIT_INTEGRATION_TEST_DB
  );
  // An ambiguous cutover must never default silently to the original database.
  assert(
    [undefined, "true", "false"].includes(
      env.DATABASE_CUTOVER_USE_EXTERNAL_TARGET
    )
  );
}

function comparePrivately(questions, notes) {
  const input = JSON.stringify([questions, notes]);
  assert(Buffer.byteLength(input) <= 32 * 1024 * 1024);
  const result = spawnSync(
    process.execPath,
    [
      "--require",
      "./scripts/test-safety.cjs",
      "scripts/us-launch/private-comparison.mjs",
    ],
    {
      cwd: root,
      encoding: "utf8",
      input,
      timeout: 30000,
      maxBuffer: 65536,
      env: { PATH: process.env.PATH, HOME: "/tmp", NODE_ENV: "test" },
      stdio: ["pipe", "pipe", "pipe"],
    }
  );
  assert.equal(result.status, 0);
  const report = JSON.parse(result.stdout);
  assert.equal(typeof report.matched, "boolean");
  return report;
}

export async function auditSnapshot(db, database) {
  const { readAudit } = await import("../audit-us-wastewater.ts");
  verifyWastewaterPlan();
  const [questionSQL, noteSQL] = reviewedSelects();
  assert(
    database &&
      !/^(echelon_(upgrade_|standalone_)?ci|exam_dates_test_.*)$/i.test(
        database
      )
  );
  let checkedUtc, questions, notes;
  // readAudit owns the transaction and rolls back even if a SELECT throws.
  // Compose the extra reads only after its read-only transaction has started.
  const controls = [
    "SET TRANSACTION ISOLATION LEVEL REPEATABLE READ",
    "START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY",
  ];
  const banks = await readAudit({
    query(sql) {
      assert.equal(sql, controls.shift());
      return db.query(sql);
    },
    async execute(sql, keys) {
      assert.equal(controls.length, 0);
      if (!checkedUtc) {
        const [target] = await db.execute(
          "SELECT DATABASE() AS selectedSchema"
        );
        assert(target.length === 1 && target[0].selectedSchema === database);
        checkedUtc = new Date().toISOString();
        [questions] = await db.execute(questionSQL);
        [notes] = await db.execute(noteSQL);
      }
      assert(
        /^SELECT [^;]+ FROM (?:questions|question_bank_meta) WHERE bankKey IN /.test(
          sql
        )
      );
      assert.equal(keys.length, 17);
      return db.execute(sql, keys);
    },
    rollback: () => db.rollback(),
  });
  assert(
    checkedUtc &&
      banks.length === 17 &&
      new Set(banks.map(b => b.courseKey)).size === 17
  );
  const regionalDraws = banks.flatMap(b => b.regionalDraws);
  assert.equal(regionalDraws.length, 33);
  const content = comparePrivately(questions, notes);
  // Include only aggregate counts, fixed course keys and reasons to investigate.
  const heldBanks = banks
    .filter(b => !b.passed)
    .map(b => ({
      course: b.courseKey,
      countsMatch:
        b.usable === b.published &&
        b.visible === b.published &&
        !b.duplicateNumbers,
      eligible: b.commerciallyEligible,
      draw: b.mockDraw && b.moduleTargetsMet,
      blueprintVersion: b.blueprintVersion,
      strict2025Enabled: b.strict2025Enabled,
      strict2025Feasible: b.strict2025Feasible,
      strict2025:
        b.strict2025Enabled === undefined
          ? undefined
          : b.strict2025Enabled && b.strict2025Feasible,
      topicDraw: b.usTopicDraw,
      regionalHolds: b.regionalDraws.filter(r => !r.complete).map(r => r.state),
      corrections: b.corrections,
    }));
  const correctionsApplied = banks.reduce(
    (count, b) => count + b.corrections.applied,
    0
  );
  return {
    checkedUtc,
    content,
    unreviewedIn79: questions.filter(q => q.reviewStatus === "unreviewed")
      .length,
    wastewater: {
      checked: banks.length,
      heldBanks,
      correctionsApplied,
      regionalDraws: regionalDraws.length,
      completeDraws: regionalDraws.filter(r => r.complete).length,
      unreviewed: banks.reduce((count, b) => count + b.unreviewed, 0),
    },
    fieldsAndBanksMatch:
      content.matched && heldBanks.length === 0 && correctionsApplied === 9,
  };
}

export function releaseSelectors(env) {
  const { revision } = JSON.parse(
    readFileSync(
      resolve(root, "content/ny-grade-practice/inventory.json"),
      "utf8"
    )
  );
  assert(/^ny-[a-f0-9]{16}$/.test(revision));
  const state = (current, expected) =>
    !current
      ? "disabled"
      : current === expected
        ? "selected"
        : "different revision";
  const ny = state(env.NY_GRADE_PRACTICE_RELEASE, revision);
  const wastewater = state(env.US_WASTEWATER_RELEASE, wastewaterVersion);
  return {
    nyRevision: revision,
    ny,
    wastewaterVersion,
    wastewater,
    match: ny === "selected" && wastewater === "selected",
  };
}

async function main() {
  assert.deepEqual(process.argv.slice(2), ["--active"]);
  assert.equal(realpathSync(process.cwd()), realpathSync(root));
  requireActiveTarget(process.env);
  const selectors = releaseSelectors(process.env);
  const { activeDatabaseSettings } = await import("../../server/db.ts");
  const { databasePoolOptions } =
    await import("../../server/_core/databaseTls.ts");
  const { default: mysql } = await import("mysql2/promise");
  const settings = activeDatabaseSettings();
  const { connectionLimit, queueLimit, waitForConnections, ...options } =
    databasePoolOptions(settings.connectionString, settings);
  const db = await mysql.createConnection({
    ...options,
    multipleStatements: false,
  });
  let report;
  try {
    report = await auditSnapshot(db, options.database);
  } finally {
    await db.end();
  }
  const ok = report.fieldsAndBanksMatch && selectors.match;
  console.log(
    JSON.stringify(
      {
        ...report,
        selectors,
        scopeResult: ok ? "Scoped checks passed" : "HOLD for review",
        signOff: "Requires independent technical review and owner approval.",
      },
      null,
      2
    )
  );
  if (!ok) process.exitCode = 1;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main().catch(() => {
    console.error(
      "HOLD. Private content verification incomplete. Check the production environment, selected database, read-only snapshot and pinned review inputs."
    );
    process.exitCode = 2;
  });
}
