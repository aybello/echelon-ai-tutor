# Wastewater treatment review for New Mexico, Oklahoma and Utah

Reviewed December 24, 2026. The [12 study paths](../../client/src/lib/usStudyPaths/wastewaterNmOkUt.ts) add 42 original worked cases. New Mexico WW3 and WW4 each use six distinct chapters. Each of the other ten routes uses three. Site limits in the cases are illustrative. Confirm the permit, assigned classification and approved operating procedures before making a field decision.

| Source bank | Questions reviewed | Content revisions | Calculations checked | Chapter notes revised | Worked cases |
| --- | ---: | ---: | ---: | ---: | ---: |
| [New Mexico](../../content/us-banks/nm-wastewater-treatment/questions/bank-250.json) | 250 | 45 | 64 | 6 of 15 | 18 |
| [Oklahoma](../../content/us-banks/ok-wastewater-treatment/questions/bank-250.json) | 250 | 62 | 62 | 6 of 11 | 12 |
| [Utah](../../content/us-banks/ut-wastewater-treatment/questions/bank-250.json) | 250 | 67 | 65 | 11 of 12 | 12 |

The review covered all 750 prompts, keyed answers, distractors, solutions, available worked steps and 38 chapter overviews. Independent calculations from the original quantities matched all 191 keyed numerical results at the stated precision. Corrections preserve choice positions and distinguish specific gravity, equal-flow and sampling assumptions, unit conversions and the scope of seeded BOD calculations. The 174 revisions exclude punctuation-only cleanup.

## New Mexico

[NMED](https://www.env.nm.gov/drinking_water/utility-operator-certification-program/) administers certification. Its [exam resources](https://www.env.nm.gov/drinking_water/uocp-exams/) and [renewal information](https://www.env.nm.gov/drinking_water/certification-renewal-requirements/) distinguish WW1–WW4 and the small-system credentials. The local chapter set is closest to the WW2 material. The state-hosted guide files could not be retrieved for a complete comparison. Consult current NMED guidance for each grade, including reuse, permitting and process-control requirements.

- [20.7.4.13 NMAC](https://regulations.justia.com/states/new-mexico/title-20/chapter-7/part-4/section-20-7-4-13/) specifies treatment duties by process and population and laboratory duties by method. The reproduced table overlaps at exactly 20,000 people. Confirm that boundary with NMED. The practice cases avoid it.
- [20.7.4.14](https://regulations.justia.com/states/new-mexico/title-20/chapter-7/part-4/section-20-7-4-14/) governs included credentials. Question 9 now recognizes that WW2 includes CS1 and CS2 functions. Question 10 distinguishes the DPD chlorine determination from titration. [20.7.4.25(D)](https://regulations.justia.com/states/new-mexico/title-20/chapter-7/part-4/section-20-7-4-25/) governs renewal credits. These are secondary reproductions through June 24, 2025. Check the current official text for licensing decisions.
- WW3 supplements the shared chapters with return sludge delivery, F/M, settleability, solids age and ammonia from dewatering. WW4 adds anoxic carbon limitations, internal recycle loading, particulate and dissolved phosphorus, filter capacity, contact time and reuse isolation. The shared 250 questions lack dedicated activated sludge and nutrient chapters. The cases provide selected advanced practice only. The four paths do not cover the SWW or SWWA exams as separate courses.

## Oklahoma

[DEQ program information](https://oklahoma.gov/deq/divisions/water-quality/operator-certification/program-info.html) links study resources. [OAC Chapter 252:710](https://oklahoma.gov/content/dam/ok/en/deq/documents/rules/710.pdf) governs certification. Sections 1-6, 3-32 and 3-34 distinguish exam success, certification types and the authority to work in responsible charge. Check the facility classification and role before applying the one-class-lower provision. Sections 5-52 and 5-57 cover assigned operators and employment notices. Sections 5-58 and 5-59 specifically address distribution and collection personnel operating total retention lagoons, including the technician supervision requirement.

The D through A paths progress from observation to staffing and capacity decisions. Revisions distinguish filter-passing demand from settling, separate wet cake weight from dry solids recovery, and address samples with inconsistent identification or preservation.

## Utah

[DWQ examination guidance](https://deq.utah.gov/dwq/ww-opcert-exams) specifies 110 questions on the standard treatment exam, with ten unscored items interspersed among 100 scored items. The regular Grade I–IV routes correspond to the regular treatment grade choices. The [local mock configuration](../../shared/usWastewaterMock.ts) uses this count. Check grade selection and delivery separately. The study paths share practice items across grades.

[DWQ exam preparation](https://deq.utah.gov/dwq/ww-opcert-exam-prep) lists WPI criteria and separate Utah criteria for the combined Small Lagoon System exam. The regular Grade I route excludes this separate credential. The [R317-10-4 definition](https://www.law.cornell.edu/regulations/utah/Utah-Admin-Code-R317-10-4) says fewer than 3,500 population equivalent, while the [R317-10-6 table](https://www.law.cornell.edu/regulations/utah/Utah-Admin-Code-R317-10-6) includes 3,500. Confirm exact-boundary classification with DWQ.

[R317-10-5](https://www.law.cornell.edu/regulations/utah/Utah-Admin-Code-R317-10-5) addresses direct responsible charge, facility-level coverage, re-rating, vacancies and contracts. [R317-10-11](https://www.law.cornell.edu/regulations/utah/Utah-Admin-Code-R317-10-11) separates exam choice, restricted status and conversion to an unrestricted certificate. The course also identifies [UPDES](https://deq.utah.gov/dwq/updes) permits, removes a second valid buffer pair in question 152 and distinguishes total dissolved phosphorus from orthophosphate.

## Technical references and limits

- [40 CFR 136.3, Table II](https://www.law.cornell.edu/cfr/text/40/136.3) covers routine holding limits. [40 CFR 122.41(l)](https://www.law.cornell.edu/cfr/text/40/122.41) addresses reporting, including additional qualifying results.
- Relevant safety references include OSHA guidance for [permit spaces](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.146), [energy isolation](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.147), [respirator seals](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.134), [excavation protective measures](https://www.osha.gov/laws-regs/regulations/standardnumber/1926/1926.651) and [heat emergencies](https://www.osha.gov/heat-exposure/illness-first-aid).
- This AI-assisted content review covers the named local banks and paths. It excludes independent operator sign-off, official exam equivalence, a full audit of separate mock or extension items, live course delivery, billing and entitlements.
