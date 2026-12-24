# Founder reporting and exam verification

## Deployment

[Migration 0093](../drizzle/0093_founder_reporting.sql) is additive and proposed. Apply it through the [forward migration process](../drizzle/README.md) in the intended environment after approval and a verified backup. Its exact tag is `0093_founder_reporting`. Run the migration and schema checks and confirm both tables and their indexes. A successful general schema check alone can allow missing proposed tables. There is no historical backfill. Without these tables the new report and evidence review are unavailable. Existing purchases, learner reporting and the main admin overview operate independently.

- `acquisition_spend` holds daily amounts in cents, an editor ID, edit time and a version. Each day, network and currency combination is unique.
- `exam_outcome_reviews` holds append-only verification and withdrawal decisions, the reviewer ID, review time and a digest of the exact sitting. Neither table is exposed in Data Explorer.

The features are restricted to authenticated administrators. Test with synthetic data in a disposable environment. Open **Admin → Business overview → Acquisition costs, course sales and verified results**. Change the period and currency, save a daily amount, refresh, and confirm the stored amount. A competing change must reject a stale edit. In **Admin → Exam results → Review official exam evidence**, verify and withdraw a synthetic sitting. Confirm that an ordinary signed-in user has no access to any of the four procedures. Do not test by creating live payments or uploading real exam documents.

## Reading the figures

The acquisition report uses the last 7, 30 or 90 **complete UTC days** so it can match daily spend. Adjacent overview cards use rolling windows. All amounts stay in their original currency. Course sales show positive, live individual payments for current catalogue keys, including applicable tax, with refunds, disputes, test orders and internal addresses excluded. An expired pass can still represent historical revenue. The [receipt currency rules](../server/purchaseCurrencySql.ts) preserve historical CAD for shared products that lack a USD receipt marker. Study region reflects checkout context. An absent region remains unknown.

The individual sales trend uses the same qualifying course payments and currency rules. **Today, month to date and year to date** include payments recorded through the report time in UTC. The chart compares the selected complete days with the immediately preceding period of equal length. Each point pairs one day with its counterpart and shows zero when there are no qualifying orders. The current day is still in progress and stays out of both chart periods.

Regional comparisons use only validated study regions on receipts, purchase records or matched checkout events. Orders with unknown regions remain in sales and daily totals. Changes in regional coverage can affect comparisons, especially before checkout tracking was available. No region is inferred from the currency.

Google and Meta rows require a matching checkout digest, email digest, product, amount and currency. A referral survey is separate. Missing or conflicting attribution appears under **Other or unknown**. The reported ad metrics cover only matched orders and can differ from an ad platform's estimates.

1. Choose the currency for the sales being measured. Select **Edit** for the relevant network and use the same UTC dates. Enter only the ad spend allocated to these individual sales, once. There is no ad account import or automatic exchange rate. A pasted column fills consecutive dates, oldest first.
2. Use zero for a known no-spend day. Leave unknown days blank. Missing days suppress cost and return calculations. The editor accepts changes for the most recent 90 completed days.
3. Customer acquisition cost divides spend by first-time course buyers. The first positive live course purchase per normalized mailbox is identified before filtering to the period. A previous refund does not make a returning buyer new. Return on ad spend divides matched gross sales by spend.
4. Cost per start uses new buyers with a verified answer for that exact order and course. It is hidden if any new buyer lacks an observation. Measurement preferences and expired access can limit coverage.

Possible abandonment counts unmatched individual checkouts at least 24 hours old. Late completions count through report generation. Missing events can still overstate abandonment. Flex conversion tracks the current status of orders created in the window. Initial team invoice events, survey answers and renewal or cancellation events are separate signals. The event mix cannot establish subscriber churn or prove an employer conversion.

## Verifying a sitting

Use only official evidence shared through an authorized private channel. Enter the exact learner email and compare the identity, course, exam date and pass or fail result. Do not paste a document, exam number, link or notes. Confirm the match explicitly. Another administrator must review your own sitting. To retract an incorrect verification, look it up again and confirm withdrawal. This leaves the original learner or manager report untouched.

The report groups the latest sitting per learner and course reported in the window. A changed result or date cannot use a decision for different evidence. Undated results and no-shows cannot be verified. The review records an administrator's check, without contacting a licensing body or issuing a credential. Do not infer an overall student pass rate from this voluntary sample.
