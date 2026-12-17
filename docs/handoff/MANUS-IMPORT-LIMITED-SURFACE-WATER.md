# Manus: import and release the Ontario Limited System Surface Water course

The owner approved this course for sale at CA$49 (same band as OIT) on 2026-12-17. The code on this branch registers the course as active. It must not be deployed until the questions are imported, or the pages show an empty bank.

## What to import
- Bank key: `limited-surface-water`
- Questions: `content/on-banks/limited-surface-water/questions/bank-500.json` (500 questions: 340 conceptual, 160 calculations). Use the manifest's sha256 to confirm the file.
- Study notes: `content/on-banks/limited-surface-water/overviews.json`. `scripts/push-us-overviews.mjs` now reads this folder for this bank key. Dry-run first.
- Review record: `content/on-banks/limited-surface-water/REVIEW-RESULT.md` (four Fable 5.2 review passes; no human review).

## Steps
1. Dry-run the question import for `limited-surface-water` with the repo's guarded import tooling. Record the output.
2. Import the 500 questions, then confirm the live count is 500. Checkout needs at least 100.
3. Push the study notes (dry run, then apply).
4. Deploy this branch's code: course registry, product, pricing, pages at `/limited-surface-water`, `-mock` and `-flashcards`, Teams Flex option and subscription bundles.
5. Smoke test:
   - The practice page loads questions.
   - The mock exam starts.
   - The flashcards load.
   - Checkout opens at CA$49.
   - Teams Flex lists "Limited System Surface Water" at the OIT band price.

## Do not
- Change any question content.
- Change prices other than this course.
- Deploy the course code before the import is confirmed.
