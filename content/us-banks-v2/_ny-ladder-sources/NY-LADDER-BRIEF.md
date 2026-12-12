# New York ladder — build brief (QUEUED, build after California completes)

New York is a large market where we currently have only 2 entry banks (ny-water-distribution,
ny-water-treatment) and NO wastewater bank. NY's structure is NOT like California's — verify
per the sources below, do not assume CA-style D1–D5/T1–T5.

## NY water — NYSDOH, 10 NYCRR Subpart 5-4 (genuinely state-specific; bespoke build)

Six grades, by system type/size/complexity:
- Treatment: **IA, IIA, IB, IIB** (A vs B = filtration/system type; I vs II = experience/complexity).
- Distribution: **C** (serves ≤1,000 people) and **D** (serves >1,000 people).
Exam: NYSDOH-validated examination (Subparts 5-4.4 / 5-4.5) — a NEW YORK exam, not ABC. So NY
water content is real state-specific value worth building grade by grade.

Grounding to PULL AT BUILD TIME (justia host blocks automated fetch; use the official NY sources):
- 10 NYCRR Subpart 5-4, Table 5-4.3 — grades + experience/education/exam requirements. Source:
  regs.health.ny.gov (Subpart 5-4) and health.ny.gov Operator Certification Program pages.
- NYSDOH operator-exam syllabus / expected knowledge, if published, for per-grade topic coverage.
Our existing ny-water-treatment and ny-water-distribution banks are the grade-entry baseline;
map them onto the real grades (treatment II* vs I*, distribution C vs D) and build the rest.

Build targets (new banks, grade-accurate, 250 first then later to the CA depth if desired):
ny-water-treatment-ia / -iia / -ib / -iib ; ny-water-distribution-c / -d  (reconcile with the
two existing NY water banks — likely rename/scope them to the correct grade rather than duplicate).

## NY wastewater — NYSDEC, 6 NYCRR Part 650 (ABC-exam-based; overlay strategy)

Confirmed from the Dec-2024 NYWEA Certification Manual (staged here as
`nysdec-wastewater-cert-manual-2024.txt`):
- Grades **1, 1A, 2, 2A, 3, 3A, 4, 4A**. "A" = activated-sludge responsible-charge authority.
- Plant-score → required chief-operator grade: **≤30 → 1/1A ; 31–55 → 2/2A ; 56–75 → 3/3A ; ≥76 → 4/4A**.
- **Exam is the ABC (Association of Boards of Certification) standardized exam** (delivered via PSI),
  all grades; laboratory proficiency required except Grades 1 and 1A.

Because the exam is ABC, the TECHNICAL content is substantially what our `abc-wastewater-treatment`
bank already covers. The NY-specific value is the Part 650 classification/regulatory overlay (grade
scoping by plant score, the "A"/activated-sludge rule, SPDES permits, NY lab-proficiency and renewal
rules). Recommended build: ONE `ny-wastewater-treatment` bank = ABC-grade technical content aligned to
the plant-score grade tiers + a dedicated NY Part 650 regulatory module — not 8 separate grade banks.
(This is also the template for the broader "ladder the ABC banks once" leverage play.)

## NY collection

NY does not run a separate state collection-system-maintenance operator certification like CWEA.
No NY collection ladder to build (correctly, we have no ny collection bank).

## Build order when activated

1. NY water grades (bespoke, highest unique value): reconcile the 2 existing banks to real grades,
   build the missing treatment/distribution grades from NYSDOH Subpart 5-4 + syllabus.
2. NY wastewater: build ny-wastewater-treatment (ABC-aligned + Part 650 overlay).
Same guardrails as all v2 work: stage under content/us-banks-v2/, touch nothing live, reviewStatus
unreviewed, grade accuracy verified before merge. Product wiring (registry/pricing/activation) is
the owner/Manus lane.
