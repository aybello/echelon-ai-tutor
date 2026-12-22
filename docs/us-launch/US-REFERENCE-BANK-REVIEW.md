# Shared drinking-water question review

## December release candidate

The [46-row correction plan](../../content/us-reference-review-2026-12/corrections.json) now includes a [follow-up clarification](../../content/us-reference-review-2026-12/clarifications.json) in the [combined release plan](REVIEWED-CORRECTIONS.md). D243 specifies zero starting residual and identifies the final total chlorine residual. It clarifies T139 and D183, specifies the application in D013, reconciles the rounded flow and reverse check in D208 and cleans up 42 worked solutions. It preserves all answer positions. The original approved inputs remain pinned. The New York grade inventory projects selected changes automatically. The ordinary ABC courses still use the database.

Run the [offline verifier](../../scripts/verify-us-reference-corrections.mjs) from a clean checkout. The optional rollback directory must be new and outside the repository. Keep the output private.

```sh
env -i PATH="$PATH" HOME=/tmp NODE_ENV=test node --require ./scripts/test-safety.cjs scripts/verify-us-reference-corrections.mjs --prepare-rollback "$PRIVATE/abc-undo"
```

The verifier checks both release files, all 500 questions, the 25 treatment and 21 distribution edits, the D208 calculation, rejection of drift and exact restoration of reviewed fields. The [NY release procedure](NY-WATER-BANK-REVIEW.md) explains how to compare private exports with the proposed changes using `--additional-plan`. Compare ABC as its own batch. A mismatch, incomplete export or withheld item blocks publication. If already corrected, skip the write. If pending, a qualified reviewer must approve the wording and the live target before an authorized operator uses the question correction planner. Use the generated `us-reference` forward file with its own dry run, digest, backup, transaction and receipt. For an exact previously staged family, the generated upgrade and its inverse cover only D243. Verify it independently of the NY questions and notes. Compare a fresh export and check the four study surfaces before promotion. Roll back only a confirmed matching batch with a newly reviewed inverse plan.

## Original findings

Reviewed the repository snapshot at `e3a31c345` on 2026-12-20. The two banks support **independent technical practice**. The review found no clear safety-critical keyed error. Two items need tighter wording before reuse in scored assessments. There is no basis here for promising a particular state exam, class, score, continuing education credit or operating procedure.

## What the four routes can teach

The local credential boundaries below follow the state sources recorded in [the exam research file](../../shared/usExamResearch.ts). These are drinking-water subjects. Keep them separate from wastewater treatment and collection.

| Route | Useful technical study | Boundary |
| --- | --- | --- |
| [Maryland treatment](https://mde.maryland.gov/programs/permits/environmentalboards/pages/bww.aspx) | Prioritize disinfection, monitoring, safety and calculations for T1. | The Board uses customized treatment examinations. Broad treatment coverage extends beyond T1. Do not equate T1 with standardized WPI Class I. |
| [New Hampshire treatment](https://www.des.nh.gov/water/drinking-water/public-water-systems/operator-certification) | Treatment processes, laboratory interpretation, safety and math. | NHDES lists local Grades I–IV. The grade labels alone do not establish WPI equivalence. Grade 1A is a separate combined small-system credential. |
| [New Hampshire distribution](https://www.des.nh.gov/water/drinking-water/public-water-systems/operator-certification) | Mains, pumps, storage, cross-connections, water quality and math. | Use distribution as its own subject. Neither the local Grade I–IV exam mapping nor combined Grade 1A coverage is established by this bank. |
| [Virginia distribution](https://law.lis.virginia.gov/admincodefull/title18/agency160/chapter30/) | Distribution operations and hydraulics for waterworks learners. | Section 95(C) limits credit for distribution experience to Class 5 and 6 waterworks applicants. This does not establish a separate Virginia distribution exam or a WPI class match. |

## Evidence from the actual rows

| Local candidate | Unique prompts | Conceptual | Arithmetic | Safety module | WPI overview | Key counts A/B/C/D |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| [T · treatment](../../content/us-banks/abc-water-treatment/questions/bank-250.json) | 250 | 190 | 60 | 13 | 16 | 63/62/63/62 |
| [D · distribution](../../content/us-banks/abc-water-distribution/questions/bank-250.json) | 250 | 200 | 50 | 16 | 18 | 63/62/63/62 |

Safety and overview counts are subsets. The WPI overview includes questions about exam organization and preparing study materials. Keep those in optional orientation when learners need local preparation. In particular, scope D013 to the four operator streams covered by this library. A distribution topic can also be the subject of a specialty credential.

- Checked both bank files against their [treatment manifest](../../content/us-banks/abc-water-treatment/manifest.json) and [distribution manifest](../../content/us-banks/abc-water-distribution/manifest.json). Both SHA-256 values, module totals and difficulty counts matched. Matched each prompt, module, topic and choice set to the authored text files, including conceptual keys and explanations, calculation formulas, inputs, units, precision and distractors.
- Read the 500 prompts and keyed answers. All IDs and question numbers run from 001 to 250 within each bank. Each row has four distinct choices, matching letter fields, a matching zero-based answer index and a nonempty explanation. All 500 lowercased prompts are distinct. Equivalent problems can still recur.
- Checked the setups against the prompts and independently evaluated the 110 stored expressions with rational arithmetic and rounding at the stated precision. Every keyed value, unit and final worked step agreed. This tests the supplied assumptions. It does not establish a safe operating target.
- Safety checks included hazardous energy and residual pressure (T182, T190, D190, D200), unreliable monitoring and electrical qualifications (T184, T186), emergency escalation and entry restrictions (D161, D194, D197). The keyed decisions recognize the hazard or defer to the applicable response process. D229's calculated 15 psi is a hypothetical result, never a recommended service pressure.
- The only row-level links are the WPI homepage (146 T, 200 D) and EPA's Safe Drinking Water Act overview (104 T, 50 D). They document general subject scope. Specific state rules need separate authority references. All 500 rows still carry `reviewStatus: unreviewed`. This is a technical screen without professional sign-off.

## Flag decisions and precise corrections

The [treatment review](../../content/us-banks/abc-water-treatment/REVIEW-RESULT.md) reports 20/21 planted errors caught, five rewrites and two repeat flags. The [distribution review](../../content/us-banks/abc-water-distribution/REVIEW-RESULT.md) reports 21/21 planted errors caught, four rewrites and no repeat flags. The planted errors were confined to review copies. Both files also list 17 possible answer cues apiece. Checking those 34 option sets found no clear wrong key. They warrant distractor review before claims about exam difficulty, particularly T014 and D006.

| Items | Decision for the reviewed snapshot |
| --- | --- |
| T052, T088, T094, T249 | Retain. T052 limits the comparison to the reported observations. For T088, the step input makes the keyed 10% of the baseline-to-plateau change appropriate. T094 distinguishes transmission from the cause of its change. T249 correctly converts the mass difference and sample volume. |
| T139, [conceptual source line 149](../../content/us-banks/abc-water-treatment/source/conceptual.txt#L149) | **Revise before scoring.** The intended inverse relationship is sound. Define strength as active mass per gallon and replace the circular keyed answer with “Increase by a larger percentage than the percentage drop in active mass per gallon.” Keep the existing constant-flow and constant-target conditions. |
| D036, D037, D229 | Retain. The meter needs accuracy across the expected range. The no-flow condition rules out recovering head by reducing friction. The D229 calculation accounts for both elevation and loss. |
| D183, [conceptual source line 194](../../content/us-banks/abc-water-distribution/source/conceptual.txt#L194) | **Revise before scoring.** “Much higher” leaves the majority claim uncertain. Specify that total lead is three times dissolved lead and explain that two thirds is then associated with retained material. The comparison does not establish its origin. |
| D202 and D208, [calculation source lines 4 and 11](../../content/us-banks/abc-water-distribution/source/calculations.txt#L4) | Both use identical flow and bore to obtain the same velocity. Retain one and change the other to a different objective, for example inferring flow from velocity and area. Regenerate all choices and worked steps together. |
| 24 T and 18 D explanations | A formula ending with a period meets an unconditional period in [the builder](../../scripts/lib/usBank.mjs#L79). Remove the trailing period in the proposed source copy before rebuilding. |

## Proposed corrections checked offline

Although both local manifests describe candidates, the [December 10 activation package](../../content/us-state-activation-20261210.json#L115) pins each bank's exact bytes. Its [loader](../../scripts/lib/usStateActivation.mjs#L35) checks hashes and rebuilds from the authored text. Changing the original banks or builder in place would invalidate the historical release. The following proposals are for a separately reviewed revision. They have no effect on scoring or served rows.

For a new candidate, copy the two sets of authored sources into memory. Replace the following three lines, keeping their existing section headings. For the 42 calculations with a period at the end of the second pipe-delimited field, strip just that terminal period in the copies. The builder supplies the punctuation in the explanation.

**T139** · treatment `source/conceptual.txt` line 149

```text
A plant changes to a solution with fewer pounds of active ingredient per gallon. Plant flow and the target dose of active ingredient stay constant. How does the required percentage change in gallons per hour compare with the percentage drop in strength?|The feed rate increases by a larger percentage.|The feed rate decreases by the same percentage.|The feed rate increases by a smaller percentage.|The feed rate increases by the same percentage.|The product of gallons per hour and active mass per gallon stays constant. A drop to 80% of the original strength would require 125% of the original solution feed rate, a 25% increase for a 20% drop.|m
```

**D183** · distribution `source/conceptual.txt` line 194

```text
In a corrosion investigation, an unfiltered portion of a well-mixed tap sample is analyzed for total lead, and a filtered portion is analyzed for dissolved lead. The total lead concentration is three times the dissolved lead concentration. Which conclusion is supported by this comparison?|Most of the lead was associated with particles retained by the filter.|Most of the lead was in the fraction that passed through the filter.|The lead associated with particles came from the service line.|The dissolved lead result shows that corrosion control was ineffective.|One third of the total lead passed through the filter. The remaining two thirds were associated with retained particles. The comparison does not identify the lead source or establish whether corrosion control was effective.|h
```

**D208** · distribution `source/calculations.txt` line 11

```text
Water in a full main with an 8-inch inside diameter has an average velocity of 3 ft/s. What is the flow to the nearest gallon per minute? Use 0.785 times diameter squared for circular area, 12 inches per foot, 7.48 gallons per cubic foot and 60 seconds per minute.|Convert the diameter to feet, multiply cross-sectional area by velocity and convert cubic feet per second to gallons per minute|0.785*(8/12)*(8/12)*3*7.48*60|gpm|0|8,705,1879|m
```

Verified the twelve activation file hashes and ran `scripts/us-bank.mjs check` for the two originals. The proposed copies passed `lintSources`, `buildBank`, `validateBank` and `validateRows` in memory. The three keys remain C, D and A respectively. D208 now works in the reverse direction and gives 469.744 gpm, rounded to 470 gpm. All 500 item IDs, answer positions, topics, difficulties and review markers were preserved. The remaining differences are the 42 punctuation fixes and their corresponding formula and step text. The proposed question files, serialized as the builder does with two-space indentation and a final newline, have these SHA-256 digests.

| Candidate | Rows | Calculations | SHA-256 |
| --- | ---: | ---: | --- |
| Treatment | 250 | 60 | `227d257764bd433f1c1dee95c64888738bab91dbb7c27ee6b235aa38ced86400` |
| Distribution | 250 | 50 | `d2f0feee6e7b15f8a0ff324f4d262570f92a7952050e74b875b7bba97c70fecd` |

## Production check for Manus

Both manifests describe `2026-12-10-v1` local candidates. The public availability count of 250 for each bank cannot establish that the application serves these rows. Before attributing the findings to production, compare the active bank keys and item IDs or stable bank/question numbers, prompt text, ordered options, correct answer, explanation, calculation steps and hold status in a read-only check. Report missing, extra, changed and held IDs separately. Resolve any T139 or D183 match before using that item to score readiness. Recheck changed rows on their own merits. This review made no import, publication, entitlement or production changes.
