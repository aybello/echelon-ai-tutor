# Illinois and Kansas water supply

## Superseded insertion candidate for the current live target

Both live banks already contain 500 questions from completed extension releases. Do not run this candidate's preflight, publish or verify database modes against the current target. Preserve all existing rows, numbering, metadata and receipt histories. This release needs no question inserts.

| Bank | Installed release key (saved execution evidence) | Installed package SHA-256 |
| --- | --- | --- |
| `il-water-supply` | `us-practice-il-20261224` | `7e577ebf9ef9c2e8cf082d4964454b78cbe903a358129284193eb05b69d8996a` |
| `ks-water-supply` | `us-practice-ks-20261224` | `d43686a209a8dda82f13d65a404efa036106448f833a3bd7b38e7db682aed26c` |

Candidate release key `us-il-ks-500-20261226` and assembled SHA-256 `785f6679008c282e58bf4e3f6987239d2a5ac7a05df6f2680a9a8c871b7e4300` identify archived authored selections only. They are not installed provenance. Matching public totals do not verify candidate receipts.

The December 26 reconciliation review records completed publish and repeat-verification receipts in `us500-live-import-20261226`: `remaining-{il,ks}-publish-result.json`, `remaining-{il,ks}-repeat-verification.json`, `inventory-final.json`, `public-final.json` and `preservation-final.json`. These are saved execution evidence, not a fresh production check. Keep the completed release identities when reconciling them.

## Retained candidate and offline checks

This candidate was designed to add 250 questions per state at numbers 251–500 to a 250-row baseline. Those slots are now occupied by a different completed cohort. Each state has one water supply bank shared by its treatment and distribution paths. Grade and stream links do not each receive an independent set of 500 questions.

| Candidate projection per state | Concepts | Calculations | Total |
| --- | ---: | ---: | ---: |
| Original | 192 | 58 | 250 |
| Candidate addition | 158 | 92 | 250 |
| Projected combined | 350 | 150 | 500 |

Keep the selections and offline tools for later review. From a reviewed checkout with Node 22 and installed development dependencies, `node scripts/us-il-ks-500.mjs` rebuilds the candidate offline with no database mode. Its digest validates that candidate, not the installed bank. The guarded local MySQL rehearsal remains available only for a disposable obsolete-baseline fixture.

The reconstruction review found 21 Illinois candidate prompts already present in the completed bank. Do not renumber the whole candidate to 501–750. Any future release needs separate selection against the full current bank, duplicate and concept-overlap review, fresh numbering or an exact-before-image correction process, and its own receipts. Never remove guards, delete current rows or relabel receipts to make this candidate pass.

Each course covers 12 modules. The independent practice setting stays at 100 questions. Five disjoint offline draws demonstrate pool capacity; later random sessions can overlap. State agencies have not endorsed these questions or confirmed this as their exact test specification.

## Content review

- The [Illinois EPA operator FAQs](https://epa.illinois.gov/topics/drinking-water/operator-certification/faqs.html) cover classes, training, documentation, renewal and certification. The hands-on experience scenarios use the existing [Illinois review of Part 681.500](../../docs/us-launch/state-dossiers/il-water-treatment.md). The state code page was unavailable during the candidate review. Nine exact-version display corrections replace unrelated wastewater or unsupported classification material at 8 and 11–18. Existing clarifications at 3 and 4 remain in force.
- The [Kansas operator certification regulations](https://www.kdhe.ks.gov/DocumentCenter/View/5199/Operator-Certification-Amended-Regulations---Effective-8-31-01-PDF) covering K.A.R. 28-16-30 through 34 and 36 support the certification questions. The 80 existing display corrections stay in place. See the [Kansas format review](../../docs/us-launch/MN-KS-ABC-WATER.md).
- Candidate review covered state fit, distractors, answer keys, steps, units and rounding. Two independent passes rechecked all 184 candidate calculations. The assembler screens against original and displayed rows, but omits the competing completed extension cohort. Each answer position occurs 62 or 63 times per candidate addition. Donor reuse and rewritten educational content require separate review.
- Fresh learner reads apply exact-version corrections after code deployment, independently of candidate insertion. Stored rows, issued mock snapshots, scoring and attempts stay intact. Retain verified-owner recovery and the existing version 1 mock profile without module targets. Keep the 500-question count targets and validate the learner experience against the completed banks.
