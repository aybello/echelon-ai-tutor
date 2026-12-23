# Operator journey release

## Release order

Integrate the regional discovery changes and then the operator trust changes before this branch. Check the integrated tree, [release identity](build-release-verification.md) and [production gates](production-release-gate.md). Merging alone leaves the new tables unapplied.

Use the [approved standalone migration process](../drizzle/README.md#explicit-approved-standalone-migration) with a verified backup. The three tags are individually proposed and additive. Check the target database, the exact table shapes, indexes and migration ledger. A general schema check can tolerate missing proposed tables.

| Tag | Tables | Functional check |
| --- | --- | --- |
| [0093_founder_reporting](../drizzle/0093_founder_reporting.sql) | acquisition_spend, exam_outcome_reviews | Confirm restricted reporting and independent review with a synthetic sitting. |
| [0094_recruitment_delivery](../drizzle/0094_recruitment_delivery.sql) | recruitment_invitation_delivery | Confirm hiring history, preview, credit count and expiry. Test sends only with a captured test transport. |
| [0095_mock_handoffs](../drizzle/0095_mock_handoffs.sql) | mock_handoffs | Confirm both mock drivers on separate browsers with the same test learner. |

For **0095**, drain workers that cannot enforce device ownership before enabling transfers. A new worker discovers the table when issuing an attempt. Keep a compatible worker, signing keys, course versions and the table available for active sessions. A rollback to an older version risks rejecting a valid exam or ignoring a device transfer. If rollback is necessary, stop new transfers and let active transferable sessions finish through their original deadlines and submission grace before retiring the compatible service. Do not drop tables to roll back a release.

## What to verify

Use synthetic fixtures on an isolated release candidate. Keep customer details, individual scores, invitation links and receipts out of public logs and screenshots.

1. **Admin**. Follow [founder reporting](founder-reporting.md). Keep CAD and USD separate. Enter Google and Meta spend by day in the matching currency. Check coverage before interpreting acquisition costs. A verified sitting requires an administrator to check official evidence. No ad accounts or licensing registries are imported.
2. **Study**. Complete a scored mock with a missed topic. Open revision and correct the item. Check first-attempt performance separately from repeats. A fresh check requires an unseen question at least 72 hours after the latest error. Eight recognized calculation families have guided English and French examples. Other prompts retain topic-level review. Database-backed courses use recorded history. Browser-based signed practice uses the current learner, course and browser.
3. **Quality**. Run the [question package test](../server/questionPackageIntegrity.test.ts), regional HTML, mobile keyboard, layout and script-budget checks. Use the release probes for the deployed storefronts and media. A structural scan cannot establish subject accuracy, licensing authority approval or playback quality.
4. **Teams and hiring**. As an owner, grant and revoke supervisor access, check assignment boundaries and export an aggregate training PDF. Compare coaching priorities to synthetic operators. For supported provincial tracks, enter qualifying experience to plan a review. Those months stay in the current view. Check the authority for eligibility. Hiring email requires an explicit manager confirmation for a valid assignment. Follow the [delivery notes](../server/recruitment/README.md). Do not resend automatically when delivery is uncertain.
5. **Jobs**. Check required, preferred and ambiguous statements against a posting in English and French. Pasted posting text and self-assessment answers stay in the browser. Follow the suggested certification and course links for a supported match. The employer and regulator determine eligibility.
6. **Study continuity**. On a newly issued eligible paid mock, choose **Save and switch device**, open the same course and grade elsewhere and choose **Resume a transferred exam**. Verify selections, position, original deadline and, where supported, flags. Retry a lost response in the same tab. Check a revoked pass, simultaneous claims and submission from the first device. Preview, legacy and unsupported attempts retain their previous behaviour. For offline study, save the 32-question bilingual workbook from the learner dashboard on HTTPS and reopen its saved page offline. Only public exercises and workbook assets are available offline. Paid mocks require a connection.

## Handling mock data

Transfer is explicit. The timer keeps running. The receiving browser needs working tab storage and the same verified learner and pass. The database holds a scoped identifier, short-lived attempt data and selected answers. Neither email nor access credentials belong in this table. On standard completion, draft removal and result creation share a transaction. Signed wastewater mocks keep a first-submission digest and acceptance time for an identical retry and discard the saved ticket and selections on submission.

Expiry is enforced when claiming. Physical cleanup is opportunistic. Activity sweeps up to 100 rows past the submission grace period per minute per worker. During idle periods expired rows can remain until subsequent activity. Monitor the expiry index and cleanup warnings. The offline workbook service worker intercepts only its own public assets.
