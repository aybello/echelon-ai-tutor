// Offline only. Run from the root of a clean checkout, with the safety preload.
import safety from "../test-safety.cjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, readFileSync, realpathSync } from "node:fs";
import { relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { getCourseByKey } from "../../shared/courseRegistry.ts";
import { isSharedUSBank } from "../../shared/usStudyContext.ts";
import { compareExports, readOnlyRequest } from "./content.mjs";

const root = realpathSync(fileURLToPath(new URL("../../", import.meta.url)));
const freshness = 15 * 60 * 1000;

function recent(value, now) {
  return (
    Number.isFinite(value) &&
    now - value <= freshness &&
    value - now <= 60 * 1000
  );
}

function read(directory, name, fresh = false) {
  assert(lstatSync(directory).isDirectory());
  const file = resolve(directory, name);
  const rel = relative(root, realpathSync(file));
  const info = lstatSync(file);
  assert(
    rel.startsWith(".." + sep) && info.isFile() && info.size <= 32 * 1024 * 1024
  );
  if (fresh) assert(recent(info.mtimeMs, Date.now()));
  return readFileSync(file, "utf8");
}

export function healthMatches(health, digest, now = Date.now(), commit) {
  // The health endpoint emits UTC via toISOString. Date.parse alone also
  // accepts incomplete timestamps and silently normalizes invalid dates.
  const time = typeof health?.ts === "string" ? Date.parse(health.ts) : NaN;
  return (
    health?.status === "ok" &&
    !Object.hasOwn(health, "error") &&
    ((health.releaseKind === "source-sha256" &&
      /^[a-f0-9]{64}$/.test(digest) &&
      health.release === digest) ||
      (health.releaseKind === "git-commit" &&
        /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(commit) &&
        health.release === commit)) &&
    recent(time, now) &&
    new Date(time).toISOString() === health.ts
  );
}

// Both public hosts serve the same app. Never combine captures from two
// revisions, even if each looks like an individually valid health response.
export function compareDeploymentHealth(directory, digest, commit) {
  const health = JSON.parse(read(directory, "health.json", true));
  const canadian = JSON.parse(read(directory, "ca-health.json", true));
  const now = Date.now();
  return {
    sourceAndTimeMatch: healthMatches(health, digest, now, commit),
    canadianSourceAndTimeMatch:
      healthMatches(canadian, digest, now, commit) &&
      canadian.releaseKind === health?.releaseKind &&
      canadian.release === health?.release,
  };
}

// A complete commercial catalogue can coexist with empty learner quizzes.
// The catalogue and both endpoints share the same source. Pin reviewed
// distinct pass totals independently of that source (see WASTEWATER-COURSES.md).
const wastewaterQuizzes = {
  "us-ww-treatment": { totalQuestions: 572, calculationQuestions: 148, mockQuestions: 100 },
  "us-ww-collection": { totalQuestions: 617, calculationQuestions: 129, mockQuestions: 100 },
};

// Dec 29 reference for shared US practice after 1d886ee26. Commercial
// inventory counts both markets. Never use that number as the US quiz size.
// Keys are public course IDs, including the collection aliases.
const sharedQuizzes = {
  "wpi-class1-wastewater": { totalQuestions: 953, calculationQuestions: 178, mockQuestions: 100 },
  "wpi-class1-water-coll": { totalQuestions: 970, calculationQuestions: 188, mockQuestions: 100 },
  "wpi-class2-wastewater": { totalQuestions: 960, calculationQuestions: 180, mockQuestions: 100 },
  "wpi-class2-water-coll": { totalQuestions: 734, calculationQuestions: 132, mockQuestions: 100 },
  "wpi-class2-water": { totalQuestions: 942, calculationQuestions: 170, mockQuestions: 100 },
  "wpi-class2-water-dist": { totalQuestions: 931, calculationQuestions: 179, mockQuestions: 100 },
  "wpi-class3-wastewater": { totalQuestions: 931, calculationQuestions: 191, mockQuestions: 100 },
  "wpi-class3-water-coll": { totalQuestions: 773, calculationQuestions: 101, mockQuestions: 100 },
  "wpi-class3-water": { totalQuestions: 927, calculationQuestions: 201, mockQuestions: 100 },
  "wpi-class3-water-dist": { totalQuestions: 930, calculationQuestions: 143, mockQuestions: 100 },
  "wpi-class4-wastewater": { totalQuestions: 1072, calculationQuestions: 197, mockQuestions: 110 },
  "wpi-class4-water-coll": { totalQuestions: 701, calculationQuestions: 104, mockQuestions: 100 },
  "wpi-class4-water": { totalQuestions: 940, calculationQuestions: 137, mockQuestions: 100 },
  "wpi-class4-water-dist": { totalQuestions: 909, calculationQuestions: 117, mockQuestions: 100 },
};

// Default Canadian practice uses the full visible bank. Pin its split
// separately so a change to the U.S. filter cannot change this baseline.
const canadianCalculations = {
  "wpi-class1-wastewater": 178,
  "wpi-class1-water-coll": 188,
  "wpi-class2-wastewater": 180,
  "wpi-class2-water-coll": 132,
  "wpi-class2-water": 173,
  "wpi-class2-water-dist": 179,
  "wpi-class3-wastewater": 191,
  "wpi-class3-water-coll": 101,
  "wpi-class3-water": 203,
  "wpi-class3-water-dist": 143,
  "wpi-class4-wastewater": 197,
  "wpi-class4-water-coll": 104,
  "wpi-class4-water": 137,
  "wpi-class4-water-dist": 117,
};

export function compareQuizInventory(directory, catalogue, market = "US") {
  assert(market === "US" || market === "CA");
  const canadian = market === "CA";
  const totals = catalogue.summary.wastewaterInventory;
  assert.deepEqual(
    Object.keys(totals).sort(),
    Object.keys(wastewaterQuizzes).sort()
  );
  const keys = [...catalogue.products.keys()].filter(key =>
    isSharedUSBank(getCourseByKey(key).questionBankKey)
  );
  assert.deepEqual(keys.sort(), Object.keys(sharedQuizzes).sort());
  assert.deepEqual(keys, Object.keys(canadianCalculations).sort());
  const mismatches = [];
  const belowPracticeTarget = [];
  const quizzes = canadian ? sharedQuizzes : { ...wastewaterQuizzes, ...sharedQuizzes };
  for (const [key, split] of Object.entries(quizzes)) {
    const product = catalogue.products.get(key);
    if (!canadian && Object.hasOwn(wastewaterQuizzes, key)) {
      assert.equal(totals[key], split.totalQuestions, "Unexpected reviewed wastewater inventory for " + key);
    }
    const totalQuestions = canadian
      ? (key === "wpi-class4-wastewater" ? 1107 : 1000)
      : split.totalQuestions;
    const calculationQuestions = canadian
      ? canadianCalculations[key]
      : split.calculationQuestions;
    if (canadian || Object.hasOwn(wastewaterQuizzes, key)) {
      assert.equal(totalQuestions, product.expected);
    } else {
      assert(totalQuestions <= product.expected);
    }
    const target = Math.max(500, product.target, product.minimum);
    assert(totalQuestions >= target && totalQuestions >= calculationQuestions);
    const expected = {
      totalQuestions,
      calculationQuestions,
      mockQuestions: split.mockQuestions,
      conceptualCards: totalQuestions - calculationQuestions,
    };
    const file = (canadian ? "ca-" : "") + key + ".json";
    const envelope = JSON.parse(read(directory, file, true));
    const quiz = envelope?.result?.data?.json;
    assert(quiz && typeof quiz === "object" && !Array.isArray(quiz));
    assert(!Object.hasOwn(envelope, "error") && quiz.courseKey === key);
    for (const field of Object.keys(expected)) {
      assert(Number.isSafeInteger(quiz[field]) && quiz[field] >= 0);
    }
    if (quiz.totalQuestions < target) {
      belowPracticeTarget.push({
        key, actual: quiz.totalQuestions, shortfall: target - quiz.totalQuestions,
      });
    }
    const fields = Object.keys(expected).filter(f => quiz[f] !== expected[f]);
    if (fields.length) mismatches.push({ key, fields });
  }
  const result = { checked: Object.keys(quizzes).length, belowPracticeTarget, mismatches };
  // State/stream selections in this catalogue apply only to the US.
  if (canadian) return result;
  return {
    ...result,
    affectedSelections: catalogue.rows
      .filter(row =>
        row.products.some(p => mismatches.some(m => m.key === p.key))
      )
      .map(row => row.code + "/" + row.stream),
  };
}

export function deployedChecksPass(report) {
  return (
    report.sourceAndTimeMatch === true &&
    report.canadianSourceAndTimeMatch === true &&
    report.inventory.listed === 200 &&
    report.inventory.unexpectedOffers === 0 &&
    report.inventory.affectedSelections.length === 0 &&
    report.quizInventory.checked === 16 &&
    report.quizInventory.belowPracticeTarget.length === 0 &&
    report.quizInventory.mismatches.length === 0 &&
    report.canadianQuizInventory?.checked === 14 &&
    report.canadianQuizInventory.belowPracticeTarget.length === 0 &&
    report.canadianQuizInventory.mismatches.length === 0
  );
}

const externalChecks = [
  "Confirm the production target and compare fresh private exports.",
  "Confirm expert and owner sign-off for published content, including the exact New York revision.",
  "Verify isolated checkout, tax, retries, receipt, entitlement, exam, tutor, expiry and revocation.",
  "Confirm US tax obligations and production webhook ownership and deduplication.",
  "Confirm the deployed source, fresh inventory and authenticated learner access.",
];

let phase = "command and checkout";
function verifyBuild() {
  const options = {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 120000,
    env: {
      PATH: process.env.PATH,
      HOME: "/tmp",
      NODE_ENV: "test",
      PYTHONDONTWRITEBYTECODE: "1",
    },
  };
  phase = "NY private package verification";
  const ny = JSON.parse(
    execFileSync(
      "python3",
      ["scripts/ny-grade/verify-release.py", "--dist", "dist"],
      options
    )
  );
  assert(
    ny.gradeFiles === 19 &&
      ny.placements === 19000 &&
      ny.publicStemMatches === 0
  );
  for (const script of [
    "ny-grade/verify-water-corrections.mjs",
    "verify-us-reference-corrections.mjs",
    "verify-nm-water-corrections.mjs",
  ]) {
    phase = script;
    execFileSync(
      process.execPath,
      [
        "--require",
        "./scripts/test-safety.cjs",
        "--import",
        "tsx",
        "scripts/" + script,
      ],
      options
    );
  }
  return ny;
}

async function run(mode, directory, ...extra) {
  assert.equal(realpathSync(process.cwd()), root);
  assert(
    extra.length === 0 &&
      ["--local", "--sql", "--content", "--deployed"].includes(mode)
  );
  assert.equal(
    directory !== undefined,
    mode === "--content" || mode === "--deployed"
  );
  if (mode === "--sql") {
    phase = "pinned review plans";
    console.log(readOnlyRequest());
    return;
  }
  const report = { mode, checkedUtc: new Date().toISOString(), externalChecks };
  let pass;
  if (mode === "--content") {
    phase = "private inputs and pinned edits";
    report.content = compareExports(
      JSON.parse(read(directory, "questions.json")),
      JSON.parse(read(directory, "notes.json"))
    );
    pass = report.content.matched;
  } else {
    phase = "source catalogue, returned study links and mock settings";
    const { sourceCatalogue, compareInventory } =
      await import("./catalogue.mjs");
    const catalogue = sourceCatalogue();
    report.catalogue = catalogue.summary;
    phase = "source fingerprint";
    const { computeSourceFingerprint } =
      await import("../sourceFingerprint.ts");
    report.source = computeSourceFingerprint();
    if (mode === "--local") {
      phase = "pinned review plans";
      readOnlyRequest();
      report.nyBuild = verifyBuild();
      report.localCorrections = "Offline proposals and rollback checks passed";
      pass = true;
    } else {
      phase = "fresh health and inventory files";
      const { readAvailability } = await import("../audit-us-catalogue.ts");
      const inventory = readAvailability(
        read(directory, "inventory.json", true)
      );
      // A Git deployment must match an actual clean checkout. Never infer a
      // commit from a managed archive label or an unstamped file.
      if (existsSync(".git")) {
        phase = "clean Git checkout";
        const { buildReleaseIdentity } = await import("../buildServer.ts");
        const identity = buildReleaseIdentity();
        assert.equal(identity.releaseKind, "git-commit");
        report.commit = identity.release;
      }
      phase = "fresh US and Canadian health files";
      Object.assign(report, compareDeploymentHealth(directory, report.source, report.commit));
      report.inventory = compareInventory(catalogue, inventory);
      phase = "fresh wastewater and shared US quiz inventory files";
      report.quizInventory = compareQuizInventory(directory, catalogue);
      phase = "fresh Canadian shared quiz inventory files";
      report.canadianQuizInventory = compareQuizInventory(directory, catalogue, "CA");
      pass = deployedChecksPass(report);
    }
  }
  console.log(
    JSON.stringify(
      {
        ...report,
        scopeResult: pass ? "Scoped checks passed" : "HOLD for review",
      },
      null,
      2
    )
  );
  if (!pass) process.exitCode = 1;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  safety.assertPreloaded();
  try {
    await run(...process.argv.slice(2));
  } catch {
    // Paths, parse errors and assertion values can contain private material.
    console.error(
      "HOLD. Unable to verify " +
        phase +
        ". See docs/us-launch/RELEASE-CHECK.md."
    );
    process.exitCode = 2;
  }
}
