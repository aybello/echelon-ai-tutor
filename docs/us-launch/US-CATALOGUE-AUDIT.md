# US course catalogue audit · 20 December 2026

> **December 21 update** · All 200 state and subject selections now have at least one listed product. The two wastewater passes cover all 35 editions previously absent. The December 20 figures below remain a historical snapshot. Follow the [release check](RELEASE-CHECK.md) for current inventory, checkout, learner access and review requirements.

The [50-state review](US-STATE-REVIEW.md) gives the local scope and next check for each state. This audit covers four operator subjects in 50 states, with one row per state and subject. A row can contain several courses, a single pass can appear in multiple rows, and a match can cover just one grade.

**165 of 200 selections point to a product in the public inventory.** The other 35 have free guides and proposed paid wastewater editions. The two wastewater passes were absent from the inventory. The four new drinking-water connections are branch changes awaiting integration. Their underlying products already appear in the public feed.

| Subject | Match for at least one grade or program | Other independent practice | New guided practice | Held wastewater editions | Rows with a listed product |
| --- | ---: | ---: | ---: | ---: | ---: |
| Water treatment | 23 | 25 | 2 | 0 | 50 |
| Water distribution | 25 | 23 | 2 | 0 | 50 |
| Wastewater treatment | 10 | 27 | 0 | 13 | 37 |
| Wastewater collection | 9 | 19 | 0 | 22 | 28 |
| **Total** | **67** | **94** | **4** | **35** | **165** |

26 states have inventory for all four subjects, 13 have three and 11 have two. The [two passes in PR #417](WASTEWATER-COURSES.md) cover the 35 remaining selections across 24 states. Delaware, Hawaii, Montana, Nebraska and Virginia collection are operations practice only. Keep voluntary credentials distinct from state exams. Michigan projects a future state collection exam, and Vermont 1A and 1B are registration routes.

## Four new guides

| Selection | Local scope | Existing shared pass |
| --- | --- | --- |
| [Maryland treatment](MD-WATER-STUDY.md) | Treatment processes and Board classification | `abc-water-treatment` |
| [New Hampshire treatment](NH-WATER-STUDY.md) | Treatment Grades I–IV. Combined Grade I-A is separate. | `abc-water-treatment` |
| [New Hampshire distribution](NH-WATER-STUDY.md) | Distribution Grades I–IV. Combined Grade I-A is separate. | `abc-water-distribution` |
| [Virginia distribution](VA-WATER-STUDY.md) | Distribution experience may count toward Waterworks Classes 5 and 6. No separate distribution license was verified. | `abc-water-distribution` |

Each guide includes four worked cases, 16 public questions and an interactive calculation. Each optional bank lists 250 questions and costs US$129 for 12 months before applicable tax. An owner can use the same pass across its guides. The guide never selects a new entitlement or establishes a grade match.

## How to repeat the inventory check

From the repository root, save the public response outside the repository and run the local audit against that file.

```sh
audit_dir=$(mktemp -d)
curl --fail --silent --show-error https://echelonpass.com/api/trpc/stripe.getCommercialAvailability > "$audit_dir/inventory.json"
node --import tsx scripts/audit-us-catalogue.ts "$audit_dir/inventory.json" > "$audit_dir/coverage.json"
```

The [audit](../../scripts/audit-us-catalogue.ts) checks the state programme evidence, finder choices, products, US dollar prices, selected course and checkout state, practice, mock, flashcard and applicable formula links. The edition workspaces have integrated notes. Run without a file for an offline audit with unknown inventory. The script never contacts a payment service. Re-run after a release or a dated routing change such as Missouri's January 1, 2027 transition.

At 15:42:24 UTC on December 20, the feed included all 131 distinct products in 257 existing-product placements and excluded both proposed passes. This compares the branch to a public product count. It does not verify production routes, item text, payment fulfilment or regulator approval. The [state review](US-STATE-REVIEW.md) examines existing programme records and highlights gaps. The three linked water reviews include additional primary-source checks.

## Browser verification

Using local application code and the saved public inventory in an offline Chromium fixture at 360 × 850, we opened all 200 catalogue selections and all 292 direct pass paths. The 165 listed selections showed 257 product cards with the expected title, practice count, price and purchase control. The 35 held selections showed their free guide and no buy control, including on a direct pass link. All twelve New York grade exercises opened. No page errors or horizontal overflow appeared. The [guide browser tests](../../client/src/pages/USWaterStudy.browser.test.ts) also exercise the interactive model, quiz feedback and return to the selected pass.

## Integration and release

1. Integrate [PR #417](https://github.com/aybello/echelon-ai-tutor/pull/417) first. Retarget the water changes onto the resulting main branch. If #417 is squashed, replay only the water changes after `e3a31c345` and rerun checks.
2. Verify the deployed revision and the four local guides. Test return from the free quiz and cancellation, purchase once per shared bank in test mode, confirm the receipt returns to the intended state, and open another guide with the same pass. Confirm that no second purchase is offered to a signed-in owner.
3. Compare the [shared bank review](US-REFERENCE-BANK-REVIEW.md) with the served revision. Two ambiguous items, a repeated calculation and punctuation fixes have proposed replacements. The original release inputs remain pinned. Use the existing reviewed correction process for any affected live rows.
4. Follow the [wastewater release checks](WASTEWATER-COURSES.md#release-and-rollback-for-manus) before enabling either new pass. Preserve free guides while sales are off. Keep the New York draft bank outside these passes.
