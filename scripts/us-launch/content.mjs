import assert from "node:assert/strict";
import { compareNotes, compareQuestions } from "../ny-grade/review-state.mjs";
import { releasePlans, reviewedSelects } from "./plans.mjs";

export function readOnlyRequest() {
  return [
    "-- Export private JSON arrays as questions.json and notes.json. Keep outside the checkout.",
    reviewedSelects().join(";\n\n") + ";",
  ].join("\n");
}

// A previously staged family is recognizable only when every row matches.
// Mixing the two revisions, changed solutions and withheld records stay blocked.
function compareFamily(questions, edits, upgrades) {
  const result = compareQuestions(questions, edits);
  if (
    upgrades.length &&
    result.counts.stale === upgrades.length &&
    result.counts.corrected === edits.length - upgrades.length &&
    compareQuestions(questions, upgrades).status === "pending"
  ) {
    return {
      status: "staged",
      counts: { ...result.counts, stale: 0, staged: upgrades.length },
    };
  }
  return result;
}

export function compareExports(questions, notes) {
  assert(Array.isArray(questions) && questions.length === 79);
  assert(Array.isArray(notes) && notes.length === 2);
  const plans = releasePlans();
  const checks = plans.map(({ family, edits, upgrades }) => [
    family,
    compareFamily(questions, edits, upgrades),
  ]);
  checks.push(["ny-notes", compareNotes(notes)]);
  const matched = checks.every(([, result]) => result.status === "corrected");
  const staged = checks.some(([, result]) => result.status === "staged");
  const ny = checks.find(([name]) => name === "ny-operator")[1].status;
  const conflicts =
    checks.some(([, result]) => ["blocked", "mixed"].includes(result.status)) ||
    (ny === "staged" ? "corrected" : ny) !==
      checks.find(([name]) => name === "ny-notes")[1].status;
  return {
    matched,
    action: matched
      ? "Reviewed fields match"
      : conflicts
        ? "Reconcile conflicting exports"
        : staged
          ? "Review staged corrections before upgrading"
          : "Pending approved edits",
    checks: Object.fromEntries(
      checks.map(([family, { status, counts }]) => [family, { status, counts }])
    ),
  };
}
