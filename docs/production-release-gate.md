# Echelon production release gate

Merged, deployed, and production-proven are different states. A release is not complete until the applicable checks below have evidence attached.

## Automated gate

- TypeScript check passes.
- Deterministic unit and acceptance tests pass.
- Client and server production bundles build.
- Required production secrets are present: `JWT_SECRET`, `DATABASE_URL`, `CRON_SECRET`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `SMTP_HOST`, `SMTP_USER`, and `SMTP_PASS`.
- No unsupported testimonials, unqualified coverage claims, or conflicting prices are introduced.

## Interruption and recovery

Record the [physical iOS and Android checks](project/RECOVERY.md#physical-devices-before-merge) on the staging candidate before merging changes to these journeys.

Follow the [delivery checklist](project/DELIVERY.md#interruption-and-recovery). Require passing recovery evidence for changed stateful workflows. A successful HTTP response does not prove that a retry saved exactly one record.

### Study save rollout

Before enabling clients that send operation IDs for Command, tutor or games, verify the [0096 manifest entry](../drizzle/forward-migrations.json) with `pnpm db:verify-migrations`. Obtain the normal database approval and backup, then rehearse the standalone migration `0096_study_save_receipts` in staging. It adds a receipt table and does not backfill learner data. Ordinary forward application can leave this proposal pending. Verify the migration ledger and run `pnpm db:verify-schema --strict` on the target. A missing receipt table blocks this release even if a non-strict check only warns.

Check the training report ID uniqueness constraint (0060), the practice attempt unique index (0080) and the game progress tables (0082 where enabled). Repeat the approved database checks before production traffic. Update every server worker before serving the new client. With synthetic accounts in staging, interrupt a committed save before its acknowledgement, then retry. Confirm one record, the original response and no transfer between accounts. Verify that changed activity requires a new signature review. Exercise the Ontario and Texas reload checks and New York return from a hidden tab.

On rollback, stop serving the new client first, avoid mixing server versions and retain the additive table and receipts. Do not drop records or replay failed writes manually.

## Continuous release checks

The existing [quality workflow](../.github/workflows/quality.yml) runs these checks with the safety preload. Use [the isolated test setup](test-safety.md) for local runs.

- [Question packages](../server/questionPackageIntegrity.test.ts) checks normalized duplicates within each bank, conflicting keys across banks in the same edition, choice and explanation structure, and supporting references. It covers US v1 and v2, Ontario Limited Surface Water, Québec, OIT, expansion and gap packages. Repeated questions across editions are expected. It checks the 50-state routing evidence and signals a review after 180 days using the last full research date. Confirm current regulations and answer correctness with a qualified reviewer. Source presence alone cannot verify either.
- [Regional HTML](../server/siteRegion.test.ts) checks currency, amounts, quiz and pricing links, course structured data and regional discovery on both storefronts. Existing database-backed Stripe lifecycle, webhook and entitlement suites exercise payment and access using disposable fixtures. Use the private release procedures for actual fulfilment reconciliation.
- [Mobile browser checks](../e2e/us-routing.spec.ts) cover the OIT, pricing, Teams, US, US catalogue and New York pages at 360 px. They check a visible heading, keyboard navigation, horizontal overflow, missing image labels, local asset errors and a 4 MiB decoded initial JavaScript budget. This measures bundle growth on CI, not field load time. Managed storage requires a separate deployed check.

After an approved deployment run `pnpm exec tsx scripts/verifyRegionalSeo.ts` against the public storefronts. For film-enabled releases also run `pnpm exec tsx scripts/verifyPlantFilmDelivery.ts` with the same film base as the build. The read-only probe checks byte ranges and MP4 headers for both editions of each tour. Use [the film release procedure](plant-tours.md) to verify actual playback and caption timing. Never use a test result as evidence that production data or the deployment changed.

## Audit remediation migration-first gate

The question-governance application code must not be released before migration
`drizzle/0053_question_governance.sql`. Use this order for the remediation release:

1. Create and verify a restorable production database backup.
2. Apply only the additive migration `drizzle/0053_question_governance.sql` in a low-traffic window.
3. Run `pnpm db:verify-question-governance` against the production database. It must report all seven governance columns and both review indexes as present.
4. Deploy the application commit only after that verification passes.
5. Smoke-test a normal quiz read and AI Tutor lookup for one paid course, then open the admin question-governance queue and update one test question's review state.

Do not use `pnpm db:push` for this release. If the schema verification fails,
stop the deployment and leave the existing application version running.

## City of Winnipeg Course Pass smoke test

Run this only after a real paid Course Pass order exists.

1. Confirm Stripe payment and the exact purchased inventory in the manager dashboard.
2. Invite one designated test operator to the correct course.
3. Confirm email delivery and that the invitation link opens the expected organization and course.
4. Request and verify an OTP using the invited email.
5. Claim the invitation and explicitly activate the licence.
6. Confirm the correct course opens.
7. Confirm an unpurchased course fails closed.
8. Answer one question and complete one mock submission.
9. Confirm progress appears only in the purchasing organization's manager dashboard.
10. Resend, cancellation, CSV export, and licence inventory totals must remain correct.

Record the order ID, invitation ID, test email, course key, timestamp, screenshots, and result. Do not use a real learner's private answers in the evidence package.

## Content authority gate

Instructional content that states a legal or regulatory requirement must include the jurisdiction, source URL, exact section or schedule where applicable, review date, and technical reviewer. Content without that evidence must be labelled exam guidance or field practice, not regulation.
