// Offline only. Compare stored content, before any learner-facing overlays.
// A fingerprint guarded overlay cannot establish which answer key is installed.
import safety from "../test-safety.cjs";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";

const key = row => row.bankKey + ":" + row.questionNum;
const parsed = value => typeof value === "string" ? JSON.parse(value) : value;
const planFile = new URL("../../content/question-review-2026-12/corrections.json", import.meta.url);
const banks = new Set(["wpi-class2-water", "wpi-class2-water-dist", "wpi-class3-water"]);

// This comparison never returns the source, the proposed answers or a write plan.
function loadTargets() {
  const data = readFileSync(planFile);
  if (createHash("sha256").update(data).digest("hex") !==
      "54c98dcba4cca001b28b1a6418483fa641c5ad33c7a50d78e1c346ecceed5c4c") {
    throw new Error("Water review source changed");
  }
  const targets = new Map();
  for (const edit of JSON.parse(data)) {
    if (!banks.has(edit.bankKey)) continue;
    targets.set(key(edit), {
      original: edit.expected,
      proposed: { ...edit.expected, ...edit.set },
    });
  }
  if (targets.size !== 31) throw new Error("Unexpected water review scope");
  return targets;
}

export async function compareWaterVersions(lines) {
  const targets = loadTargets();
  const seen = new Set();
  const result = {
    expected: targets.size, proposed: 0, original: 0, other: 0, missing: 0,
    duplicates: 0, malformed: 0, allProposed: false,
  };
  for await (const line of lines) {
    if (!line.trim()) continue;
    try {
      const row = JSON.parse(line);
      if (typeof row.bankKey !== "string" || !row.bankKey.trim() ||
          !Number.isSafeInteger(row.questionNum) || row.questionNum < 1) throw Error();
      const id = key(row);
      const target = targets.get(id);
      if (!target) continue;
      // Status is optional in the existing learner-visible export. Never
      // accept staged or rejected rows if the export explicitly flags them.
      if ("reviewStatus" in row && !["approved", "unreviewed"].includes(row.reviewStatus)) throw Error();
      if (seen.has(id)) {
        result.duplicates++;
        continue;
      }
      seen.add(id);
      const { question, correctIndex, explanation } = row;
      const options = parsed(row.options);
      const steps = parsed(row.steps);
      if (typeof question !== "string" || !question.trim() ||
          typeof explanation !== "string" || !explanation.trim() ||
          !Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3 ||
          !Array.isArray(options) || options.length !== 4 ||
          !options.every(o => typeof o === "string" && o.trim()) ||
          !(steps === null || Array.isArray(steps)) ||
          !["yes", "no", true, false].includes(row.isCalc) ||
          !(row.topic === null || typeof row.topic === "string") ||
          !(row.tip === null || typeof row.tip === "string")) throw Error();
      // These source positions were conceptual with no extra working or hints.
      // Any newer learning material needs its own review.
      if (steps?.length || row.tip || row.isCalc === "yes" || row.isCalc === true) {
        result.other++;
        continue;
      }
      const core = { question, options, correctIndex, explanation };
      if (isDeepStrictEqual(target.proposed, core)) result.proposed++;
      else if (isDeepStrictEqual(target.original, core)) result.original++;
      else result.other++;
    } catch {
      // Never emit JSON parse context, a question, the key or any SQL values.
      result.malformed++;
    }
  }
  result.missing = targets.size - seen.size;
  result.allProposed = result.proposed === targets.size && !result.duplicates && !result.malformed;
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  safety.assertPreloaded();
  try {
    if (process.argv.length !== 2 || process.stdin.isTTY) throw Error();
    const result = await compareWaterVersions(createInterface({ input: process.stdin, crlfDelay: Infinity }));
    console.log(JSON.stringify(result));
    if (!result.allProposed) process.exitCode = 1;
  } catch {
    console.error("Water comparison unavailable. Check the pinned source and private NDJSON stream.");
    process.exitCode = 2;
  }
}
