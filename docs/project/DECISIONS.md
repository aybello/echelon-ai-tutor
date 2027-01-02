# Product and operating decisions

[Project guide](README.md) · [Roadmap](ROADMAP.md)

Reviewed against [84dd8338f](https://github.com/aybello/echelon-ai-tutor/commit/84dd8338fc132db7ca45dbb1547603408164fda1) on 18 December 2026. This record explains the choices behind the code. Check the linked catalogue and server rules before quoting a price, changing an entitlement or promising availability.

## 1. Keep course passes and subscriptions distinct

A utility may need several different exams on a single order. Another may need ongoing access for a whole crew. The six-month duration alone does not tell the buyer which agreement they have.

| Offer | Access | Billing |
| --- | --- | --- |
| Individual Exam Pass | One selected course, 12 calendar months from successful payment | One payment in the storefront currency. No automatic renewal. |
| Canadian Teams Flex | One named operator and one eligible course per pass. Different courses can share an order. Six months from activation. | One payment. Price varies by course. No automatic renewal. |
| Canadian Teams, six months | All Streams | CA$329 per seat every six months until cancelled. |
| Canadian Teams, annual | One stream or All Streams | New subscriptions cost CA$449 or CA$599 per seat respectively and renew annually. Existing subscribers keep their contracted rate, including CA$549 All Streams. |

Canadian subscription prices above are list prices before tax and volume discounts. The self-service subscription selector allows 5–500 seats. Volume discounts apply progressively to the seats in each band. Use the shared calculation for mixed Flex orders. Let checkout calculate applicable taxes for the transaction. Preserve historical terms, including retired three-month Flex purchases.

**Where to verify** — [Individual policy](../individual-exam-pass-policy.md), [catalogue and bands](../../shared/pricingCatalogue.ts), [team plans](../../shared/teamPricing.ts), [Flex order pricing](../../server/teams/teamFlexPricing.ts), [Flex activation](../../server/teams/flexLicenceService.ts) and [six-month subscription contract](../../server/stripe/sixMonthContract.ts).

## 2. Verify what the buyer will receive

- The [site policy](../../shared/sitePolicy.ts) separates Canadian and US hosts and learner and employer journeys. Keep course, grade and study context across navigation. Use the regional offer from [shared products](../../shared/products.ts).
- A course can be visible for study before it can be sold. [Server availability](../../server/commercialAvailability.ts) checks an explicit release list, active course and current inventory. At this revision the minimum is 100 learner-visible questions per bank. A volume threshold alone cannot verify exam alignment. When counting questions across products, count each bank once.
- The [multi-state wastewater offer](../us-launch/WASTEWATER-COURSES.md) groups 35 editions into two individual passes because the ten technical chapters repeat across states. Price each stream at US$79 plus applicable tax for 12 months, paid once. A learner can switch between included states at no extra charge. Verify one active pass per stream on each request. Keep paid learner access independent of the setting for accepting new orders.
- Individual exam passes on echelonpass.com use USD. This replaces the CAD exception for [shared WPI passes](../../client/src/lib/usCoursePass.ts). Classes I–IV use the existing US tiers of US$79, US$129, US$179 and US$229. Keep the same course keys and Canadian prices on echeloninstitute.ca. The server selects the offer by validated origin and turns off adaptive currency conversion for individual passes. Reconcile historical payments using the original checkout metadata and receipt currency. US Teams defaults to a state and stream planner with an email enquiry. Follow the [employer release checks](../us-launch/US-EMPLOYER-RELEASE.md) before opening USD sales. New purchases require separate pricing and tax decisions and live inventory verification. Existing paid terms remain independent of sales activation.
- US public posts and jobs have dedicated `/us/blog` and `/us/jobs` routes. Keep the Canadian archive and hiring feeds separate. Publish dated, sourced articles, link jobs to the original employers and retain search alternatives when a feed is unavailable.
- The server validates [individual and team checkout](../../server/routers/stripeRouter.ts) and [Flex checkout](../../server/routers/teamFlexRouter.ts). Signed payment events govern fulfilment. Preserve existing purchases, named-seat limits and [delegated manager permissions](../delegated-managers.md).
- Keep a crew member’s assessment separate from an external applicant’s invitation. Check the organisation, permitted role and applicable term in [assessment access](../../server/recruitment/access.ts) and [Hiring](../../server/hiring/service.ts) before offering an action. A manager dashboard link alone confers no access.

## 3. Make educational claims that can be checked

Use [jurisdiction research](../../shared/usExamResearch.ts) and current regulator sources to distinguish local exam preparation from general practice. Keep held questions behind [question governance](../../server/questionGovernance.ts). Operator Academy materials remain non-credit unless a written approval covers the course edition, jurisdiction and permitted value. See [Academy review](../operator-academy-review.md).

A [local guide for a shared water bank](../us-launch/US-CATALOGUE-AUDIT.md#four-new-guides) gives learners state context and free exercises. The same existing pass works across the supported guides. Treat the state as study context only. A catalogue placement alone does not establish an exam match.

A training illustration of a facility does not establish an endorsement or a commissioned project. Use documented permission for public partner claims. Keep service examples distinct from commitments to deliver a particular integration.

## 4. Treat outcomes and communication as separate events

**2 January 2027 · Electrician ads.** Canada and Texas each have one electrician ad label, kept in [the ad list](../../shared/metaCampaigns.ts). It earns credit only when the ad lands on that course page or its free questions. The founder report shows electrician ads on their own row, apart from water ads, and prepares the link to use. `/electrician` keeps the ad tags when it sends a visitor to the right course.

**28 December 2026 · Meta campaign reporting.** The last tagged arrival in a tab replaces the previous attribution. Only a recognized link on its intended storefront can earn market credit. Exclude signed-in administrators and respect measurement refusals. Keep the approved code with a paid individual order so a lost analytics write can be recovered. Conflicting completion evidence prevents attribution. Never use the code for pricing or access. The [founder report](../../server/founderMetrics.ts) separates Canadian and US sales and sends no events to Meta.

An exam date, a sent message, a reply and a saved exam result describe different events. Preserve the learner's explicit save step. For the one-time six-month follow-up, use the [review procedure](../exam-followup-review.md) for eligibility, suppression, recipient review and send evidence. Store private lists outside the repository. A code change or a preview cannot establish that anyone received a message.

**22 December 2026 · Outcome evidence.** The [learner dashboard](../../server/routers/dashboardRouter.ts) now keeps a separate result per learner, course and UTC exam day. An explicit correction targets the owned sitting. A new exam date creates another sitting unless the learner selected Update. Study estimates for reported results use only activity strictly before 00:00 UTC on the exam day. Learner coverage uses the visible bank at reconstruction. Preserve the original estimate when correcting only a result. Missing dates or insufficient evidence leave the score unknown. Exclude [older reporting-time estimates](../../server/_core/readiness.ts) from comparisons and keep the manager and learner formulas separate. The team summary continues to count the first recorded event per operator and course.

Measure first attempts using each learner’s earliest saved answer per course and question across their history. Then apply the 30-day reporting window. [First-attempt Quick 10](../../server/routers/quick10Router.ts) keeps existing preview and access limits and can return fewer questions when the remaining set is small. Performance on this set is a coaching aid. Validate estimates against voluntary outcomes before making prediction claims.

## 5. Review changes on branches and coordinate publication with Manus

Use one branch per independent change. Continue an existing branch when the task calls for it. Respect any requested preview before pushing. Check dependencies between PRs and verify the integrated revision, especially when two chats worked on related files.

Manus handles deployment in the current workflow. Hand over the approved revision, dependencies, applicable migration or content steps, checks and rollback notes. Follow the [production release gate](../production-release-gate.md) and [serving build verification](../build-release-verification.md). Record what the affected host actually serves. Keep release approval, data operations and outbound communications within the scope granted for that work.

**1 January 2027 · Ontario 309A content.** This repository stays public, so the rebuilt 309A questions, answers, mock pool and flashcards are never committed. The owner hands them to Manus as a private package, and the [release script](../../scripts/electrician-309a-release.mjs) loads them into the live database. The committed [release record](../../content/electrician-309a/release.json) holds counts and hashes only and fixes which package belongs to a commit. The [privacy check](../../scripts/privacyGuard.mjs) fails if the content is ever tracked. Automated tests use synthetic content. With the package present, run the release script without a mode after any change to the package and before committing 309A work. It checks the real content and fails if a file that git would commit quotes it.

**1 January 2027 · One site, organized by trade.** Echelon stays one site and one account. People choose a trade and then see only what belongs to it. Water stays preselected on the Canadian homepage, and the US site stays water only. [The trade list](../../shared/trades.ts) names each trade and maps every exam track to one. A trade never decides price, checkout, currency, access or team seats. Code asks for water by name instead of excluding electricians, so a new trade does not inherit operator guides, labs, question counts or old All-Access passes. Checks that belong to the 309A course alone, such as its mock length and reserved numbers, keep using its course key. Do not add a trade, or a placeholder for one, before the owner approves it for the public site.

**1 January 2027 · The electrician course is for all of Canada.** Learners see it as Red Seal Electrician, because every province and territory uses the Red Seal Construction Electrician exam for the Red Seal. Most use it as the final certification exam. Quebec requires its own certificate first, and Alberta apprentices certify through period exams, so the pages say the course does not prepare for those. Write 309A only as Ontario's name. The course follows the outline used for current exams (11, 28, 30, 21 and 10 questions). Red Seal has published a newer standard whose exams are still in development. Do not claim that one certificate licenses someone everywhere, that the code book is supplied everywhere or that the Red Seal Program endorses the course. The course key, addresses, CA$99 price and existing passes did not change. This replaces the Ontario-only positioning of the 309A release.

**1 January 2027 · Texas Journeyman Electrician is the first US trade course.** It costs US$99 for 12 months, for one learner, and is sold on the US site only. It follows the December 2026 PSI bulletin for TDLR: NEC Knowledge (59 questions, 56 scored, 130 minutes) and Calculations (26 questions, 24 scored, 110 minutes), each with its own 70% mark. Each part is its own mock, drawn from 255 reserved questions. Practice has 500 questions, with 180 written cards, notes and a formula sheet. Questions, answers and cards stay private, like the Canadian course, and load through the [release script](../../scripts/tx-journeyman-electrician-release.mjs).

The owner chose to build and sell it from public guides to the 2026 code, without a copy of the code book. Every page says so in plain words: independent, not affiliated with TDLR, PSI or NFPA, the book is not included, and the book wins if they disagree. Do not claim the course was checked against the code book, that it is approved, or that its questions come from the exam. Do not copy code text or tables, and do not use NFPA sites or uploaded copies of the book. This replaces "the US site stays water only" above for this one course. Electrician courses share one design, listed in [electricianCourses.ts](../../shared/electricianCourses.ts).

## 6. Keep working defaults in the repository

**24 December 2026 · All Echelon work.** Follow the [delivery playbook](DELIVERY.md) from the start of each task. Independent work can run in parallel while one lead checks the combined result. Keep evidence of engineering progress and customer availability separate. These defaults travel with the branch so a new contributor can work without the original chat history. They preserve the review and publication responsibilities above.

## Recording a change

Add the date, scope, decision, reason, supporting code or review, and which earlier choice it replaces. Mark proposals as open in the roadmap until decided. Update this record alongside a change to the corresponding behaviour.

## Operator-led adoption

The [operator community](../operator-community.md) keeps workplace details optional and user-controlled. An employer name is a private survey answer, never a licence or consent to contact anyone. Group study shows participation and keeps individual marks private. Operators choose which invitation or manager draft to send. Financial referral incentives apply only to eligible personal purchases and require separate configuration.

## Regional search and pricing metadata

Each public domain serves its own homepage, robots file and sitemap. With the existing one-hop proxy setting, [public document resolution](../../server/publicDocumentHost.ts) validates the published gateway's X-Original-Host first and rejects an invalid value without falling back. Without that header, a recognized raw host wins; Cloud Preview can use one allowlisted X-Forwarded-Host when the raw host is internal. Keep this document-only handling separate from authentication and payment authorization. Canadian and US versions of shared WPI course pages link to one another with hreflang and use their own currency. Each rendered course has one offer.

After deployment, run `pnpm exec tsx scripts/verifyRegionalSeo.ts` from the released checkout. It reads public pages on both domains and checks homepage canonicals, robots, sitemap membership for every state and course, and shared course prices. If the US homepage or sitemap points to Canada, check that the published gateway supplies one allowlisted public authority in X-Original-Host; downstream proxies can rewrite X-Forwarded-Host to an internal address. Check that the CDN keeps the two domains separate. In Search Console, review each domain’s sitemap and inspect the homepage, a state page and a shared course. Only Google can report its chosen canonical and indexing status.

## Course selection, activation and public answers

**22 December 2026** · Verify the journey from search to the first saved answer on each release touching discovery, sales or learning.

- A selected US state is context. [Course fit](../../client/src/components/USCourseFit.tsx) uses the same stream, local grade and exam research as the finder. Keep general practice available and place the relevant alternative beside the purchase control. Test a confirmed match, an independent option and a different state on the same shared course.
- [Paid starts](../../server/paidCourseActivation.ts) count active individual orders with a verified saved answer in the purchased course. This replaces counting any learner activity after activation. Group the evidence by order, owner and course. Report denied access separately from access with no saved answer after 24 hours. A declined measurement preference, an older purchase or missing telemetry can leave an order unobserved. Keep these orders visible as a separate count and out of the measured rate. Review flagged orders in Admin before inferring a customer incident. Never grant, revoke or email based on these signals.
- Use [practice settings](../../shared/ontarioOit.ts) for Echelon mock lengths. Link official rules to the authority that sets them. [Public FAQ rows](../../shared/publicFaq.ts) drive the visible answer and structured data together. When a fact changes, check the app, initial HTML, structured data, both regional reference documents and related articles.
- The seven [reviewed guides](../../server/content/reviewedOperatorGuides.mjs) use the existing [published article repair](../../server/publishedArticleRepair.ts) path. Only exact legacy field values and reviewed body fingerprints change. Later edits take precedence. No production seed or database write is needed. If the public check flags a revised article, compare its current sources before updating the acceptance check.
- After publication run `pnpm exec tsx scripts/verifyRegionalSeo.ts` against the serving domains. This now checks regional AI references, the Ontario FAQ, the seven source-linked articles and the [tour pages](../plant-tours.md). Verify a phone-sized purchase path and learner return using approved test fixtures. Check the actual serving commit before reporting success. Crawler access, indexing, citations and purchases are separate observations.

## Speed, access and trust on study screens

**23 December 2026** · Keep paid study usable on a phone, for a crew on one connection, and without claims Echelon cannot support.

- **Paid access is always the server's answer.** [PurchaseGate](../../client/src/components/PurchaseGate.tsx) asks for every course on every visit and shows a checking state until the answer arrives. An email saved in the browser is a hint, never a condition. This replaces skipping the check when no email was saved, which showed a price to people who had already paid.
- **Learners stay signed in for 30 days.** Managers and billing owners stay at one day because they can open other people's records. [Session length](../../server/_core/emailSession.ts) does not extend a pass; passes are rechecked on each request.
- **Request limits follow the learner.** A verified learner has a separate allowance in [the limiter](../../server/rateLimit.ts), so a plant on one internet address does not share one. Visitors without a session share their address allowance. Sign-in attempts are also limited per email address, and one request carries one sign-in step.
- **The first download holds only what every page needs.** [Build-time slices](../../server/clientDataSlices.ts) replace the large research, course and equipment records for named importers. The record stays the source of truth and the server reads it whole. Add a slice, not a second copy, when a shared file starts pulling a large record into the main bundle. [Route preloads](../../server/routePreloads.ts) read the routes from App.tsx.
- **State research notes are for maintainers.** Public state pages use [plain summaries](../../shared/usProgramSummary.ts). A note is shown as written only when its state and stream are listed in [usLearnerNotes](../../shared/usLearnerNotes.ts).
- **No income or payback claims.** Pricing no longer states what operators earn. Salary information belongs in the sourced article.
- **Reminder and follow-up emails carry the company name and mailing address.** [renderEchelonEmail](../../server/emailDesign.ts) adds them to every footer.
- **A pricing link that names a course opens on its price and buy button.** `product` is the canonical parameter. `course` stays supported because sent emails use it.
- **The owner is told when the payment page fails.** [Checkout alerts](../../server/checkoutFailureAlert.ts) send the first failure at once, then at most one message every 30 minutes, without buyer details.

## One design for Canada and the United States

**23 December 2026** · The owner's instruction: "The site needs to be uniform."

- **One study email is about one exam.** The learner's current course decides the name, exam date, results, site, language and audience in the nightly study email. [One rule](../../server/courseEmail.ts) gives the site and wording for study emails, exam reminders and exam follow-ups. US state and US Class I courses use echelonpass.com. Shared WPI courses stay on the Canadian site, as in the welcome email.
- **The dashboard shows one trade at a time.** A learner with courses in two trades switches between them, and quiz figures, sessions, topics and tutor history count only the trade on screen. The study streak is a daily habit, so it covers both. [One filter](../../server/courseActivityScope.ts) decides which saved answers belong to a trade. Old records with names no course uses count as water. Receipts stay together in the account. With no course chosen, the dashboard doesn't ask for an exam result.
- **Visitors choose a trade first.** The homepage asks "What's your trade?" with Water already chosen and its course finder open below. "Find my course" stays one click away in the menu, beside a Trades menu that lists the same trades on computers and phones. Both read [one list](../../shared/trades.ts). A trade's page opens on its own country's site.
- **A province, a state and a course page share their parts.** [CatalogueParts](../../client/src/components/CatalogueParts.tsx) holds the header, title band, requirements panel, course card and footer. Change the part, not one country's page. This replaces the separate US state layout and its second menu.
- **Every course on sale has a public page.** [The catalogue](../../shared/seoCatalog.ts) includes each released US state course. Releasing another needs its own [study example](../../shared/usStateCourseExamples.ts), and the test recalculates every worked answer.
- **Independence is stated once on a page and in the footer.** Course cards do not repeat it. This replaces the warning on each US card. A course opened from a state that does not use its exam still shows [that note](../../client/src/components/USCourseFit.tsx) beside the buy button, and stays on sale.
- **State courses use short names that keep their scope.** The three Texas "General Practice" courses mix topics and are not a TCEQ license type, so they keep those words and sort after the licenses.
- **US passes are bought on the course page.** Canadian passes still go through Pricing, where the province is confirmed. Employer pages never link to learner prices.
