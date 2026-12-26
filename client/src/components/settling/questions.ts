import type { StudyQuestion } from "@/lib/wastewaterGuides/types";

// USGuideQuiz presents the first ten in Quick 10 mode. Each record is
// self-contained so missed questions can also be retried in isolation.
export const settlingQuestions: StudyQuestion[] = [
  {
    prompt:
      "In an undiluted 1 L sample, the sludge interface is at 810 mL after 5 minutes, 420 mL after 15 minutes and 360 mL after 30 minutes. What does the curve show?",
    choices: [
      "The interface falls at a uniform rate",
      "The sludge begins to rise after 15 minutes",
      "The interface falls faster at first, then slows",
      "Most of the drop occurs in the last 15 minutes",
    ],
    correct: 2,
    explanation:
      "From minute 5 to 15 the reading falls by 390 mL. Over the next 15 minutes it falls by just 60 mL. The flatter part of the curve is consistent with a settling layer that is compacting.",
  },
  {
    prompt:
      "An undiluted 1 L sample has mixed liquor suspended solids (MLSS) of 3,000 mg/L. The sludge occupies 540 mL after 10 minutes and 330 mL after 30 minutes. What is the sludge volume index (SVI)?",
    choices: ["110 mL/g", "180 mL/g", "330 mL/g", "0.11 mL/g"],
    correct: 0,
    explanation:
      "SVI uses the 30-minute volume per gram of suspended solids. A litre at 3,000 mg/L contains 3 g. Dividing 330 mL by 3 g gives 110 mL/g. The earlier reading would give 180 mL/g.",
  },
  {
    prompt:
      "Two undiluted 1 L samples each settle to 360 mL at 30 minutes. Sample A has MLSS of 2,400 mg/L and B has 3,600 mg/L. Which pair of SVI values is correct?",
    choices: [
      "A 100 mL/g · B 150 mL/g",
      "A 120 mL/g · B 120 mL/g",
      "A 150 mL/g · B 225 mL/g",
      "A 150 mL/g · B 100 mL/g",
    ],
    correct: 3,
    explanation:
      "A contains 2.4 g of suspended solids and B contains 3.6 g. The same 360 mL divided by each mass gives 150 and 100 mL/g respectively. Equal settled volumes can represent different amounts of solids.",
  },
  {
    prompt:
      "Most solids settle quickly into a compact layer, but many tiny, distinct flocs remain suspended in the liquid above it. Which description best fits the observation?",
    choices: [
      "A bulky blanket that compresses slowly",
      "A pin floc pattern above the blanket",
      "A blanket lifting with trapped bubbles",
      "A uniformly clear layer above the solids",
    ],
    correct: 1,
    explanation:
      "Small flocs left behind as the main mass settles are consistent with pin floc. A compact layer can coexist with poor clarity. The appearance alone cannot establish sludge age or the cause of the fines.",
  },
  {
    prompt:
      "At similar MLSS and under comparable conditions, several samples now settle slowly and leave a much larger, fluffy layer than usual at 30 minutes. What is the strongest conclusion?",
    choices: [
      "Long sludge age explains the fluffy layer",
      "The clarifier is receiving too much flow",
      "Filamentous organisms have been identified",
      "The pattern is consistent with bulking",
    ],
    correct: 3,
    explanation:
      "Repeated slow settling with poor compaction at comparable solids concentrations supports a bulking concern. The curve alone cannot distinguish filamentous from other forms of bulking or establish a plant loading problem.",
  },
  {
    prompt:
      "A sample initially settles well. Later, bubbles appear in the settled layer and clumps lift towards the surface. Which explanation best fits this sequence?",
    choices: [
      "Gas may be lifting previously settled solids",
      "The sludge failed to form a blanket at any time",
      "The blanket is undergoing further compression",
      "Fine flocs stayed suspended from the beginning",
    ],
    correct: 0,
    explanation:
      "The order of events matters. Solids settled before the lift, and the bubbles support gas flotation as a possible explanation. Denitrification is one possible source of gas, but appearance cannot identify the gas or confirm its source.",
  },
  {
    prompt:
      "The record for an undiluted 1 L sample gives an SVI of 125 mL/g and MLSS of 2,800 mg/L. Which 30-minute settled volume is consistent with both entries?",
    choices: ["224 mL", "350 mL", "125 mL", "448 mL"],
    correct: 1,
    explanation:
      "The sample contains 2.8 g of suspended solids. Multiplying the volume per gram by the mass gives 125 mL/g × 2.8 g = 350 mL.",
  },
  {
    prompt:
      "The settling curve and SVI remain near their usual values, but secondary effluent suspended solids rise during a storm. Which record best tests whether peak hydraulic loading contributed?",
    choices: [
      "The latest SVI compared with last year’s mean",
      "The weekly average solids content of the sludge cake",
      "Hourly clarifier flow and effluent solids through the peak",
      "The monthly average influent organic concentration",
    ],
    correct: 2,
    explanation:
      "A settling sample does not experience the clarifier’s through-flow. Time-matched flow and effluent results can show whether solids losses coincide with the hydraulic peak. A monthly or weekly average may hide the event.",
  },
  {
    prompt:
      "Two plants report an SVI of 145 mL/g. Under comparable conditions, Plant A normally runs at 80–95 mL/g and Plant B at 135–155 mL/g. Which interpretation is supported?",
    choices: [
      "Both plants have the same effluent solids concentration",
      "Plant B has moved farther from its usual settling range",
      "Plant A shows the larger departure from its own history",
      "Both plants have developed the same type of bulking",
    ],
    correct: 2,
    explanation:
      "Plant A is 50 mL/g above its usual upper value. Plant B is within its historical range. The difference helps identify a change at Plant A, but a single index value cannot establish a cause or predict effluent quality.",
  },
  {
    prompt:
      "A shift report links a higher SVI to a proposed change in return activated sludge (RAS) flow. Which additional records bear most directly on the clarifier’s solids balance?",
    choices: [
      "Blanket depth trends, flows and solids concentrations",
      "Settling time, sample volume and cylinder dimensions",
      "Influent pH, conductivity and seasonal temperature",
      "Airflow, aeration power and dissolved oxygen trends",
    ],
    correct: 0,
    explanation:
      "Flows and concentrations describe the mass of solids entering and leaving the clarifier. Blanket trends help show whether solids are accumulating. SVI describes settled volume per gram and cannot prescribe a RAS setting.",
  },
  {
    prompt:
      "Two undiluted 1 L samples have equal MLSS and both settle to 300 mL at 30 minutes. At 10 minutes, A occupied 410 mL and B occupied 720 mL. What can the final SVI comparison miss?",
    choices: [
      "B contained a greater initial mass of solids",
      "A had settled farther by the 10-minute mark",
      "A had a larger settled volume at 30 minutes",
      "B had a lower SVI at the 30-minute mark",
    ],
    correct: 1,
    explanation:
      "Both final volumes and both initial solids concentrations match, so the indices are equal. The earlier readings reveal a difference in the way the blankets reached that common endpoint.",
  },
  {
    prompt:
      "A graph for an undiluted 1 L sample shows a settled volume of 680 mL at 5 minutes and 380 mL at 15 minutes. What was the average decrease in settled volume over that interval?",
    choices: ["20 mL/min", "45 mL/min", "60 mL/min", "30 mL/min"],
    correct: 3,
    explanation:
      "The volume fell by 680 − 380 = 300 mL over 15 − 5 = 10 minutes. The average decrease was 30 mL/min. Converting this to a vertical speed would require information about the cylinder geometry.",
  },
  {
    prompt:
      "An undiluted 1 L sample settles to 315 mL in 30 minutes. Its MLSS is 3,500 mg/L and its mixed liquor volatile suspended solids (MLVSS) are 2,800 mg/L. What is the conventional SVI?",
    choices: ["112.5 mL/g", "450 mL/g", "90 mL/g", "315 mL/g"],
    correct: 2,
    explanation:
      "Conventional SVI uses all suspended solids in the mixed liquor. The calculation is 315 mL ÷ 3.5 g = 90 mL/g. Dividing by only the volatile fraction would give 112.5 mL/g.",
  },
  {
    prompt:
      "At 30 minutes an observer reports a diffuse transition between the sludge and the upper liquid, with no reliable interface reading. What limitation belongs in the interpretation?",
    choices: [
      "The index equals zero because the boundary is indistinct",
      "The settled volume and resulting SVI are uncertain",
      "The index equals the last value from the previous shift",
      "The upper liquid must contain all the suspended solids",
    ],
    correct: 1,
    explanation:
      "SVI depends on a defensible 30-minute settled volume. An indistinct boundary makes that input uncertain. Neither a zero value nor a previous result describes what was observed.",
  },
  {
    prompt:
      "An undiluted 1 L sample has a 30-minute settled volume of 420 mL and a reported SVI of 140 mL/g. Which MLSS concentration would produce this result?",
    choices: ["3,000 mg/L", "333 mg/L", "1,400 mg/L", "4,200 mg/L"],
    correct: 0,
    explanation:
      "Dividing 420 mL by 140 mL/g gives 3 g in the original litre. Converting 3 g/L to milligrams per litre gives 3,000 mg/L.",
  },
  {
    prompt:
      "Two equal-area clarifiers share the same mixed liquor. Clarifier A receives 65% of the total flow and B receives 35%. Effluent solids are higher from A. Which fact helps explain why a common settling curve may miss this difference?",
    choices: [
      "The two clarifiers receive different types of floc",
      "Clarifier B has the greater surface overflow rate",
      "Clarifier A has a smaller settling area than B",
      "Clarifier A receives more flow per unit area",
    ],
    correct: 3,
    explanation:
      "With equal areas, the 65% share gives A the greater hydraulic load per unit area. The common sample represents the mixed liquor, while the flow split describes a difference in full-scale conditions.",
  },
  {
    prompt:
      "A log suggests that a late rise is associated with denitrification. Which additional observation most directly supports that hypothesis over an explanation based on poor initial settling?",
    choices: [
      "High influent suspended solids during the previous week",
      "A high blanket volume from the first recorded reading",
      "Increased surface overflow rate in a parallel clarifier",
      "Nitrate loss under anoxic conditions as bubbles appear",
    ],
    correct: 3,
    explanation:
      "Denitrification can release nitrogen gas as nitrate is reduced under anoxic conditions. Evidence of nitrate loss coinciding with bubbles and a late lift supports this explanation. The gas identity remains unconfirmed.",
  },
  {
    prompt:
      "On Monday, an undiluted 1 L sample settled to 250 mL in 30 minutes at 2,500 mg/L MLSS. On Tuesday, the same type of sample settled to 350 mL at 3,500 mg/L MLSS. How did SVI change?",
    choices: [
      "It increased by 40 mL/g",
      "It stayed at 100 mL/g",
      "It fell by 40 mL/g",
      "It increased by 100 mL/g",
    ],
    correct: 1,
    explanation:
      "Monday gives 250 ÷ 2.5 = 100 mL/g. Tuesday gives 350 ÷ 3.5 = 100 mL/g. The settled volume rose in proportion to the suspended solids mass, leaving the index unchanged.",
  },
  {
    prompt:
      "A trainee reports an SVI of 120 mL/g from a 30-minute volume of 360 mL in an undiluted 1 L sample. The 3,000 mg/L MLSS result used came from a different basin. What is the main weakness in the report?",
    choices: [
      "The solids mass may not represent the sample that settled",
      "The volume must be divided by the 30-minute time interval",
      "The calculation needs the concentration of return sludge",
      "The settling volume must first be converted to a flow rate",
    ],
    correct: 0,
    explanation:
      "The arithmetic gives 120 mL/g, but it pairs the volume from one basin with the solids concentration from another. The mass in the denominator must represent the original mixed liquor whose volume was observed.",
  },
  {
    prompt:
      "The settling curve looks unchanged. Daily discharge increases from 8,000 to 12,000 m³/d while final effluent suspended solids remain at 10 mg/L. How does the daily mass of solids discharged change?",
    choices: [
      "It stays at 80 kg/d",
      "It falls by 40 kg/d",
      "It rises by 40 kg/d",
      "It rises by 120 kg/d",
    ],
    correct: 2,
    explanation:
      "At 10 mg/L, each cubic metre carries 0.010 kg of solids. Daily mass rises from 80 to 120 kg/d, a difference of 40 kg/d. An unchanged settling curve and effluent concentration can still accompany a larger mass discharge.",
  },
];
