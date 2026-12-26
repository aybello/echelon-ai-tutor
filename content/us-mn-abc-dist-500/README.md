# Minnesota water supply and multi-state distribution

## Superseded insertion candidate for the current live target

Both banks already contain 500 questions from completed extension releases. Do not run this candidate's preflight, publish or verify database modes against the current target. Preserve all current rows, numbering, metadata and receipt histories. No question inserts are needed for this release.

| Bank | Installed release key (saved execution evidence) | Installed package SHA-256 |
| --- | --- | --- |
| `mn-water-supply` | `us-practice-mn-20261224` | `dca7110e96c4af44ab42807bfe5c9200ebccbd533046cdf084e6f218149cfc6e` |
| `abc-water-distribution` | `us-practice-us-water-remainder-20261226` | `b1092e81de57e50bedd2c6c8d63c1d67298c85fb51cc3659af49e26a4e629f2f` |

Candidate release key `us-mn-abc-dist-500-20261226` and digest `6491d2289eb60b7404d52d38dc17331481a8cea58fd1b057d6414cffe0177cc9` identify archived authored selections only, not installed provenance. ABC's installed identity is the narrowed water-only remainder release, not the full US bundle digest `6e4029e739f54fc5f62e9ae1fbade6dc8d38bb069124629177cbf70daee10c2a`.

The December 26 reconciliation review records saved execution evidence in `us500-live-import-20261226`: `remaining-{mn,us}-publish-result.json`, `remaining-{mn,us}-repeat-verification.json`, `inventory-final.json`, `public-final.json` and `preservation-final.json`. These are not a fresh production inspection. Public counts alone do not verify package payloads or receipts.

The retained candidate was designed to add questions 251–500 to a 250-row baseline. Those slots are occupied by a different completed cohort. The Minnesota treatment and distribution links share one pool. The New Hampshire and Virginia distribution links share the other. These are two products across four listings. No official exam questions, regulator endorsement or separate 500-question bank per grade is implied. All addition counts and projected topic tables below describe the unused candidate, not the installed cohort.

| Course | Modules | Original concepts + math | New concepts + math | Combined concepts + math |
| --- | ---: | ---: | ---: | ---: |
| Minnesota water supply | 12 | 192 + 58 | 158 + 92 | 350 + 150 |
| Multi-state distribution | 10 | 200 + 50 | 150 + 100 | 350 + 150 |

## Retained offline checks and code-only release

1. Keep authored selections and offline tools. `node scripts/us-mn-abc-dist-500.mjs` without a database mode rebuilds the candidate offline. Its pinned digest validates candidate assembly only. The guarded local MySQL rehearsal remains for disposable obsolete-baseline fixtures.
2. Retain the [reference corrections](../../docs/us-launch/US-REFERENCE-BANK-REVIEW.md), including distribution clarification 243. Keep exact-version fresh-read corrections and verified-owner recovery independent of insertion. Preserve issued mock snapshots, scoring, attempts and existing mock profiles.
3. Keep the 500-question targets. Check learner totals, topic notes, 150 calculations per bank and unchanged 100-question practice mocks against the completed banks. Preserve resumed attempts with a verified pass. Any separately authorized receipt reconciliation must use the installed identities above, not candidate verification.
4. Any future use of candidate questions requires a separate release reviewed against the complete current bank. Review duplicate prompts and concept overlap before choosing fresh numbering or exact-before-image corrections. Never overwrite 251–500, renumber the whole proposal, manufacture receipts or weaken guards.

The application applies ten targeted display revisions to the existing rows in [central review](../final-us-review-2026-12/edits.json) when their expected fingerprints match. The first 250 database rows and question numbers are preserved. Release tests exercise rejected originals, rollback, receipt tampering, repeat runs, learner parsing and five disjoint mock draws per pool. Disjoint draws test capacity. Actual random sessions can overlap.

## Minnesota water supply

| Topic | New | New math | Projected |
| --- | ---: | ---: | ---: |
| Minnesota certification | 15 | 0 | 33 |
| Source and quality | 16 | 3 | 34 |
| Coagulation through filtration | 33 | 16 | 65 |
| Disinfection and CT | 31 | 16 | 59 |
| Corrosion, metals and softening | 24 | 10 | 47 |
| Distribution and storage | 29 | 13 | 56 |
| Pumps and hydraulics | 30 | 18 | 57 |
| Cross-connection control | 11 | 0 | 24 |
| Chemical feed and control | 24 | 13 | 45 |
| Monitoring and reporting | 14 | 0 | 31 |
| Laboratory | 12 | 3 | 25 |
| Safety | 11 | 0 | 24 |
| **Totals** | **250** | **92** | **500** |

Additions include 158 concepts and 92 calculations, giving the combined 350 and 150. All modules include easy, medium and hard additions. There are 51 easy, 130 medium, 69 hard, 36 recall and 214 application. Answer counts A–D are 67, 59, 61 and 63. No consecutive run of an answer index exceeds three in the proposed order.

### Sources and scope

- Reviewed the [MDH Drinking Water Operator Certification FAQ](https://www.health.state.mn.us/communities/environment/water/wateroperator/dwopfaqs.html) for agency scope, classes, application and written exam guidance. The FAQ describes a multiple-choice, closed-book exam with three hours, a formula sheet and 70 out of 100 points to pass. Points alone do not establish a question count.
- Reviewed the Minnesota Revisor's current [9400.0400](https://www.revisor.mn.gov/rules/9400.0400/) on classifications and system components, [9400.0700](https://www.revisor.mn.gov/rules/9400.0700/) on applicant qualifications, [9400.0800](https://www.revisor.mn.gov/rules/9400.0800/) on substitutions and [9400.1200](https://www.revisor.mn.gov/rules/9400.1200/) on approved training for renewal.
- Reviewed [9400.0900](https://www.revisor.mn.gov/rules/9400.0900/) on application timing and [9400.1000](https://www.revisor.mn.gov/rules/9400.1000/) on the class-specific exam, review and certification process. For timing questions the question names the applicable rule. MDH's summary describes the review window relative to exam date and a 90-day retest wait. The rule measures the review request from notification and specifies three months before retaking the same examination. Candidates should coordinate actual scheduling with MDH.
- Technical scenarios are original practice cases. Plant targets and assumed rates are example inputs. Topic references do not imply endorsement or source authorship.

The five revised calculations at 230, 231, 236, 241 and 245 distinguish a regulator setting, combined header drainage, branch-adjusted velocity, alum demand with an intermittent source and detention in operating parallel cells. The first three refine existing display corrections. The other two cover previously unedited original rows. Options, keys and units are unchanged.

## Multi-state water distribution

The proposed 250 additions bring the shared ABC distribution bank to 500 independent practice questions. The bank covers technical work across grades. Its New Hampshire route covers distribution practice for Grades I–IV and excludes the separate Grade I-A scope. Virginia learners can review distribution operations without implying a separate distribution license or a specific class exam match.

### Evidence and scope

- The app uses 100 scored practice questions in 180 minutes at a 70% study target on these routes. It does not apply the separate Class I four-area selector to this multi-grade bank.
- The [WPI 2025 criteria](https://gowpi.org/services/2025-need-to-know-criteria/) and the [Class I distribution table](https://gowpi.org/wp-content/uploads/2026/04/WaterDistribution-%E2%80%93-Class-1_mh-fin.pdf) support the program-specific questions. The Class I areas have 35, 30, 15 and 20 scored items. Six component calculations and three field or equipment calculations are included. Standardized forms allow up to ten additional unidentified pretest items. These facts apply to the specified standardized outlines. They do not establish the format or passing score of a local exam.
- Reviewed the state boundaries in `docs/us-launch/US-REFERENCE-BANK-REVIEW.md`, `docs/us-launch/ABC-OPERATIONS.md`, `docs/us-launch/us-format-review-2026-12.json`, `shared/usWaterPractice.ts` and the Class I table in `server/usMockBlueprint.ts`. State references include [New Hampshire Env-Dw 500](https://gc.nh.gov/rules/state_agencies/env-dw500.html) and [Virginia 18VAC160-30](https://law.lis.virginia.gov/admincodefull/title18/agency160/chapter30/). No new state-specific licensing facts or operating requirements were introduced.
- Each candidate addition has a rewritten prompt, choices, rationale, topic and difficulty review. The mapping excludes 302 ABC distribution source IDs reserved by the prior 250 and Class I candidates, but omits the completed extension cohort. It uses 149 ABC distribution slots and 101 Ohio distribution v2 slots. Reconciliation found 91 ABC donor IDs already assigned in the completed destination. The Ohio selections have equivalent operational modules, answer positions, calculation flags and general WPI or EPA references. The candidate questions contain no Ohio-specific legal requirements. Draft identifiers preserve donor provenance; donor reuse and rewritten content are separate checks. Preserve the completed extension rather than stacking either proposal into occupied slots.

| Module | Prior | New concepts | New calculations | Projected |
| --- | ---: | ---: | ---: | ---: |
| WPI/ABC overview | 18 | 14 | 0 | 32 |
| Components and hydraulics | 30 | 18 | 12 | 60 |
| Mains, pipe and installation | 32 | 16 | 20 | 68 |
| Valves and hydrants | 22 | 15 | 4 | 41 |
| Storage | 28 | 14 | 20 | 62 |
| Pumping and pressure | 34 | 15 | 28 | 77 |
| Distribution disinfection and water quality | 30 | 16 | 16 | 62 |
| Cross-connection control | 20 | 15 | 0 | 35 |
| Sampling, corrosion and regulations | 20 | 15 | 0 | 35 |
| Safety | 16 | 12 | 0 | 28 |
| **Total** | **250** | **150** | **100** | **500** |

The source must already reflect the distribution reference batch and final clarification. The 19 original display revisions now present directly in that corrected source are intentionally skipped by their fingerprints.

Question 11 tests how calculation tasks fit the outline without revealing question 5. Questions 207, 210, 229 and 235 now cover available pipe length, hydraulic gradient, controlling pressure path and equal pumping intervals. Their answer positions and question numbers stay fixed. The [display validator](../../scripts/reviewed-us-courses.test.mjs) recalculates the new numerical cases from the worked steps.

### Distribution checks

All 500 prompts were distinct after normalization and number masking. Close wording matches were examined for the actual skill tested. The new 250 include 43 easy, 139 medium and 68 hard exercises, with 50 recall and 200 application items. Every module contains both cognitive levels and each difficulty. New positions A–D occur 63, 63, 62 and 62 times with no run above three. Verified four distinct options and independently checked each new calculation against an exact expected value, its rounded key and its last step. Additional independent review covered arithmetic, competing answers, repeated tasks and wording cues.

The projected full bank has 350 conceptual items and 150 calculations. Checked all four revised legacy calculations and validated the projected original 250 against the app bank validator using updated formula metadata. The generic selector completed 800 seeded draws of 100 questions, withholding prior draws to demonstrate five disjoint sets with and without proportional targets. Repeated live sessions may overlap. All results are local projections pending release and active-bank verification.
