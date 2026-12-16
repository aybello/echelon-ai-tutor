# Study-note and formula correction release

## Scope and provenance

The author proposed 467 replacements and separately supplied a 317-entry live database plan. These are proposals, not independent factual approval. The original author list remains unchanged in `accepted-changes.json`, and the original 21 author-rejected proposals remain in `rejected-by-final-check.json`. The original README and plan remain in Git history.

Manus AI inspected the replacements, narrowed overbroad safety and legal claims, corrected calculations, and separated national guidance from provincial law. `release-changes.json` records retained and amended author proposals. `corrections.json` is the authoritative executable database plan: 300 exact replacements across 38 banks. Nine database-plan text variants differ from the author list, so never derive executable text from the author list alone.

`deferred-changes.json` records 17 omitted proposals: 16 current US state-certification statements and one Ontario lead compliance-trigger replacement. Their current live and corresponding source text remains unchanged. Deferral means not independently established here, not necessarily incorrect. No state bank is deactivated. Existing prices, access, question identities, previews and employer paths are preserved. Source publication does not automatically apply database corrections.

## Confirmed corrections and coverage limits

Ontario H₂S exposure limits are 10 ppm TWA and 15 ppm STEL, not universal alarms or permission to enter a confined space. The notes require the site-specific entry plan, permits, monitoring, respiratory protection and rescue arrangements and never reliance on smell. The electrician construction-ladder statement remains 900 mm, the value in Ontario O. Reg. 213/91.

Sewage facility logs remain accessible for at least two years under O. Reg. 129/04 s19(6); drinking-water logbooks have a separate five-year rule. Ontario accepted drinking-water methods specify up to 48 hours for E. coli and total coliform, subject to licensed-method and laboratory directions. This is not a universal wastewater holding time. Adverse-result reporting applies Schedule 16 criteria and parameter-specific exceptions.

Design pressures, generator schedules, containment, loans, discharge limits and storm periods retain their actual scope rather than invented universal requirements. The national PFAS objective applies to the sum of 25 specified PFAS and is not automatically provincial law. Corrected calculations include lime demand with CO₂ converted to CaCO₃ equivalent, oxygen requirement about 4,386 kg/day and alum about 71.9 mg/L on the stated hydrate basis. Pump-cycle formulas state constant-flow assumptions, and Van Kleeck inputs are dry-solids fractions rather than percentage numbers.

This does not establish complete educational validation of every course or regulator endorsement. No fresh Astra review completed: father approved this release without it after the exact required direct provider returned credit_balance_exhausted. No substitute model was called.

## Authoritative sources

Ontario exposure limits: https://www.ontario.ca/page/current-occupational-exposure-limits-ontario-workplaces-under-regulation-833

Confined spaces: https://www.ontario.ca/laws/regulation/050632

Sewage logbooks: https://www.ontario.ca/laws/regulation/040129

Drinking-water logbooks: https://www.ontario.ca/laws/regulation/040128

Sampling, records and adverse reporting: https://www.ontario.ca/laws/regulation/030170

Accepted methods and holding times: https://www.ontario.ca/page/accepted-drinking-water-testing-methods

Laboratory directions: https://www.ontario.ca/laws/regulation/030248

Ontario standards: https://www.ontario.ca/laws/regulation/030169

Treatment credit: https://www.ontario.ca/page/procedure-disinfection-drinking-water-ontario

NASM categories: https://www.ontario.ca/laws/regulation/030267

Design pressure guidance: https://www.ontario.ca/document/design-guidelines-drinking-water-systems/instrumentation-control-and-distribution-systems

Construction ladders: https://www.ontario.ca/laws/regulation/910213

Health Canada guidelines and PFAS objective: https://www.canada.ca/en/health-canada/services/environmental-workplace-health/reports-publications/water-quality/guidelines-canadian-drinking-water-quality-summary-table.html

## Guarded operation

Dry-run is the default. Use the explicit authoritative target and a new private evidence path outside Git:

```sh
node scripts/apply-notes-corrections.mjs --file content/notes-review-2026-12/corrections.json --evidence /private/notes-dry.json
node scripts/apply-notes-corrections.mjs --file content/notes-review-2026-12/corrections.json --evidence /private/notes-apply.json --apply --plan <fresh-reviewed-digest>
```

Never reuse the original 317-entry digest. Any correction or live preimage change invalidates it. Each old string must occur exactly once in its named module. Apply locks bank rows, writes durable exclusive private raw preimages and before/after hashes, updates only `module_overviews.overviewsJson`, then commits once. Check table schema, unrestricted trigger scope and unrelated-bank hashes before and after. No questions or customer rows are written.

After acknowledged COMMIT, a receipt disk failure returns `mode: committed` with `evidenceStatus: post-commit-write-failed`. This is not a retryable failed update. If COMMIT acknowledgement fails, `NOTES_COMMIT_OUTCOME_UNKNOWN` carries the plan and before/after hashes. Do not retry. Read the database to reconcile the actual outcome. Prepared evidence remains durable.

Persistent tests cover exact matching, content semantics, digest refusal, exclusive private evidence, actual rollback after the second UPDATE, unrelated-row protection, concurrency and actual committed/unknown outcomes. Real mutation tests require an explicitly acknowledged disposable localhost schema with external variables absent.
