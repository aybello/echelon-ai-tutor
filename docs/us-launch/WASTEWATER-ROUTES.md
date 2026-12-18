# US wastewater catalogue routes

On 18 December 2026 the catalogue code returned at least one course for **63 of 100 state and stream combinations**. Twelve states had no listing for either stream. Each cell counts once, even when several courses appear.

| Stream | Match | Practice only | Not listed |
| --- | ---: | ---: | ---: |
| Treatment | 9 | 27 | 14 |
| Collection | 8 | 19 | 23 |
| **Total** | **17** | **46** | **37** |

- **Match** means at least one course has a confirmed program or class match. Other grades may still lack a course.
- **Practice only** means the catalogue lists independent practice without a confirmed match.
- **Not listed** means this selection returns no course. A state guide, voluntary credential or staged question bank may still exist.

The [routing code](../../shared/usExamRouting.ts) determines these results. Before offering a pass, check [commercial release](../../shared/usCommercialRelease.ts), [server availability](../../server/commercialAvailability.ts), reviewed inventory, checkout and access after payment separately. This snapshot makes no claim about production deployment.

## Gaps to check

- **New York** has a [staged treatment bank](../../content/us-banks-v2/ny-wastewater-treatment/BUILD-NOTES.md). The [eight treatment grades](https://nywea.org/operator-certification/certification/) and [four voluntary collection grades](https://nywea.org/operator-certification/voluntary-collections/) have no confirmed shared course mappings.
- **Nevada** uses standardized exams in both streams. **Indiana** uses them for voluntary collection. The [state records](../../shared/usExamResearch.ts) still lack evidence linking each local grade to a specific WPI class.
- **Michigan** has defined collection classes C1–C4. [EGLE](https://www.michigan.gov/egle/about/organization/water-resources/wastewater/operator-certification/municipal/collection-system-rtb-certs) anticipates initial classifications and exams in mid to late 2028 at the earliest. This timeline covers state exams only. Voluntary credentials remain unverified.

## State directory

| State | Treatment | Collection |
| --- | --- | --- |
| Alabama (AL) | Match | Match |
| Alaska (AK) | Match | Match |
| Arizona (AZ) | Match | Match |
| Arkansas (AR) | Practice only | Not listed |
| California (CA) | Practice only | Practice only |
| Colorado (CO) | Practice only | Practice only |
| Connecticut (CT) | Not listed | Not listed |
| Delaware (DE) | Practice only | Not listed |
| Florida (FL) | Practice only | Not listed |
| Georgia (GA) | Match | Match |
| Hawaii (HI) | Not listed | Not listed |
| Idaho (ID) | Not listed | Not listed |
| Illinois (IL) | Practice only | Practice only |
| Indiana (IN) | Practice only | Not listed |
| Iowa (IA) | Practice only | Practice only |
| Kansas (KS) | Practice only | Not listed |
| Kentucky (KY) | Practice only | Practice only |
| Louisiana (LA) | Practice only | Practice only |
| Maine (ME) | Not listed | Not listed |
| Maryland (MD) | Not listed | Not listed |
| Massachusetts (MA) | Not listed | Not listed |
| Michigan (MI) | Practice only | Not listed |
| Minnesota (MN) | Practice only | Practice only |
| Mississippi (MS) | Match | Practice only |
| Missouri (MO) | Practice only | Practice only |
| Montana (MT) | Match | Not listed |
| Nebraska (NE) | Practice only | Not listed |
| Nevada (NV) | Not listed | Not listed |
| New Hampshire (NH) | Not listed | Practice only |
| New Jersey (NJ) | Not listed | Not listed |
| New Mexico (NM) | Practice only | Practice only |
| New York (NY) | Not listed | Not listed |
| North Carolina (NC) | Practice only | Practice only |
| North Dakota (ND) | Practice only | Practice only |
| Ohio (OH) | Practice only | Practice only |
| Oklahoma (OK) | Practice only | Practice only |
| Oregon (OR) | Match | Match |
| Pennsylvania (PA) | Practice only | Match |
| Rhode Island (RI) | Practice only | Not listed |
| South Carolina (SC) | Match | Match |
| South Dakota (SD) | Not listed | Not listed |
| Tennessee (TN) | Not listed | Match |
| Texas (TX) | Practice only | Practice only |
| Utah (UT) | Practice only | Practice only |
| Vermont (VT) | Practice only | Practice only |
| Virginia (VA) | Match | Not listed |
| Washington (WA) | Not listed | Not listed |
| West Virginia (WV) | Practice only | Not listed |
| Wisconsin (WI) | Practice only | Practice only |
| Wyoming (WY) | Not listed | Not listed |

## Reproduce the table

Run from the repository root after installing dependencies. The date fixes scheduled program changes for this snapshot.

```sh
./node_modules/.bin/tsx -e '
import { US_STATE_CONFIGS, matchedUSCourses, usCatalogueCourses } from "./shared/usExamRouting"
const at = new Date("2026-12-18T00:00:00Z")
for (const state of Object.values(US_STATE_CONFIGS)) {
  const row = ["wastewater-treatment", "wastewater-collection"].map(stream =>
    matchedUSCourses(state, stream, at).length ? "Match" :
    usCatalogueCourses(state, stream, at).length ? "Practice only" : "Not listed")
  console.log(`| ${state.name} (${state.code}) | ${row.join(" | ")} |`)
}
'
```
