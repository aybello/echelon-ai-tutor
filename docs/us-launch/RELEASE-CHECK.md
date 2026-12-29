# US individual course release check

Run these checks against the integrated revision before making a launch decision. Include the full US journeys change (#464) followed by the exam review and its follow-up commits (#465). The first exam-review commit alone omits the inventory reconciliation, scheduled transition, employer plan selection and public FAQ corrections. Rebuild from the integrated revision. Results from a branch or a cancelled run cannot clear production.

The [state review](US-STATE-REVIEW.md) describes what each course can claim. Its H entries are the 35 state editions behind those two passes. Keep independent preparation, local credentials and exam equivalence distinct. The public US Teams offer returned no tiers on December 25. Check the approved offer separately from individual course readiness.

## January 1 transition

- At 02:47 UTC on December 25, the catalogue, metadata and inventory endpoints agreed on four practice shortages. Texas Class D water had 120 questions, Class I water treatment had 200, Class I distribution had 198 and Pennsylvania wastewater Part I had 122. All 200 selections listed at least one product. The [reviewed package](../../content/us-practice-250/README.md) adds 360 questions once across four banks. Collect fresh production evidence before any content decision.
- Those four banks served 47 state and subject selections in 25 states. If the same shortfalls persist at midnight Central, Missouri Drinking Water D adds a 48th selection. The total needed stays 360. Collection has no change. Confirm all 11 new options use 100 scored and 10 unscored items. Existing independent practice and saved attempts should stay intact.
- If the old Missouri page is still cached at deployment, refresh that page and check the origin and the edge. A pre-transition response from this revision uses `no-store`. Check an open tab across the transition and a resumed tab. The mock finder should keep its current choice and show the added grades.
- Verify `/us/formulas` on the deployed US host. It returned 404 during the December 25 check. The 50 state guides, courses, states directory, resources, Teams, jobs and blog returned 200.
- The [four unresolved programs](US-28-EXAM-SYSTEMS.md#evidence-still-needed) remain independent practice. Treat the timer, item count and target as practice settings unless the current grade-specific source verifies them.

See the [grade alignment register](GRADE-ALIGNMENT.md) for the latest practice forms, source limits, release order and checks for previous attempts.

## Record what each check establishes

For each changed exam, record its state, subject, grade, revision and check time. Keep a result and any unresolved gaps for each of the following. An offer count alone cannot establish course accuracy.

| Check | Evidence to retain |
| --- | --- |
| Exam requirements | Current agency guide, rule or candidate notice. Check format, counts, weighting, time and passing mark. Identify practice settings where the agency gives no fixed value. |
| Learning material | Scope of the reviewed questions and lessons. Check safety decisions against applicable guidance, recalculate numeric answers and check units, rounding, distractors and explanations. Record unreviewed items separately. |
| Scoring and resume | Test the closest scores below and above the pass boundary, the exact boundary where attainable and a saved attempt from the earlier version. Verify that a grade change cannot resume a different exam. |
| Deployed experience | Match build identity and private bank versions, then check the actual learner path and price. Record any unverified step and distinguish an advertised offer from a verified purchase and entitlement. |

For example, [Wisconsin](WI-STUDY-PATHS.md) checks 37 and 38 correct on a new 50-question wastewater mock and preserves the original threshold for old drafts. The [Florida release notes](../../content/florida-review-2026-12/README.md) distinguish package validation from verification of the 13 corrections after import.

## 1. Verify the build and access paths

Use a clean checkout, installed locked dependencies and a fresh production build from the same source. Follow [test safety](../test-safety.md), [build identity](../build-release-verification.md) and the [production gate](../production-release-gate.md). Use a credential-free testing environment. The commands below require Node, Python 3 and GNU grep. Run them from the repository root in Bash.

```sh
set -euo pipefail
umask 077
private_dir=$(mktemp -d)
safe_node=(env -i PATH="$PATH" HOME=/tmp NODE_ENV=test node --require ./scripts/test-safety.cjs)
us_check=("${safe_node[@]}" --import tsx scripts/us-launch/check.mjs)
"${safe_node[@]}" --import tsx --test scripts/us-launch/*.test.mjs scripts/audit-us-wastewater.test.mjs
"${us_check[@]}" --local
```

The [checker](../../scripts/us-launch/check.mjs) makes no network requests. It validates source routing, pricing currencies, release membership, account return links, reviewed mock settings, edition inventory and the private New York package under `dist`. The New York verifier checks the revision, arithmetic and public build for leaked prompts. The correction verifiers rehearse the proposed edits and their reversals in memory.

| Scope | Expected for this release |
| --- | --- |
| Catalogue | 50 states × 4 subjects, 155 distinct products, all priced in USD on the US site |
| Shared WPI | 14 of the 155 products share a Canadian course key. US Classes I–IV cost US$79, US$129, US$179 and US$229 respectively. |
| Purchase placements | 314 before [Missouri’s transition](MISSOURI-MOCKS.md), 325 from January 1, 2027 at 06:00 UTC |
| US mocks | 310 distinct mock links before the transition and 321 after it. Four subjects reuse an existing mock in the same state. The [179-route review](US-FORMAT-REVIEW.md) includes 54 optional extended forms. The [WPI review](WPI-NY-ALIGNMENT.md) adds 19, for 73 total. |
| Wastewater | 13 treatment and 22 collection editions in 24 states. US$79 per stream. Each pass uses its own distinct question count. |
| New York | 19 private banks with 1,000 placements each. Topics recur across grades. Keep the release revision unchanged until qualified review and owner approval. |

Run the following application tests with local browser fixtures. They cover simulated payments, question banks, scored and unscored items, timing, access and resume behaviour.

```sh
"${safe_node[@]}" ./node_modules/vitest/vitest.mjs run --maxWorkers=1 --minWorkers=1 \
  server/usIndividualPurchase.integration.test.ts server/usPaidSales.test.ts \
  server/usStudyReadiness.test.ts server/usWastewaterCommerce.test.ts \
  server/wastewaterLearner.test.ts server/nyGradePractice.test.ts server/nyGradeRouter.test.ts \
  server/usFormatReview.test.ts server/regionalWaterMock.test.ts server/wpiGradeAlignment.test.ts \
  server/californiaGradePool.test.ts server/ws3Pool.test.ts server/mississippiMockTiming.test.ts \
  server/delawareMockScoring.test.ts server/michiganWrittenRouter.test.ts server/municipalGradePool.test.ts \
  client/src/components/MockExamShell.usWastewater.browser.test.ts \
  client/src/pages/USCourses.coverage.test.ts shared/usExamRouting.test.ts \
  shared/operatorInventory.test.ts shared/courseSeoContent.test.ts server/siteRegion.test.ts \
  client/src/hooks/useUSExamSchedule.test.ts client/src/components/USTeamOrder.test.ts \
  client/src/pages/USAlignment.browser.test.ts

# Router initialization requires the synthetic CI placeholders allowed by the preload.
env -i PATH="$PATH" HOME=/tmp NODE_ENV=test JWT_SECRET=test-only-not-for-production \
  STRIPE_SECRET_KEY=sk_test_ci_placeholder STRIPE_WEBHOOK_SECRET=whsec_ci_placeholder \
  node --require ./scripts/test-safety.cjs ./node_modules/vitest/vitest.mjs run \
  --maxWorkers=1 --minWorkers=1 server/regionalWastewaterMocks.test.ts
```

## 2. Verify the private content in Manus

From the integrated checkout in the authorized Echelon AI Tutor production environment, independently confirm the deployed project and database. In a separate shell with the application's protected production settings, run the [private reader](../../scripts/us-launch/private-audit.mjs). Do not supply secrets on the command line or override the target flags.

```sh
node --import tsx scripts/us-launch/private-audit.mjs --active
```

The reader uses the application's target and TLS settings, checks the selected schema and opens one consistent read-only snapshot. It reads only content and course metadata. It includes the [17-bank audit](WPI-WASTEWATER-CHECKS.md#read-only-release-check-for-nine-states), its nine earlier corrections and 33 regional draws, plus the 79 reviewed questions and two study note records below. It rolls back before passing the two small result sets through an in-memory pipe to a separate credential-free comparison process. It never saves private exports. Only aggregate results, course keys, state codes and expected revision labels appear in the report.

- `fieldsAndBanksMatch` covers the selected records and bank checks. Inspect any `heldBanks` entries and counts of legacy unreviewed content separately. Matching content does not change its review status.
- `selectors` checks which New York and wastewater revisions the current environment selects. A disabled or different revision puts that release on hold. Identify any existing learners who would be affected before considering a change. Never enable a flag merely to make the check pass.
- A target mismatch, incomplete read, failed rollback or unavailable comparison exits with code 2 and no positive conclusion. Resolve the cause and retry. Retain only the aggregate report, the deployment identity, UTC time and independent review decisions.

### Repair a mismatch

Use the [reviewed question changes](REVIEWED-CORRECTIONS.md) to select the exact baseline by family. The earlier NY and shared ABC proposals lack the new clarifications. Use the [Class IV procedure](CLASS4-ROLLOUT.md) after resolving the WPI questions. It tests both banks together and includes a reversible metadata change. Preserve the existing exam if either bank lacks coverage. Check the [NY practice revision](NY-OPERATOR-PREP.md) separately. An earlier selector cannot enable the revised package.

### Offline fallback

If private comparison needs to run separately, use the credential-free shell from step 1. Generate the two SELECT statements from the pinned reviews.

```sh
"${us_check[@]}" --sql > "$private_dir/read-only.sql"
```

An authorized operator must verify the Echelon AI Tutor live database and use a read-only connection. Save the two results as JSON arrays named `questions.json` (79 rows) and `notes.json` (two records) in that private directory outside the checkout. Keep them off GitHub, chat and email. Run the offline comparison separately from the database session.

```sh
"${us_check[@]}" --content "$private_dir"
```

A match covers 32 [New York questions and 11 note edits](NY-WATER-BANK-REVIEW.md), 46 [shared ABC questions](US-REFERENCE-BANK-REVIEW.md) and [New Mexico question 18](NM-WS3.md). Pending edits need separate approval and the documented guarded update procedure. Resolve mixed, stale, withheld, duplicate or missing records before proceeding. Repeat the comparison after any approved update. The offline fallback also requires a separate [17-bank read-only audit](WPI-WASTEWATER-CHECKS.md#read-only-release-check-for-nine-states) and verification of the deployed release selectors.

### Record the review decision

Ask the qualified reviewer to assess [both technical cores](TECHNICAL-REVIEW.md), the [13 treatment](LOCAL-TREATMENT-REVIEW.md) and [22 collection](LOCAL-COLLECTION-REVIEW.md) chapters, [New York grade material](NY-OPERATOR-PREP.md), and affected correction plans. Record the reviewer's role, date, exact content revision, verified sources, approved scope, exceptions and outstanding holds privately. The owner records a separate release decision. Preserve the distinction between the 19 prepared grade paths and the 12 timed wastewater forms. Grade-specific New York drinking water mock weights still require confirmation.

## 3. Test transactions and learner access

Confirm that CI actually ran `server/usWastewaterPass.integration.test.ts` on its disposable MySQL target. Its default skip is insufficient evidence. Separately exercise the following in a confirmed isolated Stripe test environment with disposable accounts, captured mail and the test webhook.

- Check a dedicated course, a shared WPI course, both guided ABC subjects and each wastewater pass on the US site. Compare the displayed USD price with the Stripe line item, tax, receipt and course access. Confirm the selected state on cancellation and return.
- Compare the same shared course on both sites using separate test buyers. For example, Arizona Class II wastewater collection costs US$129 on the US site and the same course costs CA$199 in Nova Scotia on the Canadian site. Replay an earlier CAD order and verify the original amount, currency and access.
- Repeat the payment callback. Verify one entitlement, a single confirmation, sign-in and receipt access. For reimbursement receipts, include both languages and verify another account cannot retrieve the document.
- Check authorized and wrong-stream access, practice, a scored mock, recovery, tutor review, expiry, refund and dispute. Visit all 35 editions through their two passes. Check the four guided routes in Maryland, New Hampshire and Virginia.
- Review the live webhook destinations for ownership and event deduplication. Confirm applicable US tax obligations separately. Keep any changes to settings, registrations, owner approvals and deployments outside the checker.

### Reconcile real payments without creating another order

1. An authorized operator opens a private, one-off job in the existing Echelon AI Tutor production project. Use the reviewed checkout at its repository root, the locked dependencies including `tsx`, and the production application’s existing secret bindings. Confirm the project, Stripe account, selected database and deployment UTC against the release record in the provider consoles. Keep tracing and environment dumps off. Never paste keys, URLs or certificates into a shell command, prompt, ticket or log.
2. The job must inherit production scope and the existing live Stripe key with Events, PaymentIntent and expanded charge read access. Use a restricted live key if already configured with those permissions. A sandbox shell, test key or unverified target is a blocker. Do not copy secrets, switch a development shell to production, override cutover variables or relax TLS. Use the authorized production job or leave the check blocked.
3. The [reader](../../scripts/us-launch/payments.mjs) uses the [application database selector](../../server/_core/databaseTls.ts), including the cutover flag, designated schema and CA where applicable. It requires certificate and hostname verification. It finishes Stripe reads first, verifies `DATABASE()` within one read-only, repeatable-read snapshot and rolls back even on failure. It needs no mail or webhook credentials. It cannot send mail, replay a webhook, create a payment or grant access.
4. Run the command below. The example time is for the December 22 production release only. For a later release replace the timestamp with its independently verified deployment UTC. Record only the exit code, aggregate JSON and release identity.

```sh
node --import tsx scripts/us-launch/payments.mjs --active --deployed-utc 2026-12-22T17:29:35Z
```

Supply the verified deployment time in whole seconds in UTC, with a trailing `Z`. Without `--deployed-utc` it reports the payment history and holds the deployment check. The [reader](../../scripts/us-launch/payments.mjs) considers the last 29 days of Checkout completions and delayed successes. It reports only aggregate counts. It caps the read at 2,000 events and stops if data is incomplete or inconsistent.

- `outstandingEvents` counts events where Stripe reports at least one unacknowledged destination. Compare individual attempts in [Stripe Workbench](https://dashboard.stripe.com/workbench/webhooks) with private logs on the expected deployment. For signed checkout requests, the application logs the first 16 hex characters of the SHA-256 digest of the Stripe event ID, the final HTTP status and elapsed time, or an interrupted response. A local finish cannot prove Stripe received the response. For each affected event inspect both destinations separately, recording the UTC date, project, last attempt state and final HTTP response if available. Mark unavailable evidence unresolved. A paid session or pending count cannot identify a failed destination. Keep the investigation read-only.
- `verifiedIndividual` checks the account email match, order identity, product, total, active status and exact twelve-month expiry. `missingSendEvidence` concerns recorded receipt or manager onboarding state. A send record cannot establish inbox delivery. A mismatched or missing order requires private review. Never recreate access from the count alone.
- `flexPaidInventory` counts licences on paid orders with matching currency, totals, tax, manager, organization, quantities, terms and canonical course. `verifiedFlex` counts those orders whose licences are all active or still available for onboarding. `flexPendingOnboarding` includes unused, invited and assigned passes. These do not grant study access. `flexActiveLicences` counts eligible passes, which can include multiple passes per operator. Only `flexFullyActivatedOrders` counts orders where every licence is active. `flexLicences` breaks out each stage, including blocked records.
- For active Flex access, the start must have arrived, expiry must be in the future and both revocation and suspension must be absent. A linked operator ID is authoritative. An old invitation address cannot override it. An unlinked pass requires its operator’s verified email. The audit checks the stored identity and eligibility window without establishing that a sign-in occurred.
- `verifiedUsSinceDeploy` requires a US-site checkout created on or after the supplied deployment time with `individual_pricing=us-usd-v1`, a successful USD charge, individual pass and matching receipt record. Any new US order with a different pricing policy or currency increments `usPricingMismatchesSinceDeploy` and keeps the release on hold. Earlier CAD sessions can settle later and still count toward historical reconciliation. A historic or Canadian checkout cannot satisfy this requirement. With no qualifying order, keep this evidence open. Do not create a charge to clear it. Verify learner sign-in separately.
- Exit 0 is a completed pass for this window. Exit 1 with aggregate JSON is a completed hold, including refunds, disputes, other paid products outside this scope or missing evidence. Exit 2 is blocked. A failed page, ambiguous event, target mismatch, failed rollback or absent report leaves reconciliation incomplete. Do not interpret a blocked run as a zero count or clearance. The payment check does not certify every product, private content release, destination ownership or tax treatment.

## 4. Compare the authorized deployment

Collect 33 fresh responses from the authorized integrated release in one private directory. The U.S. host supplies health, commercial inventory, two wastewater passes and 14 filtered WPI quizzes. The Canadian host supplies health and the same 14 WPI quizzes with the default pool. Omit `usPractice` entirely on the Canadian requests. Both hosts must report the same approved release kind and identifier. Recollect the set if any request fails or a file or health timestamp falls outside the 15-minute window. The checker allows one minute of forward clock skew.

The shared checks require the U.S. practice filter and inventory work in `1d886ee26` or equivalent. A server that ignores `usPractice` can return a full commercial count even when the U.S. practice pool is short. Confirm this dependency on the integrated revision before interpreting a difference. Use course keys such as `wpi-class4-water-coll` for collection. The database uses a different name.

A matching count cannot prove that every row can be displayed. On staging, compare the U.S. totals and chapter choices with the rows that fresh practice can parse. Check a malformed or incomplete fixture, a fixed free preview and a paid draw. Preserve the Canadian pool. Verify the installed content separately.

```sh
set -e
curl --fail --silent --show-error --max-time 30 -H 'Cache-Control: no-cache' \
  https://echelonpass.com/api/health -o "$private_dir/health.json"
curl --fail --silent --show-error --max-time 30 -H 'Cache-Control: no-cache' \
  https://echelonpass.com/api/trpc/stripe.getCommercialAvailability -o "$private_dir/inventory.json"
for key in us-ww-treatment us-ww-collection; do
  curl --fail --silent --show-error --max-time 30 -H 'Cache-Control: no-cache' \
    --get --data-urlencode "input={\"json\":{\"courseKey\":\"$key\"}}" \
    https://echelonpass.com/api/trpc/quiz.getCourseInventory -o "$private_dir/$key.json"
done
curl --fail --silent --show-error --max-time 30 -H 'Cache-Control: no-cache' \
  https://echeloninstitute.ca/api/health -o "$private_dir/ca-health.json"
for key in wpi-class{1..4}-{wastewater,water-coll} wpi-class{2..4}-{water,water-dist}; do
  curl --fail --silent --show-error --max-time 30 -H 'Cache-Control: no-cache' \
    --get --data-urlencode "input={\"json\":{\"courseKey\":\"$key\",\"usPractice\":true}}" \
    https://echelonpass.com/api/trpc/quiz.getCourseInventory -o "$private_dir/$key.json"
  curl --fail --silent --show-error --max-time 30 -H 'Cache-Control: no-cache' \
    --get --data-urlencode "input={\"json\":{\"courseKey\":\"$key\"}}" \
    https://echeloninstitute.ca/api/trpc/quiz.getCourseInventory -o "$private_dir/ca-$key.json"
done
"${us_check[@]}" --deployed "$private_dir"
```

Require `inventory.unexpectedOffers` to be zero. The public list may include Canadian courses that meet the existing checkout requirements. A retired course, a withheld bundle, a non-commercial product or an unknown offer requires reconciliation even if all 155 U.S. products match. Inspect the private capture against the integrated catalogue. Preserve prior buyers’ access.

The [reviewed wastewater pools](WASTEWATER-COURSES.md) contain 572 distinct treatment questions and 617 collection questions. Check these totals independently, even when the source catalogue, commercial inventory and learner counts all agree. Verify the 500-question target separately in each of the 35 editions.

Review `inventory`, all 16 checks in `quizInventory` and all 14 checks in `canadianQuizInventory`. Require both source and time matches. The December 29 shared reference contains 12,673 U.S. practice positions across 14 courses, including 2,218 calculations. The full Canadian banks contain 14,107 positions, including 2,223 calculations. Inspect `belowPracticeTarget` separately from `mismatches`. For example, Class IV collection has 701 U.S. practice positions in a full bank of 1,000. A count of 499 falls short. A U.S. response of 1,000 could indicate a missing filter. A Canadian response of 701 could indicate that the filter was applied in both countries. These are reviewed reference counts, independent of the installed version. The default mock count does not establish a state-specific format.

A quiz total, calculation count, conceptual count or default mock length that differs from the reviewed course holds the release. Missing, stale, malformed or wrong-course files block verification. Investigate the learner endpoint before considering any content import.

For a source digest, compare with the independently exported approved source. For a Git identity, run against a clean Git checkout at that commit. The inventory must contain every offer within each selection. Investigate short mock pools and changes from the pinned counts, including benign additions. Reconcile those against reviewed source before changing expected counts. Verify authenticated learner access with an authorized test account after deployment without making a purchase.

The local catalogue checks the 250-question minimum and 500-question targets for [Class I water treatment and distribution](../../content/us-class1-500/README.md), [Texas Class D and Pennsylvania wastewater Part I](../../content/us-texas-pa-500/README.md), [Illinois and Kansas water supply](../../content/us-il-ks-500/README.md) and [Minnesota water supply and multi-state distribution](../../content/us-mn-abc-dist-500/README.md). Targets are count commitments, not installed-release provenance. The deployed report separates an undersized mock pool (`insufficient`) from a listed bank below its practice target (`belowPracticeTarget`). Either holds the release. `practiceShortfall` counts each listed product once and excludes absent products, reported separately in `missing`. The [four-bank plan](../../content/us-practice-250/README.md) and its subsequent expansions apply only to their documented baselines; historical December 25 shortages do not authorize another import.

### December 26 completed-bank reconciliation

Illinois, Kansas, Minnesota and ABC distribution already contain 500 questions under the completed extension releases below. Ship no question inserts for these four banks. Preserve all rows, numbering, metadata and receipt histories. The new IL/KS and MN/ABC insertion packages are superseded for the current live target; retain their authored selections and offline tools as candidate content.

| Bank | Installed release key (saved execution evidence) | Installed package SHA-256 |
| --- | --- | --- |
| `il-water-supply` | `us-practice-il-20261224` | `7e577ebf9ef9c2e8cf082d4964454b78cbe903a358129284193eb05b69d8996a` |
| `ks-water-supply` | `us-practice-ks-20261224` | `d43686a209a8dda82f13d65a404efa036106448f833a3bd7b38e7db682aed26c` |
| `mn-water-supply` | `us-practice-mn-20261224` | `dca7110e96c4af44ab42807bfe5c9200ebccbd533046cdf084e6f218149cfc6e` |
| `abc-water-distribution` | `us-practice-us-water-remainder-20261226` | `b1092e81de57e50bedd2c6c8d63c1d67298c85fb51cc3659af49e26a4e629f2f` |

ABC's full US bundle digest `6e4029e739f54fc5f62e9ae1fbade6dc8d38bb069124629177cbf70daee10c2a` is not the installed receipt identity. The completed release deliberately narrowed that bundle to the two water banks. Candidate-only hashes are IL/KS `785f6679008c282e58bf4e3f6987239d2a5ac7a05df6f2680a9a8c871b7e4300` and MN/ABC `6491d2289eb60b7404d52d38dc17331481a8cea58fd1b057d6414cffe0177cc9`; neither candidate was installed. Do not run either candidate's database preflight, publish or verify modes against these banks.

The reconciliation review references saved `us500-live-import-20261226` evidence: `extension-frozen-manifest.json`, `extension-plan.mjs`, `remaining-{il,ks,mn,us}-publish-result.json`, corresponding repeat-verification results, `inventory-final.json`, `public-final.json` and `preservation-final.json`. The saved inventory and public checks recorded 500 questions per bank, content version 3, blueprint version 1 and 100-question mocks. This is saved execution evidence, not a fresh production inspection. Any separately authorized read-only reconciliation must validate completed release payloads and receipts, not infer candidate installation from matching counts.

Keep exact-version fresh-read corrections, verified-owner recovery and the targeted receipt-test isolation repair independent of insertion. Preserve issued mock snapshots and scoring. Validate current 500-row reconstructions and retain learner, browser, disposable-MySQL and protected-feature release gates. Do not weaken planner guards, relabel receipts or delete rows. Illinois has 21 candidate prompts already present in the completed bank; renumbering the whole proposal to 501–750 is not an approved shortcut. Future content needs separate overlap review against all current rows and fresh release authorization.

Exit 0 means the requested scope passed. Exit 1 means review the reported mismatch. Exit 2 means a required input or check failed. A result never releases content, authorizes a payment or grants professional approval. Record the source identity, UTC time, aggregate results, test evidence, separate sign-offs and any remaining holds. Do not include private exports or customer details.
