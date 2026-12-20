# US wastewater catalogue routes

On 18 December 2026 the catalogue code returned at least one course for **65 of 100 state and stream combinations**. All 35 remaining combinations now offer free exercises. Eleven states have guides for both streams without a course listing. Each cell counts once, even when several courses appear.

| Stream | Match | Practice only | Guide only |
| --- | ---: | ---: | ---: |
| Treatment | 10 | 27 | 13 |
| Collection | 9 | 19 | 22 |
| **Total** | **19** | **46** | **35** |

- **Match** means at least one course has a confirmed program or class match. Other grades may still lack a course.
- **Practice only** means the catalogue lists independent practice without a confirmed match.
- **Guide only** means this selection returns no course. Students can use a free study guide without a pass. Unverified or future credentials are labelled separately.

The [routing code](../../shared/usExamRouting.ts) determines these results. Before offering a pass, check [commercial release](../../shared/usCommercialRelease.ts), [server availability](../../server/commercialAvailability.ts), reviewed inventory, checkout and access after payment separately. This snapshot makes no claim about production deployment.

The [two independent study passes](WASTEWATER-COURSES.md) cover all 35 guide-only paths in this historical snapshot. When the reviewed release is enabled, the free guides remain and each of those 35 pages also offers its stream pass. No new official exam matches are inferred.

## Coverage and outstanding checks

- **State guides** cover 29 of the 35 guide-only combinations with 87 original questions. The [guide records](../../client/src/lib/wastewaterGuides) include credential scope, an external reference, a next step and three worked questions each. The [coverage test](../../client/src/lib/wastewaterGuides.test.ts) checks for real guide content on every empty route.
- **Exam matches** include five additional wastewater treatment grade links in Georgia and Mississippi. Both states already counted as matches, so the number of matched combinations stays at 19. See the [evidence review](WASTEWATER-RESEARCH.md).
- **Independent banks** include 51 banks across the 46 practice-only combinations. Oklahoma collection and West Virginia treatment have unresolved wording and authority issues. Compare serving content to the reviewed snapshots before releasing changes.
- **New England** has free practice for [NEWEA’s voluntary collection certification](https://www.newea.org/wp-content/uploads/2026/06/CS-BROCHURE-Rev-06_2026-1.pdf#page=11). Five original questions per grade cover each of the five topics once. The Grade III weights are shown as published and sum to 99%. Connecticut, Maine, Massachusetts and Rhode Island have no paid collection listing. New Hampshire and Vermont retain their separate practice banks. Four of the guide-only selections use the regional exercises and two use the New York guides. See the [additional evidence review](WASTEWATER-RESEARCH.md).
- **New York** has a [staged treatment bank](../../content/us-banks-v2/ny-wastewater-treatment/BUILD-NOTES.md). The [eight treatment grades](https://nywea.org/operator-certification/certification/) and [four voluntary collection grades](https://nywea.org/operator-certification/voluntary-collections/) have no confirmed shared course mappings.
- **Nevada** has seven grade-specific routes. [NWEA](https://www.nvwea.org/needtoknow) links treatment Grades II–IV and voluntary collection Grades 1–4 to the corresponding standardized ABC classes. These are 2017 guides reprinted in April 2023. Confirm the exam edition. Treatment Grade I, Restricted status and upgrade pathways remain unmapped.
- **Indiana** uses standardized exams for voluntary collection. [IWEA](https://indianawea.org/collections-certification/) lists Classes CS-I through CS-IV. Its public materials do not yet establish a WPI class and edition for each grade. See the [state records](../../shared/usExamResearch.ts).
- **Michigan** has defined collection classes C1–C4. [EGLE](https://www.michigan.gov/egle/about/organization/water-resources/wastewater/operator-certification/municipal/collection-system-rtb-certs) anticipates initial classifications and exams in mid to late 2028 at the earliest. This timeline covers state exams only. [Michigan Water Environment Association](https://www.mi-wea.org/technical_certifications.php) lists voluntary Collection System Maintenance Grades 1–4 separately from EGLE certification.

## State directory

| State | Treatment | Collection |
| --- | --- | --- |
| Alabama (AL) | Match | Match |
| Alaska (AK) | Match | Match |
| Arizona (AZ) | Match | Match |
| Arkansas (AR) | Practice only | Guide only |
| California (CA) | Practice only | Practice only |
| Colorado (CO) | Practice only | Practice only |
| Connecticut (CT) | Guide only | Guide only |
| Delaware (DE) | Practice only | Guide only |
| Florida (FL) | Practice only | Guide only |
| Georgia (GA) | Match | Match |
| Hawaii (HI) | Guide only | Guide only |
| Idaho (ID) | Guide only | Guide only |
| Illinois (IL) | Practice only | Practice only |
| Indiana (IN) | Practice only | Guide only |
| Iowa (IA) | Practice only | Practice only |
| Kansas (KS) | Practice only | Guide only |
| Kentucky (KY) | Practice only | Practice only |
| Louisiana (LA) | Practice only | Practice only |
| Maine (ME) | Guide only | Guide only |
| Maryland (MD) | Guide only | Guide only |
| Massachusetts (MA) | Guide only | Guide only |
| Michigan (MI) | Practice only | Guide only |
| Minnesota (MN) | Practice only | Practice only |
| Mississippi (MS) | Match | Practice only |
| Missouri (MO) | Practice only | Practice only |
| Montana (MT) | Match | Guide only |
| Nebraska (NE) | Practice only | Guide only |
| Nevada (NV) | Match | Match |
| New Hampshire (NH) | Guide only | Practice only |
| New Jersey (NJ) | Guide only | Guide only |
| New Mexico (NM) | Practice only | Practice only |
| New York (NY) | Guide only | Guide only |
| North Carolina (NC) | Practice only | Practice only |
| North Dakota (ND) | Practice only | Practice only |
| Ohio (OH) | Practice only | Practice only |
| Oklahoma (OK) | Practice only | Practice only |
| Oregon (OR) | Match | Match |
| Pennsylvania (PA) | Practice only | Match |
| Rhode Island (RI) | Practice only | Guide only |
| South Carolina (SC) | Match | Match |
| South Dakota (SD) | Guide only | Guide only |
| Tennessee (TN) | Guide only | Match |
| Texas (TX) | Practice only | Practice only |
| Utah (UT) | Practice only | Practice only |
| Vermont (VT) | Practice only | Practice only |
| Virginia (VA) | Match | Guide only |
| Washington (WA) | Guide only | Guide only |
| West Virginia (WV) | Practice only | Guide only |
| Wisconsin (WI) | Practice only | Practice only |
| Wyoming (WY) | Guide only | Guide only |

## Reproduce the table

Run from the repository root after installing dependencies. The date fixes scheduled program changes for this snapshot.

```sh
./node_modules/.bin/tsx -e '
import { US_STATE_CONFIGS, matchedUSCourses, usCatalogueCourses } from "./shared/usExamRouting"
import { wastewaterStudy } from "./client/src/lib/wastewaterStudy"
import { wastewaterGuide } from "./client/src/lib/wastewaterGuides"
const at = new Date("2026-12-18T00:00:00Z")
for (const state of Object.values(US_STATE_CONFIGS)) {
  const row = ["wastewater-treatment", "wastewater-collection"].map(stream =>
    matchedUSCourses(state, stream, at).length ? "Match" :
    usCatalogueCourses(state, stream, at).length ? "Practice only" :
    ["regional", "ny"].includes(wastewaterStudy(state.code, stream, false)?.kind) ||
    wastewaterGuide(state.code, stream) ? "Guide only" : "Missing")
  console.log(`| ${state.name} (${state.code}) | ${row.join(" | ")} |`)
}
'
```
