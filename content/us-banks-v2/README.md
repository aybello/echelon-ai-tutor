# US state practice banks — v2 expansion staging (target 500 questions/bank)

**Status: pre-review staging. NOT activated, NOT imported, NOT commercially released.**
Every item is `reviewStatus: unreviewed`.

## Why this directory exists

The live US-state banks under `content/us-banks/<bankKey>/` are frozen by an
owner-authorized activation snapshot, `content/us-state-activation-20261210.json`
("Father: Make them active, December 10 2026"). That snapshot pins each of the 78
activated banks by the exact content hash of its `config.json`, `manifest.json`,
`source/*.txt` and `questions/bank-250.json`. Changing any of those files in place
would break the authorized launch snapshot and its release checks.

To grow each bank to 500 questions **without disturbing the live launch**, the
expanded builds are staged here instead of mutating the pinned directories. The
250-question banks under `content/us-banks/` are left exactly as the Dec-10
snapshot pins them.

## What each bank directory here contains

A full, validated 500-question build produced by the normal pipeline
(`scripts/us-bank.mjs`): `config.json` (count 500), `source/conceptual.txt`,
`source/calculations.txt`, `questions/bank-500.json`, `manifest.json`, `REVIEW.md`.
It is a whole-bank rebuild, not a 1–250-frozen delta: the builder emits all
conceptual items first and all calculations last, so item numbers are reassigned
across the full 500 (e.g. the original calculation items move past the new
conceptual ones). The bank holds the original 175 conceptual + 75 calculation
items plus 175 new conceptual + 75 new calculation items, all source-grounded,
deduped against the existing set, and cue-balanced. This matches the US activation
model, which pins the entire bank file by hash rather than tracking per-item deltas.
The live 250-question bank under `content/us-banks/` is left untouched.

## How each build was produced and validated

1. Append new rows to `source/conceptual.txt` / `source/calculations.txt` in the
   live `content/us-banks/<bankKey>/`, matching the bank's module and difficulty mix.
2. Bump `config.json` to `count: 500`, `calcCount: 150`.
3. `node scripts/us-bank.mjs build <bankKey>` then `check <bankKey>` — this recomputes
   every calculation, balances answer positions, and runs the answer-cue guards.
4. Copy the validated directory here, then `git checkout` the live directory back to
   its pinned 250 state.

## Path to activation (future, owner-authorized — not done here)

These builds become live only through a **new** owner-authorized US-state activation
snapshot (a v2 of `us-state-activation-YYYYMMDD.json`) that pins `bank-500.json`,
preceded by an independent content-review pass like the one recorded for the 250-item
banks. That step is deliberately left for the owner/Manus launch process; nothing here
changes what is live today.
