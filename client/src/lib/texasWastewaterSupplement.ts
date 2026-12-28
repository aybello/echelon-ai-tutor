import type { StudyQuestion } from "./wastewaterGuides/types";
import type { TexasWastewaterGrade } from "@shared/usWastewaterLesson";

export type { TexasWastewaterGrade };

const charts = "https://www.tceq.texas.gov/downloads/licensing/occupational/requirements/";
const tac = (section: string, subject: string) => ({
  title: `30 TAC §${section} · ${subject} (Cornell LII)`,
  url: `https://www.law.cornell.edu/regulations/texas/30-Tex-Admin-Code-SS-${section.replace(".", "-")}`,
});
const sources = {
  treatment: {
    title: "TCEQ treatment facility categories (PDF)",
    url: charts + "license-level-required-for-domestic-wastewater-facilities.pdf",
  },
  collection: {
    title: "TCEQ collection system categories (PDF)",
    url: charts + "collections-system-requirements.pdf",
  },
  operators: tac("30.350", "Operator duties and facility classification"),
  permits: tac("305.125", "Standard permit conditions"),
  capacity: tac("305.126", "Expansion planning"),
  reporting: tac("319.1", "Monitoring and reporting"),
  sampling: tac("319.5", "Sampling location and frequency"),
  primary: tac("217.129", "Primary clarifiers"),
  gravity: tac("217.53", "Gravity pipe design"),
  manholes: tac("217.55", "Manholes and related structures"),
  forceMain: tac("217.67", "Force main design"),
};

type Scenario = StudyQuestion & { topic: string; source: keyof typeof sources };

// Original, ungraded exercises. The grade selects local criteria, never a WPI level.
const sets: Record<TexasWastewaterGrade, Scenario[]> = {
  D: [
    {
      topic: "Process control",
      source: "operators",
      prompt: "A new Texas operator-in-training wants to adjust the return sludge flow. The licensed operator is available by phone from another plant. What supervision does this task require?",
      choices: ["A call before the adjustment", "A licensed operator present for the adjustment", "A second trainee at the controls", "A licensed operator reviewing the shift log later"],
      correct: 1,
      explanation: "Changing return sludge flow is a process control task. Under §30.350(c), an operator-in-training must perform it in the presence of a licensed operator. A phone call alone leaves the trainee unsupervised at the controls.",
    },
    {
      topic: "Facility category",
      source: "treatment",
      prompt: "A Texas oxidation ditch has a permitted daily average flow of 80,000 gallons. No special reclassification applies. What is the minimum wastewater chief operator license on the TCEQ chart?",
      choices: ["Class A", "Class B", "Class C", "Class D"],
      correct: 3,
      explanation: "Divide 80,000 by 1,000,000 to get 0.080 million gallons per day (MGD). The oxidation ditch row includes flows up to 0.10 MGD in Class D. The row for other activated sludge modes has a different cutoff.",
    },
    {
      topic: "Self-reporting",
      source: "reporting",
      prompt: "A TCEQ discharge permit requires measured flow and effluent test results. All measurements were within limits this period. What belongs in the compliance report?",
      choices: ["Flow, test results and the status of all permit requirements", "Flow and a statement that the laboratory tests passed", "The laboratory results and the permitted flow limit only", "Only the parameters that changed since the last report"],
      correct: 0,
      explanation: "Section 319.1 requires periodic reporting even when the facility complies. The permittee reports flow measurements, sample results or approved equivalents, and the status of all permit requirements.",
    },
    {
      topic: "Sample location",
      source: "sampling",
      prompt: "A Texas discharge permit identifies the final effluent flume as the sample point. A technician suggests sampling upstream of disinfection for convenience. No alternative has been approved. Where should the compliance sample come from?",
      choices: ["The proposed upstream point", "The receiving stream below the outfall", "The final effluent flume", "A mixture of upstream and final effluent samples"],
      correct: 2,
      explanation: "The permit identifies the compliance point. Under §319.5(a), a different location requires advance written approval from the executive director. An upstream process check serves a different purpose.",
    },
    {
      topic: "Chapter 217",
      source: "primary",
      prompt: "A designer proposes a new primary clarifier with a design flow of 40,000 gallons per day. Which scum removal feature does Texas require at this flow?",
      choices: ["A mechanical skimmer", "Hydraulic differential skimming alone", "A scum baffle with manual removal only", "An overflow weir without a skimmer"],
      correct: 0,
      explanation: "Section 217.129(b) requires a mechanical skimmer at 25,000 gallons per day or more. A scum baffle is also required, but it cannot remove the collected scum by itself.",
    },
  ],
  C: [
    {
      topic: "TCEQ inspections",
      source: "operators",
      prompt: "A Texas plant has a scheduled TCEQ inspection. The chief operator is away. Who can meet the operator attendance requirement?",
      choices: ["The laboratory manager without an operator license", "A licensed operator on call from home", "The licensed operator in charge present at the plant", "An operator-in-training with the operating logs"],
      correct: 2,
      explanation: "Section 30.350(l) requires either the licensed chief operator or the licensed operator in charge to be present for a scheduled inspection. Telephone availability alone cannot meet that requirement.",
    },
    {
      topic: "Monitoring records",
      source: "permits",
      prompt: "A monthly report is being checked against a sample record. The record shows the collection date, time and place, analysis date, analyst, laboratory, method and result. Which required detail is missing under Texas standard permit conditions?",
      choices: ["The name of the sample collector", "The name of the plant designer", "The date the permit was first issued", "The cost of the laboratory analysis"],
      correct: 0,
      explanation: "Section 305.125(11)(C) requires the identity of the person who collected the sample or made the measurement. The analyst may be a different person. Verify the collector against the original record before completing the file.",
    },
    {
      topic: "Discharge reporting",
      source: "sampling",
      prompt: "A Texas permit calls for weekly sampling and a monthly arithmetic mean for total suspended solids. Four scheduled samples gave 12, 14, 16 and 18 mg/L. An extra sample at the permit point on another day gave 30 mg/L by the same approved method. What should the operator report?",
      choices: ["15 mg/L at the scheduled frequency", "18 mg/L at the scheduled frequency", "30 mg/L with the increased frequency", "18 mg/L with the increased frequency"],
      correct: 3,
      explanation: "Under §319.5(e), include the extra approved result and indicate the increased sampling frequency. The five results total 90 mg/L. Dividing by five gives 18 mg/L. Using only the four scheduled samples would give 15 mg/L.",
    },
    {
      topic: "Detention time",
      source: "primary",
      prompt: "A proposed primary clarifier has 150,000 gallons of effective volume. At design flow, 2.0 million gallons per day pass over the weir. How does the detention time compare with the Texas design-flow minimum?",
      choices: ["54 minutes, below the minimum", "108 minutes, exactly the minimum", "108 minutes, twice the minimum", "180 minutes, above the minimum"],
      correct: 1,
      explanation: "Divide 150,000 by 2,000,000, then multiply by 1,440 minutes per day. The result is 108 minutes. Section 217.129(d)(3)(B) sets 108 minutes at design flow and 54 minutes at peak flow. The two checks are separate.",
    },
    {
      topic: "Sampling frequency",
      source: "sampling",
      prompt: "For one effluent parameter the plant’s Texas permit specifies twice-weekly sampling. The general state table lists weekly sampling. The lab schedules one sample per week. What is the correct minimum for this permit?",
      choices: ["Once a week at the lab’s discretion", "Once a week unless a result exceeds the limit", "Twice a week for this parameter", "Twice a month if samples are composites"],
      correct: 2,
      explanation: "Section 319.5(b)–(c) gives the permit’s specified frequency priority. Check each parameter against the current permit and arrange the second weekly sample before the monitoring period closes.",
    },
  ],
  B: [
    {
      topic: "Chief operator",
      source: "treatment",
      prompt: "A Texas domestic plant combines a trickling filter and an oxidation ditch. Its permitted daily average flow is 1.6 MGD. Using the standard chart and no special adjustment, what minimum wastewater license must the chief hold?",
      choices: ["Class D", "Class C", "Class B", "Class A"],
      correct: 2,
      explanation: "At 1.6 MGD the trickling filter row gives C and the oxidation ditch row gives B. The chart assigns a combined facility the higher category, so the minimum chief operator class is B.",
    },
    {
      topic: "Shift coverage",
      source: "operators",
      prompt: "A Category B treatment plant requires shift operation. The licensed chief works days. What is the lowest wastewater treatment class allowed for the designated night operator in charge when the chief is away?",
      choices: ["Class A", "Class B", "Class D", "Class C"],
      correct: 3,
      explanation: "Section 30.350(k) permits the operator in charge to hold a license one level below the facility category. One step below B is C. The separate chief operator requirement remains B or higher.",
    },
    {
      topic: "Permit limits",
      source: "sampling",
      prompt: "A Texas permit caps the monthly arithmetic mean at 20 mg/L and each daily result at 35 mg/L. Four scheduled results are 16, 18, 20 and 22 mg/L. One additional approved sample at the permit point on another day gives 29 mg/L. Which limit is exceeded?",
      choices: ["Monthly mean only", "Daily maximum only", "Both limits", "Neither limit"],
      correct: 0,
      explanation: "Section 319.5(e) includes the extra valid result. The five results total 105, so the mean is 21 mg/L. The highest daily value is 29 mg/L. Report the increased frequency and follow the permit’s procedures for the monthly exceedance.",
    },
    {
      topic: "Clarifier loading",
      source: "primary",
      prompt: "A primary clarifier must handle 2.0 MGD at design flow and 4.5 MGD at peak flow, excluding recirculation. Texas limits surface loading to 1,000 and 1,800 gallons per day per square foot respectively. What minimum area satisfies both loading checks?",
      choices: ["2,000 ft²", "2,500 ft²", "4,500 ft²", "1,111 ft²"],
      correct: 1,
      explanation: "Design flow requires 2,000,000 ÷ 1,000 = 2,000 ft². Peak flow requires 4,500,000 ÷ 1,800 = 2,500 ft². Use the larger area under §217.129(d), then check detention time and the other design criteria separately.",
    },
    {
      topic: "Reclassification",
      source: "operators",
      prompt: "A small Texas treatment facility falls in Category D by process and permitted flow. Its permit requires nutrient reduction. With no other adjustment, what is the minimum chief operator class?",
      choices: ["Class A", "Class B", "Class C", "Class D"],
      correct: 2,
      explanation: "Section 30.350(f) moves an otherwise Category D plant to Category C when the permit requires nutrient reduction. The chief must hold at least the resulting facility class under §30.350(i).",
    },
  ],
  A: [
    {
      topic: "Capacity planning",
      source: "capacity",
      prompt: "A Texas plant is permitted for 12 MGD average daily flow. Monthly average daily flows from January through April are 8.9, 9.1, 9.0 and 9.2 MGD. Earlier flows were below 75%. Without a waiver, when does the 75% planning trigger first apply?",
      choices: ["End of February", "End of March", "End of April", "Only after flow reaches 10.8 MGD"],
      correct: 2,
      explanation: "The 75% threshold is 12 × 0.75 = 9.0 MGD. February, March and April each reach it. Under §305.126(a) those three consecutive months trigger engineering and financial planning for expansion or upgrading.",
    },
    {
      topic: "Construction approval",
      source: "capacity",
      prompt: "A plant permitted for 20 MGD average daily flow has already begun expansion planning. The last three monthly averages were 18.0, 18.3 and 18.1 MGD. No waiver applies. What additional step does the Texas 75–90 rule require?",
      choices: ["Obtain TCEQ authorization to begin the necessary construction", "Wait for three months at the full permitted flow", "Begin construction under the existing operating permit alone", "Restart the engineering study after the next annual average"],
      correct: 0,
      explanation: "The 90% threshold is 20 × 0.90 = 18.0 MGD. All three months meet it. Section 305.126(a) requires the permittee to obtain the necessary authorization before starting the additional facilities.",
    },
    {
      topic: "Waiver review",
      source: "capacity",
      prompt: "A town reaches the 75% trigger for three months. An engineering report predicts no growth beyond design capacity. What makes a waiver effective under Texas §305.126(a)?",
      choices: ["A council vote approving the report", "Filing the engineer’s report with TCEQ", "Verbal concurrence from an inspector", "A written waiver signed by the director of TCEQ’s enforcement division"],
      correct: 3,
      explanation: "The report supports a request for review. The rule requires the signed written waiver for it to take effect. TCEQ reviews it at permit expiration, and the permittee remains responsible for meeting discharge limits.",
    },
    {
      topic: "Peak weir loading",
      source: "primary",
      prompt: "A new 12 MGD plant has two identical primary clarifiers splitting a peak flow of 30 MGD equally. Each has 425 ft of effective weir. Under the Texas peak limit of 30,000 gallons per day per foot, how much more weir does each clarifier need?",
      choices: ["50 ft", "75 ft", "150 ft", "575 ft"],
      correct: 1,
      explanation: "Each unit receives 15,000,000 gallons per day at peak flow. Divide by 30,000 to get 500 ft per unit, then subtract 425 ft. The 75 ft shortfall is per clarifier. Section 217.129(c) uses design capacity to select the limit and peak flow to test it.",
    },
    {
      topic: "Facility expansion",
      source: "treatment",
      prompt: "A fixed-film plant with a permitted daily average of 9.5 MGD is expanding to a new permitted daily average of 11 MGD. Actual flow is still 8 MGD. Which chief operator staffing change follows from the standard TCEQ chart when the new permit takes effect?",
      choices: ["Raise the minimum from Class B to Class A", "Keep Class B until actual flow exceeds 10 MGD", "Keep Class B until the first permit renewal", "Raise the minimum from Class C to Class B"],
      correct: 0,
      explanation: "The fixed-film row uses permitted daily average flow. The previous 9.5 MGD falls in Class B, while 11 MGD exceeds the 10 MGD boundary for Class A. Plan coverage around the effective permit change.",
    },
  ],
  I: [
    {
      topic: "System category",
      source: "collection",
      prompt: "A domestic sewer system averages 72,000 gallons a day. Its highest wet-weather day was 145,000 gallons. Which minimum collection license does the TCEQ chart list for the system?",
      choices: ["Collection Class II", "Collection Class III", "Collection Class I", "A treatment license is the only option"],
      correct: 2,
      explanation: "Use the daily average of 72,000 gallons. It falls below 100,000 gallons per day, placing the system in Category I. The chart lists Collection I or Wastewater D as the minimum license options.",
    },
    {
      topic: "License scope",
      source: "operators",
      prompt: "An operator holds only a Texas Collection Class I license. The utility needs a licensed operator to supervise sewer cleaning and also someone to operate a domestic treatment plant. Which assignment is within this license’s scope?",
      choices: ["Supervise collection work on a Category I system", "Operate the treatment plant’s aeration process", "Serve as the treatment plant’s chief operator", "Take charge of a treatment plant shift"],
      correct: 0,
      explanation: "Section 30.350(m) restricts a collection license to collection system operation and maintenance. A wastewater treatment license can also cover collection duties, subject to the system’s required level.",
    },
    {
      topic: "Chapter 217",
      source: "gravity",
      prompt: "A contractor marks a single trench for a new Texas gravity sewer and a water supply pipe. Which change addresses the basic trench requirement?",
      choices: ["Place the sewer deeper in the same trench", "Put the water pipe in the same trench on a shelf", "Change the sewer material and keep one trench", "Provide separate trenches and check the separation distances"],
      correct: 3,
      explanation: "Section 217.53(d)(1) requires separate trenches. The design team must also check the location and clearance rules. A different depth within one trench does not meet the separate-trench requirement.",
    },
    {
      topic: "Future extensions",
      source: "manholes",
      prompt: "A Texas gravity sewer stops at the edge of a new subdivision. The plans show a future extension at that end. Which feature should the crew expect there?",
      choices: ["A capped pipe end buried without access", "A manhole with plugged pipe stub-outs", "A cleanout alone with a watertight plug", "An open pipe stub in a manhole"],
      correct: 1,
      explanation: "Section 217.55(a)–(c) calls for a manhole with plugged stub-outs where the pipe may be extended. A cleanout can replace an end manhole when no extension is anticipated.",
    },
    {
      topic: "Wet-weather flow",
      source: "gravity",
      prompt: "A proposed gravity sewer has a peak sanitary flow of 0.18 MGD before infiltration and inflow. The engineer estimates an additional 40,000 gallons per day from those sources. What combined flow must the pipe carry?",
      choices: ["0.14 MGD", "0.18 MGD", "0.22 MGD", "0.58 MGD"],
      correct: 2,
      explanation: "The estimated contribution is 40,000 ÷ 1,000,000 = 0.04 MGD. Add that once to the peak sanitary flow to obtain 0.22 MGD. Section 217.53(a) includes infiltration and inflow in gravity system design.",
    },
  ],
  II: [
    {
      topic: "Supervisor coverage",
      source: "collection",
      prompt: "A Texas collection system averages 640,000 gallons per day. All current supervisors hold only Collection I. Which minimum pair of alternative licenses does TCEQ list for covering this system category?",
      choices: ["Collection II or Wastewater C", "Collection I or Wastewater C", "Collection II or Wastewater D", "Collection III or Wastewater B"],
      correct: 0,
      explanation: "The average is between 100,000 and 1 million gallons per day, placing the system in Category II. At least one supervisor must meet that level. Collection II and treatment Class C are the chart’s minimum alternatives.",
    },
    {
      topic: "Water line clearance",
      source: "gravity",
      prompt: "A new Texas gravity sewer will run beside a water supply pipe. The corridor allows separate trenches and ample separation. Under §217.53(d), what minimum separation should the plans provide wherever possible?",
      choices: ["3 ft", "5 ft", "6 ft", "9 ft"],
      correct: 3,
      explanation: "The design target is at least nine feet between collection pipes or manholes and water supply pipes wherever possible. A site that cannot achieve it needs an engineering justification and the applicable protective measures.",
    },
    {
      topic: "Pump performance",
      source: "forceMain",
      prompt: "A Texas lift station has two pumps. With one running, its force main carries 0.56 cubic feet per second through an internal area of 0.20 square feet. How does this compare with the one-pump velocity requirement?",
      choices: ["0.8 ft/s above minimum", "0.2 ft/s below minimum", "0.2 ft/s above minimum", "Exactly at minimum"],
      correct: 1,
      explanation: "Velocity equals flow divided by area. Here 0.56 ÷ 0.20 = 2.8 ft/s. Section 217.67(a)(2) requires at least 3.0 ft/s with one pump operating at a two-pump station. The shortfall is 0.2 ft/s.",
    },
    {
      topic: "Construction inspection",
      source: "manholes",
      prompt: "A contractor wants to raise a Texas sewer manhole cover to the new pavement grade. Which proposal meets the Chapter 217 material requirement for grade adjustment?",
      choices: ["A course of brick sealed with grout", "A steel ring rated only for the static load", "A concrete adjustment ring designed for the anticipated loads", "A plastic ring with an unknown load rating"],
      correct: 2,
      explanation: "Section 217.55(f) prohibits bricks for adjusting a manhole cover. It allows concrete, high-density polyethylene or another suitable material designed to withstand the anticipated loads. Check the ring specification during inspection.",
    },
    {
      topic: "Gravity hydraulics",
      source: "gravity",
      prompt: "A proposed gravity sewer carries 0.72 cubic feet per second when full. Its internal flow area is 0.40 square feet. How does the calculated velocity compare with the Texas full-flow minimum under §217.53(l)(1)?",
      choices: ["0.2 ft/s below the minimum", "0.2 ft/s above the minimum", "Exactly at the minimum", "1.2 ft/s below the minimum"],
      correct: 0,
      explanation: "Divide 0.72 by 0.40 to obtain 1.8 ft/s. The gravity sewer slope must allow at least 2.0 ft/s at full capacity. The designer should review the 0.2 ft/s shortfall before construction.",
    },
  ],
  III: [
    {
      topic: "System expansion",
      source: "collection",
      prompt: "Two Texas domestic collection areas now operate as a single classified system. Their daily average flows are 0.74 MGD and 380,000 gallons per day with no overlap. What minimum license options apply to the combined system?",
      choices: ["Collection II or Wastewater C", "Collection III or Wastewater B", "Collection III or Wastewater C", "Collection II or Wastewater B"],
      correct: 1,
      explanation: "Convert 380,000 gallons per day to 0.38 MGD. The combined average of 1.12 MGD exceeds 1 MGD and puts the system in Category III. The chart lists Collection III or treatment Class B as the minimum options.",
    },
    {
      topic: "Restricted clearance",
      source: "gravity",
      prompt: "A new gravity sewer must run parallel to and above a water supply line, with less than nine feet of separation. The engineering report justifies the alignment. Under §217.53(d)(4), which casing detail applies to the affected length?",
      choices: ["100 psi casing, two nominal sizes larger, with sealed ends", "150 psi casing, one nominal size larger, with sealed ends", "150 psi casing, two nominal sizes larger, with open ends", "150 psi casing, two nominal sizes larger, with sealed ends"],
      correct: 3,
      explanation: "For this parallel alignment, encase the full portion within nine feet. The casing must be at least 150 psi pressure class, at least two nominal sizes larger, sealed at both ends and supported by spacers at intervals of five feet or less. Crossing details differ.",
    },
    {
      topic: "SCADA trend review",
      source: "forceMain",
      prompt: "At a three-pump station the smallest pump alone produces 2.3 ft/s at full speed. Yesterday’s SCADA record shows one flush at 5.2 ft/s and one at 4.8 ft/s. Which Texas force main velocity check needs attention?",
      choices: ["Flushing frequency at or above 5.0 ft/s", "Smallest-pump velocity only", "Both velocity checks", "Neither check"],
      correct: 0,
      explanation: "Section 217.67(a)(3) sets a 2.0 ft/s minimum with only the smallest pump at full speed and requires at least two daily flushes at 5.0 ft/s or more. Only the 5.2 ft/s event qualifies. Review the trend and station operation before adjusting controls.",
    },
    {
      topic: "Growth projections",
      source: "gravity",
      prompt: "For the 50-year design case, a Texas gravity sewer will receive 0.60 MGD average sanitary flow with a 2.5 peaking factor. Peak infiltration and inflow add 0.18 MGD separately. Which design flow should the engineer document for that case?",
      choices: ["0.78 MGD", "1.50 MGD", "1.68 MGD", "1.95 MGD"],
      correct: 2,
      explanation: "Peak sanitary flow is 0.60 × 2.5 = 1.50 MGD. Add the separately estimated peak infiltration and inflow to obtain 1.68 MGD. Section 217.53(a) calls for flow calculations at completion and at 50 years.",
    },
    {
      topic: "Maintenance planning",
      source: "operators",
      prompt: "A Category III system has a qualified supervisor. The preventive maintenance plan schedules pump checks Monday through Friday and sewer cleaning on Saturday. What must the plan provide for Saturday’s collection work under §30.350(n)?",
      choices: ["A Monday review by the Category III supervisor", "On-site supervision and inspection by a licensed wastewater operator that day", "A remote check of the crew’s vehicle location", "Telephone access to an operator at another system"],
      correct: 1,
      explanation: "The staffing requirement applies to the system, and the daily supervision requirement applies to the work. Arrange licensed on-site supervision and inspection for the Saturday crew. A later review of the work record alone cannot cover the shift.",
    },
  ],
};

export function texasWastewaterSupplement(grade: TexasWastewaterGrade) {
  const scenarios = sets[grade];
  const references = new Set(scenarios.map(item => item.source));
  const questions: StudyQuestion[] = scenarios.map(({ prompt, choices, correct, explanation }) =>
    ({ prompt, choices, correct, explanation }));
  return {
    questions,
    topics: scenarios.map(item => item.topic),
    sources: [
      {
        title: `TCEQ Class ${grade} wastewater exam criteria`,
        url: `https://www.tceq.texas.gov/licensing/licenses/wastewaterntk.html#Class${grade}`,
      },
      {
        title: "TCEQ licensing and approved training",
        url: "https://www.tceq.texas.gov/licensing/licenses/wwlic",
      },
      ...Array.from(references, key => sources[key]),
    ],
  };
}
