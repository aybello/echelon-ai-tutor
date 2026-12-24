# Wastewater treatment review for Arkansas, Kansas, Minnesota and Rhode Island

Reviewed December 24, 2026. The [19 study paths](../../client/src/lib/usStudyPaths/wastewaterRemaining.ts) add 57 original worked cases. Each path leads to three different existing chapters in its state’s 250-question bank. Candidates share the state bank across grades. The cases use illustrative operating values. The actual permit, facility classification, approved procedures and certifying authority govern decisions at work.

| Local practice bank | Questions reviewed | Technical or teaching revisions | Calculations verified | Chapter overviews revised | Worked cases |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Arkansas](../../content/us-banks/ar-wastewater-treatment/questions/bank-250.json) | 250 | 38 | 62 | 7 of 11 | 18 |
| [Kansas](../../content/us-banks/ks-wastewater-treatment/questions/bank-250.json) | 250 | 59 | 62 | 8 of 11 | 15 |
| [Minnesota](../../content/us-banks/mn-wastewater-treatment/questions/bank-250.json) | 250 | 61 | 62 | 8 of 11 | 12 |
| [Rhode Island](../../content/us-banks/ri-wastewater-treatment/questions/bank-250.json) | 250 | 54 | 62 | 8 of 11 | 12 |

All 1,000 original prompts were distinct. The review covered the four choices, keyed answer, explanation and supplied steps for each question, plus all 44 chapter overviews. Repeated scenarios on certification, nitrogen conversion, custody and settling were replaced selectively with different decisions. All 212 question revisions keep the original answer position. Counts exclude punctuation-only cleanup. The revised banks had no long, short or qualifier flags in the [answer cue check](../../scripts/lib/oitAnswerCues.mjs), and every prompt stayed within 400 characters.

Independent calculations from the stated scenario quantities agreed with all 248 numerical keys at the displayed precision. Review also covered the engineering assumptions. Kansas 238 now asks for the apparent reduction from measured volatile masses because fixed solids increase from 1,344 to 1,470 lb/day. The 41.3% figure alone cannot verify digester performance. Rhode Island 239 explicitly treats a smaller fixed-solids discrepancy as measurement uncertainty. Other edits distinguish gross and open screen area, clarify specific gravity and loading assumptions, and use representative concentrations for daily discharge mass.

## Arkansas

[DEQ’s licensing program](https://adeq.state.ar.us/water/wwl/) specifies the SEEK application process and lists a 30-day processing requirement for Municipal Class IV versus five business days for other examinations. Check the current sitting. DEQ also warns that the legacy public operator database may be stale. Confirm current status directly with the program.

[8 CAR Part 22](https://adeq.state.ar.us/regs/files/car/8CARpt.22.pdf) §§ 22-302–307 separate municipal, technical and industrial credentials. Sections 22-401–403 govern approved training. Sections 22-501–503 cover staffing and classification, and § 22-601 covers exams and renewals. Municipal I–IV paths cover ordinary class decisions and process work. Apprentice entry, technical status and special examination provisions are separate from municipal operating authority. The Basic and Advanced industrial paths are limited to selected licensing and transferable treatment topics. Candidates still need industrial-specific preparation.

## Kansas

[KDHE’s certification program](https://www.kdhe.ks.gov/638/Water-Wastewater-Operator-Certification) links the [operator rules](https://www.kdhe.ks.gov/DocumentCenter/View/5199/Operator-Certification-Amended-Regulations---Effective-8-31-01-PDF) and [requirements brochure](https://www.kdhe.ks.gov/DocumentCenter/View/5202/Operator-Certification-Requirements-Brochure-PDF). K.A.R. 28-16-30 through 36 cover qualifying employment, point and experience minima, examinations, staffing, renewals and facility classification. The five paths distinguish nonoverflowing municipal ponds, overflowing ponds, secondary facilities and advanced treatment. The posted amendment’s secondary table prints “less than 1,000” and starts Class II at 1,001. The examples avoid exactly 1,000. Confirm that boundary and any unusual facility with KDHE.

The revised questions apply both points and experience, the 70% passing threshold, the training requirement after a score of 50% or lower and the three-attempt limit per level per calendar year. They also separate an approved discharge window from a normal spring pond level.

## Minnesota

[Minnesota Rules chapter 9400](https://www.revisor.mn.gov/rules/9400/full) governs the D, C, B and A treatment paths. Rule 9400.0500 subpart 3(B) imposes a Class C floor for processes credited under subpart 2(D)(9), (10), (11) or (16). The 29-point activated sludge example now applies that exception. Type S collection, pumping and conveyance systems distinctly separate in operation use population-based classifications. They are outside the treatment paths.

Parts 9400.0600–.0800 address reclassification, qualifying experience and substitutions. Parts .0900–.1200 cover the 15-day application minimum, 70% passing score, three-month same-exam retake interval, 90-day fee deadline and three-year renewal credits. Specific seminar venues were omitted. Cold-weather cases include snow cover, safe access, treatment volume and solids age.

## Rhode Island

[Chapter 42-17.4](https://webserver.rilegislature.gov/Statutes/TITLE42/42-17.4/INDEX.HTM) establishes the Board. The [active operator regulation](https://rules.sos.ri.gov/regulations/Part/250-150-10-5) §§ 5.3–5.6 distinguishes covered plants, the one-year operator hiring exception and job-specific grade minima. A Grade 4 facility ordinarily needs Grade 4 superintendent and assistant coverage, Grade 3 operations supervision and Grade 2 shift supervision. A certified assistant waiver below 100,000 gpd design flow requires Board action.

The Grade 1–4 paths distinguish the ordinary qualification routes from special cases. Confirm any Grade 1 course alternative with the Board because § 5.6 discusses both time from employment and time before application. Sections 5.7–5.11 cover OIT and provisional status, filing, examinations, exceptions for some Grade 3 candidates and renewal. The rule requires employment at an approved Rhode Island facility to sit the exam. Reciprocity has separate provisions. The exam minimum is 70% without scaling. State exam instructions and training approvals should be confirmed for the individual candidate.

## Technical references and release limits

The [EPA Nutrient Control Design Manual](https://www.epa.gov/sites/default/files/2019-02/documents/nutrient-control-design-manual.pdf) provides context for nitrification, denitrification, alkalinity and phosphorus capture. [40 CFR 136.3, Table II](https://www.law.cornell.edu/cfr/text/40/136.3) covers preservation and holding times, including routine pH and total residual chlorine limits. [40 CFR 122.41](https://www.law.cornell.edu/cfr/text/40/122.41) addresses reporting, additional qualifying monitoring and bypass obligations. Safety corrections draw on OSHA guidance for [permit spaces](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.146), [energy control](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.147), [machine guarding](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.212), [excavations](https://www.osha.gov/laws-regs/regulations/standardnumber/1926/1926.651) and [heat emergencies](https://www.osha.gov/heat-exposure/illness-first-aid).

This AI-assisted review covers the four named local banks and their study paths. It does not establish official exam equivalence, continuing education approval, independent operator sign-off, separate mock coverage, live access or release status.
