# ny-wastewater-treatment — build notes (pre-review staging)

**Status:** validated-local-candidate-not-imported. Every item `reviewStatus: unreviewed`.
Built with the normal pipeline (`scripts/us-bank.mjs lint|build|check`); lint, build, and
check all pass. 500 items (350 conceptual + 150 calculations), answer positions balanced
125/125/125/125, cue guards clean (longestRate 0.30, shortestRate 0.03).

## Strategy

New York wastewater operator certification uses the **ABC/WPI standardized exam** (PSI-delivered),
so the technical content mirrors the `abc-wastewater-treatment` baseline (treatment processes,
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

One bank with ABC technical breadth across the grade tiers + the Part 650 overlay — not eight
separate grade banks, per the NY ladder brief.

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
- **Distractor length balancing.** To satisfy the repository answer-cue guards (correct option
  must not be the single longest in >35% of conceptual items, and no per-item long/short tell),
  the longest distractor on 152 conceptual rows was extended with a short, neutral, domain-plausible
  clause (e.g. "during routine plant operation", "under typical loading conditions"). These clauses
  do not change which option is correct. 105 rows retain the correct answer as the naturally longest
  option (30%, under the 0.35 cap). A human editorial pass may wish to replace the padded clauses
  with more varied, item-specific distractor wording; flagged here as a deliberate, rules-driven
  mechanical step rather than a content judgment.
- **Calculations** use US customary units and the standard 8.34 lb/(MG·mg/L) factor, 7.48 gal/cu ft,
  3,960 water-horsepower constant, etc.; every answer is recomputed deterministically by the builder.
- No item was abandoned; no per-item content blocker was hit. State licensing specifics should be
  re-verified against the current NYSDEC/NYWEA sources at review time.

## Provenance / guardrails

Built in a throwaway working copy under `content/us-banks/ny-wastewater-treatment/` (the builder's
hard-coded root), then copied here and the throwaway directory removed, so nothing under the live
`content/us-banks/` tree is modified. Not imported, not activated, not part of any Dec-10 snapshot.
