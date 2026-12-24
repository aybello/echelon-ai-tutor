# US course coverage by state

**December 24, 2026 · Repository review**

The catalogue in this branch has a study route for each of the four subjects in all 50 states. Only **67 of 200** state and subject combinations have a documented match to at least one named grade or program. The other **133** offer independent practice or guided study. Use the limits below when recommending a course. This review does not establish live access, regulator approval, continuing education credit or coverage of every grade.

## What needs to happen before expanding sales claims

1. **Verify imports in Texas and California.** Check the destination database against the [16 Texas expansions](../../scripts/texas-expansion-release.mjs), [four California expansions](../../scripts/california-expansion-release.mjs) and [14 new California banks](../../scripts/california-grades-release.mjs). Confirm any missing imports and verify the results before quoting the larger counts. Check that existing learners can resume attempts.
2. **Keep Florida separate.** [PR #445](https://github.com/aybello/echelon-ai-tutor/pull/445) was open at review time. Its nine proposed courses and two expansions are excluded. Verify the [transition from the combined domestic wastewater course](../handoff/FLORIDA-COMPATIBILITY.md) for existing owners before promoting individual classes.
3. **Review the proposed question additions.** [27 state files and one shared US file](../../content/us-practice-extensions/README.md) select **23,128 additions** across 88 state or regional banks and four shared banks. The target is 500 items per bank. These are placements, and some material is reused. Review the actual questions, explanations and local applicability, then verify the authorized import and existing question IDs. A larger bank alone cannot fill a missing exam.
4. **Check the actual learner journey.** Follow the [release checklist](RELEASE-CHECK.md) for deployed inventory, USD checkout, the course unlocked, sign-in and return to the chosen grade, timed attempts and review. Verify the separate New York grade package and any release switches. Repeat the catalogue audit when the [Missouri change](MISSOURI-MOCKS.md) takes effect on January 1, 2027.

## How to read the grid

- **Match** means at least one named grade or program maps to a course. A match can use a shared bank. Additional independent courses may appear beside it.
- **Practice** means independent practice for the selected state or regional program (94 selections). Grade names in the notes identify scope or a limit, without establishing exam equivalence.
- **Guide** means a local drinking-water guide leads to shared practice (4 selections). **Edition** means a wastewater chapter uses one of two shared passes (13 treatment and 22 collection selections). Some editions have dedicated mock formats.
- **Proposed banks** links to the state's candidate file and counts the banks it would extend. A dash means there is no separate file in this batch. [Four shared ABC banks](../../content/us-practice-extensions/US.json) are counted separately. An extension can cover fewer banks than the state offers.

| State | Water treatment | Distribution | Wastewater treatment | Collection | Proposed banks | Scope and next check |
| --- | --- | --- | --- | --- | ---: | --- |
| Alabama (AL) | Match | Match | Match | Match | — | Water II and III map to WPI I and II. Wastewater treatment covers Grade I lagoons. Confirm Water IV and Wastewater II–IV with ADEM. |
| Alaska (AK) | Match | Match | Match | Match | — | Provisional and Level 1 share the first exam. Check small systems and ponds separately from [Levels 1–4](ALASKA-WASTEWATER.md). |
| Arizona (AZ) | Match | Match | Match | Match | — | Grades 1–4 in each stream. Check the [ADEQ discipline](ARIZONA-WASTEWATER.md), especially treatment W versus collection C. |
| Arkansas (AR) | Match | Match | Practice | Edition | [1](../../content/us-practice-extensions/AR.json) | Water matches start at Grade I. Confirm the current voluntary AWEA collection route. |
| California (CA) | Practice | Practice | Practice | Practice | — | T1–T5, D1–D5, wastewater I–V and voluntary CSM 1–4. T5 is oral review. Grades II and III share a bank. Verify imports. |
| Colorado (CO) | Practice | Practice | Practice | Practice | [4](../../content/us-practice-extensions/CO.json) | Four local courses. Confirm the class-by-class WPI mapping and separate small-system requirements. |
| Connecticut (CT) | Match | Match | Edition | Edition | — | Distribution DS I maps to WPI II. The small-system path uses I. NEWEA collection is voluntary. |
| Delaware (DE) | Practice | Practice | Practice | Edition | [3](../../content/us-practice-extensions/DE.json) | Collection covers operations only. Verify any separate credential with DNREC. |
| Florida (FL) | Practice | Match | Practice | Edition | — | Water C, distribution 3 and combined domestic wastewater with a D mock option. Keep voluntary collection separate. See PR #445 above. |
| Georgia (GA) | Match | Match | Match | Match | — | Water and biological wastewater III, II and I map to WPI I, III and IV. Check [Biological IV](GEORGIA-WASTEWATER.md) separately. |
| Hawaii (HI) | Match | Match | Edition | Edition | — | WTPO 1 and DSO 1. Collection covers operations only. Confirm the wastewater treatment exam edition. |
| Idaho (ID) | Match | Match | Edition | Edition | — | Regular Class I water. Check restricted, trainee and land application requirements separately. |
| Illinois (IL) | Practice | Practice | Practice | Practice | [3](../../content/us-practice-extensions/IL.json) | One supply bank serves both water subjects. Collection is voluntary. Confirm any permit-specific staffing requirement. |
| Indiana (IN) | Practice | Practice | Practice | Edition | [3](../../content/us-practice-extensions/IN.json) | Wastewater includes an I-SP pond option. Confirm lettered exams separately. IWEA collection is voluntary. |
| Iowa (IA) | Practice | Practice | Practice | Practice | [4](../../content/us-practice-extensions/IA.json) | Confirm the DNR exam for the selected grade. Distinguish lagoon and onsite paths from Grades I–IV. |
| Kansas (KS) | Practice | Practice | Practice | Edition | [2](../../content/us-practice-extensions/KS.json) | One supply pass serves both water subjects. Keep voluntary KWEA exams separate from KDHE licensing. |
| Kentucky (KY) | Practice | Practice | Practice | Practice | [5](../../content/us-practice-extensions/KY.json) | Choose the surface or groundwater bank by source. Check the limited school certificate separately. |
| Louisiana (LA) | Practice | Practice | Practice | Practice | [4](../../content/us-practice-extensions/LA.json) | Water practice focuses on Class 1. Check facility duties and trainee status before choosing wastewater practice. |
| Maine (ME) | Match | Match | Edition | Edition | — | Water Class I. Confirm the treatment exam version for biological, chemical or spray systems. NEWEA collection is voluntary. |
| Maryland (MD) | Guide | Match | Edition | Edition | — | [Water guide](MD-WATER-STUDY.md) and D1 distribution. [Wastewater 5A](TREATMENT-GRADE-MOCKS.md) has a dedicated mock. Check other classes separately. |
| Massachusetts (MA) | Match | Match | Edition | Edition | — | T1 and D1. [Wastewater mocks](TREATMENT-GRADE-MOCKS.md) cover municipal 1–4 and combined 5C and 6C. Standalone industrial exams remain outside scope. |
| Michigan (MI) | Practice | Practice | Practice | Edition | [3](../../content/us-practice-extensions/MI.json) | Wastewater C and D use weighted questions. A and B use self-assessed written practice. Confirm any state collection exam launch before advertising it. |
| Minnesota (MN) | Practice | Practice | Practice | Practice | [3](../../content/us-practice-extensions/MN.json) | One supply bank serves both water subjects. Confirm whether the collection facility has a separate Type S classification. |
| Mississippi (MS) | Practice | Practice | Match | Practice | [4](../../content/us-practice-extensions/MS.json) | [Wastewater I–IV](MISSISSIPPI-WASTEWATER.md) and local practice. Verify the voluntary collection route separately. |
| Missouri (MO) | Practice | Practice | Practice | Practice | [4](../../content/us-practice-extensions/MO.json) | Four independent courses. Recheck [11 standardized exams](MISSOURI-MOCKS.md) at the January 2027 changeover. Voluntary collection remains separate. |
| Montana (MT) | Match | Match | Match | Edition | — | Class numbers run in reverse. Wastewater 1C maps to WPI II. Collection covers operations only. |
| Nebraska (NE) | Practice | Practice | Practice | Edition | [3](../../content/us-practice-extensions/NE.json) | The water banks describe one license ladder with Grade IV entry. Collection covers operations only. |
| Nevada (NV) | Match | Match | Match | Match | — | Water Grade 1 and [wastewater II–IV](NEVADA-WASTEWATER.md). Verify treatment I separately. Collection is voluntary. |
| New Hampshire (NH) | Guide | Guide | Edition | Practice | [1](../../content/us-practice-extensions/NH.json) | [Water guides](NH-WATER-STUDY.md) separate I–IV from combined I-A. The collection bank is voluntary NEWEA Grade I. |
| New Jersey (NJ) | Match | Match | Edition | Edition | — | Water T-1 and W-1. Confirm admission and training requirements for the S, N and C wastewater paths. |
| New Mexico (NM) | Practice | Practice | Practice | Practice | [4](../../content/us-practice-extensions/NM.json) | General water study focuses on WS1–2. [WS3](NM-WS3.md) offers 120 practice questions. Confirm topic weights. Distribution DS1 and collection CS1 have dedicated banks. |
| New York (NY) | Practice | Practice | Edition | Edition | [2](../../content/us-practice-extensions/NY.json) | [19 grade paths](NY-OPERATOR-PREP.md) include two ways to study Grade C. Verify the separate grade package and selected stream after sign-in. Collection is voluntary. |
| North Carolina (NC) | Practice | Practice | Practice | Practice | [4](../../content/us-practice-extensions/NC.json) | Water mock options cover surface A–C and well A–D. Check the physical/chemical wastewater syllabus separately. |
| North Dakota (ND) | Practice | Practice | Practice | Practice | [4](../../content/us-practice-extensions/ND.json) | Verify wastewater IA and I separately. Facility class and operator grade can differ. |
| Ohio (OH) | Match | Match | Practice | Practice | [4](../../content/us-practice-extensions/OH.json) | Water supply I–III and distribution I–II also have local practice. Verify collection class mapping and the separate reclamation IV process. |
| Oklahoma (OK) | Practice | Practice | Practice | Practice | [4](../../content/us-practice-extensions/OK.json) | Confirm Technician T versus Operator C against the combined distribution and collection guide. |
| Oregon (OR) | Match | Match | Match | Match | — | Water Level 1 and [wastewater I–IV](OREGON-WASTEWATER.md). Check small-system and trainee approval separately. |
| Pennsylvania (PA) | Practice | Match | Practice | Match | [3](../../content/us-practice-extensions/PA.json) | [Five timed forms](PENNSYLVANIA-SESSIONS.md). Wastewater treatment tests Part I only. Three technology guides offer ungraded cases. Collection E4 is separate. |
| Rhode Island (RI) | Match | Match | Practice | Edition | [1](../../content/us-practice-extensions/RI.json) | Water 1T and 1D. Confirm the current exam edition. NEWEA collection is voluntary. |
| South Carolina (SC) | Match | Match | Match | Match | — | Water and biological wastewater D and A. Verify [C and B](WPI-REGIONAL-OUTLINES.md) separately. Collection is voluntary. |
| South Dakota (SD) | Match | Match | Edition | Edition | — | Water Class I. Check [pond and population rules](SOUTH-DAKOTA-WASTEWATER.md) separately from regular wastewater treatment. |
| Tennessee (TN) | Match | Match | Edition | Match | — | Water Grade I. Collection match is Grade II only. Confirm Grade I and the biological or natural treatment route. |
| Texas (TX) | Match | Match | Practice | Practice | — | Class D water serves both subjects. Check source-specific B and C choices. [Wastewater D–A and collection I–III](TEXAS-WASTEWATER.md) need import verification. |
| Utah (UT) | Practice | Practice | Practice | Practice | [4](../../content/us-practice-extensions/UT.json) | Water T1 and D1. Verify [wastewater grade mapping](UTAH-WASTEWATER.md) and the separate Small Lagoon outline. |
| Vermont (VT) | Practice | Practice | Practice | Practice | [4](../../content/us-practice-extensions/VT.json) | Water 1A and 1B are registration routes. Confirm domestic versus industrial treatment. NEWEA collection is voluntary. |
| Virginia (VA) | Match | Guide | Match | Edition | — | Water and [wastewater](VIRGINIA-WASTEWATER.md) Classes 4–1 map to WPI I–IV. [Distribution](VA-WATER-STUDY.md) addresses experience. Collection covers operations only. |
| Washington (WA) | Match | Match | Edition | Edition | — | WTPO and WDM 1–4. Check WDS separately. Confirm wastewater exam versions and voluntary collection requirements. |
| West Virginia (WV) | Practice | Practice | Practice | Edition | [3](../../content/us-practice-extensions/WV.json) | Class I water follows operator training. Verify when a treatment operator may cover a Class C collection system. |
| Wisconsin (WI) | Practice | Practice | Practice | Practice | [4](../../content/us-practice-extensions/WI.json) | Wastewater General may need additional process exams. SS Basic collection is separate. Verify Special U rules. |
| Wyoming (WY) | Match | Match | Edition | Edition | — | Water Level 1. Verify the two collection exam editions and check combined lagoon or well duties. |

## Evidence and repeat checks

The [catalogue audit](../../scripts/audit-us-catalogue.ts) ran offline against [course routing](../../shared/usExamRouting.ts) on December 24. It returned **306 product placements and 147 distinct products**. One pass can appear in several states or subjects. The audit checks configured links and prices. Without a saved inventory response it cannot verify what production serves.

For the grade limits, see the [state research](../../shared/usExamResearch.ts), [state review](US-STATE-REVIEW.md), [municipal mock settings](../../shared/municipalMock.ts), [water guides](../../shared/usWaterPractice.ts) and [wastewater editions](../../shared/wastewaterPaths.ts). Earlier reviews describe earlier releases. The grid follows the current branch for the courses and mock choices shown.

Rebuild the route inventory and check the proposed banks from the repository root. These checks use local files and make no purchases or database changes.

```sh
node --import tsx scripts/audit-us-catalogue.ts
node scripts/us-practice-extensions.mjs all check
```

Group the first result by state and stream, using its `coverage` field. Count destination keys in each [extension file](../../content/us-practice-extensions) separately. Sum the proposed row counts across destinations, counting the shared US file once. Recheck the grade notes when exam rules or courses change.
