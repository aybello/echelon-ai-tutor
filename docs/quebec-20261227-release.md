# Québec drinking water expansion

This release covers OST, OTUFD, OTUND, OSChV, OUCa, ODCi, OCaRE and OCaRE-UV. The individual Canadian list price is C$99 per course for 12 months. Each preview has 15 questions. Existing OPA and ORD passes stay in place. No wastewater, employer, Flex or US products are included.

## Reviewed content

Eight French banks contain 2,000 entries, including 550 calculations and 60 modules with study notes. The records in each bank's REVIEW-RESULT.md distinguish Claude's initial drafting from targeted AI-assisted review, corrections and arithmetic checks. These records do not attest to a certified operator review. OCaRE and OCaRE-UV share 208 of 250 stems. The purchase screens explain the overlap and separate course access. Do not advertise the aggregate as unique questions.

Québec certificate pages checked December 27, 2026 are linked from each bank's config.json. Echelon uses an independent practice format (50 questions, three hours, 60% practice threshold). No official duration, count or passing score is asserted for OSChV, OUCa or ODCi. Never position practice as government training or certification.

## Publication sequence

1. Review the changes against the current main branch. Confirm the active app and intended database are the same deployment. Run project quality and privacy checks, including isolated checkout and study tests. Retain a restorable database backup and the currently deployed app revision. Keep this version off the public site until data readback succeeds.
2. Use a private, owner-only directory outside the repository, beneath trusted ancestors, for each run. In the managed Echelon environment, run the following with the trusted app configuration. The dry run never connects. The read-only preflight must report empty targets for all eight banks including metadata, study notes and snapshots.

```sh
node scripts/quebec-activation-release.mjs --release=quebec-activation-20261227 --mode=dry-run --out="$PRIVATE_DIR"
node scripts/quebec-activation-release.mjs --release=quebec-activation-20261227 --mode=preflight --out="$PRIVATE_DIR"
```

3. Check the package digest against the reviewed result, and confirm target identity from the private preflight receipt. Stop on a mismatch or nonempty target. Publish once using those verified digests. The dry-run package SHA-256 is `8156326b0a4076a55e4bccd5187b26abfdc0627651062147321933a7eaa4f023`.

```sh
node scripts/quebec-activation-release.mjs --release=quebec-activation-20261227 --mode=publish --out="$PRIVATE_DIR" --confirm="$PACKAGE_SHA256" --target-sha256="$TARGET_SHA256"
```

4. Require an acknowledged commit and verify stored data through independent readback. Expect 250 visible questions in each bank, matching per-bank entries, 2,000 question snapshots, eight matching metadata rows and eight study-note records with 60 modules. Study notes are included in the same transaction. Do not run the general notes publisher again. Keep private receipts outside source control.
5. After checks and readback, integrate the reviewed change and deploy via the existing application. Confirm the [serving build](build-release-verification.md) and [release gate](production-release-gate.md). On the Canadian site, check both finder tracks and the eight new previews in French, question limits, prices and notes. Test one synthetic entitlement per course, replay, mock, flashcards, currency, and expiry in isolation. No real purchase is needed. Check the two existing Québec courses and adjacent Ontario and US routes. Refresh the dated question-count snapshot only from the confirmed live inventory.

## Recovery

An error before commit rolls back new rows. An interrupted commit has an unknown outcome. Reconcile private receipts, database identities, snapshots, notes and contents before any retry. After a committed import, keep the prior application in service if verification fails. If a deployment fails, restore the prior working version and preserve all new data, purchases, and access records for reconciliation. Do not force a second import or remove learner data.
