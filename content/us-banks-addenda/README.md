# US bank addenda (staged, not imported)

Questions to **add** to a bank that is already live, without changing any question already imported.
The live folder in `content/us-banks/<id>` stays untouched, because the December 12 release record pins its files.

Each folder holds:
- `source/addendum-conceptual.txt` and `source/addendum-calculations.txt`: the new rows. `scripts/lib/usBank.mjs` reads these after the main source files, so they are numbered after every existing question.
- `questions/bank-<N>.json`: the full rebuilt bank. Items 1 to 250 are byte-identical to the live `bank-250.json`.
- `questions/addendum-251-<N>.json`: the new items only (questionNum 251 to N). This is what an additive import inserts.
- `config.json`, `manifest.json`, `REVIEW-RESULT.md`, `REVIEW.md`: updated for the full bank.

| Bank | Live | New items | Full bank | Why |
|---|---|---|---|---|
| tx-water-c | 250 | 251-273 (23) | 273 | TCEQ need-to-know audit 2026-12-17 |
| tx-water-b | 250 | 251-286 (36) | 286 | TCEQ need-to-know audit 2026-12-17 |

Importing these is an additive insert of the new question numbers only. Nothing here has been imported.
