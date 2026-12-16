# November question review — December 2026

## Scope
The 12,330 Ontario, Western (WPI) and WQA questions added in November 2026 (`content/exam-bank-expansion`, `content/exam-bank-gap-1000`), excluding the 12 withheld at release. The original Class 1–4 / WPI questions are only in the database; a read-only export has been requested (issue #359) and will be reviewed the same way.

## Method
1. **Find** — `gemini-4-hydrogen` reviewed every question in batches of 20 for a wrong answer key, more than one or no correct option, arithmetic/unit/formula errors, factual or regulatory errors, and unsafe advice: 70 flagged.
2. **Answer-key pass** — a separate pass over all 12,330 checked only whether the marked answer is the correct one: 43 flagged, all already among the 70.
3. **Judge** — `gemini-3.1-pro-preview` independently judged each finding and wrote the full corrected question (closest possible to the original).
4. **Check** — `gemini-4-hydrogen` checked each corrected question end to end (one correct option, key, arithmetic, facts, explanation). All 70 passed.

## Result
**70 proposed corrections: 41 change the stored answer index.** The author's file marks 56 entries as `keyChanged`; the other 15 flagged entries change options or wording without changing the index. The author's review reports that most wrong keys point at an obviously wrong distractor while the explanation argues for the right option, including 28 consecutive WPI Class 3 Water questions (#2559–2586). A packaging key-shift is a hypothesis, not an established cause. Other proposals address wording that changes the maths, baffling factors, pump-trip surge order, ORO vs OIC duties and regulatory references. This repair does not independently approve those educational judgments.

| Bank | Corrections |
|---|---|
| `class1-wastewater` | 2 |
| `class1-wastewater-coll` | 1 |
| `class1-water-dist` | 1 |
| `class2-wastewater` | 2 |
| `class2-water` | 1 |
| `class2-water-dist` | 1 |
| `class3-wastewater` | 9 |
| `class3-wastewater-coll` | 1 |
| `class3-water` | 3 |
| `class4-wastewater` | 2 |
| `wpi-class1-wastewater` | 1 |
| `wpi-class1-wastewater-coll` | 1 |
| `wpi-class1-water-dist` | 1 |
| `wpi-class2-wastewater` | 3 |
| `wpi-class2-water` | 2 |
| `wpi-class2-water-dist` | 1 |
| `wpi-class3-wastewater` | 2 |
| `wpi-class3-water` | 28 |
| `wpi-class4-wastewater-coll` | 2 |
| `wqa` | 6 |

WPI collection items are listed under their live bank names (`wpi-classN-wastewater-coll`), matching the importer's approved alias mapping.

## Applying (Manus AI)
Dry run first (writes nothing, prints a plan digest), then apply with that digest:

    node scripts/apply-question-corrections.mjs --file content/question-review-2026-12/corrections.json --evidence /private/question-review-2026-12.json
    node scripts/apply-question-corrections.mjs --file content/question-review-2026-12/corrections.json --evidence /private/question-review-2026-12-apply.json --apply --plan <digest>

Each correction records the exact question, options, key and explanation it was reviewed against. A worked-step edit also requires `expected.steps` and `set.steps`, each either null or an array of `{ l, c }` string pairs. If any guarded live value differs, the whole run stops before updating any question. Only `question`, `options`, `correctIndex`, `explanation` and explicitly supplied `set.steps` may be changed. Entries without `set.steps` leave that column untouched. Question identity (`bankKey` + `questionNum`) is kept, so learner history stays attached. This script does not rescore past attempts.

The release package files are left unchanged (their payload digests are part of the release evidence); `corrections.json` is the record of the change.

### PR360 repair by Manus AI

The correction for `class4-wastewater#2449` now guards the original worked steps and changes the relationship to `Effluent flow = raw flow + hauled waste - biosolids flow - losses`, matching its proposed question and explanation. The substitution and `23700.0 m3/day` result are unchanged. The other 69 proposals are not amended or factually approved by this repair.

The schema-version-2 evidence records raw preimages, row identities, the plan digest and per-identity before/after hashes for the guarded fields. Evidence files are exclusively created with mode 0600; the file and its parent directory are synced before any UPDATE. A fresh dry-run digest is required after these repairs. Use new private evidence filenames, not an earlier receipt path.

If COMMIT acknowledgement fails, the writer reports `QUESTIONS_COMMIT_OUTCOME_UNKNOWN` with mode `commit-outcome-unknown`, attempts a separate `.unknown.json` receipt, and does not issue rollback or retry. Do not rerun the apply. First perform a read-only comparison of live row identities and guarded-field hashes with the durable before/after evidence.

If COMMIT was acknowledged but the `.committed.json` receipt cannot be saved, the result remains `committed` with `evidenceStatus: post-commit-write-failed`. That is an evidence warning, not permission to reapply. A rollback failure preserves the primary error and reports an unknown rollback outcome. Connection cleanup warnings cannot replace the transaction result.

These are source and isolated-test repairs only. They do not authorize merge, deployment, live question changes, rescoring or the export requested in issue #359. The review methods above describe the author's earlier process, not a new independent factual review of all 70 corrections by Manus AI. The file contains 56 author `keyChanged` flags but 41 actual `correctIndex` changes; the other 15 flagged entries change options or wording without changing the stored index.
