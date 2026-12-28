# Québec course review for the 500-question import

28 December 2026 · Operator decision recorded for 35 priority items · Staging verification pending

[Original package](quebec-500-staging.md) · [Wastewater baseline](quebec-wastewater-staging.md) · [Offline checks](../scripts/qc-technical-review.mjs)

The reference is `00ce6a3700a104be1c2a261fccc30d9029eaab78` in the private Echelon AI Tutor repository. The 12 files named `content/qc-banks/<id>/source/technical-review.json` carry the actual French replacements, source fingerprints, reasons, priorities and evidence. These are separate from the immutable import. The standard 500-question exporter still produces the original staging batch. Merging these files alone changes no learner content.

## Operator decision on 28 December 2026

The owner approved the 35 priority revisions listed in the table below, including the Chapter V condition for ORD 22 and the teaching improvement for OW-1 382. Compared with `a075cb142`, only those two questions changed. ORD 22 now excludes exempt systems from the scenario. OW-1 382 asks learners to infer concentration from a mixed sample and gives each incorrect choice a distinct meaning. The answer positions remain C and D respectively.

This decision covers those 35 items only. It does not record approval of the other 75 edits, the lesson changes or publication. Keep the original import and its evidence. If staging verification started with `a075cb142`, regenerate the review export from this revision and check the two changed records against their exact prior versions. Reuse the original baseline, retain IDs and repeat the full readback check. Stop on any unexpected difference. The verifier still requires all changed records to be held during rehearsal. Do not populate reviewer fields from this document.

## Review result

The review covers 6,000 placements, 1,600 calculations and 100 module notes. The corrections affect 76 questions numbered 1–250 and 34 numbered 251–500. Another 44 changes affect individual fields of 30 module notes across nine banks. No scoring index, calculation result, question number, course allocation or learner entitlement changes. The table identifies the 35 priority revisions for safety, technical accuracy or ambiguity. The other 75 edits clarify wording or precision.

| Course | Positions | Calculations | Question edits | Note fields | Priority question numbers |
|---|---:|---:|---:|---:|---|
| OPA | 500 | 150 | 3 | 3 | — |
| ORD | 500 | 150 | 2 | 0 | 22 |
| OST | 500 | 150 | 5 | 2 | 294 |
| OTUFD | 500 | 150 | 5 | 6 | 161 |
| OTUND | 500 | 150 | 8 | 7 | 12, 133, 165, 175 |
| OSChV | 500 | 150 | 13 | 6 | 37, 50, 75, 116 |
| OUCa | 500 | 150 | 10 | 2 | 165 |
| ODCi | 500 | 150 | 11 | 4 | 72, 76, 98, 190, 292 |
| OCaRE | 500 | 100 | 13 | 6 | 71 |
| OCaRE-UV | 500 | 100 | 15 | 8 | 65, 71 |
| OW-1 | 500 | 100 | 15 | 0 | 305, 311, 318, 327, 349, 369, 382, 396, 427, 436 |
| OW-2 | 500 | 100 | 10 | 0 | 335, 381, 395, 428, 444 |

### Findings for the owner and reviewer

- Municipal sampling and maintenance have different supervision rules. Compare ORD 22 and 93, OPA 18, OUCa 38–39 and OTUND 15. Apply the ministry interpretation for routine regulatory sampling in a municipal installation covered by Chapter V and serving at least one residence. Preserve the separate rules for repair, commissioning, nonmunicipal supervision and accredited laboratories.
- Drinking-water notices require attention to the type of facility. An affected school must both post notices and stop water service from the affected fountains. The rules for detention facilities and businesses differ. A qualifying treatment failure also has time-sensitive notification duties.
- Prior use of a drinking-water tanker for an unsuitable substance is disqualifying. Review the distinct conditions for eligible previous loads and all transfer equipment. Ventilation alone does not authorize a confined-space entry.
- Review the chlorine alarm, energy isolation, UV fallback and monitoring cases against the applicable workplace procedure. Distinguish loss of an instrument from a qualifying failure of the treatment system. Do not infer reactor performance from a single sample or from a theoretical exposure formula.
- For wastewater, verify the mass balance boundary, concurrent flows, dissolved oxygen, control-loop roles, instrument range and the conditions under which a calculation can be inferred. The corrected questions state assumptions explicitly. Site-specific permits and procedures still govern operations.

### Evidence and limits

The AI-assisted review combined whole-bank automated checks with reading by subject and question family, targeted examination of high-risk wording, and independent checks of disputed points. It does not establish individual human approval of 6,000 questions. All numerical expressions were evaluated independently, with French number formatting, rounding, option units and key agreement checked. Arithmetic does not establish that every process assumption holds at a particular plant. The standard quiz projection was exercised offline. Related certificate courses already share material, especially OCaRE and OCaRE-UV. No new duplicate stems are accepted. The legacy cognitive-level labels and the reuse of possible answers across scenarios remain areas for later pedagogy review.

The OW-1 and OW-2 practice profiles were compared to available Québec certificate snapshots. The four practice lengths are 50, 35, 40 and 32 questions, with 180 minutes and a raw 60% threshold. Local checks covered 500 draws per profile and 161 possible score totals. Some drinking-water certification summary pages returned HTTP 403. This review does not newly certify their current question counts or weights. It makes no changes to practice formats, prices, products or access. OW-3 remains guidance only.

Reviewed sources include the [Québec drinking-water regulation](https://www.legisquebec.gouv.qc.ca/fr/document/rc/Q-2,%20r.%2040), especially articles 9, 11–14.1, 22, 29, 35.1, 36, 38–40, 43, 44 and 44.0.2 and annexes 1 and 4. See also the [October 2026 ministry guide](https://cdn-contenu.quebec.ca/cdn-contenu/environnement/eau-potable/qualite-eau-potable/guide-interpretation-reglement-qualite-eau-potable.pdf) pp. 48, 67–68 and 83–85, the [Québec workplace safety regulation](https://www.legisquebec.gouv.qc.ca/fr/document/rc/S-2.1,%20r.%2013), [CCHST chlorine](https://www.cchst.ca/oshanswers/chemicals/chem_profiles/chlorine.html) and [energy isolation](https://www.cchst.ca/oshanswers/hsprograms/lockout.html). The [municipal wastewater regulation](https://www.legisquebec.gouv.qc.ca/fr/document/rc/Q-2,%20r.%2034.1), CEAEQ sampling guides and Québec wastewater design chapters inform the OW review. Technical design guides are supporting references. The course configurations and individual edits identify additional sources.

## Reproduce the checks

Run offline from the repository root with locked dependencies, the safety preload and no database or service credentials. Keep all inputs, outputs and logs outside public paths.

```sh
node --require ./scripts/test-safety.cjs scripts/qc-technical-review.mjs --check
node --require ./scripts/test-safety.cjs --test scripts/qc-technical-review.test.mjs scripts/qc-bank.test.mjs scripts/qc-500.test.mjs scripts/qc-expansion-content.test.mjs content/qc-banks/ow-profiles.test.mjs
```

The checker verifies the original manifests first. It reconstructs each corrected question with the repository builder, checks both halves and the complete course, and validates lesson paths and storage sizes. Mismatched input, a duplicate target, changes to scoring fields, a new overlap or unexpected review status block verification. No command connects to a database.

## Staging reconciliation for Manus

1. Keep original import evidence separate. First complete the two baseline guides on the original revision, retaining the real `before` and `after` snapshots and original lesson readback. Resolve missing originals, aliases, duplicate numbers or version mismatches before continuing. Do not rerun a completed import.
2. For the review pass, use the exact Git revision containing these files. The optional offline export requires a new filename in an existing owner-only directory outside the checkout. Compare each before-image with the corresponding staged content. Do not run the delta through an append-only importer.

```sh
umask 077
PRIVATE_DIR="$(mktemp -d)"
node --require ./scripts/test-safety.cjs scripts/qc-technical-review.mjs --export "$PRIVATE_DIR/revisions.json"
```

3. The export contains the previous content and the proposed version for each changed question and each affected bank of notes. It includes no learners or credentials. Only in a separately authorized, disposable, private copy of staging, compare the exact baseline and apply those specific changes to matching records while retaining IDs. All changed questions must remain in review with null reviewer fields. Preserve untouched statuses, original data and commercial configuration. Never use this to overwrite a live bank. Do not reuse a reviewer identity from an older question.
4. Obtain independent readback after the rehearsal. Construct a private JSON object containing the original `before` (3,000) and `after` (6,000) arrays per the original guide, plus `candidate` (all 6,000 rows after corrections) with the same SQL fields and real IDs. Include `beforeNotes` and `candidateNotes`, each with the 12 actual rows containing `bankKey` and the JSON string `overviewsJson`. Preserve nulls and ordered choices. Never reconstruct missing evidence from this checkout.

```sh
node --require ./scripts/test-safety.cjs scripts/qc-technical-review.mjs --verify < "$PRIVATE_DIR/readback.json"
```

5. Require a zero exit and exact per-bank totals. Check the French study pages, unchanged preview membership, held access, saved attempts, scoring boundaries and all four OW pathways on the actual staging build. Keep financial and messaging services disabled. Record the reference, candidate revision, UTC time, totals and unresolved item numbers privately. Keep raw question material out of logs and tickets. The content decision above does not change learner access or authorize publication.
