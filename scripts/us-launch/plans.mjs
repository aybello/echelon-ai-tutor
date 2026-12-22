// Materialize a read-only request from the same pinned edits we verify.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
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

const overlays = {
  "ny-operator": [
    "7c317a837224a0d609bb140ab19c92e76245d7fc3faaa51f3d0a73d42793c045",
    2,
  ],
  "us-reference": [
    "0c16003c5765836288b2884e2db4a2f0c2d45e52d16f27db8183de58dca7e044",
    1,
  ],
};

function pin(file, expected) {
  const url = new URL("../../content/" + file, import.meta.url);
  assert.equal(
    createHash("sha256").update(readFileSync(url)).digest("hex"),
    expected
  );
  return url;
}

function checked(family, [hash, count], file = "corrections.json") {
  const edits = loadCorrections(pin(family + "-review-2026-12/" + file, hash));
  assert.equal(edits.length, count);
  return edits;
}

const id = edit => edit.bankKey + "#" + edit.questionNum;
const after = edit => ({ ...edit.expected, ...edit.set });

export function wastewaterPlans() {
  const previous = checked("question", [
    "54c98dcba4cca001b28b1a6418483fa641c5ad33c7a50d78e1c346ecceed5c4c",
    70,
  ]).filter(e => /^wpi-class[1-4]-wastewater(-coll)?$/.test(e.bankKey));
  const edits = checked("wpi-wastewater", [
    "7ab08d8c6e490cde0022b1cb2a53c13f5c4201ae1aaf33e6d1208d1476cc60b2",
    9,
  ]);
  assert.equal(previous.length, edits.length);
  const upgrades = edits.map(edit => {
    const old = previous.find(e => id(e) === id(edit));
    const { steps, ...core } = edit.expected;
    assert(old && steps !== undefined && isDeepStrictEqual(core, old.expected));
    // The earlier proposal left worked solutions intact, even for volume units.
    assert(!("steps" in old.set));
    return { ...edit, expected: { ...after(old), steps } };
  });
  return { family: "wpi-wastewater", edits, upgrades };
}

export function verifyWastewaterPlan() {
  return wastewaterPlans().edits;
}

export function releasePlans() {
  pin(
    "ny-operator-review-2026-12/notes.json",
    "fcc53e9a4503ca1d879a0950928f73da2c07afde6f6503bc22d179ff1cf4f84e"
  );
  return pins.map(([family, hash, count]) => {
    const originals = checked(family, [hash, count]);
    const overlaysForFamily = overlays[family]
      ? checked(family, overlays[family], "clarifications.json")
      : [];
    const upgrades = overlaysForFamily.map(edit => {
      const original = originals.find(e => id(e) === id(edit));
      assert(original && isDeepStrictEqual(after(original), edit.expected));
      return { ...edit, expected: { steps: null, ...edit.expected } };
    });
    const edits = originals.map(original => {
      const upgrade = upgrades.find(e => id(e) === id(original));
      return {
        ...original,
        // NY source items have no worked solution. A newly added one needs review.
        expected: { steps: null, ...original.expected },
        set: { ...original.set, ...upgrade?.set },
        reason: upgrade
          ? original.reason + " " + upgrade.reason
          : original.reason,
      };
    });
    return { family, edits, upgrades };
  });
}

// A previously applied batch needs only its exact follow-up changes.
// Never include the 61 unrelated rows in the older cross-bank proposal.
export function correctionBatch(family, baseline) {
  const plan = [...releasePlans(), wastewaterPlans()].find(
    p => p.family === family
  );
  assert(plan && ["original", "staged"].includes(baseline));
  const edits = baseline === "original" ? plan.edits : plan.upgrades;
  assert(edits.length, "This staged family has no remaining changes");
  return edits;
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

// This release starts after the earlier WPI edits and before all water edits.
// Pin the entire NY note documents as well as each replacement sentence.
export function rolloutPlan() {
  const water = releasePlans().flatMap(p => p.edits);
  const questions = [...water, ...wastewaterPlans().upgrades];
  assert(questions.length === 88 && new Set(questions.map(id)).size === 88);
  const notes = JSON.parse(
    readFileSync(
      new URL(
        "../../content/ny-operator-review-2026-12/notes.json",
        import.meta.url
      ),
      "utf8"
    )
  );
  assert.equal(notes.length, 11);
  const documents = new Map(
    [
      [
        "ny-water-treatment",
        "1b1f371c23b2b6d8f1a1347f05ae68ac44a3e98ef92350f567932112c7bfa41b",
      ],
      [
        "ny-water-distribution",
        "eaa8fe5485411884274d49cfcd2e907719eec0fc1530ad1a1b3e877e54af213f",
      ],
    ].map(([key, hash]) => [
      key,
      JSON.parse(
        readFileSync(pin("us-banks/" + key + "/overviews.json", hash), "utf8")
      ),
    ])
  );
  return { questions, notes, documents };
}
