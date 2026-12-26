# US wastewater study passes

The [35 editions](../../shared/wastewaterPaths.ts) span 24 states. They cover the selections marked **Guide only** in the [December 18 catalogue](WASTEWATER-ROUTES.md). Free study guides remain available without payment. The two [individual products](../../shared/products.ts) are separate from the existing state banks, WPI preparation and employer plans.

| Pass | Editions | Distinct practice questions | Distinct reserved questions | One payment for 12 months |
| --- | ---: | ---: | ---: | ---: |
| Treatment · `us-ww-treatment` | 13 | 572 | 152 | US$79 plus applicable tax |
| Collection · `us-ww-collection` | 22 | 617 | 182 | US$79 plus applicable tax |

Each pass covers all listed states within its stream. A learner who changes states keeps the same expiration date and pays nothing extra. Selecting a grade in a free guide does not buy a grade-specific bank. The launch price uses the [US entry tier](../../shared/usStatePricing.ts). Each edition combines the same technical core with one local chapter. The single price reflects how much of the curriculum the editions share.

## Start with New York

See the [New York grade review](NY-OPERATOR-PREP.md) for the 12 wastewater grade profiles, topic filters and separate signed mock attempts. Each grade has a free study plan and 12 original practice questions.

- The treatment page at `/us/courses?state=NY&stream=wastewater-treatment` opens the grade guide, including activated sludge suffixes. Study the grade approval and plant classification examples in `/us/wastewater/treatment?state=NY`.
- The collection page at `/us/courses?state=NY&stream=wastewater-collection` explains the four voluntary NYWEA grades. Study the published exam weights and station calculations in `/us/wastewater/collection?state=NY`.
- The separate [500-question New York draft](../../content/us-banks-v2/ny-wastewater-treatment/BUILD-NOTES.md) remains outside these passes. These changes neither import it nor approve it.
- Open the learner URL without a state to choose another edition. The state controls study context only. Receipts deep-link to practice, the mock, flashcards and notes. Admins retain the private directory at `/admin/course-review/wastewater`.

## Curriculum and limitations

The [state wastewater inventory](STATE-WASTEWATER-ALIGNMENT.md) documents 26 additional grade choices within seven editions. Tennessee treatment and Wyoming treatment and collection use the maximum ten trials permitted by the linked outlines. Connecticut, Maine, Massachusetts and Rhode Island collection use voluntary NEWEA Grades I–IV. All use technical material from the existing reserves. Each grade has its own signed attempt, separate from general practice.

Version 5 appends 25 questions to each of ten technical chapters in both streams. Each edition offers 494 shared questions and six local questions. The [treatment supplement](../../server/wastewaterCourses/treatmentPractice500.ts) includes 47 calculations and the [collection supplement](../../server/wastewaterCourses/collectionPractice500.ts) includes 24. The [compatibility tests](../../server/wastewaterCourse.test.ts) compare all earlier practice rows and the complete general mock pools with their previous versions. Pass totals above count distinct prompts across all included editions. Only the full practice bank is counted. Reserved mocks, grade-specific filters and guide exercises are separate. See the [Massachusetts and Maryland treatment forms](TREATMENT-GRADE-MOCKS.md) and [South Dakota wastewater forms](SOUTH-DAKOTA-WASTEWATER.md) for additional grade choices and separate exam reserves. In South Dakota the full practice form has 110 questions, and the separate pond form has 50.

Each edition has one local chapter, ten technical chapters, 500 practice questions, 104 reserved questions, 86 cards, matching games, illustrated notes and AI Tutor. The general mock draws four local questions and 96 technical questions. [New York grade mocks](NY-BANK-COVERAGE.md#timed-mock-format) score 100 technical questions according to the selected outline. Treatment Grades 1A–3A and collection Grades 1–4 also include ten unscored questions. Echelon allows 180 minutes and sets a 70% practice target. Check the issuer’s own timing, format and scoring.

The [technical review](TECHNICAL-REVIEW.md) covers the original 150 practice and 100 reserved items in each core. Each edition adds six local practice and four local mock items. Four New England collection chapters share five regional questions in the same pools. The two passes have 334 distinct reserved questions before the New York supplement. The [New York supplement](NY-BANK-COVERAGE.md) adds 174 reserved questions, bringing the protected reserve to 508. The catalogue reports only distinct practice prompts per pass. Avoid multiplying per-edition counts by the number of states.

See the [treatment review](LOCAL-TREATMENT-REVIEW.md) and [collection review](LOCAL-COLLECTION-REVIEW.md) for the state-by-state evidence and limits. The software and editorial checks do not establish professional signoff, an official exam match, training credit or eligibility. The 35 chapters include 19 state programs and ten voluntary credentials. Delaware, Hawaii, Montana, Nebraska and Virginia collection are operations practice only. Michigan separates the voluntary route from the pending state exam. Keep those distinctions on the sales surface. In the December 20 follow-up, Arkansas, Florida and Indiana collection exercises moved to documented operating decisions. Current association classes, availability and prerequisites remain unconfirmed. The New Jersey treatment and collection reviews use published copies of N.J.A.C. 7:10A and Rutgers training descriptions. Confirm current requirements directly with NJDEP before relying on them for an application.

## New York campaign checks

Start at `/us/courses?state=NY&stream=wastewater-treatment&usProduct=us-ww-treatment#course-prices` or the equivalent collection link. Insert the three query fields before the fragment.

| Channel | utm_source | utm_medium | utm_campaign |
| --- | --- | --- | --- |
| Google Search | google | cpc | ny_ww_treatment or ny_ww_collection |
| Meta | meta | paid_social | ny_ww_treatment or ny_ww_collection |

Check the test checkout session metadata. The selected New York stream must match the campaign. Other states, ambiguous tags, unknown combinations and tracking opt-outs keep the generic catalogue source. The page forwards only these fixed values on a direct checkout. It does not persist campaign data across visits, add advertising pixels or report purchases to ad platforms. Confirm the live offer, tracking policy and spending limit before starting any paid campaign.

## Release and rollback for Manus

1. Review the local chapters and both cores with a qualified reviewer. Confirm the scope, sources, safety examples and price. Resolve disputed guidance before accepting orders. Follow the [production release gate](../production-release-gate.md) and record the deployed revision.
2. Keep the existing version 3 commercial gate, signed attempts and local progress. The [bank revision](../../server/wastewaterCourses/banks.ts) uses version 5 for new practice material only. Deploy matching clients and servers together and verify resume on an earlier attempt. Merge and deploy the reviewed branch via the existing Manus process. By default only the guides are offered. No database migration, import, new Stripe price ID or manual access grant is required. The existing individual checkout creates the USD line item, calculates tax and relies on a verified paid webhook.
3. On a staging instance with test services, set the server variable `US_WASTEWATER_RELEASE=ww-2026-12-v3` and restart. The [commercial check](../../server/commercialAvailability.ts) accepts the exact reviewed version only. The [server inventory](../../server/wastewaterCourses/inventory.ts) validates the actual source bindings and counts unique practice prompts. SQL rows cannot release this content. Confirm the two keys and counts above in `stripe.getCommercialAvailability`.
4. Check both New York links with and without an account. Test cancellation, completed checkout, email sign-in, return to the correct state, the four receipt links, another included state, wrong-stream denial, tutor quota and a timed submission. Check a free guide, an existing US pass and a Canadian pass. Confirm production readiness separately from local tests. Enable the same revision in production only after approval.
5. To pause new sales, unset the variable on every instance and restart. Confirm both keys disappear and new checkout is denied. Honor existing paid sessions, receipts and active purchases. Keep the course routes and entitlement code in place. Any change to assessment sources, IDs, answer placement or the profile requires a new version in both [declarations](../../shared/wastewaterPaths.ts) and [banks](../../server/wastewaterCourses/banks.ts), fresh review and a matching release setting.

## Verification and recovery

- [Browser coverage](../../client/src/pages/WastewaterOffer.browser.test.ts) and [catalogue checks](../../client/src/pages/USCourses.coverage.test.ts) exercise both checkout cards, the 35 guide pairings, paused sales and ambiguous links. [Mobile study checks](../../client/src/pages/WastewaterCourse.browser.test.ts) cover the signed workspace. [Learner tests](../../server/wastewaterLearner.test.ts) cover access, refunds, expiry and tutor usage.
- The [isolated payment suite](../../server/usWastewaterPass.integration.test.ts) runs in the audit database job. It uses disposable MySQL, test Stripe signatures and simulated delivery. Follow [test safety](../test-safety.md). Keep credentials, real payment sessions and learner data out of tests.
- Practice, games and card progress are browser-local, scoped to the verified learner, edition and version. Signing out clears local progress. Mock recovery and review need the original browser tab. Signed drafts can move between workers with the same key and version. Duplicate submission locks are local to the accepting process. Another process can accept a different submission before the practice deadline. Results are for independent practice only and never certify an operator.
