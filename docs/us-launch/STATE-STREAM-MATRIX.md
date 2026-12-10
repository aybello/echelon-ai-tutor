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
| New Mexico (NM) | built | built | built | built | **4/4.** NMED WS (treatment) / DS (distribution) / WW (wastewater) / CS (collection). |
| Wisconsin (WI) | built | built | built | built | **4/4.** WI DNR; collection = Subclass SS. |
| Kentucky (KY) | built | built | built | built | **4/4.** WT split surface/groundwater; WWT + collection Classes I–IV (401 KAR 11). |
| Utah (UT) | built | built | built | built | **4/4.** WWT + collection Grades I–IV (R317-10, WPI/ABC Need-to-Know). |
| Delaware (DE) | built | built | built | not-offered | Single combined wastewater operator cert (Levels I–IV, 7 DE Admin. Code 7204); **no separate collection license**. Effectively complete (3 real streams). |
| Florida (FL) | built | built | built | not-offered | Class A–D. **No separate state wastewater-collection license** (within WWT operator scope). Effectively complete. |
| Nebraska (NE) | built | built | built | not-offered | WT (Title 179) + WWT (Title 197). Grade-IV water bank is distribution-focused. **Title 197 has no distinct collection operator grade** (collection-only systems are a facility classification). Effectively complete. |
| Ohio (OH) | built | built | built | built | **4/4.** Ohio EPA fields: Water Supply / Water Distribution / Water Reclamation / Wastewater Collection (OAC 3745-7; WPI/ABC exams). Built as state-labeled banks with OH rules modules. |
| North Carolina (NC) | built | built | built | built | **4/4.** WW-1…4 treatment + CS-1…4 collection (15A NCAC 08G); DW treatment + distribution (15A NCAC 18D). State-specific NTK. |
| Alaska (AK) | shared:ABC | shared:ABC | shared:ABC | shared:ABC | Uses WPI/ABC standardized exams since 2005 (all 4 streams). Covered by shared `abc-*` banks. |
| South Carolina (SC) | shared:ABC | shared:ABC | shared:ABC | shared:ABC | SCECB adopted WPI 2025 standardized exams (water treatment, distribution, biological wastewater Class D–A). Shared `abc-*`. |
| Arizona (AZ) | shared:ABC | shared:ABC | shared:ABC | shared:ABC | ADEQ uses WPI/ABC exams. Shared `abc-*`. |
| Montana (MT) | shared:ABC | shared:ABC | shared:ABC | shared:ABC | DEQ uses ABC standardized exams. Shared `abc-*`. |
| Washington (WA) | shared:ABC | shared:ABC | shared:ABC | shared:ABC | ABC develops all WA waterworks exams; WA wastewater also ABC. Shared `abc-*`. |
| New Jersey (NJ) | shared:ABC | shared:ABC | shared:ABC | shared:ABC | NJDEP licenses T/W/S/C via PSI on ABC Need-to-Know content (N.J.A.C. 7:10A training separate). Shared `abc-*`; NJ training/rules are a later supplement. |
| Virginia (VA) | shared:ABC | shared:ABC | shared:ABC | shared:ABC | DPOR Class 1–4 map to ABC national exam (accepts ABC exam scores). Shared `abc-*`; VA class mapping is a later supplement. |
| Massachusetts (MA) | shared:ABC | shared:ABC | shared:ABC | shared:ABC | Wastewater = ABC exams via AMP (257 CMR 2.00); DW = standardized WPI Need-to-Know (post-2025, 236 CMR 4). Shared `abc-*`. No separate MA collection license — collection sits within wastewater grades. |
| Colorado (CO) | shared:ABC | shared:ABC | shared:ABC | shared:ABC | CDPHE/CCWP administers ABC standardized exams; separate treatment (A–D) & distribution (1–4); collection 1–4; Class S small-system hybrid. Shared `abc-*`. |
| Tennessee (TN) | shared:ABC | shared:ABC | shared:ABC | shared:ABC | Fleming Training Center / PSI exams, ABC-based references (transitioning to TN formula manuals 2025; question base still ABC). Shared `abc-*`; revisit if TN moves to a distinct bank. |
| Indiana (IN) | todo (state) | todo (state) | todo (state) | todo (state) | **State-specific** (IDEM; 327 IAC 5-23 wastewater, 327 IAC 8-12 drinking water; Sacramento + IDEM manuals, 70% pass). Build. |
| Georgia (GA) | shared:ABC | shared:ABC | shared:ABC | shared:ABC | Ga. Board of Examiners (Ga. Comp. R. 750); exams via PSI on ABC/WPI Need-to-Know (water, distribution, wastewater, collection). Shared `abc-*`. |
| Missouri (MO) | shared:ABC | shared:ABC | shared:ABC | shared:ABC | MoDNR A/B/C/D exams map to ABC Need-to-Know (100 + 10 pretest); separate distribution 1–3. Shared `abc-*`. |
| Maryland (MD) | shared:ABC | shared:ABC | shared:ABC | shared:ABC | MDE Board of Waterworks & Waste Systems Operators; computer exams coordinated through ABC. Shared `abc-*`. |
| New York (NY) | todo (state) | todo (state) | shared:ABC | shared:ABC | **Mixed.** Drinking water = NY-specific program (NYSDOH 10 NYCRR) → build NY DW treatment + distribution; wastewater treatment + collection = ABC national exam (NYSDEC/NYWEA) → shared `abc-*`. |
| Minnesota (MN) | todo (state) | todo (state) | todo (state) | todo (state) | **State-specific** (MDH drinking water Class A–E; MPCA wastewater facility + collection; MN Water Works Operations Manual, not ABC). Build. |
| Michigan (MI) | built | built | built | not-offered | **Effectively complete.** DW treatment (1976 PA 399) + distribution; municipal wastewater Class A–D (Part 41 NREPA; Class A/B are essay-format — MC bank best for C/D). No separate collection license. |
| Illinois (IL) | built | built | built | built | **Effectively 4/4.** `il-water-supply` is a combined treatment+distribution cert (Part 681 — IL issues no distribution-only cert), so it covers WT and WD; `il-wastewater-treatment` (Class 1–4) + `il-wastewater-collection` (Part 380). |
| North Dakota (ND) | — | built | — | — | WD built. SG-WT treatment source was 503 (site down) — retry. WWT + collection pending. |
| Louisiana (LA) | — | built | — | — | WD built. NTK treatment/wastewater PDFs returned 403 — find alternate public source. |

**Regional shared cert**
- **NEWEA collection (New England)** — `newea-collection-grade-1`. The New England Water Environment Association administers a collection-system grade recognized across several New England states; counts toward collection coverage for those states pending per-state confirmation.

## Shared-provider strategy (ABC / WPI) — efficiency lever for the long tail

A large bloc of states do **not** write their own operator exam; they administer the **Association of Boards of Certification (ABC) / Water Professionals International (WPI)** standardized exams, built on ABC/WPI **Need-to-Know Criteria**. The exam content is essentially the same nationwide; only the state licensing rules, class names and point-score classifications differ. Verified so far:
- **New York** — wastewater = ABC national exam (NYSDEC/NYWEA administer); drinking water is a separate NY program.
- **Georgia** — own board/classes (Ga. Comp. R. 750-3/750-4) but study content is ABC/WPI Need-to-Know.
- **Ohio, Utah** — ABC/WPI exams via WPI, with state rules (OAC 3745-7 / R317-10). *(Built as state-labeled banks already; the content base is ABC.)*

**Plan for ABC/WPI states:** build **one shared ABC/WPI bank per stream** grounded in the ABC Need-to-Know Criteria, then map each ABC state's stream to the shared bank in the US config and mark the matrix cell `shared:ABC/WPI`. This replaces ~30 near-duplicate state builds. Build **state-specific** banks only where the state publishes its own NTK/outline (TX TCEQ, CA SWRCB, NC, NY drinking water, etc.).

**Shared ABC/WPI bank family — BUILT (registered inactive, 250 items each):**
- `abc-water-treatment`, `abc-water-distribution`, `abc-wastewater-treatment`, `abc-wastewater-collection` — multi-state reference banks (stateCode `US`), WPI/ABC Need-to-Know task domains, no state rules. Adopting states add their own licensing-rules supplement + the WPI Program-Specific Module (10–20 local questions).

**Verified WPI/ABC-exam states** (use the shared banks for the relevant streams; a thin state-rules module is a later pass): **AK, SC, AZ, MT, WA, NJ, VA, MA, CO, TN, MO, MD, GA** (all four core streams), plus **OH** (built state-labeled), **NY** (wastewater only; drinking water is NY-specific). WPI reports 40+ state certifying authorities use these exams — the rest of the long tail resolves to `shared:ABC/WPI` as each is confirmed from its official page.

**Confirmed state-specific (own exam/NTK — build these):** TX, CA, NC, IL, MI (built/effective); IN, MN, NY-drinking-water (todo). Plus the originally-built set (PA, NM, WI, KY, UT, DE, FL, NE).

*(Product mapping of a shared bank to specific US state pages touches US_STATE_CONFIGS/`sharedUSCourses`; that wiring is a later design pass. The authored content is reusable regardless of mapping. Everything stays inactive.)*

## Complete states
- **Full 4/4:** TX, CA, PA, NM, WI, KY, UT, OH, NC.
- **Effectively complete** (every license the state actually issues is built; the 4th stream is not a separate license): DE, FL, NE.

## Known source blocks / quirks
- **Louisiana** LDH NTK PDFs → HTTP 403; need a public mirror or alternate outline.
- **North Dakota** SG-WT (treatment) → HTTP 503 (site down); retry later.
- **Florida** wastewater collection → not a separate state license (document as not-offered).
- **New Mexico** naming: "Water Supply" (WS) = treatment; "Distribution System" (DS) = distribution; "Public Wastewater Facility" (WW) = wastewater treatment; "Collection System" (CS) = collection.
- **Nebraska**: water "grades" (I–VI) and wastewater "grades" scale one knowledge body → one foundation bank per stream, not one per grade.

## Next up (pipeline)
1. Close partial started states: ND + LA treatment and wastewater (resolve source blocks — LA NTK 403, ND SG-WT 503).
2. Open new states — target by population: NY, OH, GA, NC, MI, NJ, VA, WA, AZ, MA, IN, TN, MO, MD, CO, MN, SC, AL, OR, OK, CT, … through all 50.
3. For each new state, verify the real stream catalog first (how many licenses, treatment vs distribution vs collection split) before generating.

*The daily scheduled task continues this build until every state's real exam catalog is either a bank or a documented reason.*
