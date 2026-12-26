import type { StudyQuestion } from "@/lib/wastewaterGuides/types";

// Quick 10 uses the first ten. All figures describe fictional archived records.
export const oxygenQuestions: StudyQuestion[] = [
  {
    prompt:
      "A basin display shows DO of 2.6 mg/L at 10:00. An outlet report shows BOD₅ of 14 mg/L. What does the basin value describe?",
    choices: [
      "Five-day demand in the outlet sample",
      "Oxygen dissolved there at 10:00",
      "Oxygen the basin used over five days",
      "Oxygen supplied per hour by the blowers",
    ],
    correct: 1,
    explanation:
      "DO expresses the oxygen concentration at a point and time. BOD₅ expresses oxygen demand over an interval. They can share units while measuring different things.",
  },
  {
    prompt:
      "A valid unseeded record gives initial DO of 9.1 mg/L, final DO of 5.5 mg/L and a dilution factor of 4. What is the reported BOD₅?",
    choices: ["3.6 mg/L", "22.0 mg/L", "0.9 mg/L", "14.4 mg/L"],
    correct: 3,
    explanation:
      "The measured drop is 9.1 − 5.5 = 3.6 mg/L. Apply the recorded multiplier of 4 to that difference to obtain 14.4 mg/L.",
  },
  {
    prompt:
      "A case requires a DO drop of at least 2.0 mg/L and a final DO of at least 1.0 mg/L. Readings went from 8.7 to 0.9 mg/L. How should the exercise be scored?",
    choices: [
      "Flag the final DO as too low",
      "Accept based on the large drop alone",
      "Flag the measured drop as too small",
      "Use 1.0 mg/L in place of the final value",
    ],
    correct: 0,
    explanation:
      "The drop of 7.8 mg/L clears the depletion criterion. The independent final DO check fails because 0.9 is below 1.0 mg/L. Retain the recorded result.",
  },
  {
    prompt:
      "A seeded report lists a measured DO loss of 5.0 mg/L, a seed control drop of 2.0 mg/L, a contribution ratio of 0.25 and a dilution factor of 6. All checks pass. What is BOD₅?",
    choices: ["18.0 mg/L", "29.5 mg/L", "27.0 mg/L", "30.0 mg/L"],
    correct: 2,
    explanation:
      "The assigned contribution is 2.0 × 0.25 = 0.5 mg/L. Subtract that amount before scaling the corrected loss. The calculation is (5.0 − 0.5) × 6 = 27.0 mg/L.",
  },
  {
    prompt:
      "Online DO climbs steadily over a shift while handheld readings from the same times and location stay near 2.0 mg/L. What does the trend support?",
    choices: [
      "Review both instruments and their quality records",
      "Increase the reported BOD₅ by the latest discrepancy",
      "Assume the fixed sensor alone represents the basin",
      "Reject every handheld record from the entire shift",
    ],
    correct: 0,
    explanation:
      "A widening difference warrants verification. Comparison alone does not identify the faulty instrument and cannot supply a correction for a separate demand report.",
  },
  {
    prompt:
      "The case specifies a minimum measured DO drop of 2.0 mg/L before dilution correction. A record shows a drop of 1.7 mg/L and a factor of 8. How does it compare?",
    choices: [
      "Pass because the factor is greater than 2",
      "Hold because 1.7 is below 2.0 mg/L",
      "Pass because the scaled value is 13.6 mg/L",
      "Hold because the factor exceeds the final DO",
    ],
    correct: 1,
    explanation:
      "The stated check applies to the measured difference. Multiplication changes the scale of the result and cannot repair an insufficient recorded drop.",
  },
  {
    prompt:
      "An archived record lists a sample fraction of 0.20. Which dilution multiplier corresponds to that fraction?",
    choices: ["0.20", "2", "20", "5"],
    correct: 3,
    explanation:
      "The multiplier is the reciprocal of the reported fraction. Dividing 1 by 0.20 gives 5. A percentage of 20% and a multiplier of 20 mean different things.",
  },
  {
    prompt:
      "Why could two accurate readings of 8.0 mg/L DO have different percent saturation values?",
    choices: [
      "The two displays must use the same calibration date",
      "The oxygen concentration is necessarily rounded up",
      "Temperature or pressure can change the saturation reference",
      "A percent always represents the five-day depletion",
    ],
    correct: 2,
    explanation:
      "Percent saturation compares concentration with the equilibrium value for the water under the prevailing conditions. Temperature, pressure and salinity affect that reference.",
  },
  {
    prompt:
      "A shift log shows one online DO drop at 12:00. Matched handheld values are steady. The next two online readings are back near baseline. What is the best description?",
    choices: [
      "A confirmed basin-wide oxygen shortage lasting hours",
      "An isolated discrepancy requiring review",
      "A verified increase in five-day outlet demand",
      "A sustained rise in both instruments after noon",
    ],
    correct: 1,
    explanation:
      "One divergent point can prompt a review of timing, local conditions and instrument records. The paired history provides little support for a sustained basin-wide drop.",
  },
  {
    prompt:
      "The exercise requires a drop of at least 2.0 mg/L and final DO of at least 1.0 mg/L. An unseeded record goes from 3.0 to 1.0 mg/L with a factor of 7. Other checks pass. Which assessment is correct?",
    choices: [
      "Both checks pass and BOD₅ is 14 mg/L",
      "Only the drop passes because final DO equals the limit",
      "Only the final reading passes because the drop equals the limit",
      "Both checks pass and BOD₅ is 7 mg/L",
    ],
    correct: 0,
    explanation:
      "Both minimums include equality. The measured drop is exactly 2.0 mg/L and the ending value is 1.0 mg/L. Multiplying 2.0 by 7 gives 14 mg/L.",
  },
  {
    prompt:
      "A report shows an initial DO of 7.4 mg/L and a final DO of 8.1 mg/L. What is a sound review decision under a positive-depletion criterion?",
    choices: [
      "Reverse the readings before calculating",
      "Record a positive drop of 0.7 mg/L",
      "Replace the final value with the daily mean",
      "Flag the increase and trace the original records",
    ],
    correct: 3,
    explanation:
      "The recorded difference is negative. Check the evidence for an error or an unexplained change. Swapping values or taking the absolute difference obscures the problem.",
  },
  {
    prompt:
      "Two matched basin readings are 2.5 mg/L online and 1.8 mg/L handheld. What is the absolute difference?",
    choices: ["4.3 mg/L", "2.15 mg/L", "0.7 mg/L", "1.39 mg/L"],
    correct: 2,
    explanation:
      "The absolute difference is |2.5 − 1.8| = 0.7 mg/L. A difference has the same units as the original readings. It is distinct from a percent error.",
  },
  {
    prompt:
      "What does an optical DO sensor detect to estimate oxygen concentration?",
    choices: [
      "A change in emitted light at the sensing layer",
      "The total mass of particles retained in a filter",
      "A change in the electrical resistance of the basin",
      "The oxygen demand calculated from two endpoint records",
    ],
    correct: 0,
    explanation:
      "Oxygen changes the light response of a sensing layer. An optical meter relates that response to DO. It cannot directly read a five-day oxygen demand from one observation.",
  },
  {
    prompt:
      "One archived report lists a control drop of 1.8 mg/L and a seed contribution ratio of 0.50. How much should the reviewer allocate to seed in the measured drop?",
    choices: ["1.8 mg/L", "3.6 mg/L", "0.5 mg/L", "0.9 mg/L"],
    correct: 3,
    explanation:
      "The model assigns only the stated share to the measured record. A 1.8 mg/L control depletion multiplied by 0.50 corresponds to 0.9 mg/L.",
  },
  {
    prompt:
      "A reviewer has a 10:00 online DO value from Basin 1 and a 14:00 portable value from Basin 2. Which pair would better isolate instrument disagreement?",
    choices: [
      "The highest readings from two unrelated days",
      "A daily median and the latest instantaneous value",
      "Two simultaneous readings from the same location",
      "Two separate basins measured on the same shift",
    ],
    correct: 2,
    explanation:
      "Time and place can both influence oxygen levels. Matching the measurement point and time reduces those competing explanations for an observed difference.",
  },
  {
    prompt:
      "A lab archive labels one result CBOD₅ and another BOD₅. What should a reviewer establish before comparing them?",
    choices: [
      "Whether both values came from the same brand of probe",
      "Whether the reported oxygen demand covers the same processes",
      "Whether the larger number can replace both archived results",
      "Whether the difference exactly matches the basin’s oxygen deficit",
    ],
    correct: 1,
    explanation:
      "CBOD₅ targets carbonaceous demand. BOD₅ can include nitrogenous demand. A shared reporting unit and duration do not guarantee that the results describe the same oxygen use.",
  },
  {
    prompt:
      "A valid unseeded archive lists a measured oxygen drop of 3.3 mg/L and a BOD₅ of 39.6 mg/L. What dilution factor is implied?",
    choices: ["3", "12", "36.3", "42.9"],
    correct: 1,
    explanation:
      "Rearrange demand = drop × factor. The ratio of 39.6 mg/L to 3.3 mg/L gives 12. The concentration units cancel.",
  },
  {
    prompt:
      "Two DO instruments agree within 0.1 mg/L. A quality report shows both were checked against the same faulty reference. What can still be concluded?",
    choices: [
      "Agreement eliminates reference error",
      "Either device proves the reference is correct",
      "The two readings agree but may share a bias",
      "The pair establishes the correct oxygen saturation",
    ],
    correct: 2,
    explanation:
      "Agreement describes consistency between readings. A shared reference error can affect both instruments in the same direction, leaving a small difference between them.",
  },
  {
    prompt:
      "A review sheet shows initial DO of 8.6 mg/L, reported BOD₅ of 24 mg/L and a dilution factor of 6. The unseeded record passed its quality checks. Which final DO matches?",
    choices: ["4.0 mg/L", "5.6 mg/L", "2.6 mg/L", "4.6 mg/L"],
    correct: 3,
    explanation:
      "The reported demand implies a measured loss of 24 ÷ 6 = 4.0 mg/L. Subtract the loss from the initial value to recover a final DO of 4.6 mg/L.",
  },
  {
    prompt:
      "An outlet result passes both DO criteria but the sample identifier differs between the log and the final report. What is the appropriate handoff?",
    choices: [
      "Flag the mismatch and preserve both records",
      "Accept the arithmetic and discard the earlier record",
      "Use the identifier from the nearest sampling point",
      "Average the result with another record from the shift",
    ],
    correct: 0,
    explanation:
      "Passing numerical checks does not establish the identity of a record. Flag the mismatch for reconciliation so a result cannot be assigned to the wrong sample.",
  },
];
