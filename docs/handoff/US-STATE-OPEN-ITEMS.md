# US states: open items (tracked so nothing is lost)

Last updated 2026-12-06. A state is complete only when every verified level and stream has a bank or a recorded reason for none. Texas is tracked separately in TEXAS-OPEN-ITEMS.md.

## Banks built locally or staged (not yet imported)
- California: 3 banks, approved for release 2026-11-27 (Manus to import).
- Pennsylvania: wastewater treatment (approved), water distribution (approved), wastewater collection (approved for release 2026-11-27, Manus to import).
- Florida: water distribution (approved), water treatment (approved).
- New Mexico: wastewater collection, 250 (approved). Regulations questions in draft, GPT review only.
- Texas: wastewater Class C and Class D (approved). See TEXAS-OPEN-ITEMS.md.
- Wisconsin wastewater collection: build in progress.

## Queued routes by state

### California
- wastewater-collection (Suitable): Done: 295 questions (250 plus 45 added after checking the CWEA outline), reviewed
- water-distribution (Suitable): Done: 250 questions (State Water Board D1 outline), reviewed; dossier comparison with the US Class I package waived by the owner
- water-treatment (Narrow): Done: 280 questions (State Water Board T1 outline), reviewed; dossier comparison with the US Class I package waived

### Florida
- water-distribution (Narrow): Reviewed local: 150 questions (headings-only FL outline, no weights), reviewed by Opus, GPT-6.1 Sol and Gemini; dossier comparison not run; not imported or published
- water-treatment (Narrow): Draft source: 76 of 150 planned questions (56 conceptual, 20 calculations), batches 1–2; lint valid; incomplete, not reviewed or published

### Pennsylvania
- wastewater-collection (Suitable): Reviewed local: 250 questions; pending guarded import and publication
- water-distribution (Suitable): Reviewed local: 500 questions; pending guarded import and publication
- wastewater-treatment (Narrow): Queued
- water-treatment (Narrow): Queued

### North Carolina
- water-distribution (Narrow): Queued
- water-treatment (Narrow): Queued

### Illinois
- water-distribution (Narrow): Queued
- water-treatment (Narrow): Queued

### Michigan
- wastewater-treatment (Narrow): Queued
- water-distribution (Narrow): Queued
- water-treatment (Narrow): Queued

### Indiana
- water-distribution (Narrow): Queued
- water-treatment (Narrow): Queued

### Kentucky
- water-distribution (Narrow): Queued

### Louisiana
- water-distribution (Suitable): Queued
- water-treatment (Narrow): Queued

### Oklahoma
- water-distribution (Narrow): Queued

### Wisconsin
- wastewater-collection (Suitable): Queued
- wastewater-treatment (Suitable): Queued
- water-distribution (Narrow): Queued
- water-treatment (Narrow): Queued

### New Mexico
- wastewater-collection (Suitable): Queued
- wastewater-treatment (Suitable): Queued
- water-distribution (Suitable): Queued
- water-treatment (Suitable): Queued

### Utah
- water-distribution (Suitable): Queued
- water-treatment (Narrow): Queued

### Kansas
- wastewater-treatment (Narrow): Queued

### Mississippi
- water-distribution (Narrow): Queued

### Connecticut
- wastewater-collection (Narrow): Queued

### North Dakota
- water-distribution (Suitable): Queued
- water-treatment (Narrow): Queued

### New Hampshire
- wastewater-collection (Suitable): Queued
- wastewater-treatment (Narrow): Queued

### Delaware
- water-treatment (Narrow): Queued

### Vermont
- water-distribution (Narrow): Queued

## Held or deferred routes (not started; need research first)
- Kentucky | water-treatment | Hold
- Minnesota | water-distribution | Hold
- Minnesota | water-treatment | Defer
- Oklahoma | water-treatment | Defer
- Maryland | water-treatment | Defer
- Kansas | water-treatment | Defer
- Mississippi | water-treatment | Defer
- Nebraska | wastewater-treatment | Defer
- Nebraska | water-distribution | Hold
- Nebraska | water-treatment | Defer
- Delaware | wastewater-treatment | Defer
- Delaware | water-distribution | Hold

## Owner decisions
- 2026-12-06: Narrow is accepted as a release basis for every state. A Narrow bank states that it covers the published need-to-know categories only, with no exam weights or counts claimed.
- 2026-12-06: research is funded for the Hold and Defer routes. Each one needs a dossier before any bank is built.

## Open decisions for the owner
- Texas Class C: which version is live (the 402-question rewrite is in PR #313).
- Texas Class D: whether to accept the 12 remaining cue flags (PR #314).
- New York and Texas Classes A and B need official sources before any bank.
- New York and Texas Classes A and B need official sources before any bank.

## Status 2026-12-06 (second update)
- Utah water distribution D1: rebalanced to the official D1 allocation (Math 38, O&M 55, Rules 47, Pumps 33, Chemical Feed 37, Safety 40 of 250), with R309-300 rule items. Branch `claude/us-banks-tx-ut-la`.
- Louisiana water distribution: 20-item rules module from LAC 48:V Chapter 73 (official DOA compilation); 8 borderline items fixed. Same branch. Open: comparison with the US Class I distribution package; ABC criteria.
- Texas: Classes B and A wastewater and Classes C, B and A water banks built, pending TCEQ verification (see TEXAS-OPEN-ITEMS.md).
- Wisconsin Subclass SS (basic): PR #316.
- App wiring: 15 state banks registered as inactive courses on `claude/us-banks-tx-ut-la` (Wisconsin to be added after PR #316 merges). Nothing is live until the guarded import and owner release.
- Hold and Defer routes: research not started yet.

## Hold and Defer research (2026-12-06)
Each dossier now has a dated research update. Status by route:
- Narrow, buildable after one more read: Kentucky water treatment (manual tables of contents, 401 KAR 11:050); Nebraska water distribution and water treatment (Title 179 grade definitions); Delaware wastewater treatment (buildable now).
- Narrow possible, blocked on one document: Oklahoma water treatment (DEQ study guide, Appendices A and B); Maryland water treatment (ABC need-to-know criteria; abccert.org returned 503); Kansas water treatment (KDHE need-to-know sheets, 403); Nebraska wastewater treatment (confirm exam provider; possible WPI match).
- Hold, official pages refuse or missing: Minnesota water distribution and treatment (MDH pages 403); Mississippi water treatment (MSDH pages 404); Delaware water distribution (read 16 DE Admin Code 4463 next).
- Owner uploads that would unblock routes: MDH exam information and Class D/E study guides; KDHE Class I to IV water need-to-know sheets; MSDH requirements and PSI handbook; Oklahoma Water System Operations study guide.
