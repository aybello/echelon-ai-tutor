Run a read-only compatibility check in the existing Echelon AI Tutor project for the 622 pending U.S. question improvements. This is separate from the five operator corrections. It does not authorize a push, merge, deployment, database update, import, publication, access change, payment, model call or outbound message. No learner or customer information is needed.

1. Confirm the actual production environment.

Use the existing authorized read-only connection to the DigitalOcean database serving U.S. learners. Verify the app, target, schema, TLS and current serving build independently. Record UTC time, serving revision and production identity confirmation without disclosing credentials or infrastructure identifiers. If the serving revision or database cannot be verified, report UNVERIFIED and the exact blocker. Never substitute staging, local fixtures, a release manifest or a generated bank for the live rows.

2. Prepare an offline comparison.

Review this directory first. Keep the tools separate from the revision under test. From a checkout of codex/us-622-verification-20261228 set KIT to the absolute path of scripts/us-622-verification. No attachment or manual transfer of the target list is required. Use a clean isolated checkout of aybello/echelon-ai-tutor at 11922e268341c5eaf1d98474dfd5ea54f76480a7 (codex/us-course-readiness-20261228) with locked dependencies. This reference contains the prior five changes. Record the live revision separately, even if different. The 622 candidate changes are on codex/us-622-verification-20261228. Compare using the clean parent reference in a second checkout. Keep the candidate out of the reference process, and hold release if any test, live comparison or integration check fails. This compares their exact input rows and the existing display logic, not whether the proposals have shipped.

Verify SHA-256 of targets.json is 1d73a605950e28c944c7a154507842b5dd47265fcc4a41dbb5d89e1a74f3a659. It contains 622 unique (bankKey,questionNum) targets across 23 banks including 197 shared positions. Its remaining fields are comparison hashes. Do not use them to create input data. The comparator has no live connection. Never give the comparison process service credentials, .env files, network access or a database URL.

3. In a separate trusted read-only database client, read a single consistent, read-only snapshot.

Use only bound parameters for the exact target pairs from targets.json. Check for duplicate rows and retain all statuses without filtering, grouping, limiting or deduplicating. For example, repeat a pair of placeholders for each target in a batch, using the same snapshot throughout.

SELECT bankKey, questionNum, question, options, correctIndex, explanation,
       steps, topic, tip, isCalc, reviewStatus
FROM questions
WHERE (bankKey,questionNum) IN ((?,?), (?,?))
ORDER BY bankKey, questionNum

Preserve exact strings and choice order, UTF-8, zero-based scoring indices, native integer questionNum and correctIndex, and raw yes/no isCalc. Leave SQL NULL as JSON null, especially for steps. Do not substitute an empty array, rename fields, normalize text or apply edits. Keep options and non-null steps as their original JSON text or parsed arrays. Write one JSON object per line containing only these 11 columns to rows.ndjson in private temporary storage (directory 0700, files 0600, outside all repositories and public paths). No row output in logs, responses or attachments. End the read-only transaction.

4. Run the comparison offline from the clean reference repo root.

Set KIT to the absolute path of the directory containing this README and PRIVATE to the private temporary directory. Use the project's supported Node environment, with no credentials and no inherited service configuration.

umask 077
env -i PATH="$PATH" HOME="$PRIVATE" NODE_ENV=test DOTENV_CONFIG_PATH=/dev/null node --require ./scripts/test-safety.cjs --import tsx "$KIT/verify-622.mjs" < "$PRIVATE/rows.ndjson" > "$PRIVATE/report.json"

Capture the exit code and keep the sanitized report even on failure. The verifier checks membership, review status, raw content, topic, tip, U.S. selection and the reference exam, practice, choice and solution display logic in serialized and decoded formats. It does not test production rendering or override the live release.

5. Return only the sanitized report to the project owner.

Include UTC snapshot time, confirmation this is the live U.S. database, serving SHA, reference SHA, snapshot method, verifier exit code, totals, per-bank counts and failed references with reason codes. For missing access or errors state what is needed. Exclude question text, answer keys, raw exports, customer data, connection details and secrets. Remove temporary raw data securely according to the project's retention rules.

A verified snapshot and exit 0 with REFERENCE_MATCH, 622/622 across 23 banks and no exceptions establish input compatibility only. Exit 1 is HOLD and exit 2 or an incomplete run is BLOCKED. Never repair rows, adjust expected hashes, substitute sources or infer permission to publish. If production differs from the reference, identify any intervening changes affecting these banks or their display logic for separate integration review. Stop after reporting.
