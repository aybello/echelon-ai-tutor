# Interruption and recovery checks

Start with the [test safety guide](../test-safety.md). Use disposable local data, synthetic accounts, blocked outbound traffic and stubbed payment, email and model providers. Use the same release candidate in both markets. Never put real names, signatures, answers, receipts or session tokens in CI logs.

## What must survive

Use a distinctive answer, position and operation ID. Record the committed result before and after retry. A restored form alone cannot establish that a write succeeded.

| Journey | Hide and restore | Refresh | Back and Forward | Offline and reconnect | Lost response or rapid repeat |
| --- | --- | --- | --- | --- | --- |
| Paid practice | Keep the selected answer | Reopen the same round and difficulty | Check access before restoring the question and explanation | Retain the selection and pending answer | Reuse the attempt token once on explicit retry |
| Quick 10 | Keep the same round and confirmed score after a same-owner check | Revalidate the bank and resume the confirmed prefix for a signed-in learner in the same tab | Return from notes to the exact question | Retry the original pending answer | Verify one attempt per acknowledged question |
| Topic notes | Hide during identity verification and retain the reading position on the same Quick 10 | Open a direct notes link in the intended course | Back closes the reader. Forward reopens it on the same question | Keep the answer while retrying a failed notes load | Opening or dismissing notes never submits an answer |
| Timed hiring | Recheck the candidate and deadline | Reopen the saved position only after authorization | Fetch the latest server answers on return | Show a retry path and keep the original deadline | Reconcile the saved answer before continuing |
| Academy final | Preserve the same learner’s edits | Restore saved answers and the next unanswered item | Warn on unsaved work and recheck on return | Keep edits after a failed save and allow explicit retry | One confirmation, one graded attempt and one revision |
| Team invitations | Keep the reviewed cohort in the same session | Read inventory again | Reopen without sending or restoring a recipient list | Preserve editable rows and require validation again | One send, then check inventory before resending |
| Training signature | Keep the reviewed version in the same session | Reload the review without consent | Never replay a prior signature | Keep the form in the open tab and retry the same request ID | One immutable record, including simultaneous retries |
| Passes on the dashboard and account | Hide pass dates and renewals until the learner is confirmed | Read the passes again | Show only the passes the server names for the learner on screen | Keep them hidden until the account check settles | Ask again once for an answer that belongs to another learner |
| Checkout return | Recheck the original session | Retrieve fulfillment status | Show the course only after verification | Offer a status check once connected | No new checkout, payment or duplicate fulfillment |

The recovery point is the last confirmed step. A private tab may retain staged edits while it remains open. Reopening an invitation or signature after a hard reload requires fresh review. A draft or cursor must never grant access, reset a timer or count as consent. If a saved version changes, offer a review or reload before overwriting it.

## Automated evidence

- With the pinned Chromium installed, run `env -i PATH="$PATH" HOME=/tmp NODE_ENV=test pnpm test:recovery` in the isolated checkout. Use a clean browser cache location as described in the test guide. [Registered checks](../../scripts/recovery/journeys.json) include the original findings 1–26 and the additional failure scenarios. Add a stable entry when a new regression could recur.
- The four Quality Gate unit shards use the [Vitest reporter](../../scripts/recovery/ciRecovery.ts). It rejects a registered file excluded from discovery and a missing, failed or skipped match in each shard. The existing browser and MySQL jobs remain mandatory. Local focused results alone do not establish a release pass.
- The [quiz](../../e2e/quiz-screen-fit.spec.ts) and [checkout](../../e2e/purchase-confirmation.spec.ts) specs exercise the built app. Playwright fixtures for [hiring](../../client/src/pages/RecruitmentAssessment.recovery.test.ts), [Academy](../../client/src/components/academy/CoursePlayer.recovery.test.ts) and [managers](../../client/src/pages/OrgDashboard.usReturn.identity.browser.test.ts) exercise the actual UI with controlled service responses. Simulate an unavailable network, delayed identity, a 500 on save and a lost acknowledgment separately. Check that the failure is visible and actionable. Do not infer a bad invitation or an unpaid order from a network failure.
- Use separate signed browser contexts and change the active account in another tab. Check the rendered panel, form fields, browser storage, late requests and notifications. Switch organizations and verify that an old cohort cannot be reused. Edit the same final in two tabs and check that the second writer sees a conflict.
- Use the [Quality Gate database job](../../.github/workflows/quality.yml) with the disposable MySQL baseline to verify concurrent [Academy submissions](../../server/ceuLearning.integration.test.ts), [signatures](../../server/trainingRouter.integration.test.ts) and [study saves](../../server/learnerReliability.integration.test.ts). For signatures, discard the serialized response only after checking the stored row. Retry concurrently and compare IDs and row count. Include invalid and reversed dates, duplicate and malformed cohort rows and [tutor input limits](../../server/tutor.memory.test.ts). Invalid input must leave the original draft editable and must not trigger a write or a provider call.

## Physical devices before merge

Manus should run this checklist on staging on **iOS Safari** and **Android Chrome**. Use test identities, an isolated mailbox and simulated checkout. Repeat for each affected journey above. Treat a device that was unavailable as untested.

- [ ] Record the candidate commit, device, OS, browser, market, workflow, saved step and server deadline when applicable.
- [ ] Enter an answer or draft and background the browser for 2–5 minutes. Restore it. Check position, saved values and remaining time against the server. Repeat across expiry. An expired assessment must stay closed.
- [ ] Use Quick 10 in OIT water and wastewater from both entry points. On question two, read a long topic, switch apps, rotate the phone and return. Test the numbered return button, Android Back and a direct notes link. Repeat in installed mode and in a browser tab. Check a French course, a US bank and an authorized signed round. A confirmed grade must never be sent again on return. Signed practice can show a read-only outcome without a tutor receipt.
- [ ] Go offline during a save. Reconnect and double-tap Retry. Check inline feedback, one committed outcome and no extra invitation, signature or payment. Confirm the keyboard and screen rotation leave controls visible.
- [ ] Scroll partway down, navigate away, then use Back and Forward. Check position, focus, retained answers and the correct account. Repeat after changing account or organization. No previous team data should appear, even briefly.
- [ ] Exercise OS tab eviction under memory pressure and reopen. Verify a fresh document load and the recovery point above. Record an ordinary reload separately if eviction cannot be confirmed.
- [ ] Record pass, fail or untested per device with the step and redacted evidence. Resolve failures or flag the exact gap to the release owner before merge.
