# U.S. wastewater courses for private review

The [35 editions](../../shared/wastewaterPaths.ts) cover the 13 treatment and 22 collection selections marked **Guide only** in the [December 18 catalogue](WASTEWATER-ROUTES.md). They span 24 states. The public catalogue retains its free guides. Signed-in administrators can follow **Review full course** from a guide or open the directory at `/admin/course-review/wastewater`. The branch has no new products, prices, sales or student entitlements.

## What an edition contains

A local chapter addresses the credential, its limits and a field decision. Ten technical chapters cover the stream. Each edition has 156 practice questions, 104 reserved questions and 86 flashcards. Matching games use the cards. Twelve interactive diagram tours in the technical chapters connect equipment and process decisions. Chapter references are available in Notes.

Each mock selects the four local questions and 96 of the 100 technical questions. Echelon sets a three-hour timer and a 70% practice benchmark. These settings do not describe a regulator’s exam. The local material has six practice items, four reserved items and six cards. A core chapter has 15 practice items, ten reserved items and eight cards.

Across both streams there are 20 shared technical chapters and 35 local chapters. The 835 distinct prompts include 501 for practice and 334 for mock exams. The four New England collection editions intentionally share five regional questions, each kept in the same pool. The editions of a given stream share 250 technical prompts. Disclose this overlap to learners and employers before offering multiple editions. Avoid charging a returning learner for the same core twice.

## Credential scope

| Subject of local chapter | Editions | Sales review |
| --- | ---: | --- |
| State program | 19 | Check grade, current outline, dates, wording and exclusions with the issuing authority. |
| Voluntary credential | 10 | Identify the certifier. Do not imply a state license or guaranteed employer acceptance. |
| Separate credential unconfirmed | 5 | Delaware, Hawaiʻi, Montana, Nebraska and Virginia collection cover operational skills. Keep state-exam claims off these paths. |
| Future state exam | 1 | Michigan collection distinguishes the voluntary credential from the pending EGLE rollout. Confirm dates with EGLE. |

All editions are independent preparation. None adds a standardized exam mapping. Arkansas and Florida collection and the New Jersey program need a fresh issuer check where sources were unavailable. The existing [New York 500-item draft](../../content/us-banks-v2/ny-wastewater-treatment/BUILD-NOTES.md) is separate from this curriculum. It was neither imported nor signed off here. Existing New Hampshire and Vermont collection products retain their own scope.

## Architecture and verification

- [Course declarations](../../shared/courseSuite.ts) and [server-only authoring sources](../../server/wastewaterCourses) are bound by the [publication gate](../../server/courseSuitePublication.ts). The operator route checks the administrator on each call. Changing content, IDs, answer position logic or the assessment profile requires a new course version on both sides. Recheck pending reviews and persisted attempts.
- [Private course operations](../../server/routers/wastewaterCourseRouter.ts) use the shared [signed assessment service](../../server/signedMock.ts). Active exam prompts exclude answers. The AI Tutor takes short-lived practice proofs or a submitted report with exact item membership. The draft uses review quota accounting. The service keeps active attempts on the issuing process. A lost process requires a restart of the attempt. Browser progress is per tab.
- [Course tests](../../server/wastewaterCourse.test.ts) exercise all 35 real banks, permissions, mock submissions, receipt boundaries and simulated tutor transport. [Arithmetic and reuse tests](../../server/wastewaterCalculations.test.ts) check the supplied numeric expressions and normalized stems, including the regional exception. The [browser test](../../client/src/pages/WastewaterCourse.browser.test.ts) checks chapter practice, visual exploration, the tutor button, study tools, mock recovery and submission using a synthetic reviewer.
- Follow the [safe test setup](../test-safety.md). Run both TypeScript projects, the development build and the signed-course, study-tool, catalogue and US access tests. Check that the client build contains no mock banks. Confirm the machine-readable release inventory before any live change.

## Before offering a pass

1. Have qualified reviewers check the two shared cores once and each local chapter separately, including the application of the formulas, references and current local rules. Resolve any disputed or held content. Verify proposed exam-specific alignment independently.
2. Decide whether an offer buys one stream across jurisdictions or a single edition. Set the USD terms and disclose shared coverage. Preserve previous purchases and the free guides.
3. Bind the approved course identity to learner access, tutor accounting, inventory and a product through the existing commercial controls. The draft is file-backed and the current commercial inventory counts database rows. Do not treat the review registry or a fabricated question count as paid availability.
4. Test account and entitlement isolation, checkout, fulfilment, return to the right study tools, expired access, mock recovery and AI Tutor accounting with test services. Review the [release gate](../production-release-gate.md) before any approved rollout. Keep US employer checkout separate.
5. Coordinate an approved revision and rollback with Manus. This review build needs no database writes, content imports or Stripe changes. To withdraw the preview, revert the course change as a unit while preserving the preceding free-guide changes.
