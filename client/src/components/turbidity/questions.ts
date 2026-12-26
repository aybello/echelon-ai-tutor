import type { StudyQuestion } from "@/lib/wastewaterGuides/types";

// Quick 10 uses the first ten. Each question includes the context needed for a
// standalone retry. Numerical criteria belong to these exercises only.
export const turbidityQuestions: StudyQuestion[] = [
  {
    prompt:
      "A technician reads a known standard on a calibrated turbidimeter, compares the result with the check range and records it without changing the instrument. What did the technician do?",
    choices: [
      "Adjusted the calibration curve",
      "Verified the calibration",
      "Measured a sample duplicate",
      "Established a new reporting limit",
    ],
    correct: 1,
    explanation:
      "A verification tests the instrument’s response against a known value. Calibration establishes the relationship between response and turbidity. Reading a check standard does not by itself change that relationship.",
  },
  {
    prompt:
      "A vial from Filter 3 has a fingerprint across the light path. The operator has recorded the first reading. What would best test whether the fingerprint affected it?",
    choices: [
      "Repeat the reading with the fingerprint facing the detector",
      "Compare the first reading with a fresh grab from Filter 2",
      "Change the meter calibration to match the Filter 3 trend",
      "Clean the outside as directed and recheck the same vial",
    ],
    correct: 3,
    explanation:
      "A mark on the optical face can scatter or block light. Keep the sample and vial orientation comparable, clean the outside as the method directs and retain both readings with the observation.",
  },
  {
    prompt:
      "Tiny bubbles cling to the inside of a vial after a pressurized sample is collected. The reading drifts as they disappear. What is the most useful next check?",
    choices: [
      "Check for air interference using the method’s bubble-handling guidance",
      "Use the highest result because the particles have had less time to settle",
      "Decant the top layer after the heavier suspended particles settle out",
      "Subtract the instrument blank to account for light scattered by bubbles",
    ],
    correct: 0,
    explanation:
      "Air bubbles can scatter light and raise the apparent turbidity. Use the approved method to address bubbles while preserving the suspended particles. A long wait may change the sample through settling.",
  },
  {
    prompt:
      "The sample label says Filter 4 effluent. The field log assigns the same sample ID to the combined filter outlet. The reading looks typical for Filter 4. How should the operator handle the result?",
    choices: [
      "Assign it to Filter 4 because the reading matches its recent trend",
      "Use the combined outlet because the field log has a recorded time",
      "Flag the mismatch and trace the sample before assigning the result",
      "Enter the reading at both locations and identify it as a duplicate",
    ],
    correct: 2,
    explanation:
      "A familiar value cannot identify a sample. Reconcile the label, collection record and handoff with the collector. If the point remains uncertain, use the site’s procedure for an unresolved identity.",
  },
  {
    prompt:
      "The online turbidity reading at Filter 2 rises shortly after the filter returns to service. Which grab sample gives the strongest comparison with that reading?",
    choices: [
      "Combined filter effluent collected when the trend first rises",
      "Filter 2 effluent collected at the end of the previous run",
      "Filter 2 influent collected as the filter returns to service",
      "Filter 2 effluent matched to the monitor’s sample arrival time",
    ],
    correct: 3,
    explanation:
      "Compare water from the same point and operating period. Account for transit time through the monitor’s sample line. The combined outlet blends several filters and can mask a change at one filter.",
  },
  {
    prompt:
      "An exercise accepts duplicate results at a relative percent difference (RPD) of 20% or less. Two samples read 0.90 and 1.10 NTU. Using the absolute difference divided by the pair’s mean, what is the result?",
    choices: [
      "18.2% · within the example limit",
      "20.0% · within the example limit",
      "22.2% · above the example limit",
      "20.0% · above the example limit",
    ],
    correct: 1,
    explanation:
      "The difference is 0.20 NTU and the mean is 1.00 NTU. RPD = 0.20 ÷ 1.00 × 100 = 20.0%. Equality is allowed in this exercise. Dividing by the larger or smaller reading uses the wrong denominator.",
  },
  {
    prompt:
      "This exercise allows a check standard reading from 0.95 through 1.05 NTU. The meter reads 1.08 NTU. Which response best protects the quality of the next reported result?",
    choices: [
      "Subtract 0.08 NTU from the next sample to compensate for the offset",
      "Accept the check if two readings of the next sample agree closely",
      "Flag the failed check and investigate under the verification procedure",
      "Adjust the assigned value of the standard to match the meter reading",
    ],
    correct: 2,
    explanation:
      "The reading exceeds 1.05 NTU. Check the standard, vial, handling and instrument under the applicable procedure. Review affected data before relying on them. One failed check does not establish a constant offset.",
  },
  {
    prompt:
      "A bench sample contains visible floc. During a delay, particles collect at the bottom and the upper layer clears. The requested result is for the whole sample. What should guide preparation?",
    choices: [
      "Restore a representative suspension as the method directs",
      "Use the clear upper layer so the detector sees fewer large flocs",
      "Shake hard enough to break every visible floc into smaller pieces",
      "Pour off the settled fraction and record its estimated volume",
    ],
    correct: 0,
    explanation:
      "Reading only the clear layer can underrepresent the suspended material. Follow the method for mixing and timing. Excessive agitation can entrain air or break floc and change the optical response.",
  },
  {
    prompt:
      "One individual filter shows a sustained rise in turbidity. Three others remain steady and the combined effluent changes very little. What is the best interpretation?",
    choices: [
      "The steady combined value confirms that all four filters are stable",
      "The individual result can be replaced with the combined reading",
      "Blending can mask a change that warrants checking at that filter",
      "The individual sensor must be drifting because the outlet is steady",
    ],
    correct: 2,
    explanation:
      "Other filters can contribute enough clearer water to dilute a change in one stream. Review that filter’s condition, instrument and flow under the site’s response plan. The combined trend cannot rule out a local problem.",
  },
  {
    prompt:
      "Two independent field samples collected together read 0.35 and 0.45 NTU. For this exercise, flag a relative percent difference (RPD) above 20%. Which entry belongs in the quality review?",
    choices: [
      "12.5% · within the example limit",
      "25.0% · flag the pair for review",
      "28.6% · flag the pair for review",
      "10.0% · within the example limit",
    ],
    correct: 1,
    explanation:
      "The absolute difference is 0.10 NTU and the mean is 0.40 NTU. RPD = 0.10 ÷ 0.40 × 100 = 25.0%. Investigate the pair. This result alone cannot distinguish sampling variation from measurement variation.",
  },
  {
    prompt:
      "The operator wants to measure variation from collection through analysis at one sampling point. Which pair would provide the most direct evidence?",
    choices: [
      "Two independent grabs taken together and processed separately",
      "Two readings of one sealed vial without moving it in the meter",
      "Two portions from a single bottle prepared at the laboratory",
      "Two readings of the same standard before and after the shift",
    ],
    correct: 0,
    explanation:
      "Independent field duplicates include variation during collection, handling and analysis. Splitting one bottle excludes differences between grabs. Repeated readings of one vial test a narrower part of the process.",
  },
  {
    prompt:
      "A check standard was prepared from the same stock used for calibration. A supervisor suspects the stock concentration was wrong. What would best reveal a shared bias?",
    choices: [
      "Read the original calibration stock on the same instrument twice",
      "Prepare another check from the same stock with the same pipette",
      "Compare two readings of the same sample after rotating the vial",
      "Use an appropriate independent standard with a documented value",
    ],
    correct: 3,
    explanation:
      "An error in one stock can carry into both calibration and verification. An independent standard provides a separate reference. Repeating the same preparation can reproduce the bias very precisely.",
  },
  {
    prompt:
      "A low-turbidity check gives different readings as the same vial is rotated. A fine scratch crosses one optical face. Which comparison best isolates the vial as a possible cause?",
    choices: [
      "Read the scratched vial several times at its lowest position",
      "Reset the meter zero with the scratch facing the light source",
      "Compare the same standard in a suitable undamaged vial",
      "Use a higher standard to see whether the difference disappears",
    ],
    correct: 2,
    explanation:
      "Keep the standard and instrument fixed and compare with an undamaged vial using the specified alignment. A scratch can alter scattering with rotation. Selecting the lowest reading hides the variation.",
  },
  {
    prompt:
      "A trained operator compares a grab at 09:12 with an online reading from the same sample point. The line takes four minutes to deliver water to the sensor, and the display records arrival time. Which display time best matches the grab?",
    choices: ["09:08", "09:16", "09:12", "09:20"],
    correct: 1,
    explanation:
      "Water that passed the sampling point at 09:12 reaches the sensor four minutes later, at 09:16. Subtracting the delay would be appropriate when working backward from a display time to the sampling point.",
  },
  {
    prompt:
      "Two turbidity results are each recorded as 0.00 NTU. A worksheet computes relative percent difference (RPD) by dividing the absolute difference by the mean. What should the worksheet show?",
    choices: [
      "Undefined because the mean is zero",
      "0% because the readings are identical",
      "100% because both readings are zero",
      "50% because the pair has two readings",
    ],
    correct: 0,
    explanation:
      "Both the difference and mean are zero, so their ratio is undefined. Check the reporting convention and the quality plan for results near the reporting limit. A displayed zero may reflect rounding.",
  },
  {
    prompt:
      "An instrument blank reads higher than its usual range immediately after a cloudy sample. Which check best helps distinguish carryover in the first vial from a wider problem?",
    choices: [
      "Subtract the first blank from every result in the current batch",
      "Use the cloudy sample again to see if its reading stays stable",
      "Compare the first blank with the shift average for raw water",
      "Compare fresh blank material in a separate clean vial",
    ],
    correct: 3,
    explanation:
      "A separate clean vial and fresh blank help narrow the investigation. A return to the expected range points toward the first preparation or vial. Continued elevation calls for a wider check of the blank and instrument.",
  },
  {
    prompt:
      "Two raw waters read 8 NTU on the same meter. One contains fine mineral particles and the other contains larger organic flocs. What can the operator conclude about suspended solids in mg/L?",
    choices: [
      "The mass concentrations may differ at the same turbidity",
      "The mass concentrations must match because the meter agrees",
      "Both samples contain 8 mg/L because the displayed values match",
      "The larger flocs must give the greater mass concentration",
    ],
    correct: 0,
    explanation:
      "Turbidity describes an optical response. Particle size, shape and composition affect light scattering per unit mass. A mass concentration requires a suitable measurement or a validated relationship for that water.",
  },
  {
    prompt:
      "A partner laboratory reports a sample in FNU and the plant reports a split sample in NTU. The values disagree. What should the operator check before treating the difference as a meter failure?",
    choices: [
      "Whether converting FNU to NTU with a fixed multiplier resolves it",
      "Whether the larger value should become the new calibration target",
      "Whether the optical methods and sample handling are comparable",
      "Whether averaging the results gives a value close to the usual trend",
    ],
    correct: 2,
    explanation:
      "Instruments using different light sources and optical designs can respond differently to the same particles. Compare methods, sample history and checks. A universal conversion factor cannot resolve that difference.",
  },
  {
    prompt:
      "A bench meter repeatedly reads a sample as 1.90 and 2.10 NTU. The exercise accepts a relative percent difference (RPD) of 20% or less. The meter also fails its independent check standard. What can the operator conclude?",
    choices: [
      "The 10% RPD shows the meter is accurate despite the failed check",
      "The 10% RPD meets the precision goal, but the check still needs review",
      "The 20% RPD explains why the verification result was outside its range",
      "The 20% RPD allows the sample mean to replace the check standard value",
    ],
    correct: 1,
    explanation:
      "The readings differ by 0.20 NTU around a mean of 2.00 NTU, giving 10% RPD. Close agreement can occur with a biased instrument. A duplicate precision check cannot resolve a failed verification.",
  },
  {
    prompt:
      "A shift handoff shows a sharp turbidity excursion followed by a normal reading. The first measurement coincides with a logged sample-line disturbance. What is the most useful record for the next operator?",
    choices: [
      "The normal reading and the usual operating range for the filter",
      "A shift average with the excursion removed as a suspected outlier",
      "The peak value alone, with the disturbance recorded as its cause",
      "Both readings, their times, the disturbance and checks made",
    ],
    correct: 3,
    explanation:
      "Preserve the observations and the actions taken. The disturbance is a possible explanation, not proof of the cause. A later normal reading does not erase an earlier event or replace the site’s response procedure.",
  },
];
