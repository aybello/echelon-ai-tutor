# US individual course release check

Use this after integrating both the catalogue (#424, #426, #428) and exam (#425, #427, #429) changes. The course branch alone lacks the reviewed mock settings and New Mexico plan. Only the review against the course branch can defer the combined CI step while waiting on those mock settings. It is mandatory when targeting main. A skipped check on a partial branch cannot clear the release. On December 21, 2026 at 08:32 UTC, the public US host matched the source through PR #423. All 200 state and subject selections had a listed offer, including the two wastewater products absent from the [December 20 inventory](US-CATALOGUE-AUDIT.md). Both feeds and course availability can change. Run these checks against the actual integrated revision before making a launch decision.

The [state review](US-STATE-REVIEW.md) describes what each course can claim. Its H entries are the 35 state editions behind those two passes. Keep independent preparation, local credentials and exam equivalence distinct. US Teams remains inquiry-only.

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
| Catalogue | 50 states × 4 subjects, 133 distinct products, all priced in USD on the US site |
| Shared WPI | 14 of the 133 products share a Canadian course key. US Classes I–IV cost US$79, US$129, US$179 and US$229 respectively. |
| Purchase placements | 292 before [Missouri’s transition](MISSOURI-MOCKS.md), 303 from January 1, 2027 at 06:00 UTC |
| US mocks | 288 distinct mock links before the transition. Four subjects reuse an existing mock in the same state. The [179-route review](US-FORMAT-REVIEW.md) includes 54 optional extended forms. |
| Wastewater | 13 treatment and 22 collection editions in 24 states. US$79 per stream. Each pass uses its own distinct question count. |
| New York | 19 private banks with 1,000 placements each. Topics recur across grades. Keep the release revision unchanged until qualified review and owner approval. |

Run the following application tests with local browser fixtures. They cover simulated payments, question banks, scored and unscored items, timing, access and resume behaviour.

```sh
"${safe_node[@]}" ./node_modules/vitest/vitest.mjs run --maxWorkers=1 --minWorkers=1 \
  server/usIndividualPurchase.integration.test.ts server/usPaidSales.test.ts \
  server/usStudyReadiness.test.ts server/usWastewaterCommerce.test.ts \
  server/wastewaterLearner.test.ts server/nyGradePractice.test.ts server/nyGradeRouter.test.ts \
  server/usFormatReview.test.ts server/regionalWaterMock.test.ts \
  server/californiaGradePool.test.ts server/ws3Pool.test.ts server/mississippiMockTiming.test.ts \
  server/delawareMockScoring.test.ts server/michiganWrittenRouter.test.ts server/municipalGradePool.test.ts \
  client/src/components/MockExamShell.usWastewater.browser.test.ts \
  client/src/pages/USCourses.coverage.test.ts shared/usExamRouting.test.ts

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

Inside the protected Echelon deployment, confirm the Stripe account, live environment, active database and UTC time when the build became available. Use an existing live key limited to the required reads when available. The command reads Stripe events and current PaymentIntents with expanded charges. It queries the app database in a single read-only transaction and rolls back. It cannot send mail, replay a webhook, change payment settings, charge a card or grant access.

```sh
node --import tsx scripts/us-launch/payments.mjs --active --deployed-utc "$DEPLOYED_UTC"
```

Supply the verified deployment time in whole seconds in UTC, with a trailing `Z`. Without `--deployed-utc` it reports the payment history and holds the deployment check. The [reader](../../scripts/us-launch/payments.mjs) considers the last 29 days of Checkout completions and delayed successes. It reports only aggregate counts. It caps the read at 2,000 events and stops if data is incomplete or inconsistent.

- `outstandingEvents` counts events where Stripe reports at least one unacknowledged destination. Compare individual attempts in [Stripe Workbench](https://dashboard.stripe.com/workbench/webhooks) with private logs on the expected deployment. For signed checkout requests, the application logs the first 16 hex characters of the SHA-256 digest of the Stripe event ID, the final HTTP status and elapsed time, or an interrupted response. A local finish cannot prove Stripe received the response. Confirm which destination failed and who owns it before changing any configuration.
- `verifiedIndividual` checks the account email match, order identity, product, total, active status and exact twelve-month expiry. `verifiedFlex` checks order identity, currency, amount, tax, manager access, quantities, terms and usable licences by course. `missingSendEvidence` concerns recorded receipt or onboarding state. A send record cannot establish inbox delivery. A mismatched or missing order requires private review. Never recreate access from the count alone.
- `verifiedUsSinceDeploy` requires a US-site checkout created on or after the supplied deployment time with `individual_pricing=us-usd-v1`, a successful USD charge, individual pass and matching receipt record. Any new US order with a different pricing policy or currency increments `usPricingMismatchesSinceDeploy` and keeps the release on hold. Earlier CAD sessions can settle later and still count toward historical reconciliation. A historic or Canadian checkout cannot satisfy this requirement. With no qualifying order, keep this evidence open. Do not create a charge to clear it. Verify learner sign-in separately.
- Exit 1 indicates a hold, including refunds, disputes, other paid products outside this scope or missing evidence. Exit 2 indicates a failed check. A zero exit covers only the specified window and evidence. The payment check does not certify every product, private content release, destination ownership or tax treatment.

## 4. Compare the authorized deployment

Collect fresh responses from the US host in the same shell. The files and the health timestamp must be recent. The checker allows 15 minutes for the capture and one minute of forward clock skew. Fetch again if either response is old.

```sh
curl --fail --silent --show-error --max-time 30 -H 'Cache-Control: no-cache' \
  https://echelonpass.com/api/health -o "$private_dir/health.json"
curl --fail --silent --show-error --max-time 30 -H 'Cache-Control: no-cache' \
  https://echelonpass.com/api/trpc/stripe.getCommercialAvailability -o "$private_dir/inventory.json"
"${us_check[@]}" --deployed "$private_dir"
```

For a source digest, compare with the independently exported approved source. For a Git identity, run against a clean Git checkout at that commit. The inventory must contain every offer within each selection. Investigate short mock pools and changes from the pinned counts, including benign additions. Reconcile those against reviewed source before changing expected counts. Verify authenticated learner access with an authorized test account after deployment without making a purchase.

Exit 0 means the requested scope passed. Exit 1 means review the reported mismatch. Exit 2 means a required input or check failed. A result never releases content, authorizes a payment or grants professional approval. Record the source identity, UTC time, aggregate results, test evidence, separate sign-offs and any remaining holds. Do not include private exports or customer details.
