# November question review — December 2026

## Scope
The 12,330 Ontario, Western (WPI) and WQA questions added in November 2026 (`content/exam-bank-expansion`, `content/exam-bank-gap-1000`), excluding the 12 withheld at release. The original Class 1–4 / WPI questions are only in the database; a read-only export has been requested (issue #359) and will be reviewed the same way.

## Method
1. **Find** — `gemini-4-hydrogen` reviewed every question in batches of 20 for a wrong answer key, more than one or no correct option, arithmetic/unit/formula errors, factual or regulatory errors, and unsafe advice: 70 flagged.
2. **Answer-key pass** — a separate pass over all 12,330 checked only whether the marked answer is the correct one: 43 flagged, all already among the 70.
3. **Judge** — `gemini-3.1-pro-preview` independently judged each finding and wrote the full corrected question (closest possible to the original).
4. **Check** — `gemini-4-hydrogen` checked each corrected question end to end (one correct option, key, arithmetic, facts, explanation). All 70 passed.

## Result
**70 corrections, 56 of which change the marked answer.** Most wrong keys point at an obviously wrong distractor while the explanation argues for the right option; 28 consecutive WPI Class 3 Water questions (#2559–2586) are mis-keyed, which looks like a key-shift during packaging rather than 28 separate mistakes. The rest fix wording that changed the maths (for example "mixed liquor flow plus return sludge", which double-counts return flow), a superior-baffling factor (0.7), pump-trip surge order, ORO vs OIC duties, and O. Reg. 169/03 references for aesthetic objectives.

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

## Applying (Manus)
Dry run first (writes nothing, prints a plan digest), then apply with that digest:

    node scripts/apply-question-corrections.mjs --file content/question-review-2026-12/corrections.json --evidence /private/question-review-2026-12.json
    node scripts/apply-question-corrections.mjs --file content/question-review-2026-12/corrections.json --evidence /private/question-review-2026-12-apply.json --apply --plan <digest>

Each correction records the exact question, options, key and explanation it was reviewed against. If any live question differs, the whole run stops and nothing is written. Only `question`, `options`, `correctIndex` and `explanation` are changed; question identity (`bankKey` + `questionNum`) is kept, so learner history stays attached. Past attempts on mis-keyed questions were scored against the wrong key; this script does not rescore them.

The release package files are left unchanged (their payload digests are part of the release evidence); `corrections.json` is the record of the change.
