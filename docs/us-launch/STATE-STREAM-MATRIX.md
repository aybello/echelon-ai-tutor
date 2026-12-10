# US State Operator Bank — Stream Coverage Matrix

Living tracker for the "all 50 states" practice-bank build. Updated as banks land.

## What this tracks

Every US state operator-certification program, covered across up to four **streams**:

| Code | Stream | Typical license names |
|------|--------|-----------------------|
| **WT** | Water treatment | water treatment plant operator, water supply, surface/groundwater |
| **WD** | Water distribution | water distribution operator |
| **WWT** | Wastewater treatment | wastewater/domestic wastewater treatment plant operator |
| **WWC** | Wastewater collection | wastewater collection system operator |

**Status values**
- `built` — practice bank authored, reviewed, and wired **inactive** in the registry (not priced, not activated, not published).
- `in-review` — generated and building clean; planted-error review in progress.
- `planned` — source/blueprint in hand, not yet generated.
- `not-offered` — the state issues no separate license for this stream (documented reason).
- `—` — not yet started.

Rule of thumb: **one foundation bank per stream**, split into multiple banks only where the state's own exam catalog clearly splits (e.g. Texas A/B/C/D grades, Kentucky surface vs groundwater). A higher grade that simply scales the same body of knowledge is covered by the one foundation bank.

## Coverage

| State | WT | WD | WWT | WWC | Notes |
|-------|----|----|-----|-----|-------|
| Texas (TX) | built | built | built | built | **4/4.** 15 banks across A/B/C/D grades + surface/ground/dist splits; TCEQ NTK-verified. |
| California (CA) | built | built | built | built | **4/4.** SWRCB T/D/WWT/collection. |
| Pennsylvania (PA) | built | built | built | built | **4/4.** Origin state; WD + collection active (released), WT + WWT inactive. |
| New Mexico (NM) | in-review | built | in-review | built | NMED WS (treatment) / DS (distribution) / WW (wastewater) / CS (collection). WT+WWT in wave-5 review → will be 4/4. |
| Delaware (DE) | built | built | built | — | Collection pending. Base-license + endorsement model (16 DE Admin. Code 4463). |
| Wisconsin (WI) | built | built | built | — | Collection (wastewater subclass) generated, not yet wired. |
| Florida (FL) | built | built | in-review | not-offered | Class A–D. WWT in wave-5 review. **No separate state wastewater-collection license** (handled within WWT operator scope). |
| Nebraska (NE) | built | built | in-review | — | WT (Title 179) + WWT (Title 197). Grade-IV water bank is distribution-focused. Collection pending. |
| Kentucky (KY) | built | built | — | — | WT split surface/groundwater. WWT + collection pending. |
| Utah (UT) | built | built | — | — | WWT + collection pending. |
| North Dakota (ND) | — | built | — | — | WD built. SG-WT treatment source was 503 (site down) — retry. WWT + collection pending. |
| Louisiana (LA) | — | built | — | — | WD built. NTK treatment/wastewater PDFs returned 403 — find alternate public source. |

**Regional shared cert**
- **NEWEA collection (New England)** — `newea-collection-grade-1`. The New England Water Environment Association administers a collection-system grade recognized across several New England states; counts toward collection coverage for those states pending per-state confirmation.

## Complete states (4/4): TX, CA, PA — plus NM on wave-5 merge.

## Known source blocks / quirks
- **Louisiana** LDH NTK PDFs → HTTP 403; need a public mirror or alternate outline.
- **North Dakota** SG-WT (treatment) → HTTP 503 (site down); retry later.
- **Florida** wastewater collection → not a separate state license (document as not-offered).
- **New Mexico** naming: "Water Supply" (WS) = treatment; "Distribution System" (DS) = distribution; "Public Wastewater Facility" (WW) = wastewater treatment; "Collection System" (CS) = collection.
- **Nebraska**: water "grades" (I–VI) and wastewater "grades" scale one knowledge body → one foundation bank per stream, not one per grade.

## Next up (pipeline)
1. Wire wave-5 (NM WT/WWT, FL WWT, NE WWT) inactive → NM reaches 4/4.
2. Collection foundation banks for DE, WI, NE (close out their 4th stream).
3. KY + UT wastewater treatment and collection.
4. ND + LA treatment and wastewater (resolve source blocks).
5. Open new states — target by population: NY, OH, GA, NC, MI, NJ, VA, WA, AZ, MA, IN, TN, MO, MD, CO, MN, SC, AL, LA(complete), OR, OK, CT, … through all 50.

*The daily scheduled task continues this build until every state's real exam catalog is either a bank or a documented reason.*
