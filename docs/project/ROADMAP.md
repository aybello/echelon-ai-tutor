# Echelon roadmap and handoff

[Project guide](README.md) · [Open pull requests](https://github.com/aybello/echelon-ai-tutor/pulls) · [Open issues](https://github.com/aybello/echelon-ai-tutor/issues)

**Snapshot · 18 December 2026** · Reviewed against [main at 84dd8338f](https://github.com/aybello/echelon-ai-tutor/commit/84dd8338fc132db7ca45dbb1547603408164fda1). Recheck GitHub before taking a task. Production status requires separate [release evidence](../build-release-verification.md).

## Study guides and release checks · 25 December 2026

Track the seven core guides in the [guide registry](../../client/src/lib/guideRegistry.ts). A working preview, an open change and a published release are different milestones.

| Guide upgrade | Review path | What to verify |
| --- | --- | --- |
| Drinking water and wastewater treatment | [#468](https://github.com/aybello/echelon-ai-tutor/pull/468) · `/process-lab` | Inspect equipment and preserve the originating pass across guide visits and account changes. |
| Water distribution and wastewater collection | [#469](https://github.com/aybello/echelon-ai-tutor/pull/469) · `/distribution-guide` and `/collection-guide` | Integrate the updated treatment lab first. Confirm both networks still share one municipality, including on a phone and without WebGL. |
| Pumping systems | [#470](https://github.com/aybello/echelon-ai-tutor/pull/470) · `/pumping` | Follow a high-lift or lift station link, compare duty points, investigate a fault, take the quiz and return to the same part. |
| Process control and instrumentation | [#472](https://github.com/aybello/echelon-ai-tutor/pull/472) · `/instrumentation` | Run the simulated tank, trace a signal, tune LIC-101, diagnose a fault, verify both calibration endpoints and return from quiz review to the instrument. |
| Chemical feed and dosing | [#473](https://github.com/aybello/echelon-ai-tutor/pull/473) · `/chem-calc` | Compare five dedicated feed systems, measure drawdown, replay a fault and return from quiz review to the relevant component. Keep the exam calculators independent of station settings. |

**Integration.** [#468](https://github.com/aybello/echelon-ai-tutor/pull/468) merged on December 25. Manus assembled the other five guides and the login test repair in [#474](https://github.com/aybello/echelon-ai-tutor/pull/474). Check the combined revision before release. Avoid applying its constituent changes twice.

**Lab and sampling.** The [six-jar exercise](../../client/src/pages/Lab.tsx) extends the existing public lab separately from the seven guide products. Follow a water quality learner from practice to the lab, compare raw samples, return from the quiz and carry a dry alum target into the dosing simulator. Verify the result on a phone and with WebGL disabled. This change follows the combined guide release.

**Activated sludge and settling.** The [settling bench](../../client/src/components/settling/SettlingLab.tsx) opens at `/lab?tab=settling`. Check that two equal settled volumes can produce different indices. At 60 minutes in the rising sludge case, the floating layer changes while the index still uses the 30-minute reading. Check the quiz return and secondary clarifier link with a US wastewater course selected.

**Turbidity and filter sampling.** The [meter bench](../../client/src/components/turbidity/TurbidityLab.tsx) opens at `/lab?tab=turbidity`. In Marked vial, inspect the glass and compare the reading before and after cleaning. In Filter spike, check both field samples and compare the individual and combined outlet traces. Verify a failed standard stops sample reporting, a quiz round trip keeps the log, and the filter link preserves the selected course. The limits are for the simulation only.

**Operator lab series.** Integrate the jar test ([#475](https://github.com/aybello/echelon-ai-tutor/pull/475)) and turbidity ([#477](https://github.com/aybello/echelon-ai-tutor/pull/477)) before the four new activities. Settling and the three instruments below each add four simulated cases and 20 guide questions. Keep those 80 questions separate from the paid exam bank counts. Verify keyboard access, diagram mode and a phone-width quiz round trip with course context. Switching benches or opening Lab tools should preserve work within the current lab visit.

| Bench | Check in the exercise |
| --- | --- |
| [Chlorine residual](../../client/src/components/residual/ResidualLab.tsx) · `/lab?tab=residual` | Compare a field reading with the matching SCADA channel and time. Check that total below free puts the result on hold. |
| [DO and BOD₅](../../client/src/components/oxygen/OxygenLab.tsx) · `/lab?tab=oxygen` | Review archived readings, account for dilution and applicable corrections, and distinguish reportable results from failed checks. |
| [pH and conductivity](../../client/src/components/probes/ProbesLab.tsx) · `/lab?tab=probes` | Verify calibration with an independent reference, then compare measured conductivity and conductivity at 25 °C. A failed check should block sample reporting. |

**US release follow-through.** The public check at 20:42 UTC on 25 December found products for all 200 state and stream selections. Of 155 products, 151 reached 250 questions. The [360-question package](../../content/us-practice-250/README.md) covers the gaps in Texas Class D water (130), Class I water treatment (50), Class I distribution (52) and Pennsylvania wastewater Part I (128). Reconcile inventory before applying the package once. Verify counts, access and the [January 1 transition](../us-launch/RELEASE-CHECK.md#january-1-transition) after release. The formulas route responded with HTTP 200. At 23:54 UTC the four banks still showed 120, 200, 198 and 122 questions respectively. The anonymous US Teams offer still returned no tiers. Check the approved configuration and checkout separately. Keep the [four programs lacking format evidence](../us-launch/US-28-EXAM-SYSTEMS.md#evidence-still-needed) labelled as independent practice.

## Operator journey · 23 December 2026

The [operator journey release guide](../operator-journey-release.md) covers admin reporting, revision, release checks, Teams and hiring, job qualifications, mock transfers and the offline workbook. Verify the integrated regional and operator trust changes first. Confirm proposed migrations 0093–0095 separately. Keep mock workers compatible during rollout and verify the live build before announcing availability.

## First priority · US wastewater

**New York grade review · 20 December** · [19 study paths](../us-launch/NY-OPERATOR-PREP.md) cover four streams. All 19 grade paths have 1,000 indexed practice questions in a private release candidate. Twelve wastewater grades have separate timed forms. Keep the grade release disabled until technical review and access checks pass. Use the [Ontario quiz layout](DESIGN.md#one-practice-quiz-across-exams) for new study tools in every state. Verify the [drinking water corrections](../us-launch/NY-WATER-BANK-REVIEW.md) and complete the release checks before promoting. For the next state, confirm local authority evidence, approved grades and credible study outlines before adding weighted forms.

**50-state audit · 20 December** · The [catalogue audit](../us-launch/US-CATALOGUE-AUDIT.md) and [state-by-state review](../us-launch/US-STATE-REVIEW.md) cover 200 selections. Four new independent water guides use existing passes. Follow the state checks before expanding claims. Integrate the wastewater changes first, then verify both new passes before advertising.

**20 December update** · [PR #417](https://github.com/aybello/echelon-ai-tutor/pull/417) adds [two wastewater study passes covering 35 editions](../us-launch/WASTEWATER-COURSES.md). Start release checks with New York treatment and voluntary NYWEA collection. Confirm professional review, the deployed version, both test purchases and learner access before enabling sales or promoting either pass. The separate 500-question New York draft remains under review.

**19 December update** · Start with Arizona, Alaska and Texas. Check the [Arizona](../us-launch/ARIZONA-WASTEWATER.md), [Alaska](../us-launch/ALASKA-WASTEWATER.md) and [Texas](../us-launch/TEXAS-WASTEWATER.md) scope and run the [read-only check for 17 banks](../us-launch/WPI-WASTEWATER-CHECKS.md#read-only-release-check-for-nine-states) against the deployed database. Confirm payment, receipt links and access in the release environment before promoting a state. The Alaska pond guide stays free. The New York treatment review remains open.

**Regional study plans** · [Nevada, South Carolina, Georgia, Oregon, Mississippi and Virginia](../us-launch/WPI-REGIONAL-OUTLINES.md) continue the shared courses in [PR #411](https://github.com/aybello/echelon-ai-tutor/pull/411). Verify the 33 regional selections and the 2023 versus 2025 practice draws. The [nine-state checks](../us-launch/WPI-REGIONAL-OUTLINES.md#nine-state-release-checks) cover 56 grade-specific paths and two separate Mississippi practice passes. The US homepage now shares the Canadian equipment preview and manager example while keeping US units and employer inquiries. Check both domains after an approved release.

The table below records the earlier snapshot. Keep draft content outside checkout until its identity, quality and access path are verified.

| Work | Evidence at review | Next action |
| --- | --- | --- |
| State finder, pricing and study access | Five local commits on `codex/us-course-coverage` through `e4607abd8`. No matching remote branch at review. | Check the originating workspace for that branch before rebuilding. Compare with current main and [PR #338](https://github.com/aybello/echelon-ai-tutor/pull/338) on US study context. Review the combined diff before sharing. |
| New York wastewater treatment | [500 staged questions](../../content/us-banks-v2/ny-wastewater-treatment/BUILD-NOTES.md) on main. The build notes mark them unreviewed and unimported. Local commit `03245f7e2` already revised exam claims and answer clues. Review that revision first if available. | Check the [New York research](../../shared/usExamResearch.ts) against current authority sources, including Part 650. Distinguish grades 1–4 from activated sludge grades 1A–4A. Verify the exam outline and format, calculations, explanations and answer clues. |
| Remaining treatment and collection gaps | The [state and stream matrix](../us-launch/STATE-STREAM-MATRIX.md) is a planning aid. States can combine, split or omit credentials. | Reconcile each state, stream and grade with its official programme. Record a supported course, a clearly labelled general practice option, a documented gap or an inapplicable credential. Check voluntary collection schemes separately. |
| Sales readiness | [Course registry](../../shared/courseRegistry.ts), [exam routing](../../shared/usExamRouting.ts), [release list](../../shared/usCommercialRelease.ts) and [server availability](../../server/commercialAvailability.ts) answer different questions. | Verify the actual journey below for each candidate. Keep US employer purchases separate from individual access. |

### What counts as ready

- [ ] Record the jurisdiction, credential, grade, source URL, review date, exam scope and units. Resolve conflicts between local authority rules and generic exam material.
- [ ] Verify course and bank identity, content review, held items and learner-visible inventory. Check both explicit US keys in the server list and the shared release list.
- [ ] On a test environment, follow a state selection through the USD offer, test checkout, signed fulfilment, sign-in and return to the right study tools. Test unavailable and expired access too. Use the [routing](../../e2e/us-routing.spec.ts) and [access](../../e2e/us-course-access.spec.ts) suites as starting points.
- [ ] Record which revision and hosts were verified after authorized publication. Check the visible journey without a real purchase. Keep unverified entries open.

## Coordinate before editing

| Work in review | What the next contributor needs to know |
| --- | --- |
| [#394 Partnerships](https://github.com/aybello/echelon-ai-tutor/pull/394) · `codex/partnerships` | [5615c76b4](https://github.com/aybello/echelon-ai-tutor/commit/5615c76b40452cd39a2f789e025c0794b4fdd478) adds the interactive plant. Preserve the bilingual form, access to team pricing, reduced motion and image fallback. Check that the manufacturer example can lead directly to the centrifuge video. |
| [#396 Sitewide question counts](https://github.com/aybello/echelon-ai-tutor/pull/396) · `codex/site-question-counts` | Targets #394. At review its tip `ebbe1affd` descends from the earlier Partnerships revision `e75d2244d`. Both PRs touch `Partnerships.tsx`. A checkout of that tip alone omits the plant. Verify both features on the integrated revision and check the PR base again after either merge. |
| [#393 About](https://github.com/aybello/echelon-ai-tutor/pull/393) · `codex/about` | Separate bilingual page with clarifier interactions. Check navigation, keyboard access and agreement between rendered copy and search metadata. |

## On main · follow-through

| Area | Evidence and next check |
| --- | --- |
| Teams, Flex and municipal work | [#385](https://github.com/aybello/echelon-ai-tutor/pull/385), [#388](https://github.com/aybello/echelon-ai-tutor/pull/388) and [#389](https://github.com/aybello/echelon-ai-tutor/pull/389). Protect existing access and check mixed-course orders, renewal wording, manager permissions and form focus. Follow [licence tracking](https://github.com/aybello/echelon-ai-tutor/issues/155) and [procurement](https://github.com/aybello/echelon-ai-tutor/issues/153) separately. |
| Operator Academy | [#384](https://github.com/aybello/echelon-ai-tutor/pull/384) and the [course review](../ceu-course-review-2026-12-17.md). Check the learner journey and which approval claims can be supported for each edition. |
| Practice feedback, career and exam outcomes | [#391](https://github.com/aybello/echelon-ai-tutor/pull/391) and the [#395 integration](https://github.com/aybello/echelon-ai-tutor/pull/395). Verify the deployed sign-in and result flow. The six-month follow-up still needs [private eligibility and delivery evidence](../exam-followup-review.md). Code history alone cannot confirm who was contacted. |

## Other work to pick up

- **Reliability.** Check [#325](https://github.com/aybello/echelon-ai-tutor/issues/325) against current CI. Compare the [mounted tutor test](../../client/src/components/MockExamShell.tutor.browser.test.ts) in isolation and under suite load. Preserve transcript assertions and document timing evidence.
- **Learning quality.** Review [question-bank discrepancies](https://github.com/aybello/echelon-ai-tutor/issues/286) and add diagrams for specific misconceptions. Follow [content governance](../../server/questionGovernance.ts) before changing learner-visible material.
- **Further trades.** Once wastewater coverage is verified, choose the next trade with the owner. Review [309A practice filters](https://github.com/aybello/echelon-ai-tutor/issues/344) and the [429A course](../machinist-429a-free-course.md) before reusing either pattern.

When priorities move, refresh the date, reference revision, evidence and next action together. Keep detailed progress in the linked issue or PR. Remove stale branch notes once their work has been reconciled.
