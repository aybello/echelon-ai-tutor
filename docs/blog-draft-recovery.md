# Recover the saved 2026-11-02 blog draft

This is a one-run operator repair, not a general failed-run reset. It accepts only the singleton `weekly-echelon-blog` row with run key `weekly:2026-11-02`, status `failed`, phase `draft-poll`, revision zero, an existing valid saved response identifier, and null claim and lease. Unknown progress keys, any approval/article/issues/submission uncertainty marker (even false), missing bindings, malformed dates, missing/extra row columns, a changed topic, or changed saved research source metadata block recovery. The topic must exactly equal the current `BLOG_TOPICS[0]` supplied by the CLI, including both official source URLs.

No command was run against a database or provider while developing this helper. Execution against the authoritative environment is a separate, explicit operator action. Do not deploy an unapproved application build to use this repair. Existing release quality gates still apply.

## What happens

The default plan is read-only: it reads the entire state row and existing post titles/slugs, retrieves the **same saved response** using the provider's GET operation, and refetches the two approved official sources through the existing bounded source adapter. It requires a completed, parseable response and runs article validation against current titles. No search, new draft generation, paid model submission, model review, publication, scheduler changes, callbacks, binding edits, or attempt reset occurs.

For compatibility with the historic live validator, `normalizeSavedDraftCitations` unwraps only canonical, exact approved official citation anchors to their unchanged plain label text. Approved internal links are untouched. URL near matches and unfamiliar/nested markup are left for validation to reject, not repaired. The ordinary publication path still appends official source URLs through `buildGovernance`; the article retains its factual prose and the refreshed official research remains available to the independent reviewer. Both the untouched provider response and original parsed article are journaled. This targeted normalization is not a substitute for the separately gated citation-validation fix.

Apply opens a serializable transaction, locks all state rows with `SELECT * ... FOR UPDATE`, rechecks singleton identity and admissibility, and compares the complete raw-row SHA-256 with the reviewed plan digest. Every row field participates, including raw progress bytes, attempts, error, both bindings, `startedAt`, and `updatedAt`. It locks current posts and repeats slug/recent-automated-post checks and title validation. A current article with the topic slug, a title rejected by the validator, or an automated article less than six days old blocks apply.

Before **any UPDATE**, the existing `writeDurableOitRepairBackup` helper must complete exclusive, no-follow `0600` JSON creation, file fsync, close, and directory fsync inside its owner-only private root. The journal contains the complete beforeimage, original saved provider response, original and normalized article, freshly fetched research, validated article, and proposed changes. Existing files are never overwritten. Journal failure stops the transaction before a write.

Apply changes only `status` to `pending`, `progress` to `{ phase: "review-submit", topic, research, article, revision: 0 }`, and `startedAt` to the current UTC recovery-episode start (the DB may normally update `updatedAt`). It does not set `approved`. All original state, including old start/error/response identifier, remains in the private journal; attempts and error are also unchanged in the queue row. The original run key and bindings remain unchanged. The SQL UPDATE additionally compares all expected original columns using binary null-safe equality. A postimage check rejects unintended field changes before COMMIT, followed by an independent read through a second connection after COMMIT.

The normal live worker then claims the pending run, independently reviews it using the refreshed sources, and may use its existing single revision. Its ordinary thirty-minute run-age limit now applies to this one recovery episode, rather than the expired November start. Recovery itself performs none of that model work.

## Explicit environment and commands

Use the authorized application's explicit environment, provisioned by the normal secure operator mechanism; this script does **not** load dotenv or inspect any credential file. Never put credentials in command arguments or logs. It requires `DATABASE_CUTOVER_USE_EXTERNAL_TARGET=true`, complete authoritative external DB configuration, certificate-verified TLS with identity verification, and a connected database matching `DATABASE_CUTOVER_TARGET_DATABASE`. It uses the shared `activeScriptConnection` selector and never falls back to the legacy target. Apply refuses `DATABASE_CUTOVER_MODE=freeze` before connecting and rechecks maintenance before writes and COMMIT. Do not override maintenance to run recovery.

```sh
# Read-only plan, including saved-response GET and official-source GETs.
node --import tsx scripts/recover-blog-draft.ts --plan

# Review the full safe expectedSha256 printed by plan, then explicitly apply.
# Replace FULL_64_CHARACTER_SHA256 with that exact digest.
node --import tsx scripts/recover-blog-draft.ts --apply \
  --expected-sha256 FULL_64_CHARACTER_SHA256 \
  --journal-file /home/ubuntu/private/echelon-authoritative-recovery/blog-draft/recovery-20261202-unique.json
```

A safe summary is the only normal output: outcome, digest (plan only), run identity, next phase, and journal path (apply only). Raw draft, source extracts, response identifiers, credentials, driver errors and provider bodies must never be printed. Keep the journal private; it intentionally contains sensitive operational beforeimages.

## Replay, failures and uncertainty

Repeated apply rejects the now-changed row and cannot rewind phase or refresh `startedAt` again. It does not retrieve the response a second time when the initial digest/status check fails. A digest that changed for any reason requires renewed private inspection; do not simply replace the expected hash until the discrepancy is understood. There is no automatic retry, rollback command, arbitrary-run parameter, or scheduler operation.

A failure before COMMIT reports whether rollback was acknowledged; rollback failure is explicitly unconfirmed. The exclusive prepared journal may remain even when the database rolled back. Do not reuse or delete it automatically. Any failure after COMMIT is attempted, including independent-verification failure or a worker claiming the row before verification, is reported as `CommitOutcomeAmbiguous`. Stop and inspect the private journal plus independently read live state. Do not rerun apply or issue a reverse UPDATE on the assumption that COMMIT failed. The database may already contain the recovered row or normal worker progress.

## Local tests

`server/blogRecovery.test.ts` imports only the pure recovery module at runtime and supplies synthetic connections, response retrieval, sources, validation, journals and clocks. It covers malformed/near-match rejection, exact citation normalization, full-field digest/CAS, journal-before-write ordering, original evidence preservation, duplicate rechecks, replay refusal, maintenance, rollback failure, journal failure and COMMIT uncertainty. No provider, application startup or real DB import is used. Run through the repository's mandatory `scripts/test-safety.cjs` startup preload with a sanitized environment; never inherit production credentials into tests. The normal full release gate is still required for any application deployment.
