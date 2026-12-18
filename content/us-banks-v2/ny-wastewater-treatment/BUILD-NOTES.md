# ny-wastewater-treatment — build notes (pre-review staging)

**Status:** validated-local-candidate-not-imported. Every item `reviewStatus: unreviewed`.
Built with the normal pipeline (`scripts/us-bank.mjs lint|build|check`); lint, build, and
check all pass. 500 items (350 conceptual + 150 calculations), answer positions balanced
125/125/125/125, cue guards clean (longestRate 0.30, shortestRate 0.03).

## Strategy

New York uses grade-specific ABC exams delivered by PSI. The NYWEA and NYSDEC evidence in
`shared/usExamResearch.ts` leaves the exact exam format unconfirmed. NYWEA lists different
exam resources for activated sludge grades 1A–4A and grades 1–4. This bank covers common
technical topics from the `abc-wastewater-treatment` baseline (treatment processes,
activated sludge, fixed-film, lagoons, disinfection, nutrient removal, solids handling, lab, process
control, safety, and the matching calculation domains). Difficulty spans the NY Grade 1/1A → 4/4A
range (easy fundamentals through hard, management/responsible-charge application items).

The New-York-specific value is a dedicated **"NYSDEC Part 650 regulatory overlay"** module
(84 items, **16.8% of the bank**) grounded in 6 NYCRR Part 650 and the NYWEA *Wastewater Treatment
Plant Operator Certification Manual* (revised December 17, 2024), staged at
`_ny-ladder-sources/nysdec-wastewater-cert-manual-2024.txt`. It covers:
- the grade structure 1 / 1A / 2 / 2A / 3 / 3A / 4 / 4A and the "A" = activated-sludge-
  responsible-charge rule (an "A" holder may be in responsible charge of either plant type;
  a non-"A" holder is limited to "other treatment process" plants);
- plant-score → required chief-operator grade tiers (≤30 → 1/1A; 31–55 → 2/2A; 56–75 → 3/3A;
  ≥76 → 4/4A) and the assistant/shift-operator tiers;
- the scoring system (design flow 3 pts/MGD or part, 1-pt min / 50-pt max; NYSDEC sets the final score);
- SPDES permits; experience, education, and progressive training requirements by grade;
- the NY **laboratory-proficiency** requirement (all grades **except 1 and 1A**);
- the ABC exam logistics (PSI, 100 scored questions / 110 with 10 pretest for 1A/2A/3A,
  3 hours, 70% passing, 90-day retake), reciprocity, exemptions, definitions, and 5-year
  renewal contact-hour rules (20/40/60/80 for grades 1/2/3/4 bands).

This is one practice bank across the grade tiers. It does not establish a WPI class match for any grade.

## Module distribution (conceptual + calc)

NYSDEC Part 650 regulatory overlay 84; Activated sludge 72; Preliminary and primary treatment 52;
Solids thickening, digestion and dewatering 46; Disinfection and dechlorination 44; Fixed-film
(trickling filters and RBCs) 40; Monitoring, process control and SPDES 36; Lagoons and ponds 35;
Laboratory 34; Nutrient removal 32; Safety 25.

## Editorial / safe choices made during authoring (for the reviewer)

- **Source `NYSDEC` code** added to `config.json` sources for the Part 650 overlay module
  (alongside the baseline `ABCNTK` and `EPACWA` codes), pointing to 6 NYCRR Part 650 / the NYWEA
  2024 manual. The "Monitoring, process control and NPDES" module name was localized to
  **"…and SPDES"** to match NY permit terminology.
- **Distractor review.** The original build used recurring filler phrases on incorrect
  choices. The targeted corrections and a second pass replaced these clues with
  topic-specific alternatives. Each of the four answer positions occurs 125 times.
- **Calculations** use US customary units and the standard 8.34 lb/(MG·mg/L) factor, 7.48 gal/cu ft,
  3,960 water-horsepower constant, etc.; every answer is recomputed deterministically by the builder.

## Targeted corrections before review

- Items 9, 13, 43, 68 and 81 clarify the minimum chief operator grade, exam identity,
  exam payment, supervision training options and renewal documentation. See the certification
  manual on pages 1, 6, 10 and 15 and the New York exam sources in `shared/usExamResearch.ts`.
- Items 179, 240, 275 and 280 clarify filter bed area, phosphorus removal, sludge concentration
  and composite sampling. The trickling filter rotation question now tests how volume
  per pass changes at constant flow. Other edits clarify total experience, lab proficiency,
  heterotrophic denitrification and BOD sample handling.
- Item 377 asks for return flow in MGD. Item 403 asks for the return ratio as a percentage
  of forward flow. Both specify negligible losses. Item 423 assumes constant lagoon storage.
- Recheck licensing details with NYSDEC and NYWEA before release. All items remain unreviewed.

## Provenance / guardrails

Built in a throwaway working copy under `content/us-banks/ny-wastewater-treatment/` (the builder's
hard-coded root), then copied here and the throwaway directory removed, so nothing under the live
`content/us-banks/` tree is modified. Not imported, not activated, not part of any Dec-10 snapshot.
