import type { StudyQuestion } from "@/lib/wastewaterGuides/types";

// The quick set is the first ten. Each practice question can also be retried independently.
export const residualQuestions: StudyQuestion[] = [
  {
    prompt:
      "A colorimeter reads 0.00 mg/L after zeroing on an untreated portion of a chlorinated sample. What does that display establish?",
    choices: [
      "No free chlorine remains in the grab",
      "The meter has a reference for that sample",
      "The instrument passed its accuracy check",
      "The water contains only combined chlorine",
    ],
    correct: 1,
    explanation:
      "Zeroing establishes the sample’s optical baseline. Chlorine may still be present. A separate accuracy check uses a known reference.",
  },
  {
    prompt:
      "Matched portions give 0.64 mg/L free and 0.91 mg/L total, both as Cl₂. Estimate the combined residual.",
    choices: ["0.64 mg/L", "1.55 mg/L", "0.91 mg/L", "0.27 mg/L"],
    correct: 3,
    explanation:
      "Combined residual is total minus free on the same basis. Here, 0.91 − 0.64 = 0.27 mg/L as Cl₂.",
  },
  {
    prompt:
      "A grab gives 0.93 mg/L free and 0.66 mg/L total. Both readings are in mg/L as Cl₂ and the reversal exceeds measurement uncertainty. What is the best response?",
    choices: [
      "Hold both results and investigate the reversal",
      "Report a combined residual of exactly zero",
      "Exchange the labels and report the difference",
      "Use the larger reading as the total by default",
    ],
    correct: 0,
    explanation:
      "Total includes free chlorine. Preserve the original record, review method, timing, labels and quality controls, and repeat on fresh portions according to procedure.",
  },
  {
    prompt:
      "The field reading is 0.94 mg/L free and 1.28 mg/L total. The matched online free reading is 0.89 mg/L. A training check allows an absolute difference up to 0.10 mg/L. How does this pair compare?",
    choices: [
      "0.39 mg/L and outside tolerance",
      "0.34 mg/L and outside tolerance",
      "0.05 mg/L and within tolerance",
      "0.10 mg/L and within tolerance",
    ],
    correct: 2,
    explanation:
      "Compare free with free. The absolute difference is |0.94 − 0.89| = 0.05 mg/L, within this training check. The total reading has a different basis.",
  },
  {
    prompt:
      "A free DPD reading is taken well past the specified reading window in chloraminated water. What possible problem should the operator investigate?",
    choices: [
      "The late reading becomes a validated total result",
      "Some combined chlorine may contribute colour",
      "All residual chlorine must have disappeared",
      "The delay automatically corrects sample colour",
    ],
    correct: 1,
    explanation:
      "Combined chlorine can contribute to a delayed free DPD response. Check the method window and repeat as required with a fresh portion.",
  },
  {
    prompt:
      "A grab at 10:04 is upstream of an analyzer with a three-minute sample line. The display timestamps water on arrival. Assume no additional delay. Which display time best represents this grab?",
    choices: ["10:07", "10:04", "10:01", "10:10"],
    correct: 0,
    explanation:
      "Water leaving the tap at 10:04 reaches the analyzer three minutes later at 10:07. The reading at 10:04 represents earlier water.",
  },
  {
    prompt:
      "A utility uses chloramines. Which statement is justified by a valid matched free and total DPD pair?",
    choices: [
      "Most of the combined fraction must be dichloramine",
      "The difference measures ammonia as nitrogen directly",
      "A low free reading proves negligible total residual",
      "The difference estimates combined chlorine",
    ],
    correct: 3,
    explanation:
      "The subtraction gives a combined residual estimate. It cannot establish the concentrations of individual chloramines or ammonia.",
  },
  {
    prompt:
      "A verified instrument is ready for two DPD determinations. This method uses separate portions for free and total. What makes the pair suitable for subtraction?",
    choices: [
      "A free reading yesterday and a total reading today",
      "Samples from two points with similar flow rates",
      "One fresh grab with matching units and basis",
      "Two bottles from the same route on different shifts",
    ],
    correct: 2,
    explanation:
      "Residual depends on time, location and chemistry. Two representative portions from one grab give a meaningful pair when measured on the same reporting basis.",
  },
  {
    prompt:
      "A check material has a specified acceptance interval of 0.96–1.04 mg/L for this exercise. The colorimeter reads 1.09 mg/L. Which response best protects data quality?",
    choices: [
      "Hold affected results and investigate the failed check",
      "Apply a 0.09 mg/L correction to every field reading",
      "Report the original readings because the blank was zero",
      "Accept the check if the analyzer agrees with one grab",
    ],
    correct: 0,
    explanation:
      "The check is outside the given range. Investigate and document it using the approved quality procedure before accepting affected sample data.",
  },
  {
    prompt:
      "Two free chlorine readings disagree at the same tap. The online sample flow is intermittent. Which follow-up gives the most useful evidence?",
    choices: [
      "Adopt the higher reading as the better estimate",
      "Treat total chlorine as a replacement free reading",
      "Adjust the online span to the first field result",
      "Check sample delivery and repeat the matched comparison",
    ],
    correct: 3,
    explanation:
      "Intermittent flow can delay or alter the sample. Verify the line, instruments, field method and timing before using a discrepancy to justify a process change.",
  },
  {
    prompt:
      "Matched portions give 0.78 mg/L free and 0.78 mg/L total, both as Cl₂. Estimate the combined residual.",
    choices: ["1.56 mg/L", "0.78 mg/L", "0.00 mg/L", "0.39 mg/L"],
    correct: 2,
    explanation:
      "At the displayed precision, 0.78 − 0.78 = 0.00 mg/L. This arithmetic result alone does not prove an absolute absence of combined chlorine.",
  },
  {
    prompt:
      "An unusually high oxidant concentration is suspected. A DPD sample briefly turns pink, then becomes colourless. What should the operator consider?",
    choices: [
      "The sample must contain no residual disinfectant",
      "Excess oxidant may have bleached the colour",
      "The display is a reliable measure of combined chlorine",
      "All free residual has necessarily become chloramine",
    ],
    correct: 1,
    explanation:
      "Excess oxidant can bleach the dye and give a misleadingly low result. Use the approved method for the suspected range and investigate the finding promptly.",
  },
  {
    prompt:
      "The analyzer reports total chlorine at 1.46 mg/L. A matched field pair gives 0.09 mg/L free and 1.36 mg/L total. A training check allows an absolute difference up to and including 0.10 mg/L. What is the outcome?",
    choices: [
      "1.37 mg/L and outside tolerance",
      "0.10 mg/L and outside tolerance",
      "1.27 mg/L and outside tolerance",
      "0.10 mg/L and within tolerance",
    ],
    correct: 3,
    explanation:
      "Compare total with total. The absolute difference is 1.46 − 1.36 = 0.10 mg/L, exactly at the inclusive exercise boundary.",
  },
  {
    prompt:
      "A matched sample contains 0.72 mg/L free chlorine and an estimated combined residual of 0.21 mg/L, each as Cl₂. What total residual is consistent with the pair?",
    choices: ["0.93 mg/L", "0.51 mg/L", "0.72 mg/L", "0.21 mg/L"],
    correct: 0,
    explanation:
      "Total residual is the sum of the free and combined fractions on the same basis. Here, 0.72 + 0.21 = 0.93 mg/L as Cl₂.",
  },
  {
    prompt:
      "An operator compares yesterday’s applied chlorine dose with today’s residual at a remote hydrant. What makes this an unreliable estimate of demand?",
    choices: [
      "A remote reading always represents only free residual",
      "Applied dose must be smaller than measured residual",
      "The measurements may represent different water",
      "Chlorine demand must always equal combined chlorine",
    ],
    correct: 2,
    explanation:
      "A demand estimate requires a defined contact period and compatible dose and residual data for the same water, including any relevant initial residual.",
  },
  {
    prompt:
      "During an optical check, the operator notices a thumbprint on the outside of the reacted cell. Which action addresses that observation?",
    choices: [
      "Use the reading and round down to one decimal place",
      "Insert the cell into a second meter without cleaning",
      "Extend development until the display stops changing",
      "Follow the cell cleaning and timing requirements",
    ],
    correct: 3,
    explanation:
      "A thumbprint affects light transmission. Follow the approved cell handling method, preserve the observation and repeat on a fresh portion if the timing window has passed.",
  },
  {
    prompt:
      "A field operator wants to compare the afternoon shift’s reading with the morning result. Which log entry gives the necessary measurement context?",
    choices: [
      "Instrument serial number, analyst and residual only",
      "Time, point, fraction, units, method and QC status",
      "Weather, shift number, colour and daily mean flow",
      "Date, operator, treated volume and feed setting",
    ],
    correct: 1,
    explanation:
      "Time, location, measured fraction and reporting basis allow a defensible comparison. Link each result to the sample, operator, instrument, method and quality checks.",
  },
  {
    prompt:
      "The total DPD test in a supplied method uses iodide. Which role does it serve?",
    choices: [
      "It lets combined chlorine contribute to the colour response",
      "It ensures that the reading represents only free chlorine",
      "It makes the sample blank equivalent to an accuracy check",
      "It corrects all interferences from other oxidizing agents",
    ],
    correct: 0,
    explanation:
      "In this method combined chlorine can oxidize iodide, releasing iodine that contributes to the indicator response. The developed colour represents the total result.",
  },
  {
    prompt:
      "A free residual is reported as 840 µg/L as Cl₂. The matched total result is 1.10 mg/L as Cl₂. What is the combined residual in mg/L?",
    choices: ["0.84 mg/L", "0.26 mg/L", "1.94 mg/L", "1.10 mg/L"],
    correct: 1,
    explanation:
      "First convert 840 µg/L to 0.84 mg/L by dividing by 1,000. Then 1.10 − 0.84 = 0.26 mg/L as Cl₂ on the common basis.",
  },
  {
    prompt:
      "The field and online readings agree within the exercise tolerance. What does this comparison alone establish?",
    choices: [
      "The plant achieved the required contact time",
      "The water meets every applicable quality objective",
      "The two results agree for the matched observation",
      "Both instruments remain accurate across all ranges",
    ],
    correct: 2,
    explanation:
      "Agreement only describes the matched observation. Common bias, other process requirements and performance across the operating range still need separate evidence.",
  },
];
