# Six US courses checked on December 24, 2026

At 09:17–09:21 UTC the public Echelon US catalog, bank metadata and course inventory endpoints agreed on these learner-visible totals. Each bank matched its course key. All 90 public flashcard examples had a prompt, four distinct options, a valid answer position and an explanation. This read-only check used no customer account or database connection.

| Course | Visible | Calculations | Missing to 250 | Live topic notes | Default practice mock |
| --- | ---: | ---: | ---: | ---: | ---: |
| Texas Class D water | 120 | 15 | 130 | 0 of 8 | 60 |
| US Class I water treatment | 200 | 20 | 50 | 0 of 5 | 100 |
| US Class I water distribution | 198 | 18 | 52 | 0 of 4 | 100 |
| Pennsylvania wastewater Part I General | 122 | 29 | 128 | 9 of 9 | 100 |
| Florida water treatment Class C | 500 | 150 | 0 | 20 of 20 | 100 |
| Florida distribution Level 3 | 500 | 150 | 0 | 12 of 12 | 50 |

The last column describes the default Echelon mock in code. A learner selecting a regional or grade-specific form may see a different exam. The production inventory API reported 100 for every row. This revision uses [the mock specification](../../server/mockExamSession.ts) and takes the Texas quiz’s practice count from live metadata. It supplies [17 missing study notes](../../content/us-practice-250/water-overviews.json) only where a bank lacks a stored chapter. These changes do not change the tests, purchase rights or question banks.

See the [revised four-bank release and checks](../../content/us-practice-250/README.md#release-verification) for the tested package and post-deployment verification.

## Release sequence for Manus

1. Leave the two Florida banks at 500. The [Florida package](../../content/florida-expansion-20261224.json) starts at 151. The counts alone cannot establish which release or revisions are present.
2. The [four-bank package](../../content/us-practice-250/README.md) contains 360 additions. Its 26 module names match the four live banks. No normalized prompt in the additions matches any of the 15 public preview prompts for its destination. Compare the full destination banks for overlap, especially the two Class I originals unavailable in the checkout. The other Pennsylvania plan starts at 123 as well. Never apply both.
3. Run the existing read-only preflight in the configured destination. Resolve any changed inventory, hidden rows or collisions before a separately authorized release. After publication, use the same package’s verify mode to check appended rows and receipts.
4. Recheck the public product list, quiz metadata, course inventory, chapter notes, paid chapter selection and saved attempts after deployment. Check both default and regional mock options. A valid sample or matching total cannot certify the unseen items.

The shared [35 wastewater editions](WASTEWATER-COURSES.md) have a separate release. The two live pass counts were 228 treatment and 273 collection, versus 322 and 367 distinct prompts in the version 4 package. Pass counts combine editions. Confirm the enabled version and the 250 questions in each edition independently.

## Read-only checks

Use the US host at [Echelon Pass](https://echelonpass.com). The public procedures used were `stripe.getCommercialAvailability`, `quiz.getBankMeta`, `quiz.getCourseInventory`, `quiz.getModuleOverviews` and the signed-out `quiz.getQuestions` flashcard preview. Only summary counts are recorded here.

```sh
node --require ./scripts/test-safety.cjs scripts/us-practice-250.mjs
node --require ./scripts/test-safety.cjs scripts/florida-expansion-release.mjs
node --require ./scripts/test-safety.cjs --test scripts/us-practice-250.test.mjs scripts/florida-expansion-release.test.mjs
```
