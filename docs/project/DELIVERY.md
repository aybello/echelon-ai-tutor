# Echelon delivery playbook

[Project guide](README.md) · [Repository instructions](../../AGENTS.md) · [Decisions](DECISIONS.md)

Use these defaults across Echelon. The person or agent leading the task owns the combined result. Scale the work to the risk. For documentation, verify paths, links and factual claims and run `git diff --check`. A new course needs evidence from the first listing through the learner's results.

## Start with the outcome

1. Read the request and the relevant [roadmap](ROADMAP.md) entries. Check the current branch, open work and latest release evidence. Find existing tests, scripts and decisions before commissioning another review.
2. Describe what the customer should be able to do and how to prove it. Record the baseline, then list the affected products, jurisdictions, grades, languages and shared components. Keep large lists in a task checklist, PR or existing project record so another chat can resume.
3. For repeated changes, test one representative example end to end before scaling. For a new course, find the correct grade, check the price and currency, exercise purchase and access with an isolated fixture, start practice, resume a timed mock, check the result and retrieve the receipt.
4. Proactively flag risks, missing checks and useful improvements the owner may not know to request. Fix shared causes within scope. Put unrelated opportunities in the handoff, ordered by customer impact, risk and effort.

## Organize independent work in parallel

Use available agents for independent parts of substantial work when that saves time or improves scrutiny. Start them without waiting for the owner to ask. Separate work by grade, jurisdiction, feature or file. Give each reviewer a clear scope, expected evidence and stopping point. If agents are unavailable, run independent checks concurrently where safe and do a separate review pass yourself.

| Responsibility | Expected result |
| --- | --- |
| Integration lead | Own shared files, establish the baseline, reconcile conflicting findings, test the combined revision and give one handoff. |
| Implementer or content reviewer | Deliver the scoped change with supporting sources, tested cases and remaining uncertainty. |
| Independent reviewer | Try to disprove the result. Solve a sample without seeing the proposed key. Independently check disputed claims, safety decisions, calculations and scoring boundaries. |
| Learner experience reviewer | Exercise real routes on mobile and desktop with suitable test data. Include incorrect links, access failures, expired sessions, retries, interrupted sessions and recovery. |

These are responsibilities. One contributor can cover several. Keep writers in disjoint files or separate worktrees. Agree who integrates overlapping changes. Limit concurrency to available resources. Reuse verified work when the revision, source, effective date and relevant dependencies still match.

Keep going through the full agreed scope. A batch is a progress checkpoint. If a source is missing, record the affected claim, pursue other authoritative sources and continue independent work. Escalate a genuine decision, permission boundary or unresolved dependency with the evidence needed to resolve it. Respect explicit preview, approval and stopping instructions.

## Prevent repeat defects

- Reproduce the failure. Search for the same assumption in other courses and shared code. Add a regression test that would catch it, fix the cause, then rerun the affected cases and a broader comparison.
- For courses, read the prompts, distractors, answers, explanations and lessons. Check grade fit, units, rounding, safety language and contradictions. Look for implausible distractors and clues from answer length or option placement. Independently recalculate numeric answers. Refer unresolved professional judgments to a qualified reviewer.
- Check for exact repeats, paraphrases and questions that change only numbers within and across grades. Keep useful variants available for later attempts. Simulate many mocks with reproducible seeds. Check eligible pools, topic coverage, repeated problems, scored and unscored counts, time limits, weights and section minima. Test a strong overall score with a failed mandatory section and a saved attempt from the previous version.
- Compare published requirements, Echelon practice choices and unknowns separately. Record the source, edition, effective date and date checked. A test delivery company alone cannot identify the question author. When a document supports multiple grades, check it once and trace changes to each affected grade. Retry unavailable pages and document uncertainty.
- For product changes, check the changed journey and adjacent paths that share code. Use the [design guide](DESIGN.md) for mobile layout, focus, accessibility and consistency. Check access and currency boundaries, including an existing buyer returning after a change.

## Record what the evidence proves

For a course review, keep one record per jurisdiction, subject and grade, linked to the product and available mocks. For other work, use the affected customer journey. Keep the evidence with the existing task or release record. Include a revision, date and specific result for each relevant check.

| Area | Evidence |
| --- | --- |
| Content | Bank revision, distinct questions, grade coverage, disputed items and calculation checks. A shared pass total cannot establish each edition's size. |
| Exam | Published values and source, practice assumptions, remaining questions and their effect on learners. |
| Product | Listing, price, currency, entitlement, receipt and recovery. A listed offer alone proves only visibility. |
| Engineering | Branch, commit, PR dependencies, local results, skipped checks and CI status at the reviewed commit. |
| Release | Merged revision, serving build identity, applicable content release receipts and read-only post-deployment observations on the correct host. |
| Outcomes | Where available and authorized, aggregate purchases, first practice, return, completion and reported outcomes with sample sizes and response rates. |

Distinguish **built**, **tested**, **pushed**, **merged**, **deployed** and **verified live**. Describe any missing evidence and its customer impact. A code deployment can leave a separate question import outstanding. Before claiming readiness, check the [release gate](../production-release-gate.md), [serving build](../build-release-verification.md) and, for US courses, the [individual course release checks](../us-launch/RELEASE-CHECK.md).

Follow the [safe test setup](../test-safety.md). Use synthetic or approved test data and keep private evidence outside the repository. Manus handles merging and deployment by default. Follow the owner's explicit instructions for the current task. This playbook grants no permission to contact anyone, charge a card, publish content, run live imports or change production.

Run focused checks as you work. Before handoff, compare the integrated result with the baseline across the affected scope. Finish with one concise report covering the outcome, branch or PR, tests, release state and any remaining decision or blocker. Keep durable guidance here and day-to-day evidence on the relevant issue or PR.

## Reuse existing checks

| Task | Starting points |
| --- | --- |
| Course coverage | [Catalogue audit](../../scripts/audit-us-catalogue.ts), [state routing](../../shared/usExamRouting.ts) and [program evidence](../../shared/usExamResearch.ts) |
| Mock settings and scoring | [Format review](../../server/usFormatReview.test.ts) and [signed mock tests](../../server/regionalWastewaterMocks.test.ts) |
| Learner journeys | [Mock browser tests](../../client/src/components/MockExamShell.usWastewater.browser.test.ts) and [wastewater course browser tests](../../client/src/pages/WastewaterCourse.browser.test.ts) |
| Release packages | [California grades](../../scripts/california-grades-release.test.mjs) and [Florida classes](../../scripts/florida-classes-release.test.mjs). Report offline checks and database rollback tests separately. |

## Learn from use

When reviewing course quality, connect reports to the exact bank and question revision where possible. Look for repeated reports and clusters of confident wrong answers. Check the underlying question and source before changing a key. Preserve the review decision and check whether the pattern recurs. If the current data cannot identify a revision or support a conclusion, record that limitation.
