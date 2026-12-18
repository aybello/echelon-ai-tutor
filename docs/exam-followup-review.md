# Review the one-time exam follow-up

This is a manual request for water and wastewater operators with a saved exam date in the last six calendar months. The range uses UTC calendar dates and includes the first day. The normal daily job handles days 1–21. This command considers only exams from day 22 onward. It is never scheduled.

## Review with no outbound mail

Use a trusted environment with access to the current database. The preview only reads the database and does not require SMTP credentials. Run from the project root.

```sh
node --import tsx scripts/send_exam_followup.ts --preview
```

The default output shows counts. To inspect the candidates and their messages, set `EXAM_FOLLOWUP_REVIEW_FILE` to a new file inside a private directory outside the repository. The tool creates an owner-only JSON file and refuses to overwrite it. Keep the file out of version control and shared logs.

- Only the latest saved booking per normalized address is considered. A future or recent booking, a tie on the latest day, an unknown course or invalid history holds the address back.
- The preview excludes recorded results, post-exam feedback for the same course, known opt-outs, previous follow-ups for that exam and any prior attempt from this campaign. An uncertain delivery needs investigation.
- It also excludes operators who cannot receive a code through the existing OTP login rule. Expired learner access is not restored to make a result link usable.
- Check the Sent mailbox and replies for manual messages, changed addresses, withdrawals, bounces and any exam results received outside the app. Verify the scheduled date and exclude any unresolved cases. A pre-exam reminder alone does not establish that the operator wrote the exam.
- Create a separate owner-only JSON array of the reviewed addresses outside the repository. Set `PRIVATE_RECIPIENTS_FILE` to that path. Rerun the preview with a fresh review file, then check each course, date and message. A missing digest means the list needs another review.
- Confirm the deployed dashboard preserves each choice through sign-in and requires the operator to select **Save Result**. The links carry only the course and suggested result. Replies go to the founder.

## After explicit approval of the wording and recipients

Keep the exact private list and set `EXAM_FOLLOWUP_REVIEW_SHA256` to the final preview's `reviewedDigest`. Only an authorized sender should supply the SMTP settings and set `OUTREACH_APPROVAL` to `SEND_APPROVED_PRIVATE_RECIPIENTS` for a single run with `--send-approved`. A deployment or a preview never authorizes outreach.

The command rechecks eligibility for each operator and sends individually. It checks the reviewed identity, opt-outs, recorded results, latest booking and current OTP eligibility again inside the owned delivery callback, after both delivery claims and immediately before SMTP. Only that invocation's own campaign and date claims are excluded from prior-attempt detection. A cancelled final check does not complete an email record or acknowledge reminder history; conservative attempt records still require human inspection. These checks do not promise an atomic lock across concurrent unsubscribe writers and external SMTP acceptance.

A change to the reviewed list or message requires a fresh preview. If a run stops, inspect the delivery records and the provider's Sent mailbox before preparing any remaining recipients. Do not clear an uncertain delivery or replay an old list.

## How the admin report counts emails

A late first message can close the day-one and day-seven windows together. A completed email record counts as one send. Two completed records for the same exam count as one initial request and one reminder. The report does not infer sends from closed windows, manual messages sent outside the system or unconfirmed attempts. SMTP acceptance does not establish inbox delivery.
