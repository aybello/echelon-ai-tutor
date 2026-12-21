// Materialize a read-only request from the same pinned edits we verify.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { loadCorrections } from "../apply-question-corrections.mjs";

const pins = [
  [
    "ny-operator",
    "a087920452c9f65ecdcaa02f1da6e1739720ec4efc2e6decfdc79d5f6729db31",
    32,
  ],
  [
    "us-reference",
    "ec0fa368d9544f2fe0a3b7e0f8370616cc26bd1c1692de4a64f33253f2333ec2",
    46,
  ],
  [
    "nm-water",
    "2356c4a6f9c5b87f4f9ea73034433bce85b07bea3afc8e39480e0b9b3a221e39",
    1,
  ],
];

function pin(file, expected) {
  assert.equal(
    createHash("sha256").update(readFileSync(file)).digest("hex"),
    expected
  );
}

export function verifyWastewaterPlan() {
  pin(
    "content/question-review-2026-12/corrections.json",
    "54c98dcba4cca001b28b1a6418483fa641c5ad33c7a50d78e1c346ecceed5c4c"
  );
}

export function releasePlans() {
  pin(
    "content/ny-operator-review-2026-12/notes.json",
    "fcc53e9a4503ca1d879a0950928f73da2c07afde6f6503bc22d179ff1cf4f84e"
  );
  return pins.map(([family, hash, count]) => {
    const file = "content/" + family + "-review-2026-12/corrections.json";
    pin(file, hash);
    const edits = loadCorrections(file);
    assert.equal(edits.length, count);
    return { family, edits };
  });
}

export function reviewedSelects() {
  const banks = new Map();
  for (const { edits } of releasePlans())
    for (const { bankKey, questionNum } of edits) {
      assert(
        /^[a-z0-9-]+$/.test(bankKey) &&
          Number.isSafeInteger(questionNum) &&
          questionNum > 0
      );
      if (!banks.has(bankKey)) banks.set(bankKey, new Set());
      assert(!banks.get(bankKey).has(questionNum));
      banks.get(bankKey).add(questionNum);
    }
  const conditions = [...banks.keys()]
    .sort()
    .map(
      key =>
        "(bankKey = '" +
        key +
        "' AND questionNum IN (" +
        [...banks.get(key)].sort((a, b) => a - b).join(", ") +
        "))"
    );
  return [
    [
      "SELECT bankKey, questionNum, question, options, correctIndex, explanation, steps, reviewStatus",
      "FROM questions",
      "WHERE " + conditions.join("\n   OR "),
      "ORDER BY bankKey, questionNum",
    ].join("\n"),
    [
      "SELECT bankKey, overviewsJson FROM module_overviews",
      "WHERE bankKey IN ('ny-water-treatment', 'ny-water-distribution')",
      "ORDER BY bankKey",
    ].join("\n"),
  ];
}
