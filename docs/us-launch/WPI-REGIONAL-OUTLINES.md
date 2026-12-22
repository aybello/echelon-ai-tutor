# Regional wastewater study references for six states

Checked December 19, 2026. The [reference lookup](../../shared/usWastewaterRegionalOutline.ts) starts with an active course and a confirmed local grade from the [US catalogue](../../shared/usExamRouting.ts). It supplies the reading plan and the topic targets for ordinary full-length practice in Nevada and Georgia. Access and prices remain unchanged.

## Which guide applies

| Program | Confirmed grade links | Reference used for study |
| --- | --- | --- |
| [Nevada NWEA](https://www.nvwea.org/needtoknow) | Treatment II–IV and voluntary collection 1–4 | Seven NWEA PDFs. Each matches the corresponding document in the [WPI historical directory](https://gowpi.org/services/abc-testing/need-to-know-criteria/). NWEA lists no separate Grade I treatment guide on this page. |
| [Georgia Board](https://sos.ga.gov/page/georgia-board-examiners-certification-water-wastewater-treatment-plant-operators-and) | Biological III → WPI I, II → III, I → IV. The unnumbered collection certification links to WPI I. | Four Board-linked PDFs. Their page 3 tables match the WPI historical directory. Biological IV uses a separate small system exam. See the [Georgia review](GEORGIA-WASTEWATER.md). |
| [South Carolina LLR](https://llr.sc.gov/env/examinfo.aspx) | Biological D → WPI I and A → IV | The [April decision](https://llr.sc.gov/env/Minutes/20250725092058318_08.%20-%20Minutes%20-%20April%2024%202025.pdf) and [July minutes, page 3](https://llr.sc.gov/env/Minutes/20260105113047750_Minutes%20-%20July%2024%202025.pdf) establish the 2025 WPI change for D–A from August 1, 2025. The exam information page still points to historical criteria. It explicitly pairs the endpoints only. Leave C, B and physical/chemical exams separate. |
| [South Carolina WEASC](https://www.scwaters.org/page/VCCHome) | Voluntary collection D, C, B, A → WPI I, II, III, IV | October's [issuer evidence](../../shared/usExamResearch.ts) identifies the 2025 criteria. WEASC returned HTTP 403 during this check. The WPI PDFs were accessible. Reconfirm the program's edition before promotion. |
| [Oregon DEQ](OREGON-WASTEWATER.md) | Treatment and collection Grades I–IV each correspond to WPI I–IV | Eight 2025 guides. The Small Wastewater System exam and the provisional route are separate. |
| [Mississippi MDEQ](MISSISSIPPI-WASTEWATER.md) | Treatment I–IV correspond to WPI I–IV | Four class-specific 2025 guides. The independent Mississippi passes are separate from these grade matches. Neither creates a collection grade match. |
| [Virginia DPOR](VIRGINIA-WASTEWATER.md) | Treatment Classes 4, 3, 2, 1 correspond to WPI I, II, III, IV respectively | DPOR confirms the class numbers. WPI offers both older and current criteria. The 2025 study targets are examples until the exam edition is confirmed. |

The Nevada and Georgia guides carry a 2017 copyright and an April 2023 reprint date. WPI groups the corresponding guides under 2019 in its historical directory. The study pages identify the reprint. Check the exam notice or ask the certifier which edition applies to an individual sitting.

## Checking the numbers

For each course, compare the linked PDF's exam content table with the [test cases](../../shared/usWastewaterRegionalOutline.test.ts). Use page 3 for the ABC reprints and page 4 for [2025 WPI](https://gowpi.org/services/2025-need-to-know-criteria/). Both describe 100 scored questions including calculations and allow up to ten additional unscored questions.

- The historical treatment tables list lab work, equipment evaluation and maintenance, equipment operation, process monitoring and adjustment, then safety and administration. In 2025, WPI combines the equipment areas and changes the weights.
- The collection tables in both editions cover equipment, sewer operation and repair, lift stations, monitoring, then safety and administration. Their counts differ. Collection I has eight calculations in the historical guide and ten in 2025.
- The exercises are original study prompts. The [shared bank checks](WPI-WASTEWATER-CHECKS.md) test question availability independently. A successful 2025 draw cannot validate a historical distribution.

Run the focused checks from the repository root with no service credentials.

```sh
env -i PATH="$PATH" HOME=/tmp NODE_ENV=test node --require ./scripts/test-safety.cjs ./node_modules/vitest/vitest.mjs run shared/usWastewaterRegionalOutline.test.ts shared/usWastewaterOutline.test.ts --maxWorkers=1 --minWorkers=1
```

## Practice and release checks

The six states use 33 selections across the same eight shared WPI passes as Arizona and Alaska. A state label does not grant a second course or add new inventory. Each plan adds three original state questions to six US calculation examples. These exercises are outside the paid inventory. [Nevada](NEVADA-WASTEWATER.md), [South Carolina](SOUTH-CAROLINA-WASTEWATER.md) and [Georgia](GEORGIA-WASTEWATER.md) document local requirements and gaps.

[Oregon](OREGON-WASTEWATER.md#full-practice-exams) and [Nevada](NEVADA-WASTEWATER.md#full-practice-exams) use 110-question full mocks for the grades in the table above. For these shared courses, confirm the learner’s state and grade before starting. Treatment IV already uses 110 questions in every region. The [Utah mocks](UTAH-WASTEWATER.md) use two independent state banks.

The [practice selector](../../shared/usWastewaterMock.ts) applies the posted topic totals to the 100 scored questions on ordinary full mocks. Where 10 extra questions are mixed in, their identities remain hidden until review and they carry no credit. The older treatment guides split equipment evaluation and operation. The shared bank can only support their combined target. The study plan shows both original values. General practice fallback and governed Class IV overrides are disclosed to the learner. The [South Carolina Biological A mock](US-MOCK-FORMATS.md#regional-selections) allows four hours. Voluntary WEASC collection keeps its three-hour practice timer.

Public checks on December 19, 2026 at 08:00 UTC returned 8,107 listed questions and 120 usable preview cards across the eight banks. Both Class IV banks reported version 2. This observation alone cannot establish the quality of every question, access after purchase or current exam alignment.

Run the [read-only release audit](WPI-WASTEWATER-CHECKS.md#read-only-release-check-for-nine-states) against the verified active release. It covers eight shared WPI banks, seven Texas banks and two independent Mississippi banks. For the six states on this page, inspect the 33 entries in `regionalDraws` across the eight WPI rows. Confirm seven in NV, six in SC, four in GA, eight in OR, four in MS and four in VA. Each reports the applicable practice mix, whether a draw completed and any missing topic areas. An active governed Class IV draw takes precedence and reports 2025 WPI. Reconcile it with both strict flags and the current exam notice.

Before recommending sales, resolve flagged content and coverage issues, verify the current edition with each authority and confirm the voluntary WEASC program details. Exercise checkout in Stripe test mode with the expected [US dollar price](RELEASE-CHECK.md), tax, exact course, receipt and subsequent sign-in on the integrated release. US team orders remain inquiry-only.

## Nine-state release checks

The 33 selections above, eight each in Arizona and Alaska, and seven in Texas give 56 grade-specific paths. Two additional Mississippi passes cover general treatment and collection practice. The free Alaska pond guide has no checkout. The 58 paths reuse 17 paid banks. Count each bank only once.

On December 19, 2026 the public API returned 10,763 listed questions across these 17 banks. The 15 free flashcards per bank had prompts, explanations, four distinct options and valid answer indexes. These 255 structural checks cannot establish the correctness of the answers or the current review status of the full pool.

In a disposable database, 58 synthetic purchases exercised the real checkout handler with a simulated Stripe client. The checks covered the currency, amount, automatic-tax setting, signed webhook replay, access for the right account only, one-year expiry and one local receipt per purchase with matching study links. No tax jurisdiction or live settlement was tested. Before any sales announcement:

1. Run the read-only audit on the verified active release. Reconcile the 17 bank rows, all regional counts, visible unreviewed rows, the nine correction records and both Class IV selectors. Record aggregate evidence only.
2. Confirm the applicable exam edition for each stream. Do not present a generic pass as a grade match or a preparation course as approved operator training.
3. Use an isolated Stripe test environment to verify tax, receipts, sign-in and access on the US site in USD and the Canadian site in CAD. Recheck state and course selection at cancellation and successful return.
4. After an authorized deployment, confirm the build identity and repeat the public course and job checks. Do not substitute a development or test report for production evidence.
