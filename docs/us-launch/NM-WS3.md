# New Mexico Water Supply Level 3 practice

The WS3 option uses the existing `nm-water-treatment` course. All 120 questions count and the practice target is 84 correct (70%). The three-hour timer, topic counts and 32 calculation questions are Echelon practice settings. The general Water Supply option remains separate. This work creates no new course, credential or database bank.

## Evidence and limits

- [NMED's certification page](https://www.env.nm.gov/drinking_water/certification-renewal-requirements/) lists the [March 2026 WS3 guidebook](https://service.web.env.nm.gov/urls/fRhWprst) under Water Supply Level 3. The [October 29 source review](state-dossiers/nm-water-treatment.md#credential-and-examination-boundary) records 120 multiple-choice questions, the 84/120 threshold and the 20 subject areas. On December 21, 2026, the certification page still linked that guide, but the PDF server returned HTTP 403. The earlier review did not record individual weights. Verify them against the guide before claiming a match to NMED's distribution.
- [20.7.4.12(A) NMAC](https://www.law.cornell.edu/regulations/new-mexico/N-M-Admin-Code-SS-20.7.4.12) identifies treatment processes including conventional treatment and ion exchange in the WS3 classification matrix. Plant requirements also depend on population served. This practice option cannot determine an individual's eligibility or a facility's required certification.
- The [original bank review](../../content/us-banks/nm-water-treatment/REVIEW-RESULT.md) describes a bank weighted toward WS1 and WS2. This selector uses overlapping operational skills, including advanced scenarios and calculations. A subject's presence does not establish equivalent difficulty or full coverage of every objective. The practice mix and original supplementary items have had AI-assisted review and automated tests. Independent operator review remains outstanding.

## How a form is drawn

[The server selector](../../server/ws3Pool.ts) checks the question number, module, prompt, choices, answer index and calculation flag against the reviewed versions of 197 source items. It accepts only visible rows supplied by the router and checks that solution steps fit the signed review format. Each form uses 108 of these questions and 12 private questions from the 24-item supplement. Each item counts toward one area. A missing quota stops the draw before sampling.

| Subject | Items | Calculations included |
| --- | ---: | ---: |
| Administration | 3 | 0 |
| Chemical stabilization | 9 | 4 |
| Coagulation and flocculation | 4 | 1 |
| Cross-connection control | 5 | 0 |
| Disinfection | 13 | 6 |
| Distribution | 4 | 0 |
| Filtration and pretreatment | 12 | 4 |
| Fluoridation | 7 | 3 |
| General operations | 3 | 3 |
| Ion-exchange softening | 4 | 1 |
| Laboratory procedures | 4 | 0 |
| Mechanical systems | 11 | 4 |
| Regulations | 4 | 0 |
| Safety | 6 | 0 |
| Sampling and reporting | 5 | 0 |
| Sedimentation | 4 | 1 |
| Storage | 7 | 3 |
| Taste and odor | 3 | 0 |
| Water characteristics | 3 | 0 |
| Wells | 9 | 2 |
| **Total** | **120** | **32** |

The supplement fills three gaps in the source bank. Each topic provides six conceptual items and two calculations. Each draw takes three concepts and one calculation per topic. The calculations use the quantities in the question, with worked steps available in review.

- **80001–80008** cover rapid mixing, jar testing, floc formation, shear and dose conversion. See [EPA 815-R-20-004](https://www.epa.gov/sites/default/files/2020-06/documents/swtr_turbidity_gm_final_508.pdf), sections 4.3.1 and 4.3.2.
- **80009–80016** cover clarification, sludge withdrawal, flow distribution, surface overflow rate and detention time. See the same EPA manual, section 4.3.3 and the glossary entry for overflow rate.
- **80017–80024** cover hardness removal, resin exhaustion, brine regeneration, blending and capacity. See [EPA's overview of drinking water treatment technologies](https://www.epa.gov/sdwa/overview-drinking-water-treatment-technologies), Cation exchange.

## NM-WT-018 correction and release check

The original 250-question release incorrectly keys question 18 as A (index 0). The correct answer is **C (index 2)**. Under [20.7.4.14(E) NMAC](https://www.law.cornell.edu/regulations/new-mexico/N-M-Admin-Code-SS-20.7.4.14), a WS3 operator can cover both the WS2 treatment and DS2 distribution duties in the question. Subsection C's narrower DS1 coverage applies to WS1 alone. [NMED's regulatory resources](https://www.env.nm.gov/regulatory-resources/) link to the [state rule](https://www.srca.nm.gov/parts/title20/20.007.0004.html). The state rule host returned HTTP 403 during this review, so the section text was checked in Cornell's reproduction.

Question 18 is excluded from the WS3 form. The [guarded correction](../../content/nm-water-review-2026-12/corrections.json) fixes the key and explanation for the existing bank without rewriting the pinned source package. The separate [500-item draft](../../content/us-banks-v2/nm-water-treatment/) now distinguishes two questions. Item 18 checks both WS2 and DS2 assignments under WS3. Item 29 compares the distribution duties included under WS1 and WS3. Both cite [20.7.4.14(C) and (E) NMAC](https://www.law.cornell.edu/regulations/new-mexico/N-M-Admin-Code-SS-20.7.4.14), checked against Cornell’s reproduction on December 22, 2026. The draft builder balances answer positions independently. Its item 18 has different choices from the 250-item release, so the release correction applies only to the original bank. All 500 draft items remain unreviewed and outside the activation snapshot. Verify the generated draft separately with `node scripts/us-bank.mjs check nm-water-treatment --staged`.

Run the offline verification from the repository root.

```sh
env -i PATH="$PATH" HOME=/tmp NODE_ENV=test node --require ./scripts/test-safety.cjs scripts/verify-nm-water-corrections.mjs
```

To prepare a private rollback file, append `--prepare-rollback NEW_PRIVATE_DIRECTORY` to the same command. Replace the placeholder with a new directory path outside the checkout under an existing private parent. Keep the resulting `undo.json` private. Rollback restores the incorrect key and should be reserved for recovery.

The verifier checks the release hashes, all 250 projected rows, drift rejection and rollback offline. It makes no database changes. A production release still needs to apply the guarded correction through the question-correction workflow and verify that question 18 returns C and the corrected explanation in general practice.
