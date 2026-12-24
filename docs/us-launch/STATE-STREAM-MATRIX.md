# US State Operator Bank — Stream Coverage Matrix

This tracker records historical practice-bank plans. For current wastewater listings and a repeatable check, see [US wastewater catalogue routes](./WASTEWATER-ROUTES.md). A `shared:ABC` entry here records an authoring assumption. Verify each program and grade in the [routing code](../../shared/usExamRouting.ts) before recommending a course.
**Rationale & decision log:** see [`STATE-BANK-RATIONALE.md`](./STATE-BANK-RATIONALE.md) for *why* each choice was made.

## What this tracks

Every US state operator-certification program, covered across up to four **streams**:

| Code | Stream | Typical license names |
|------|--------|-----------------------|
| **WT** | Water treatment | water treatment plant operator, water supply, surface/groundwater |
| **WD** | Water distribution | water distribution operator |
| **WWT** | Wastewater treatment | wastewater/domestic wastewater treatment plant operator |
| **WWC** | Wastewater collection | wastewater collection system operator |

**Status values**
- `listed` — the catalogue includes independent practice for this stream.
- `staged` — local content remains outside the catalogue pending review and import.
- `unmapped` — a program exists and its course mapping remains open.
- `built` — practice bank authored, reviewed, and wired **inactive** in the registry (not priced, not activated, not published).
- `in-review` — generated and building clean; planted-error review in progress.
- `planned` — source/blueprint in hand, not yet generated.
- `local bank` — bank authored and passing the repo checks in `content/us-banks/`, but not yet human-reviewed; the CO/IA/MS/MO/VT banks are wired and owner-authorized for sale, pending the production import.
- `not-offered` — the state issues no separate license for this stream (documented reason).
- `—` — not yet started.

Rule of thumb: **one foundation bank per stream**, split into multiple banks only where the state's own exam catalog clearly splits (e.g. Texas A/B/C/D grades, Kentucky surface vs groundwater). A higher grade that simply scales the same body of knowledge is covered by the one foundation bank.

## Coverage

| State | WT | WD | WWT | WWC | Notes |
|-------|----|----|-----|-----|-------|
| Texas (TX) | built | built | built | built | **4/4.** 15 banks across A/B/C/D grades + surface/ground/dist splits; TCEQ NTK-verified. |
| California (CA) | built | built | built | built | **4/4.** Every grade: T1–T5 (T5 is an oral exam review), D1–D5, wastewater I–V, CWEA collection 1–4. |
| Pennsylvania (PA) | built | built | built | built | **4/4.** Origin state; WD + collection active (released), WT + WWT inactive. |
| New Mexico (NM) | built | built | built | built | **4/4.** NMED WS (treatment) / DS (distribution) / WW (wastewater) / CS (collection). |
| Wisconsin (WI) | built | built | built | built | **4/4.** WI DNR; collection = Subclass SS. |
| Kentucky (KY) | built | built | built | built | **4/4.** WT split surface/groundwater; WWT + collection Classes I–IV (401 KAR 11). |
| Utah (UT) | built | built | built | built | **4/4.** WWT + collection Grades I–IV (R317-10, WPI/ABC Need-to-Know). |
| Delaware (DE) | built | built | built | not-offered | Single combined wastewater operator cert (Levels I–IV, 7 DE Admin. Code 7204); **no separate collection license**. Effectively complete (3 real streams). |
| Florida (FL) | built | built | built | not-offered | Water Classes A–D, distribution Levels 1–3 and wastewater Classes A–D each have a course. **No separate state wastewater-collection license** (within WWT operator scope). Effectively complete. |
| Nebraska (NE) | built | built | built | not-offered | WT (Title 179) + WWT (Title 197). Grade-IV water bank is distribution-focused. **Title 197 has no distinct collection operator grade** (collection-only systems are a facility classification). Effectively complete. |
| Oklahoma (OK) | built | built | built | built | **4/4.** OK DEQ waterworks / distribution tech / wastewater works / collection tech (OAC 252:710, levels A–D). |
| North Dakota (ND) | built | built | built | built | **4/4.** ND DEQ four tracks (NDAC 33.1-19): WT, WD, WWT, collection. |
| Kansas (KS) | built | built | built | not-offered | **Effectively complete.** KDHE water supply (combined treatment+distribution, Small/Class 1–4) + wastewater (K.A.R. 28-16); no separate collection certificate. |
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
| Colorado (CO) | local bank | local bank | local bank | local bank | 2026-12-17: `co-water-treatment`, `co-water-distribution`, `co-wastewater-treatment`, `co-wastewater-collection` built (CDPHE/CCWP facts + shared general pools). WPI exams confirmed but no class crosswalk, so independent practice. owner-authorized for sale 2026-12-17 (wired, USD priced; production import still needed); reviewed by Claude Fable 5.2 (2026-12-17), no human review yet. |
| Tennessee (TN) | shared:ABC | shared:ABC | shared:ABC | shared:ABC | Fleming Training Center / PSI exams, ABC-based references (transitioning to TN formula manuals 2025; question base still ABC). Shared `abc-*`; revisit if TN moves to a distinct bank. |
| Indiana (IN) | built | built | built | not-offered | **Effectively complete.** WT grades + DSS/DSM/DSL distribution (327 IAC 8-12); municipal wastewater I-SP…IV (327 IAC 5-23). No separate IN collection license (classified within the treatment facility). |
| Georgia (GA) | shared:ABC | shared:ABC | shared:ABC | shared:ABC | Ga. Board of Examiners (Ga. Comp. R. 750); exams via PSI on ABC/WPI Need-to-Know (water, distribution, wastewater, collection). Shared `abc-*`. |
| Missouri (MO) | local bank | local bank | local bank | local bank | 2026-12-17: `mo-water-treatment` (D-A), `mo-water-distribution` (System 1-3), `mo-wastewater-treatment` (D-A), `mo-wastewater-collection` (MWEA voluntary A-D) built. WPI exams start 2027-01-01 (DW D = WPI WT I; Distribution 1 = WPI WD II). owner-authorized for sale 2026-12-17 (wired, USD priced; production import still needed); reviewed by Claude Fable 5.2 (2026-12-17), no human review yet. |
| Maryland (MD) | shared:ABC | shared:ABC | shared:ABC | shared:ABC | MDE Board of Waterworks & Waste Systems Operators; computer exams coordinated through ABC. Shared `abc-*`. |
| New York (NY) | listed | listed | staged | unmapped | The [wastewater treatment draft](../../content/us-banks-v2/ny-wastewater-treatment/BUILD-NOTES.md) spans eight grades. NYWEA offers separate voluntary collection grades 1–4. Neither wastewater stream has a listed course. |
| Minnesota (MN) | built | built | built | built | **4/4.** `mn-water-supply` is a combined MDH Class A–E cert (covers WT+WD); MPCA wastewater facility Class A–D + Type S collection (Minn. R. 9400). |
| Michigan (MI) | built | built | built | not-offered | **Effectively complete.** DW treatment (1976 PA 399) + distribution; municipal wastewater Class A–D (Part 41 NREPA; Class A/B are essay-format — MC bank best for C/D). No separate collection license. |
| Illinois (IL) | built | built | built | built | **Effectively 4/4.** `il-water-supply` is a combined treatment+distribution cert (Part 681 — IL issues no distribution-only cert), so it covers WT and WD; `il-wastewater-treatment` (Class 1–4) + `il-wastewater-collection` (Part 380). |
| Louisiana (LA) | built | built | built | built | **4/4.** LDH five categories, Classes 1–4 (Water Production/Treatment/Distribution, Wastewater Treatment/Collection). |
| Alabama (AL) | shared:ABC | shared:ABC | shared:ABC | shared:ABC | All ADEM exams are WPI/ABC standardized national exams via PSI (70% pass). Shared `abc-*`. |
| Oregon (OR) | shared:ABC | shared:ABC | shared:ABC | shared:ABC | DEQ wastewater = ABC/WPI standardized (SWWS + I–IV); drinking water (OHA) standardized. Shared `abc-*`. |
| Connecticut (CT) | shared:ABC | shared:ABC | shared:ABC | shared:ABC | DPH water = ABC/WPI standardized (PSI); DEEP wastewater Class I–IV computer exams ABC/AMP. Shared `abc-*`. |
| Iowa (IA) | local bank | local bank | local bank | local bank | 2026-12-17: `ia-water-treatment`, `ia-water-distribution`, `ia-wastewater-treatment` (IAC 567 Ch. 81 grades incl. IL and W), `ia-wastewater-collection` (IAWEA voluntary 1-4) built. No WPI class match confirmed. owner-authorized for sale 2026-12-17 (wired, USD priced; production import still needed); reviewed by Claude Fable 5.2 (2026-12-17), no human review yet. |
| New Hampshire (NH) | shared:ABC | shared:ABC | shared:ABC | shared:ABC | NHDES / NEIWPCC; WPI-based computer exams via PSI. Shared `abc-*`. |
| Maine (ME) | shared:ABC | shared:ABC | shared:ABC | shared:ABC | MEDEP / NEIWPCC; customized exams in conjunction with WPI, via PSI. Shared `abc-*`. |
| Mississippi (MS) | local bank | local bank | local bank | local bank | 2026-12-17: `ms-water-treatment` (MSDH D-A, Bureau-written exams), `ms-water-distribution` (Class E), `ms-wastewater-treatment` (MDEQ I-IV, WPI from 2026, no crosswalk), `ms-wastewater-collection` (voluntary I-C/II-C) built. owner-authorized for sale 2026-12-17 (wired, USD priced; production import still needed); reviewed by Claude Fable 5.2 (2026-12-17), no human review yet. |

| Nevada (NV) | shared:ABC | shared:ABC | shared:ABC | shared:ABC | Drinking water Grade 1 only in each stream. [NWEA](https://www.nvwea.org/needtoknow) supports treatment Grades II–IV and voluntary collection Grades 1–4. Check current edition. |
| Idaho (ID) | shared:ABC | shared:ABC | shared:ABC | shared:ABC | IDOPL Board of DW & WW Professionals (IDAPA 24.05.01); applications require ABC Testing scores (Class III+). Shared `abc-*`. |

| Vermont (VT) | local bank | local bank | local bank | local bank | 2026-12-17: `vt-water-treatment` (Classes 2-4; 1A/1B are registration-only), `vt-water-distribution` (Class D, customized WPI), `vt-wastewater-treatment` (OPR Domestic I-V), `vt-wastewater-collection` (NEWEA voluntary) built. owner-authorized for sale 2026-12-17 (wired, USD priced; production import still needed); reviewed by Claude Fable 5.2 (2026-12-17), no human review yet. |
| Hawaii (HI) | shared:ABC | shared:ABC | shared:ABC | not-offered | HI DOH Board of Certification ABC exams (HAR Title 11 Ch 61, grades 1–4); SDWB water via PSI/ABC. No separate HI collection cert. Shared `abc-*`. |
| South Dakota (SD) | shared:ABC | shared:ABC | shared:ABC | shared:ABC | SD DANR exams supplied by ABC/WPI via PSI (ARSD 74:21). Shared `abc-*`. |
| Wyoming (WY) | shared:ABC | shared:ABC | shared:ABC | shared:ABC | WY DEQ ABC/WPI standardized exams via ABC/PSI (water treatment, distribution, wastewater treatment, collection, well, small system). Shared `abc-*`. |

| West Virginia (WV) | built | built | built | not-offered | **Effectively complete.** wv-water-treatment, wv-water-distribution (W. Va. Code 16-1-9G), wv-wastewater-treatment (64 CSR 5). Wastewater classes I–IV/C/H/HR/S; collection is a defined facility, not a separate certificate. |
| Rhode Island (RI) | shared:ABC | shared:ABC | built | not-offered | **Complete.** DW shared:ABC (WPI-ABC); ri-wastewater-treatment built (RI DEM Board, RIGL 42-17.4). Certificate matches treatment-facility grade; no separate collection grade. |
| Arkansas (AR) | shared:ABC | shared:ABC | built | not-offered | **Complete.** DW shared:ABC (ADH); ar-wastewater-treatment built (ADEQ Rule 3 / 8 CAR 22). Licensing is treatment-plant-based; collection certification is a voluntary AWEA offering, not a mandatory state license. |

**Regional shared cert**
- **NEWEA collection (New England)** — `newea-collection-grade-1`. The New England Water Environment Association administers a collection-system grade recognized across several New England states; counts toward collection coverage for those states pending per-state confirmation.

## Shared-provider strategy (ABC / WPI) — efficiency lever for the long tail

A large bloc of states do **not** write their own operator exam; they administer the **Association of Boards of Certification (ABC) / Water Professionals International (WPI)** standardized exams, built on ABC/WPI **Need-to-Know Criteria**. The exam content is essentially the same nationwide; only the state licensing rules, class names and point-score classifications differ. Verified so far:
- **Georgia** — own board/classes (Ga. Comp. R. 750-3/750-4) but study content is ABC/WPI Need-to-Know.
- **Ohio, Utah** — ABC/WPI exams via WPI, with state rules (OAC 3745-7 / R317-10). *(Built as state-labeled banks already; the content base is ABC.)*

**Plan for ABC/WPI states:** build **one shared ABC/WPI bank per stream** grounded in the ABC Need-to-Know Criteria, then map each ABC state's stream to the shared bank in the US config and mark the matrix cell `shared:ABC/WPI`. This replaces ~30 near-duplicate state builds. Build **state-specific** banks only where the state publishes its own NTK/outline (TX TCEQ, CA SWRCB, NC, NY drinking water, etc.).

**Shared ABC/WPI bank family — BUILT (registered inactive, 250 items each):**
- `abc-water-treatment`, `abc-water-distribution`, `abc-wastewater-treatment`, `abc-wastewater-collection` — multi-state reference banks (stateCode `US`), WPI/ABC Need-to-Know task domains, no state rules. Adopting states add their own licensing-rules supplement + the WPI Program-Specific Module (10–20 local questions).

**Historical shared bank candidates** include AK, SC, AZ, MT, WA, NJ, VA, MA, CO, TN, MO, MD, GA and OH. The [New York evidence](../../content/us-banks-v2/_ny-ladder-sources/NY-LADDER-BRIEF.md) identifies ABC exams but leaves the WPI class mappings open for both wastewater streams.

**Confirmed state-specific (own exam/NTK — all built):** TX, CA, NC, IL, MI, IN, MN, NY (drinking water), OK, ND, LA, KS, WV, RI (wastewater), AR (wastewater). Plus the originally-built set (PA, NM, WI, KY, UT, DE, FL, NE).

*(Product mapping of a shared bank to specific US state pages touches US_STATE_CONFIGS/`sharedUSCourses`; that wiring is a later design pass. The authored content is reusable regardless of mapping. Everything stays inactive.)*

## Historical authoring summary
- **New York (1)** has open treatment and collection work. Verify grades 1–4 and 1A–4A separately for treatment.
- **Built — full 4/4 (13):** TX, CA, PA, NM, WI, KY, UT, OH, NC, MN, OK, ND, LA.
- **Built — complete for every license the state issues (11):** DE, FL, NE, IL, MI, IN, KS, HI, WV, RI, AR *(the "missing" 4th stream is not a separate state license, documented per state)*.
- **Resolved `shared:ABC`** via the 4 shared WPI/ABC banks **(25):** AK, SC, AZ, MT, WA, NJ, VA, MA, CO, TN, MO, MD, GA, AL, OR, CT, IA, NH, ME, MS, NV, ID, VT, SD, WY *(+ RI/AR drinking water)*.

These authoring groups leave questions about local licensing rules, grade coverage and sales readiness. Check [actual wastewater listings](./WASTEWATER-ROUTES.md) before planning the next release.

## Known source blocks / quirks
- **Louisiana** LDH NTK PDFs → HTTP 403; need a public mirror or alternate outline.
- **North Dakota** SG-WT (treatment) → HTTP 503 (site down); retry later.
- **Florida** wastewater collection → not a separate state license (document as not-offered).
- **New Mexico** naming: "Water Supply" (WS) = treatment; "Distribution System" (DS) = distribution; "Public Wastewater Facility" (WW) = wastewater treatment; "Collection System" (CS) = collection.
- **Nebraska**: water "grades" (I–VI) and wastewater "grades" scale one knowledge body → one foundation bank per stream, not one per grade.

## Next up (pipeline)
1. Close partial started states: ND + LA treatment and wastewater (resolve source blocks — LA NTK 403, ND SG-WT 503).
2. Review the staged New York wastewater treatment bank and assess voluntary collection separately. The original queue continues with OH, GA, NC, MI, NJ, VA, WA, AZ, MA, IN, TN, MO, MD, CO, MN, SC, AL, OR, OK and CT.
3. For each new state, verify the real stream catalog first (how many licenses, treatment vs distribution vs collection split) before generating.

*The daily scheduled task continues this build until every state's real exam catalog is either a bank or a documented reason.*
