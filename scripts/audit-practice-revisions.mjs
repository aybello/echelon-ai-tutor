// Offline, aggregate-only release check. Pipe learner-visible SQL question rows
// (one object per line) through node --import tsx. No connection or writes.
import { createInterface } from "node:readline";
import { readFileSync } from "node:fs";
import { reviewedExamRow as previous } from "../server/examFormatClarifications.ts";
import { applyChoiceRevision, applyPracticeRevision, practiceFingerprint } from "../server/practiceRevision.ts";
import { isSharedUSBank, usStudyRows } from "../server/usSharedPractice.ts";
import { MAX_OPTION_CODE_UNITS } from "../server/practiceReviewEligibility.ts";

const data = file => JSON.parse(readFileSync(new URL("../content/us-question-review-2026-12/" + file + ".json", import.meta.url), "utf8"));
const key = q => q.bankKey + ":" + q.questionNum;
const alreadyReviewed = data("already-reviewed");
const expected = new Set(data("edits").map(key));
const choices = new Set(JSON.parse(readFileSync(
  new URL("../content/us-choice-review-2026-12/edits.json", import.meta.url), "utf8"
)).map(key));
const known = new Set([...expected, ...choices].map(id => id.split(":")[0]));
const seen = new Set();
const changedSource = [];
const summary = { matched: 0, choiceRevisions: 0, alreadyReviewed: 0, rowsOutsideReview: 0, malformed: 0, shared: {} };
const array = v => typeof v === "string" ? JSON.parse(v) : v;
const candidates = new Map();
for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
  if (!line.trim()) continue;
  try {
    const q = JSON.parse(line);
    const { bankKey: bank, questionNum: n } = q;
    if (typeof bank !== "string" || !Number.isSafeInteger(n) || n < 1) throw Error();
    if (!known.has(bank)) summary.rowsOutsideReview++;
    const id = key(q);
    if (seen.has(id)) throw Error();
    seen.add(id);
    const before = previous(bank, n, q);
    const reviewed = applyPracticeRevision(bank, n, before);
    const after = applyChoiceRevision(bank, n, reviewed);
    if (choices.delete(id)) {
      if (after === reviewed) changedSource.push(id);
      else summary.choiceRevisions++;
    }
    const options = array(after.options);
    if (!Array.isArray(options) || options.length !== 4 ||
      !options.every(o => typeof o === "string" && o.trim() && o.length <= MAX_OPTION_CODE_UNITS) ||
      new Set(options.map(o => o.trim().toLowerCase())).size !== 4 ||
      !Number.isInteger(after.correctIndex) || after.correctIndex < 0 || after.correctIndex > 3 ||
      after.correctIndex !== q.correctIndex || !after.question.trim() || !after.explanation.trim()) throw Error();
    if (expected.delete(id)) {
      if (before !== reviewed) summary.matched++;
      else if (alreadyReviewed[id] === practiceFingerprint(before.question, array(before.options), before.correctIndex,
        before.explanation, before.steps ? array(before.steps) : [])) summary.alreadyReviewed++;
      else changedSource.push(id);
    }
    if (isSharedUSBank(bank)) {
      if (!["topic", "tip", "steps", "isCalc"].every(k => k in q)) throw Error();
      if (!candidates.has(bank)) candidates.set(bank, []);
      candidates.get(bank).push(q);
    }
  } catch {
    // Never print a raw row, answer, SQL error or JSON parse context.
    summary.malformed++;
  }
}
for (const [bank, rows] of candidates) {
  const included = usStudyRows(rows, bank, true);
  summary.shared[bank] = { examined: rows.length, us: included.length };
}
console.log(JSON.stringify({ ...summary, changedSource, missing: [...new Set([...expected, ...choices])] }, null, 2));
if (summary.malformed || changedSource.length || expected.size || choices.size ||
  [...candidates.keys()].some(bank => summary.shared[bank].us < 500)) process.exitCode = 1;
