# Study notes for 17 live courses that show none (December 2026)

These active courses had no study notes on the live site:

- **15 US state courses** (all 7 Texas, CA ×3, FL, LA, NM, PA, UT). Their notes were already written in `content/us-banks/<bank>/overviews.json`, but `scripts/push-us-overviews.mjs` was never run for them at activation.
- **2 Quebec courses** (`qc-opa-aqueduc`, `qc-ord-distribution`). The French notes are new, in `content/qc-banks/{opa,ord}/overviews.json`, and are written from each bank's reviewed questions.

## Review
- GPT Terra reviewed each course's notes, using that course's own checked question bank as the reference.
- 61 findings were accepted and applied. A separate GPT Terra pass then re-checked every replacement text, and the one gap it found (missing units) was fixed.
- Earlier proposals from another model that contradicted the checked banks or the regulations were rejected. Example: 30 TAC §30.340 confirms that related experience counts at 50% and that 20 training hours equal six months. Only five of that model's corrections, judged sound on review, remain in the US notes.

## Release (Manus)
Dry run first, then apply with the dry-run receipt:

    node scripts/push-us-overviews.mjs --banks ca-wastewater-collection-csm1,ca-water-distribution-d1,ca-water-treatment-t1,fl-water-treatment-c,la-water-distribution,nm-cs1-wastewater-collection,pa-wastewater-treatment-part1-general,qc-opa-aqueduc,qc-ord-distribution,tx-wastewater-a,tx-wastewater-b,tx-wastewater-d,tx-wastewater-treatment-c,tx-water-a,tx-water-b,tx-water-c,ut-water-distribution-d1 --evidence /private/notes-missing-dry-run.json
    # then the same command with --apply --baseline /private/notes-missing-dry-run.json and a new --evidence path

The script refuses if a bank's live modules differ from its source, and it bumps `contentVersion` only for banks it changes.
