import assert from "node:assert/strict";
import { compareNotes, compareQuestions } from "../ny-grade/review-state.mjs";
import { releasePlans, reviewedSelects } from "./plans.mjs";

export function readOnlyRequest() {
  return [
    "-- Export private JSON arrays as questions.json and notes.json. Keep outside the checkout.",
    reviewedSelects().join(";\n\n") + ";",
  ].join("\n");
}

export function compareExports(questions, notes) {
  assert(Array.isArray(questions) && questions.length === 79);
  assert(Array.isArray(notes) && notes.length === 2);
  const plans = releasePlans();
  const checks = plans.map(({ family, edits }) => [
    family,
    compareQuestions(questions, edits),
  ]);
  checks.push(["ny-notes", compareNotes(notes)]);
  const matched = checks.every(([, result]) => result.status === "corrected");
  const conflicts =
    checks.some(([, result]) => ["blocked", "mixed"].includes(result.status)) ||
    checks.find(([name]) => name === "ny-operator")[1].status !==
      checks.find(([name]) => name === "ny-notes")[1].status;
  return {
    matched,
    action: matched
      ? "Reviewed fields match"
      : conflicts
        ? "Reconcile conflicting exports"
        : "Pending approved edits",
    checks: Object.fromEntries(
      checks.map(([family, { status, counts }]) => [family, { status, counts }])
    ),
  };
}
