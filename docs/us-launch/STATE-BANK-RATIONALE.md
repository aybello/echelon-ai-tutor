# US State Operator Bank Campaign — Rationale & Decision Log

Why the US operator practice-bank build is structured the way it is. Companion to
`STATE-STREAM-MATRIX.md` (the what/where); this file is the **why**. Written so the
daily task, a reviewer, or a future editor can follow the reasoning without
re-deriving it.

Branch: `claude/us-banks-de-ky-ne`. Everything below is **inactive, unpriced, not
merged to main** (see §8).

---

## 1. Goal and definition of "done"

**Goal:** every US state's real operator-certification catalog is represented, so
Echelon can offer state-specific exam prep nationwide.

**Unit of coverage = a "stream"**, one of four: water treatment (WT), water
distribution (WD), wastewater treatment (WWT), wastewater collection (WWC).

**"Done" for a state = all four stream cells are each one of:**
- a built practice bank, **or**
- a `shared:ABC` mapping to the reusable WPI/ABC bank for that stream (§3), **or**
- a documented `not-offered` reason (the state issues no separate license for that
  stream), **or**
- a deeper split recorded as a later-pass todo (not required for the floor).

This is the bar the user set: *"every state's exam catalog is bank-or-reason."* It
is deliberately **catalog-faithful**, not "4 banks per state no matter what" —
several states genuinely license fewer than four streams, and inventing a license
that doesn't exist would be wrong (§4).

## 2. One foundation bank per stream (not one per grade)

Most states grade a stream by facility size/complexity (Class/Grade I–IV, A–D, etc.)
but test **one body of knowledge** that scales in difficulty. So the default is
**one foundation bank per stream**, covering that body of knowledge, rather than a
separate bank per grade.

**We split a stream into multiple banks only where the state's own catalog defines
genuinely separate exams** — e.g. Texas (TCEQ) has distinct Class C/B × surface /
groundwater / distribution exams and Collection I/II/III, so Texas has 15 banks.
Kentucky splits water treatment into surface vs groundwater. That is catalog-driven,
not arbitrary. Deeper per-grade splits elsewhere are logged as optional later passes.

Rationale: avoids dozens of near-identical banks, keeps authoring/review tractable,
and still maps cleanly to how a candidate actually studies.

## 3. The shared ABC/WPI strategy (the big efficiency lever)

**Finding:** ~25 states do **not** write their own operator exam. They administer
the **standardized national exam from Water Professionals International (WPI,
formerly the Association of Boards of Certification, ABC)**, built on ABC/WPI
*Need-to-Know Criteria*. The exam content is essentially identical across adopting
states; only the state's licensing **rules, class names, and point-score
classifications** differ.

**Decision:** build **one shared bank per stream** —
`abc-water-treatment`, `abc-water-distribution`, `abc-wastewater-treatment`,
`abc-wastewater-collection` (stateCode `US`, "Multi-state (ABC/WPI)") — grounded in
the ABC/WPI task domains with **no state rules**, and map each ABC state's stream to
the shared bank (`shared:ABC` in the matrix). Adopting states add their own
licensing-rules supplement + the WPI Program-Specific Module later if wanted.

**Why not a per-state bank for every ABC state?** It would mean ~70–100 near-duplicate
banks carrying the same content, multiplying authoring, review, and maintenance for
no learner benefit. The shared family covers the ABC bloc with 4 banks and makes
future content fixes land once instead of 25 times.

**Verification rule (non-negotiable):** a state is only marked `shared:ABC` after its
**official source** (state agency page / rule / application) confirms it administers
the ABC/WPI exam for that stream. Third-party aggregator claims were treated as leads,
not proof. Where a state's own exam was confirmed instead, we built state-specific
banks (§4). Mixed states are split per stream (e.g. New York: drinking water is
NY-specific and built; wastewater is the ABC national exam and shared).

## 4. State-specific vs `not-offered` determinations

**State-specific (built our own banks):** states that publish their own exam /
Need-to-Know / study guides — TX (TCEQ), CA (SWRCB), NC, IL, MI, IN, MN, NY (DW), OK,
ND, LA, KS, WV, RI (WW), AR (WW), plus the originally-built set (PA, NM, WI, KY, UT,
DE, FL, NE).

**`not-offered` (documented, not a gap):** a stream cell is marked not-offered only
after confirming the state issues no separate license for it. Examples and reasons:
- **FL** — no separate wastewater-collection license; collection sits inside the
  wastewater treatment operator scope.
- **DE** — single combined wastewater operator cert (no separate collection).
- **NE** — Title 197 has no distinct collection operator grade (collection-only
  systems are a facility classification).
- **MI** — no separate collection license.
- **KS / HI** — no separate collection certificate.
- **WV** — "collection system" is a defined facility in rule, not a certificate class.
- **RI** — certificate tracks the treatment-facility grade; no separate collection grade.
- **AR** — collection certification is a **voluntary AWEA** offering, not a mandatory
  state license.
- **NV** — no separate state collection exam.

**Combined water certs:** where a state issues ONE water cert covering both treatment
and distribution (IL Part 681, KS water supply, MN MDH Class A–E), we built one
combined `*-water-supply` bank and pointed both the WT and WD cells at it, rather than
fabricating a distribution-only bank the state doesn't issue.

These calls were made from the state's official framework each time — never assumed.

## 5. Authoring & quality pipeline (every bank)

1. **Spec** grounded in the state source: modules weighted to the published outline
   where one exists, else chosen for coverage; a state-rules module carries only facts
   confirmed from the source.
2. **Generate** 250 original multiple-choice items (target ~175 conceptual / ~75
   calculation), US customary units.
3. **Planted-error GPT review**: one deliberate wrong-key is planted per 12-item chunk
   in a review copy; the reviewer must catch them (a sensitivity check on the reviewer)
   and also flag genuine issues (factual / ambiguous / cue / distractor).
4. **Fix substantive flags at source**, rebuild, re-review; residual non-substantive
   nits (e.g. "key is correct but tighten the stem") are acceptable. Where a bank came
   back with unfixed substantive flags (ok-water-distribution, wv-water-distribution),
   we re-ran the fixer on exactly those items until clean.
5. **Build + check** with `scripts/us-bank.mjs` (enforces 250 items, answer-position
   balance, key-length limits, etc.).
6. **`REVIEW-RESULT.md`** written per bank documenting scope, limits, and the review.

**Content guardrails (per the user's sourcing direction + our constraints):**
- Public sources only as a **factual base**; items are **original** — no verbatim
  reproduction of copyrighted exam text.
- **No bypassing** logins, paywalls, or CAPTCHAs.
- **No invented** state rule numbers, section citations, permit limits, or numeric
  thresholds beyond what the source states; operations content falls back to federal
  concepts (SDWA/CWA) and general operator practice.
- Scope/disclaimer on every bank: practice questions, **not** the official exam, not
  affiliated with or endorsed by the agency.

## 6. Wiring (how a bank enters the app, inactive)

Each bank is registered as an **inactive** `us-state` course by editing, in order:
`shared/courseRegistry.ts` → `shared/pennsylvaniaBanks.ts`
(`US_STATE_PRACTICE_BANKS`) → `server/routers.ts` (exam-type enum) →
`client/src/components/MockExamShell.tsx` and `ScoreHistory.tsx` (unions). Then the
behavior-policy hash in `server/interactiveContent/engine/loader.ts` is recomputed
exactly as `effectiveReleaseVersion.test.ts` does, and the bank counts in
`server/pennsylvaniaRoutes.test.ts` are updated.

**Gate before every commit:** `tsc --noEmit` clean **and** the three gate tests pass
(`pennsylvaniaRoutes`, `pennsylvaniaIntegration`, `effectiveReleaseVersion`) under the
CI-style placeholder env. No commit lands red.

`isActive: false` on every entry means the bank is present and testable but not shown,
not sold, and locked to learners — see §8.

## 7. Throughput decisions

- **Parallelism:** generation and review run as background processes against the GPT
  proxy (separate quota from the session model), up to ~12 at once, with a waiter that
  notifies on completion — so a "wave" of 3–12 banks moves together.
- **Classification-first for the long tail:** for the ABC bloc, confirming `shared:ABC`
  from the official source resolves a state with **zero** generation. That is why the
  back half of the campaign resolved many states per step.
- **Anchor-based wiring:** each wiring script appends after the last-registered bank's
  block, re-verified each wave, so edits are deterministic and idempotent.

## 8. Standing constraints (why nothing is live)

- **Inactive, always.** Every bank `isActive: false`. Nothing is shown to users.
- **No pricing / no activation.** The user put the selling decision on hold (declined
  the pricing-model question earlier); we never set a price, never flipped `isActive`,
  never touched the Stripe/products chain.
- **Never push to main.** All work is on `claude/us-banks-de-ky-ne`. No PR was opened
  unless explicitly asked.
- **Build on the whole site, not in isolation** — banks reuse the existing registry,
  routing, and shared components rather than one-off structures (a lesson applied from
  the earlier `/us` redesign feedback).

## 9. Known limitations / honest caveats

- Module weights are **coverage-based** where a state publishes no per-topic weights
  (most states); they are not claimed to match the real exam blueprint.
- `shared:ABC` mappings are **content** mappings; the product wiring to actually render
  a shared bank on multiple state pages (touching `US_STATE_CONFIGS`/`sharedUSCourses`)
  is a later design pass, noted but not done.
- A few classifications rested on strong-but-not-exhaustive public evidence (noted
  inline in the matrix); the daily task should re-confirm if a state's page changes.
- Single author model + single reviewer model, **no human subject-matter review** —
  stated in every `REVIEW-RESULT.md`.

## 10. Optional later passes (not required for the 50-state floor)

1. Per-state **licensing-rules supplement** modules layered on the shared `abc-*` banks.
2. **Deeper class/grade splits** where a state's catalog warrants more than one bank per
   stream (Texas-style).
3. **Product mapping** of shared banks onto individual state pages.
4. **Human SME review** before anything is activated or sold.

---

## 11. Full course toolset (added after the banks)

Each US bank now carries the same tool set a released course (e.g. OIT) exposes.
Three of the four study tools already worked generically from the question bank
(practice quiz, mock exam, flashcards via `UsBankStudyRoute`); the following were
added so every bank is a complete course, all still **inactive**:

- **Formula sheets** — a generic `/us/formula/:courseKey` page keyed by stream
  (`shared/usFormulaSheets.ts`, US-customary, worked examples). `formulaPath` set
  on the 93 inactive banks (active US courses left null to respect the
  study-utility SSR static-meta gate until activation).
- **Topic notes** — per-module study overviews in
  `content/us-banks/<bank>/overviews.json` (generated grounded in each bank's own
  questions; 1,085 overviews), seeded into the `module_overviews` table by
  `scripts/push-us-overviews.mjs`. The quiz was already wired to render them
  ("Read topic notes").
- **Deep games (5 modes)** — calculation-ladder, build-process,
  find-calculation-error, evidence-detective, exam-escape-room. The engine
  (`isDeepCourseSupported`) now accepts `united-states`/`us-state`; all 93 keys are
  in `deepContentCourseKeys`; packages are built per **stream** from
  `scripts/game-templates/*.json` by `scripts/build-all-us-games.ts`, receipt-
  stamped and validated with the repo's own `validateDeepCoursePackage`. Games
  teach universal process/math, so content is per-stream, not per-state.

**Why per-stream content for formulas and games:** the math and processes are
universal to the discipline; only the state licensing rules differ (and those
live in the question bank + the rules module overview). This mirrors the shared
`abc-*` strategy — reuse canonical content, avoid ~90 near-duplicate hand builds.

Activation steps still required before any of this is user-visible: activate the
bank, run `push-us-overviews.mjs`, add the bank's static page-meta, and surface
the formula/games links on the state page. Nothing here is active, priced, or
on main.
