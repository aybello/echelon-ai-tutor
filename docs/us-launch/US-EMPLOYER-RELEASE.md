# US employer release review

Individual US course checkout stays open. The employer page follows the offer returned by the running US server. A code merge alone does not enable new orders. No migration, licence backfill or sales activation is included. Managers can explore courses by state and stream, prepare an email request and sign in even when an offer is unavailable. The planner opens a draft in the manager’s own email app. It never sends a message automatically.

## Staged terms and release settings

The current release authorizes the US Teams layout only and preserves the US employer sales hold. It does not authorize Manus AI to set either release value or activate Stripe automatic tax. The staged annual offer is US$449 for one stream or US$749 for All Streams per named operator. The manager does not consume a seat. The minimum is two, the maximum is 500. Revoking a seat does not free a place for another person that year. All plans renew annually until canceled. There is no US six-month, Flex or hiring offer.

| Seat numbers | Discount on those seats |
| --- | ---: |
| 1–9 | 0% |
| 10–24 | 10% |
| 25–49 | 15% |
| 50–99 | 20% |
| 100–249 | 25% |
| 250–500 | 30% |

Two single-stream seats total US$898 before tax. Ten All Streams seats total US$7,415.10 before tax. Canadian offers retain their five-seat minimum and existing terms.

The staged integration uses Stripe automatic tax on tax-exclusive USD amounts. A separate explicit owner authorization is required before activation. Confirm the applicable product tax code, tax registrations, seller location, address collection and Stripe Tax settings before that future activation. Do not infer a tax obligation or exemption from local tests. A different policy needs another reviewed change. [Commercial availability](../../server/commercialAvailability.ts) requires two explicit, server-only values. Do not add or change these production settings during the layout release. Keep the values out of client code.

| Setting | Required value | Meaning |
| --- | --- | --- |
| `US_TEAM_OFFER_RELEASE` | `usd-annual-449-749-v1` | Approves the annual prices, progressive discounts, limits and renewal terms above. |
| `US_TEAM_TAX_POLICY` | `stripe-automatic` | Approves the reviewed Stripe Tax setup for the US employer offer. |

Missing, unknown or stale values keep new purchases closed. Neither setting configures the Stripe account. For this layout release, leave both values unchanged and expect a null offer with the inquiry-only planner on `echelonpass.com/us/teams` and `/teams`. Confirm a Canadian visitor still receives Canadian terms. If inventory is incomplete, the affected stream and All Streams must stay closed even after a future authorized activation. Never relax the inventory check to display the price.

## Verifying the current sales hold

1. Check both US routes in a signed-out browser. A successful same-origin `usTeam.offer` response with a null offer is the expected held outcome. Confirm the inquiry-only planner, email draft link and shared home/footer navigation, with no prices, verification-code action or checkout. A failed request also falls back to the planner, with an explicit retry, but is not proof of a successful offer read.
2. Verify the running revision. Do not add or change either release setting, restart to activate sales, or treat the null offer as a defect during this layout release. Complete inventory alone does not authorize sales.
3. Verify Canadian pricing separately. These checks need no customer code, order, email or charge.
4. Only after a separate explicit owner authorization for activation, verify the two exact settings on every instance and the applicable Stripe setup. These values are read at server startup. Then check the public US browser Origin, current inventory and available tiers, prices and staged examples above. A plain GET behind an internal gateway can be misleading. The 250-question quality target remains distinct from the commercial threshold. Never change settings merely to satisfy this future checklist.

## Payment and access checks

1. Compare [the explicit library](../../shared/usTeamLibrary.ts) against live inventory on the serving release. It contains 155 distinct product keys covering 50 states and four streams. These include 47 water treatment, 40 distribution, 42 wastewater treatment and 30 collection entries. Four water supply courses are deliberately offered in both water streams. A stream is available for a new order only if every listed key is active, released and meeting inventory. Two wastewater passes also require the existing reviewed edition. No change to the NY additional practice selector is required.
2. Verify the US origin and the manager’s identity. The checkout code is scoped to this purchase flow, expires after ten minutes and can be used once. The resulting 15-minute proof cannot sign a user in. An authenticated manager uses the existing verified account.
3. Check the USD graduated price, intervals, subscription quantity and pending order together. The server reserves a keyed order in the Stripe event log before creating a payable checkout. A lost response uses the same Stripe idempotency key. A confirmed expired session can be replaced. Hold ambiguous outcomes older than 20 hours, changes to an outstanding checkout, cancellations and disputed orders for support review. Never work around a hold by changing the organization name or clearing a ledger entry.
4. Confirm the production destination in Stripe Workbench receives `invoice.payment_succeeded`, `invoice.payment_failed`, `customer.subscription.updated`, `customer.subscription.deleted`, `charge.refunded` and `charge.dispute.created`. Review existing delivery attempts on each destination independently. Do not resend. Verify the billing portal allows payment management and cancellation without plan, quantity or price changes.
5. The paid-invoice handler checks the current subscription, checkout, manager, customer, annual price, seat count, tax, invoice lines, period, invoice payment, succeeded intent and captured charge. It binds the payment to its term and writes the organization and manager in a transaction. A return URL, open session, subscription update or unverified invoice cannot create learner access. A subsequent paid term uses the existing renewal ledger. Cancellation, failed payment with delinquent subscription, refund and dispute are tested separately. Ambiguous or reversed payments need private review.
6. A checkout code verifies the buyer without creating a manager login. On return, sign in with the purchasing email and confirm the dashboard opens the exact organization from the paid order. A delayed webhook or another account must never open the wrong organization. Verify the manager’s email-code login, assigned and revoked seats, payment confirmation, hosted invoice, progress attribution, USD amounts and dates. US assignments write named memberships and annual usage only. Enrollment mail follows commit. A verified learner must have an assigned operator membership for the requested course, the correct stream, live inventory and a current paid term. The wastewater adapter also checks the exact grant source. A separate personal purchase stays independent.

## License register acceptance checks

Use isolated fixtures for a US manager, an operator, a former member and a manager with access to two organizations. The organization and its current paid term determine access. The register records credentials reported by the team. It does not verify a license with a regulator.

1. From **License renewals**, add an issuing state, the printed title and grade (up to 58 characters), number and expiry date. Reopen the record and check the state link. Verify a Canadian organization still has the existing Canadian options.
2. Preview and import a spreadsheet. Confirm that matching a name alone does not give an operator access. Link a current team member explicitly. Check the operator view, then revoke the member and check again.
3. Filter the register. Check CSV and Print / PDF output for the selected organization. Switch organizations and confirm the previous drafts and entries are gone.
4. Using a fake delivery adapter, check that reminders go only to authorized recipients on the scheduled day. The US manager link opens the register, the operator link opens the account and neither suggests an Ontario course. Check duplicate runs and the end of the paid term. Simulate a failed delivery and verify the next daily run retries only that recipient with the updated countdown.

The automated checks include `server/certificates/usCertificates.test.ts` and `client/src/components/CertificatesPanel.browser.test.ts`. They exercise simulated data and delivery. Production delivery and payment activation remain separate release checks.

## Rehearsal and rollback

Follow [test isolation](../test-safety.md). Use a disposable local CI database with the application schema, the safety preload first and synthetic Stripe and mail adapters. Exercise `server/stripe/usTeamBilling.integration.test.ts`, `server/teams/usTeamAccess.integration.test.ts` and `server/webhook.integration.test.ts` serially. Include the US offer, contract, attribution and pricing tests and the US alignment browser suite. The synthetic activation exists only in tests.

Obtain code review for the exact candidate and confirm the deployed source fingerprint on both hosts before the production checks. Follow [payment verification](RELEASE-CHECK.md), [content transactions](REVIEWED-CORRECTIONS.md) and [joint Class IV review](CLASS4-ROLLOUT.md) independently. No real payment, email, webhook replay, data change or sales activation is part of the rehearsal.

Before sales, Manus can revert the employer commits independently. After sales, unset `US_TEAM_OFFER_RELEASE` and restart the server to close new checkout first and preserve paid access, signed webhook fulfilment and billing support. A rollback that removes the paid-term reader or restores a Canadian fallback needs a separate continuity plan. Keep existing payment evidence, memberships, usage records and learner history intact.
