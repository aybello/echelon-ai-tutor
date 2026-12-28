# Québec wastewater staging verification

The two banks are unpublished. Use the exact private Git revision supplied by the owner. Keep source files, snapshots and logs out of public paths, client bundles and issue reports. The ten drinking-water courses have a separate release process. This procedure never authorizes an import, publication, purchase or access change.

## Offline checks

Start in a clean isolated checkout of the specified commit. Record its SHA and the staging revision separately. Stop if this checkout has unexpected changes. No attachment is needed. Check the source and offline verifier in a process with no database credentials, service secrets, .env files or outbound calls. Use the project runtime and locked dependencies. Run from the repository root.

```sh
set -eu
for id in ow1 ow2; do
  node --require ./scripts/test-safety.cjs scripts/qc-bank.mjs lint "$id"
  node --require ./scripts/test-safety.cjs scripts/qc-bank.mjs check "$id"
done
node --require ./scripts/test-safety.cjs --test content/qc-banks/ow-profiles.test.mjs
node --require ./scripts/test-safety.cjs scripts/verify-qc-staging.mjs --source
node --require ./scripts/test-safety.cjs scripts/verify-qc-staging.mjs --self-test
```

The verifier compares the source and projected hashes with `content/qc-banks/ow-expected.json`. The self-test uses synthetic storage identities. It is not a staging result. These checks never import data. Do not run `scripts/quebec-activation-release.mjs` for wastewater. It is designed to publish other courses.

## Existing import verification

Use an approved staging-only read credential and independently verify the target is isolated from production. Check schema, database identity, connections and dedicated candidate revision before querying. If isolation cannot be verified, stop. Do not use a production replica with learner data. No writes, DDL, user access changes, or publication are authorized by this check.

In one consistent read-only snapshot, use the following three parameterized SELECTs. Bind the four values below in this order to each statement. Check for other possible aliases and differences in case, accents or whitespace. Investigate any extra key before accepting an import. Never output raw results to the chat or logs.

```
qc-ow1-station-mecanisee
qc-ow2-etang-aere
qc-ow1
qc-ow2
```

```sql
SELECT id, bankKey, questionNum, module, difficulty, question, options, correctIndex,
       explanation, steps, tip, isCalc, topic, cognitiveLevel, sourceTitle,
       sourceReference, sourceUrl, blueprintObjective, reviewStatus, reviewedBy, reviewedAt
FROM questions WHERE bankKey IN (?, ?, ?, ?) ORDER BY bankKey, questionNum;

SELECT bankKey, modules, totalQuestions, contentVersion, blueprintVersion, moduleTargets,
       formulaLinks, minCalcPerMock, recallTargetPct
FROM question_bank_meta WHERE bankKey IN (?, ?, ?, ?) ORDER BY bankKey;

SELECT bankKey, overviewsJson
FROM module_overviews WHERE bankKey IN (?, ?, ?, ?) ORDER BY bankKey;
```

If there are no question rows, report NOT IMPORTED for each missing bank. Report partial cohorts or mismatched metadata as BLOCKED. Do not fill gaps, make changes or publish. Report how to obtain a controlled staging import as a separate action.

With the isolated read client, stream one JSON object on stdin into the following verifier. The keys must be questions, question_bank_meta and module_overviews, each containing the corresponding array of row objects. Preserve SQL NULL as null, integer values as numbers, and options, steps, modules and overviewsJson as their original JSON text strings. Use the original query results, with no filtering, adjustment or fabrication. Use a separate clean process with no database credentials for the verifier.

```sh
node --require ./scripts/test-safety.cjs scripts/verify-qc-staging.mjs --verify
```

A zero exit with mode --verify establishes equality for the supplied snapshot only. Both banks must have unique system IDs and continuous question numbers 1–250, with 200 conceptual items and 50 calculations each. The verifier compares all stored fields in the repository projection, the first-appearance module list, version-one metadata and exact study notes. OW-1 has 11 modules and OW-2 has 10. Source items carry the draft label unreviewed. Stored staging rows must all be in_review, with null reviewedBy and reviewedAt. The legacy unreviewed value is learner-visible. No corrections or approvals are implied.

## Access and scoring

From a separate clean checkout of the same SHA, without real services, run the repository's safety-preloaded tests for server/quebecWastewaterHeld.test.ts, server/quebecWastewaterRuntime.test.ts, shared/quebecWastewater.test.ts and client/src/pages/QcWastewaterStudy.browser.test.ts. These use synthetic data. Test the actual staging URL separately only if it already runs this revision. Verify held routes and direct bank requests cannot expose questions, notes, previews, purchases or new entitlements to ordinary users. Do not register new products. Do not turn on the draft keys in order to test them. Check that existing Québec drinking-water availability is unchanged.

All practice pathways use 180 minutes and 60% of the raw total. OW-1 Accès passes at 30 of 50, OW-1 Rehaussement at 21 of 35, OW-2 Qualification at 24 of 40 and OW-2 Rehaussement at 20 of 32. Test one below and exactly at each boundary with fixtures. Check subject allocations, independent attempts, original deadlines and recovery. OW-3 is training guidance only.

Return a short redacted report with UTC check time, staging revision, verified target class, source and readback counts, per-bank results, payload hash matches, review state, learner-visible counts and any exceptions. Separate actual staging evidence from offline checks and untested steps. Remove only temporary scratch material after review. Never attach bank text, raw query output, keys, customer data or credentials.
