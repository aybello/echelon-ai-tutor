# Item variety mandate (apply to ALL new CA authoring + every 250->N expansion)

Why: single-fact recall MCQs saturate fast — a topic has only so many distinct "recall this
fact" questions before new items are just reworded. The fix is to vary HOW each item asks, not
to add more topics. This yields genuinely distinct items (and better exam prep, since real
operator exams are application-heavy).

## Required item-type mix per batch (conceptual items; calcs counted separately)

Aim each bank's NON-calculation items at roughly:
- ~40% APPLICATION / SCENARIO — a short realistic situation (plant upset, compliance event,
  field condition, customer/complaint, startup/shutdown) then a question that requires applying
  knowledge: diagnose the cause, choose the first/best action, predict the result, or identify
  the governing requirement. One scenario may seed 2-3 DISTINCT items that test different steps
  (cause vs action vs consequence vs rule) — that is not duplication.
- ~20% TROUBLESHOOTING / DATA — symptom -> most likely cause -> correct response; or read a
  described lab result set / gauge or SCADA reading / DMR row and decide what it means or whether
  it meets the limit.
- ~25% is covered by the calculation file — prefer MULTI-STEP and COMPLIANCE-COUPLED calcs
  (e.g. "compute the value, then state whether it meets the limit") over single plug-ins.
- ~15% RECALL — straight definitional/factual items, for coverage of must-know specifics.

Higher grades skew further to application/management (D4/D5, T4/T5, WWT III+): fewer recall,
more "as the operator in responsible charge, what do you direct / how do you structure the
monitoring program / which compliance step applies."

## Difficulty tagging (the `level` field) — write it deliberately

Each source row's 7th field is the difficulty: `e` easy, `m` medium, `h` hard. The builder maps
it to BOTH difficulty AND cognitiveLevel: `e -> easy+recall`, `m -> medium+application`,
`h -> hard+application`. So difficulty and cognition are coupled — recall items are easy; any
scenario/application/troubleshooting item is `m` or `h`. Tag honestly by the reasoning the item
demands, not by topic.

Target difficulty spread per bank (tune to the grade):
- Entry grades (D1/T1/CSM1, WWT I): ~35% easy, ~50% medium, ~15% hard.
- Mid grades (D2/D3, T2/T3, WWT II/III, CSM2/3): ~20% easy, ~55% medium, ~25% hard.
- High grades (D4/D5, T4/T5, WWT IV/V, CSM4): ~10% easy, ~50% medium, ~40% hard.
Because application items are `m`/`h`, hitting the item-type mix above naturally raises difficulty
at higher grades — let the two move together rather than forcing an easy-recall quota.

## Keeping it lint-clean (still binding)

- Stems stay <= 400 characters — a scenario must be tight (one or two sentences of setup, then
  the question). Do not blow the limit.
- All four options stay PARALLEL and similar length (the correct one must not be the long one);
  no giveaway/qualifier tells; options must be genuinely plausible given the scenario.
- No duplicate stems. Two items built from the same scenario must ask different things and must
  not share a normalized stem.
- cognitiveLevel: tag scenario/application/troubleshooting/data items "application", straight
  facts "recall". Expect application to dominate.

## Correctness bar (higher for scenarios)

A scenario with a wrong "best action" is worse than a wrong fact. Every scenario's keyed answer
must be defensibly correct from the grounding (SWRCB ERK / CWEA / Part 650 / standard operator
practice). When unsure, write a recall item instead of guessing a scenario outcome.
