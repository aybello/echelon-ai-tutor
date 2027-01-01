# Designing for Echelon

[Project guide](README.md) · [Design foundation](../../client/src/styles/FullSiteRedesign.css) · [Visual regression checks](../../client/src/lib/siteVisualIdentity.test.ts)

An operator should recognize the equipment, understand the task and know what to do next. A manager should see what a plan covers, when it renews and how to get the crew started. Begin with the closest existing page. Preserve its working navigation, pricing, permissions and study state.

## Match the surface

| Area | Starting point | What to preserve |
| --- | --- | --- |
| Public pages | [Public styles](../../client/src/styles/PublicRedesign.css), [SiteNav](../../client/src/components/SiteNav.tsx), [US layout](../../client/src/components/USPageLayout.tsx) | A specific headline, one clear primary action and a useful example. Retain the correct host, audience, language and signed-in links. |
| Practice and mock exams | [Study styles](../../client/src/styles/LearningRedesign.css), [QuizShell](../../client/src/components/QuizShell.tsx) | Keep the prompt, units and answer choices easy to scan. Preserve progress, feedback timing, bookmarks and the path back to study. |
| Learner account | [Learner styles](../../client/src/styles/LearnerRedesign.css), [dashboard](../../client/src/pages/StudentDashboard.tsx) | Make the next study action obvious. Use actual course, exam date and saved progress where available. Explain empty states. |
| Employers | [Shared plan controls](../../client/src/components/TeamPlanCard.tsx), [Teams styles](../../client/src/styles/TeamsRedesign.css), [manager dashboard](../../client/src/pages/OrgDashboard.tsx) | Use the same plan cards, operator counts and summary layout in both countries. Show only regional offers. When US checkout is held, keep the state and course planner available without prices or payment controls. Keep employer pricing and actions separate from personal purchases. |
| Continuing education and administration | [Operations styles](../../client/src/styles/OperationsRedesign.css), [course review](../ceu-course-review-2026-12-17.md) | Keep course progress, evidence, restrictions and the next step legible. Scope changes to the intended page. |

## Visual language

Use the existing CSS variables and scoped styles. The values below describe the shared foundation. A component can already have its own deliberate palette.

- Use **Manrope** for headings, **Source Sans 3** for body text and controls, and **IBM Plex Mono** for technical metadata. Preserve readable units, mathematical symbols and bilingual accents.
- Use white surfaces on `--echelon-canvas` (#f3f7fc), fine `--echelon-line` borders (#d9e3ef) and `--echelon-blue` (#1757b8) for primary actions. The legacy teal token also resolves to blue. Keep status colours meaningful and pair them with text or icons.
- The shared control and card radii are 10px and 14px. Keep focus visible around the entire control. Leave space between a label and its input so the focus ring clears the text. Connect labels and errors programmatically.
- Use [site language helpers](../../client/src/lib/siteLanguage.tsx) for paired English and French UI. Check longer French labels, mobile wrapping and the distinction between interface language and actual course or narration language.

### Readable and reachable on a phone

- Use `#5B6B82` or darker for small grey text on light surfaces, and `#CBD5E1` or lighter on dark ones. `text-slate-500` already resolves to the darker grey. Formula sheets use white cards on the light canvas for every province.
- `body` uses `overflow-x: clip`. Do not add `overflow: hidden` to a page wrapper: it silently disables pinned elements such as the exam clock, the formula search and Next buttons.
- When a tap opens something below the fold, bring it into view. The AI Tutor and a pre-selected exam pass both do this.
- Let cards grow to their content. Avoid scrolling inside a card or a button.
- Give every scrolling table a name and keyboard focus.
- Keep text at 12px or larger. Give form fields 16px text on phones, because an iPhone zooms the whole page in for anything smaller.
- Size anything a finger taps at 44px or more. Phones give every button and link a 36px floor in the base layer of [index.css](../../client/src/index.css), so a size class such as `min-h-11` takes effect. A rule outside a layer would override every such class.
- Reserve the room of anything that arrives late, such as a list, a date or a price, so the content under it stays put. Aim for a layout-shift score under 0.1 on a slow phone.
- The site serves its own [fonts](../../client/src/assets/fonts/README.md) and preloads the common ones. A font that arrives after the page has drawn lays the text out twice and makes the page jump. Keep one weight per `@font-face` rule so text keeps its current boldness.
- Every page starts with the shared “Skip to content” link and has one main heading for it to land on. A screen with no visible title gets a visually hidden one.

## Preserve the task across screens

- Use one course selection for every study action. A tool link should open the named view and retain the verified course, region and grade. A language change keeps the market. A country change keeps a public task such as Teams and drops private context.
- Restore the originating control and position after returning from a lesson, detail or review. Keep free text out of URLs. Validate private state against the current identity, organization, course and edition before restoring it.
- Keep timers, the selected question and recovery actions in view. Defer unrelated prompts. After payment, make verification and receipts easy to find and avoid sending the customer through checkout again.
- Test the complete route from a real entry point on mobile and desktop. Include Back, Forward, reload, keyboard focus, interrupted requests and a changed session. Recheck shared controls in both countries and both languages.

## One practice quiz across exams

Use the Ontario [Class 1 quiz](../../client/src/pages/Class1WaterQuiz.tsx) as the reference for US course practice. Use [QuizShell](../../client/src/components/QuizShell.tsx) for course banks and [USGuideQuiz](../../client/src/pages/USGuideQuiz.tsx) for free US lesson sets. A free set opens its own question page. Signed courses keep their grading and access checks while sharing the [question, feedback and action controls](../../client/src/components/PracticeQuiz.tsx), session rail and results. Keep the learner’s selected course, state, grade and practice mode in the return links.

Give each new course tool a page inside the quiz layout. Use [QuizWorkspacePage](../../client/src/components/QuizWorkspacePage.tsx) for reading and equipment, and register the page in [course navigation](../../client/src/lib/usPracticeNavigation.ts) for desktop and mobile. Keep catalogue discovery separate. Test the course tabs, long module names, the expanded filter, keyboard feedback, review, and return from a lesson at phone widths.

Preserve each mode’s grading rules. The course owns access, answer verification and saved progress. Keep a displayed letter tied to its original option when shuffling. Show feedback only after grading. Quick 10 checks a tap immediately and timed mock exams withhold feedback until submission.

Free guides use the same question cards as course practice. Keep numeric entry for calculations. Preserve a valid state, stream and grade or selected course through exam details and back. For a guide-only selection, link to the free guide. Only offer a pass for an available course through the existing catalogue and checkout checks.

Use [course navigation](../../client/src/lib/courseNavigation.ts) for game links. Preserve the learner’s course, state or province on return. Only offer games with a supported route and suitable content. Check touch and keyboard play, restarts and the empty state.

[Echelon Command](../../client/src/pages/IncidentCommand.tsx) uses the same learner workspace for scenario selection, incident decisions and review. Keep the Institute navigation and the current regional study context. Shuffle the displayed actions once per run and use their original IDs for branching and scoring. Keep simulated readings separate from estimates of plant state. The review links to a relevant process lesson without closing the operator’s results.

## Equipment is part of the teaching

When motion explains the equipment, prefer a working, controllable model. When a static section, chart or labelled diagram communicates the idea more clearly, use it. Choose visuals for the misconception or process they explain.

| Reference | What to take from it |
| --- | --- |
| [Homepage pump](../../client/src/components/HomepagePump.tsx) | Expose the working parts, support controlled rotation and provide a useful first frame while loading. |
| [Canadian plant tours](../plant-tours.md) | Use the narrated chapter timeline for equipment changes. Offer stills, captions, a transcript and links to the facility sources. |
| [Teams waterworks](../../client/src/components/TeamsWaterworks.tsx) | Give a manager a calm overview with a moving clarifier bridge, pause and manual rotation. Inspect the site from every angle for misplaced landscaping or intersecting geometry. |
| [Municipal town](../../client/src/components/municipal/MunicipalTown.tsx) | Connect the scene to concrete municipal workflows. Keep the service examples and inquiry accessible without touching the model. |
| [Partnerships plant in #394](https://github.com/aybello/echelon-ai-tutor/tree/5615c76b40452cd39a2f789e025c0794b4fdd478/client/src/components/partnerships) | Let a visitor move from the whole facility to a clarifier, filter beds and an exposed impeller. This example was in review at the time of writing. |
| [Operator lab](../../client/src/pages/ProcessLab.tsx) | Use the same [part descriptions](../../shared/processParts.ts) in the cutaway, accessible controls and tutor. Keep [still image anchors](../../client/src/components/processLab/posters.ts) aligned with the 884 × 514 fallback images. Check both plants with and without WebGL, including return from the shared quiz. |
| [Municipal networks](../../client/src/components/municipality/city.ts) | Keep distribution and collection on one street plan. Preserve the camera when switching networks and keep their trials independent. Derive the model, calculations and tutor readings from the [same teaching examples](../../shared/municipality.ts). Link each cutaway to its existing study notes and return to the selected component and trial after practice. |
| [Pumping systems](../../client/src/pages/PumpingSystems.tsx) | Use [one hydraulic model](../../shared/pumpHydraulics.ts) for the station, curves, cases and tutor readings. Keep the inspection order identical in 3D, the labelled still and the keyboard list. Restore the learner’s settings and selected part after a quiz. |
| [Process control and instrumentation](../../client/src/pages/ProcessControl.tsx) | Derive the tank, controller, alarms, trends and calibration bench from [one simulated loop](../../shared/levelControl.ts). Show actual and indicated level separately. Keep acknowledgement independent of the high-high trip reset. Preserve the seven inspection points with a keyboard and without WebGL. |
| [Chemical feed and dosing](../../client/src/pages/ChemCalc.tsx) | Derive the station, fault evidence and tutor readings from [the feed model](../../shared/dosing.ts). Keep nominal, commanded and delivered values distinct. The calibration test measures volume only. Preserve keyboard access to all seven components and the five independent exam calculators. |
| [Lab and sampling](../../client/src/pages/Lab.tsx) | Use the [same fictional readings](../../shared/jarTest.ts) for the animated bench, diagram, readings and dose selection. Keep the untreated control independent. Send only an editable dry alum target to the dosing station and calculate pump volume from its own stock. Exercise targets and QA/QC examples do not establish compliance. |
| [Practice visual guide](../../client/src/components/PracticeVisualGuide.tsx) | Reuse a clear diagram across equivalent concepts. Confirm that a hint or illustration cannot reveal the correct choice before the learner answers. |

For 3D scenes, lazy-load the renderer, provide a useful still image when WebGL is unavailable, and preserve the page layout while loading. Include named controls for touch and keyboard, a way to pause, and reduced-motion behaviour. Stop rendering offscreen and release resources on unmount. See [WebGL support](../../client/src/lib/webglSupport.ts) and [orbit controls](../../client/src/components/utilityOrbit.ts).

## Show the work

1. Open the actual route with its real page shell. Inspect narrow phone, typical phone and desktop widths. Useful examples are 320, 390 and 1440 pixels.
2. Exercise the primary action and the return path. Check keyboard focus, touch, content overflow and any affected English, French, Canadian or US variants. For equipment, also test reduced motion and the fallback.
3. Share a working preview when requested. Pair an interactive feature with a short recording or screenshots when helpful. Identify mock data, disabled submissions and anything that still needs a signed-in or deployment check.
