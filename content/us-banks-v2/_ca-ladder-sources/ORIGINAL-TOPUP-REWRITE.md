# Rewrite the generic 750 top-ups on the 4 ORIGINAL California banks

Problem: the 4 original CA banks (ca-water-distribution-d1, ca-water-treatment-t1,
ca-wastewater-treatment, ca-wastewater-collection-csm1) are at 750, but a quality read showed the
LAST 250 items (the 500->750 top-up) are generic/recall-heavy, not distinctively Californian.
Keep each bank at 750, but REPLACE that top 250 with varied, CA-specific items per ITEM-VARIETY.md.

## Clean 500-core reference

Commit **450aa090** has all 4 banks at a clean 500-core (350 conceptual / 150 calc) — the state
BEFORE the generic top-up. Start every rewrite from that, not from the current 750.

## Per-bank recipe

For each of the 4 banks `<k>`:
1. In the live dir, reset the source to the 500-core:
   `git show 450aa090:content/us-banks-v2/<k>/source/conceptual.txt > content/us-banks/<k>/source/conceptual.txt`
   (same for calculations.txt), and `git show 450aa090:content/us-banks-v2/<k>/config.json` as the base config.
2. Set config.json count 750, calcCount 225, version bump (e.g. -ca750v2).
3. Append a FRESH +250 (175 conceptual / 75 calc) that follows `_ca-ladder-sources/ITEM-VARIETY.md`
   (item-type mix + grade-tuned difficulty) and is grounded in California sources (SWRCB D1/T1 ERK,
   Title 22/17; CWEA for wastewater/collection). These replace the generic top-up — make them
   application/scenario/troubleshooting-led and genuinely CA-specific, NOT more plug-in math or
   generic recall. No duplicate stems against the 500-core.
4. lint -> build (bank-750.json) -> check. Copy the validated dir over content/us-banks-v2/<k>/
   (keep only bank-750.json). Revert/clean the live dir. Commit per bank.

Guardrails unchanged: nothing outside content/us-banks-v2/, reviewStatus unreviewed, grade-accurate.
This is polish, lower priority than building the missing ladder grades — run it after the ladder.
