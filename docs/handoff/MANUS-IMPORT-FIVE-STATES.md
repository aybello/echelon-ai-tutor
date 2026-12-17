# Manus: import the five-state US practice banks (CO, IA, MS, MO, VT)

Owner instruction (2026-12-17): import these 20 banks into production so they can be sold. The owner has authorized them for sale. Do not merge or deploy without the owner's written approval in the PR thread.

PR: #377, branch `claude/us-five-states`, commit `99fcb4ba1` or later.

## Why
These five states had no course at all. Each bank is 250 practice questions: a short state-rules module, written only from recorded official facts, plus shared general questions. Claude Opus 5.5 wrote them and Claude Fable 5.2 reviewed them; see each bank's `REVIEW-RESULT.md`. No human expert has reviewed them, and the owner accepted that on 2026-12-17.

The app side is already done in PR #377. The banks are active courses, listed on their state pages, priced in USD and in `US_COMMERCIAL_RELEASE_KEYS`. Checkout sells a bank only once its live questions exist, so **this import is the only remaining step before customers can buy**.

## Banks to import
All are under `content/us-banks/<bank>/`, each with `config.json`, `manifest.json`, `questions/bank-250.json`, `source/` and `REVIEW-RESULT.md`. Each manifest's `sha256` matches its question file (checked when this note was written).

| Bank | Questions | Calculations | bank-250.json sha256 |
|---|---|---|---|
| `co-water-treatment` | 250 | 58 | `8e46eab11d6fb064…` |
| `co-water-distribution` | 250 | 60 | `6250c34da955657a…` |
| `co-wastewater-treatment` | 250 | 61 | `bfae4dc7a8321298…` |
| `co-wastewater-collection` | 250 | 63 | `044c567d4a9f8ef6…` |
| `ia-water-treatment` | 250 | 58 | `32e1282836a5f138…` |
| `ia-water-distribution` | 250 | 60 | `43d0624143a77a86…` |
| `ia-wastewater-treatment` | 250 | 61 | `296855634f579363…` |
| `ia-wastewater-collection` | 250 | 63 | `e3a36f3ed0bf0c8b…` |
| `ms-water-treatment` | 250 | 58 | `abecb1715db71f9f…` |
| `ms-water-distribution` | 250 | 60 | `040993e07a070e29…` |
| `ms-wastewater-treatment` | 250 | 61 | `7750bea1de663471…` |
| `ms-wastewater-collection` | 250 | 63 | `36c081625fe07b3d…` |
| `mo-water-treatment` | 250 | 58 | `45db9cd3f0eb9a05…` |
| `mo-water-distribution` | 250 | 60 | `6aa451ccff12d4a5…` |
| `mo-wastewater-treatment` | 250 | 61 | `34fe9ef245882e80…` |
| `mo-wastewater-collection` | 250 | 63 | `a2e652031232da6d…` |
| `vt-water-treatment` | 250 | 58 | `b0dc992604fcd02d…` |
| `vt-water-distribution` | 250 | 60 | `84a88a5144a2ac20…` |
| `vt-wastewater-treatment` | 250 | 61 | `084d33b78858f9d5…` |
| `vt-wastewater-collection` | 250 | 63 | `dd29cc04bfd574ad…` |

Total: 5,000 questions.

## Steps
1. Check out the PR branch at the commit above. Confirm each manifest `sha256` matches its `questions/bank-250.json`. Record the result.
2. Run `node scripts/us-bank.mjs check <bank>` for all 20 banks. All must pass. Record the output.
3. Use the existing guarded release tooling. The closest pattern is `scripts/all-banks-activation-release.mjs` with `scripts/lib/allBanksActivation.mjs` (December 12 release). That script pins its own release key, approved counts and review-set digest, so add a new release (for example `five-state-banks-20261217`) with these 20 keys and counts rather than editing the December 12 one. Keep its guarantees: additive only; no customer reads, grants, updates or deletes; an intent receipt; and read-back verification.
4. Run `--mode=dry-run`, then `--mode=preflight`. Paste both outputs into the PR. Stop if either fails.
5. After the owner approves in the PR thread, run `--mode=publish` and the read-back verification. Record the counts written per bank: 250 each, 5,000 in total.
6. Confirm that a Colorado course page (for example `/us/states/colorado`) lists the new courses and that the price shows (US$79 for most; US$129 for `vt-water-treatment` and `vt-wastewater-collection`). Do not make a real purchase.

## Merge order
PRs #377, #378 (Missouri January 1 switch) and #379 (Mississippi and Oregon Class I links) all change the course-finder counts in `client/src/lib/courseFinder.test.ts`. Whichever merges second needs those numbers re-run and updated. Behavior is not affected.

## Do not
- Do not edit question content. If you find a problem, list the bank and question number in the PR and continue.
- Do not change prices, checkout, entitlements or access control beyond what PR #377 already contains.
- Do not touch other banks or earlier releases.
- Do not merge or deploy without the owner's approval in the PR thread.

## Report back
The PR comment should include: the checksum check, the `check` output for all 20 banks, the dry-run and preflight output, the publish and read-back counts (after approval), and any bank that failed, with the reason.
