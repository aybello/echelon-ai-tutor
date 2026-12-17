# Operator Academy pilot review

The 28 published courses remain non-credit pilots. The nine foundation courses serve US and Canadian learners. The Ontario catalogue includes 11 drinking-water courses and eight wastewater courses. No contact hours or approved CEUs are awarded. Opening an equipment model, completing a scenario or printing a learning record cannot confer credit.

## Proposed first reviews

These two courses demonstrate the different review routes and include both a field scenario and an equipment model. Confirm the current criteria, application form, eligibility and fee directly with the relevant authority before applying.

| Pilot | Review route to confirm | Evidence to demonstrate |
| --- | --- | --- |
| [Water Treatment Process Control and Optimization](https://echeloninstitute.ca/continuing-education/ceu-water-treatment-process-control) | [Ontario Director approval for drinking water](https://www.ontario.ca/page/director-approved-drinking-water-continuing-education-guide-training-providers) | Six modules. In module four compare individual filter readings, inspect the rapid gravity filter and choose a shift log entry. A passing final requires 24 of 30. |
| [Activated Sludge Troubleshooting and Solids Control](https://echeloninstitute.ca/continuing-education/ceu-activated-sludge-troubleshooting) | [OWWCO wastewater course length or CEU value review](https://owwco.ca/training-providers/) | Four modules. In module one vary the inventory boundary and inspect the return sludge line before interpreting the two solids ages. A passing final requires 16 of 20. This route cannot establish drinking-water approval. |

Both curricula currently identify edition `2026-09-24.1`. Record the release commit separately because the optional practice activities live in the client. A change to the client can affect the learner experience without changing a curriculum edition.

## Evidence to collect before submission

| Item | Available now | Outstanding evidence |
| --- | --- | --- |
| Scope and objectives | [Public course outlines](../shared/ceuCatalogueData.json) and module references | Export the selected course outline, learner prerequisites, jurisdiction and current references. Obtain a dated subject specialist review of the new exercises, answers, models and calculations. |
| Delivery and support | Guest preview, self-paced slides, saved progress, optional field checks and three ungraded scenarios | Name the qualified provider and instructor. Document qualifications, learner contact and escalation, response times and a sample two-way interaction. |
| Duration | The curriculum has planning estimates. The current player uses module completion. | Time representative learners through required work. Record interruptions and optional practice separately. Reconcile observed time with the applicable authority’s rules. Do not claim planning estimates or time spent in a model. |
| Verification | Server-issued final, server grading, resumable drafts, retries, optional course evaluation | Document identity verification beyond the self-entered operator ID, assessment controls, accommodations, retention and the evaluation review process. Supply a redacted sample record. |
| Completion | A passing final issues a pilot certificate. My learning displays current editions and links to certificates. | Compare each field with the current authority template. Keep a sample clearly marked as a pilot. Confirm the procedure for reissuing records and retrieving earlier editions. |
| Publication | Course-specific disclosures, update requests and non-credit wording | File any written decision, identifier, covered course edition, permitted value, jurisdiction and validity dates. Require a separate reviewed change before publishing a credit claim. |

Keep marking guides, private question banks, database exports, operator IDs and learner correspondence out of public review materials. Use synthetic accounts for demonstrations.

## Deployment checks for Manus

Deploy the API and web client from the same revision. The academy uses the existing CEU tables and adds the authenticated `ceu.myLearning` query. This change requires no schema migration. Keep the existing managed media available.

The web build includes 11 AI-generated illustrative photographs of water and wastewater operations. These replace nine title cards and two illustrations in the Academy. They depict fictional equipment and settings. The original managed artwork remains available as a fallback. No separate image upload is needed.

1. Open `/continuing-education` anonymously at phone width. Search for “solids retention”, open an outline, then clear the filters. Check the non-credit wording.
2. Visit `/continuing-education-demo?scenario=filter`, repeat with `solids` and `pumping`, and verify feedback, inspection, handover and the related course link. Test one run with WebGL disabled.
3. In staging, use two disposable accounts. Save a lesson, reopen it from My learning, and confirm that the second account cannot see it. Resume a draft exam from My learning and verify the selected answer. Check the passing certificate, print view and non-credit wording.
4. If verification fails, redeploy the previous matching API and client together. Preserve the learner records. No data rollback is necessary for the academy UI.
