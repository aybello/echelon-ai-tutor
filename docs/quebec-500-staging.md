# Québec practice expansion to 500 questions

This is a private, AI-authored candidate for technical review. It carries no release or import approval. The 12 original banks keep their questions, identifiers, notes, and release fingerprints. The additions cover question numbers 251–500. They contribute 2,200 conceptual exercises and 800 worked calculations. Related operators' cases can test more than one decision. Some of the original courses share questions, notably OCaRE and OCaRE-UV. The 6,000 placements are not 6,000 different exam questions.

| Practice courses | Concepts per full bank | Calculations per full bank |
| --- | ---: | ---: |
| OPA, ORD, OST, OTUFD, OTUND, OSChV, OUCa, ODCi | 350 | 150 |
| OCaRE, OCaRE-UV, OW-1, OW-2 | 400 | 100 |

OW-3 remains orientation only. Neither OW-1 nor OW-2 is open for sale. Keep all learner access flags, commercial terms and practice mock settings unchanged. The existing 250-row release tools and the [original wastewater check](quebec-wastewater-staging.md) apply to the initial packages only.

## Reproduce the checks

Check out the requested private commit once. Use a clean process with the locked dependencies, no credentials, no database, and no external calls. Run from the repository root.

```sh
node --require ./scripts/test-safety.cjs scripts/qc-500.mjs --check
node --require ./scripts/test-safety.cjs --test scripts/qc-bank.test.mjs scripts/qc-500.test.mjs
node --require ./scripts/test-safety.cjs ./node_modules/vitest/vitest.mjs run server/quebec500.test.ts server/quebecWastewaterHeld.test.ts server/quebecWastewaterRuntime.test.ts server/vitePrivateFiles.test.ts
```

The builder verifies each base file against its original manifest, regenerates the supplement from the two private text sources in each expansion directory and compares the results to the fingerprints in `content/qc-banks/qc-500.json`. Do not regenerate the manifest to clear a mismatch. The authoring command `--manifest` is for a new reviewed source revision only. Tests with synthetic data are separate from real staging evidence.

## Staging evidence

Use an isolated environment with no production credentials, customer data, mailers or payment services. A separate staging data authorization is required before any write. No command here writes to a database. Use only the 12 canonical bank keys in the candidate manifest. Check for aliases, duplicate numbers and any occupancy of the proposed range before an import. Stop on mismatched versions, occupied ranges or missing originals. Do not replace existing records or fabricate a missing snapshot.

1. Collect a consistent, private baseline for the 3,000 original rows. Check the 10 drinking-water banks against the approved baseline and verify the two original wastewater banks using their staging guide. Keep OW-1 and OW-2 in review. Confirm the lookup keys, metadata, module names and matching study notes. Retain the baseline from before the expansion.
2. The offline export command `node --require ./scripts/test-safety.cjs scripts/qc-500.mjs --export "$PRIVATE_DIR/qc-additions.json"` writes 3,000 append-only projected rows to a **new** file in a pre-existing owner-only directory outside the checkout. Keep this file private. Every addition must remain `in_review` with null review fields. Never import raw source objects. The legacy default `unreviewed` is learner-visible.
3. To verify an authorized staging rehearsal, provide a private JSON object with arrays `before` (3,000 originals) and `after` (all 6,000). For each question include its database `id`, every field in `COLUMNS` from `scripts/lib/pennsylvaniaRelease.mjs`, and `reviewStatus`, `reviewedBy`, `reviewedAt`. Retain JSON text columns as strings. Use identical serialization for both snapshots. Never include learners or attempts.
4. Run `node --require ./scripts/test-safety.cjs scripts/qc-500.mjs --verify < "$PRIVATE_DIR/qc-readback.json"` offline. Require all 12 banks to pass, 500 rows per bank and 250 held additions each. Confirm original IDs, content and review fields are unchanged. Check separately that visible totals and study notes are unchanged, hidden material cannot be retrieved, the 15-question previews still match and the four wastewater pathways remain unavailable to customers.
5. Report only UTC time, revision, aggregate results, counts, holds and blockers. Keep all raw files and answers out of public assets, logs and messages. Retain approved evidence privately in accordance with the project's retention rules.

## Review before release

A qualified reviewer should check the original French wording, assumptions, regulatory applicability, safety actions, distractors and worked solutions against current Québec material and the exact candidate version. References support topics, not individual ministry approval. Verify the distinction between operational examples and regulatory limits. Source audits check arithmetic, identities, answer positions and number-only substitutions. They do not establish technical accuracy or topic independence. The current package includes no authorization to release content, alter visibility, expand commercial access, merge, or deploy.
