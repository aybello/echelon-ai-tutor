# U.S. wastewater technical review

Reviewed 20 December 2026 UTC. Each of the 35 editions starts with its own jurisdiction chapter and uses one of two shared technical cores. The totals below count each core once.

| Core | Chapters | Cards | Practice | Reserved | Questions with a checked arithmetic expression |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Treatment processes](../../server/wastewaterCourses/treatmentProcess.ts) and [operations](../../server/wastewaterCourses/treatmentOperations.ts) | 10 | 80 | 150 | 100 | 76 |
| [Collection systems](../../server/wastewaterCourses/collectionSystems.ts) and [field work](../../server/wastewaterCourses/collectionField.ts) | 10 | 80 | 150 | 100 | 77 |

## Review and evidence

Reviewed the 20 worked problems, technical prompts and keyed answers. Each chapter now includes a comparison table. Changes address ambiguous equipment descriptions, measurement precision, calculation assumptions and implausible distractors. All 26 distinct technical reference URLs returned an HTTP 206 response to a range request. Content checks included the following.

- [Wisconsin DNR suspended growth guide](https://dnr.wisconsin.gov/sites/default/files/topic/OpCert/StudyGuideSuspendedGrowth.pdf), §§5.2 and 5.4. The solids retention example names its inventory and loss streams. The settling table shows how the same volume can yield different sludge volume indices.
- [EPA NPDES Permit Writers’ Manual, chapter 8](https://www.epa.gov/sites/default/files/2015-09/documents/pwm_chapt_08.pdf), §8.1.4, and [EPA UV fact sheet](https://www.epa.gov/sites/default/files/2015-06/documents/uv.pdf), page 3. The chapters distinguish sample timing, particle interference, light transmission and nominal contact time.
- [Pennsylvania DEP pump module](https://files.dep.state.pa.us/water/bsdw/operatorcertification/TrainingModules/WW-9%20Pumps%20and%20Hydraulics_WB_Final.pdf), Unit 4, and [Wisconsin DNR collection guide](https://dnr.wisconsin.gov/sites/default/files/topic/OpCert/StudyGuideSanitarySewer.pdf), §§3.3 and 8.5. Questions now specify the pump location and distinguish the head added by a pump from discharge pressure alone.
- [OSHA general industry permit spaces](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.146), paragraphs (i) and (j), [sewer entry guidance](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.146AppE), [hazardous energy](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.147) and [construction excavation inspections](https://www.osha.gov/laws-regs/regulations/standardnumber/1926/1926.651), paragraph (k). The safety example uses a hypothetical utility staffing rule. Actual coverage depends on the employer, work and jurisdiction.

The [calculation tests](../../server/wastewaterCalculations.test.ts) recompute supplied expressions and check prompt reuse. [Technical tests](../../server/wastewaterTechnical.test.ts) verify structured steps and tables, distinct numeric choices and the shuffled keys in each edition. [Course tests](../../server/wastewaterCourse.test.ts) exercise the study and assessment flows with synthetic callers.

These checks cover independent study material. They do not establish alignment with every official grade blueprint, qualified operator signoff, training credit, authority to perform field work or production purchase readiness.
