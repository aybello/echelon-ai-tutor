# California certification ladder — build brief

Goal: California has a full operator ladder; we currently staff only the entry rung of each
track. Build the MISSING grades as new banks, then (separate phase) take ALL California banks
to 750. This brief covers building the new grade banks. Read AUTHORING-BRIEF.md first for the
source-row format and the binding lint rules — everything there still applies.

## The ladder and what is missing

| Track | Grades | Have | Build |
|---|---|---|---|
| Water Distribution (SWRCB) | D1–D5 | D1 | **D2, D3, D4, D5** |
| Water Treatment (SWRCB) | T1–T5 | T1 | **T2, T3, T4, T5** |
| Wastewater Treatment (SWRCB) | I–V | II–III | **I, IV, V** (separate wastewater grounding) |
| Collection Sys. Maintenance (CWEA) | 1–4 | 1 | **2, 3, 4** (separate CWEA grounding) |

This brief grounds the 8 WATER grades (D2–D5, T2–T5). Wastewater grades get their own grounding.

## Authoritative grounding (READ THESE)

- `_ca-ladder-sources/swrcb-distribution-ERK.txt` — the SWRCB "Expected Range of Knowledge" for
  the Distribution exam, extracted verbatim. It has (a) a table of **questions per grade by
  content category** and (b) a detailed objective list where each granular objective is tagged
  with the grade range it applies to (e.g. `D2 - D5  Knowledge of DBP Rule sampling requirements`).
- `_ca-ladder-sources/swrcb-treatment-ERK.txt` — same, for the Treatment exam (T1–T5).

**Author each grade ONLY from objectives the ERK marks for that grade**, and weight the bank's
modules to match that grade's per-category question counts. This is what makes a D4 bank a real
D4 bank and not relabeled D1.

### Distribution per-grade weighting (questions per 100-q exam; use as module proportions)

| Content Category | D1 | D2 | D3 | D4 | D5 |
|---|---|---|---|---|---|
| Disinfection | 15 | 20 | 20 | 15 | 10 |
| Distribution System Design / Hydraulics | 20 | 20 | 15 | 10 | 10 |
| Equipment Operation / Maintenance / Inspections | 20 | 20 | 25 | 20 | 15 |
| Drinking Water Regulations / Management / Safety | 15 | 10 | 15 | 35 | 45 |
| Water Mains and Piping | 20 | 20 | 15 | 5 | 5 |
| Water Quality / Water Source | 10 | 10 | 10 | 15 | 15 |

Note the trend: higher grades (D4/D5) shift hard toward Regulations/Management/Safety and away
from hands-on mains work — they are supervisory/management exams. Reflect that in the questions:
D4/D5 items are about compliance, planning, budgets, monitoring programs, supervision, advanced
hydraulics; D2/D3 add depth on process and equipment. For Treatment, read the T1–T5 table and
objectives in swrcb-treatment-ERK.txt (T4/T5 similarly shift toward regulations/administration
and advanced process control).

## New-bank recipe (per grade)

Use bankKeys `ca-water-distribution-d2..d5` and `ca-water-treatment-t2..t5`. Build at **250 first**
(175 conceptual / 75 calc) — a later phase takes everything to 750.

1. Create `content/us-banks/<bankKey>/config.json`, mirroring the D1/T1 config shape:
   - id/bankKey = the key; itemPrefix like `CA-D2-DIST` / `CA-T2-TREAT`.
   - state "CA"; stream "water-distribution" or "water-treatment".
   - label e.g. "California Water Distribution Operator, Grade D2 (State Water Board)".
   - purpose/scope: practice for the SWRCB Grade <G> exam, written from objectives the ERK marks
     for <G>; not an official blueprint; not affiliated with/endorsed by the State Water Board.
   - sources: reuse the D1/T1 citations but label the grade, e.g. key `CAD2` → the distribution
     ERK (Rev. 4/2020), Grade D2 objectives + the ERK URL; plus `CASTUDY` (distribution study
     material) / `CADWOCP` (program page) as the D1/T1 banks do. Keep the real SWRCB URLs.
   - startNumber 1, count 250, calcCount 75, version e.g. "2026-12-12-ca<grade>-v1".
2. Author `source/conceptual.txt` and `source/calculations.txt` with `@Module|SOURCE|Topic`
   headers whose modules ARE the ERK content categories, in the grade's weighting proportions
   (scale the per-100 table to 250). Calculations belong mostly in Hydraulics/Equipment/Process.
3. `node scripts/us-bank.mjs lint <bankKey>` until valid, then `build` and `check`.
4. Copy the validated dir to `content/us-banks-v2/<bankKey>/` (config.json, manifest.json,
   REVIEW.md, source/, questions/bank-250.json). Then remove the new dir from `content/us-banks/`
   entirely (it is brand-new, so `rm -rf content/us-banks/<bankKey>` — it has no HEAD version to
   restore) so nothing new is left under the live tree. Confirm `git status` shows only additions
   under `content/us-banks-v2/`.
5. Commit per bank.

## Guardrails (unchanged)

Never modify content/us-state-activation-20261210.json, content/exam-bank-expansion/,
shared/*, or anything outside content/us-banks-v2/. All items reviewStatus: unreviewed. These are
regulated, grade-specific — accuracy over volume. Report per bank "<bankKey>: 250 (lint/build/check pass)".
