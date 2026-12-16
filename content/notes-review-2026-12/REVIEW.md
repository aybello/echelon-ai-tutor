# Live notes and formula review — December 2026

## What was reviewed
Everything learners study from outside the question banks, as it is live:
- Study notes (module overviews) for every active course, read from the public notes endpoint: 116 courses, 1,134 modules.
- All 22 formula sheet pages, the shared US formula data (`shared/usFormulaSheets.ts`), and the four operator guides (`client/src/lib/*Data.ts`).

## How
1. **Find** — Gemini (`gemini-4-hydrogen`) reviewed each item for factual, regulatory, formula, unit, arithmetic and safety errors: 491 findings.
2. **Judge** — a second model (`gemini-3.1-pro-preview`) independently judged every finding and wrote the exact replacement text: 488 agreed.
3. **Check the fix** — the first model checked every replacement for new errors or unsupported specifics: 467 passed, 21 rejected (left unchanged; listed in `rejected-by-final-check.json`).
4. Corrections that could not be matched exactly, or that relied on values that could not be confirmed (for example Ontario H₂S workplace limits), were left out.

GPT (`gpt-6.3-astra`) did not take part: the OpenAI account has no API credit.

## What changes
- **Code** (this PR): 150 corrections across 17 formula pages, the US formula data and the four guides.
- **Live notes in the database**: 317 corrections across 49 courses in `corrections.json`. These notes exist only in the database, so they need the script below. Matching source copies (`content/us-banks/*/overviews.json`, `scripts/dist-coll-overviews-data.mjs`) are corrected too, so a future re-push does not revert them.
- Full list of accepted changes with reasons: `accepted-changes.json`.

Most frequent themes: Ontario log-removal requirements (4-log virus, 3-log Giardia, 2-log Cryptosporidium); 0.05 mg/L free chlorine applies throughout the distribution system; AWQIs are reported immediately, then in writing within 24 hours; aesthetic objectives are not O. Reg. 169/03 standards; US rules (Class A/B biosolids, lead/copper action levels, 4 mg/L MRDL) replaced with Ontario or Canadian equivalents; unit and formula errors (backwash rate units, chemical feed formula off by 1,000, NPSH, SDI, SVI).

## Applying the database corrections (Manus)
Dry run first; it writes nothing and prints a plan digest:

    node scripts/apply-notes-corrections.mjs --file content/notes-review-2026-12/corrections.json --evidence /private/notes-review-2026-12.json

Then apply with that digest:

    node scripts/apply-notes-corrections.mjs --file content/notes-review-2026-12/corrections.json --evidence /private/notes-review-2026-12-apply.json --apply --plan <digest>

Each correction replaces one exact sentence inside one module. If any sentence is missing or appears twice (for example, the note was edited after this review), the whole run stops and nothing is written. The script connects to the same database the app reads (`activeScriptConnection`).

## Courses with no live notes
These active courses return no study notes at all: ca-wastewater-collection-csm1, ca-water-distribution-d1, ca-water-treatment-t1, electrician-309a, fl-water-treatment-c, la-water-distribution, nm-cs1-wastewater-collection, pa-wastewater-treatment-part1-general, qc-opa-aqueduc, qc-ord-distribution, tx-wastewater-a, tx-wastewater-b, tx-wastewater-d, tx-wastewater-treatment-c, tx-water-a, tx-water-b, tx-water-c, us-class1-water, us-class1-water-dist, us-texas-class-d-water, ut-water-distribution-d1.
(Electrician 309A keeps its notes in the site code. The other courses on this list show no study notes to learners.)
