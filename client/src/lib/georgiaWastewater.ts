import type { LocalWastewaterStudy } from "./usLocalWastewater";

const board = {
  title: "Georgia Board exam guides",
  url: "https://sos.ga.gov/page/georgia-board-examiners-certification-water-wastewater-treatment-plant-operators-and",
};
const requirements = {
  title: "Georgia operator rules · Chapter 750-3",
  url: "https://rules.sos.ga.gov/gac/750-3",
};
const applications = {
  title: "Georgia applications · Chapter 750-4",
  url: "https://rules.sos.ga.gov/gac/750-4",
};
const classification = {
  title: "Plant classification · Rule 391-3-6-.12",
  url: "https://rules.sos.ga.gov/gac/391-3-6#391-3-6-.12",
};
const emergencies = {
  title: "Emergency actions · Rule 391-3-6-.05",
  url: "https://rules.sos.ga.gov/gac/391-3-6#391-3-6-.05",
};
const treatment = {
  title: "Georgia treatment application",
  url: "https://sos.ga.gov/how-to-guide/apply-be-wastewater-operator",
};
const collection = {
  title: "Georgia collection application",
  url: "https://sos.ga.gov/how-to-guide/apply-be-wastewater-system-collection-operator",
};
const outline = (label: string, download: string) => ({
  title: "Board study guide · " + label + " (PDF)",
  url: "https://www.gowpi.org/download/" + download,
});

// Georgia's biological classes and the WPI levels run in different directions.
// These keys identify the shared course, never the Georgia class number.
export const georgiaWastewater: Readonly<Record<string, LocalWastewaterStudy>> = {
  "wpi-class1-wastewater": {
    scope: "Start here for Georgia Biological Class III. The Board links this exam to WPI Treatment I. Georgia Class IV uses a separate small systems guide, and industrial operators have their own exam.",
    advice: "The standard Class III route includes 40 hours of approved basic wastewater training and three months of experience for certification. Ask the Board when you may test if your experience is still in progress. Confirm the exam edition before booking.",
    notes: [
      {
        title: "Read the plant classification first",
        body: "Find the treatment process and permitted flow. For a domestic activated sludge plant permitted at exactly 1.0 million gallons per day (MGD), Georgia lists Class III as the minimum for responsible charge. Check whether the state assigned a higher class.",
      },
      {
        title: "Check what a reading represents",
        body: "Compare the sample point, time, units and instrument checks before acting on a surprising result. For percent removal, divide the drop in concentration by the incoming concentration and multiply by 100.",
      },
    ],
    sources: [board, outline("Treatment I", "1147/?tmstv=1683650086"), requirements, treatment, applications, classification],
    questions: [
      {
        topic: "Georgia credentials",
        prompt: "A Georgia trainee has no operator certificate and plans to take Biological Class III. Which training fits the standard route under Rule 750-3-.04?",
        choices: ["Six hours of pond operator training", "40 hours of basic wastewater training", "27 hours of wastewater collection training", "48 hours of advanced wastewater training"],
        correct: 1,
        explanation: "The Board lists a 40-hour approved basic wastewater course for Class III. A prior Class IV certificate is unnecessary. The six-hour pond course belongs to the separate Class IV path.",
      },
      {
        topic: "Treatment performance",
        prompt: "A Georgia plant reports comparable influent and effluent total suspended solids of 180 and 18 mg/L. What percent of the incoming concentration did treatment remove?",
        choices: ["10%", "18%", "81%", "90%"],
        correct: 3,
        explanation: "The drop is 180 − 18 = 162 mg/L. Divide 162 by 180 and multiply by 100 to get 90%. The remaining 10% is the fraction still in the effluent.",
      },
      {
        topic: "Instrument checks",
        prompt: "On a Class III plant round, a dissolved oxygen probe suddenly displays zero after cleaning. A checked handheld meter at the same point reads 2.1 mg/L. What should you do first?",
        choices: ["Check probe installation and repeat both readings", "Raise the blower setting until the fixed probe reads 2.1", "Average the two readings for the shift report", "Record zero as confirmed and end the round"],
        correct: 0,
        explanation: "A change immediately after maintenance warrants checking the probe, its calibration and the sampling conditions. Record the discrepancy and follow the plant procedure for resolving it before adjusting the process.",
      },
    ],
  },
  "wpi-class3-wastewater": {
    scope: "Georgia Biological Class II follows the Board’s WPI Treatment III guide. Use this path for the upgrade from Georgia Biological Class III.",
    advice: "Hold Georgia Biological Class III and document 48 hours of approved advanced wastewater training on the standard route. The Board checks experience before the Class II exam. Check the education category that applies to you and confirm the exam edition.",
    notes: [
      {
        title: "Separate permitted flow from daily flow",
        body: "For a domestic trickling filter plant, a permit above 1.0 and up to 3.0 MGD puts the minimum responsible charge level at Class II. Georgia may set a higher class. Use actual flow when checking how much water or solids the plant handled.",
      },
      {
        title: "Build a discharge record",
        body: "If a permit limit cannot be met, record when the plant became aware, the cause, the duration and steps to correct it. Check the permit and Georgia’s emergency rule. A spill has separate immediate notification duties.",
      },
    ],
    sources: [board, outline("Treatment III", "1153/?tmstv=1683650140"), requirements, treatment, classification, emergencies],
    questions: [
      {
        topic: "Responsible charge",
        prompt: "A municipal Georgia trickling filter plant is permitted at 2.4 MGD. One storm day reaches 3.2 MGD. The state has assigned no higher classification. Which minimum class applies to responsible charge under Rule 391-3-6-.12?",
        choices: ["Biological Class IV", "Biological Class III", "Biological Class II", "Biological Class I"],
        correct: 2,
        explanation: "The table uses permitted flow. At 2.4 MGD the plant falls above 1.0 and at or below 3.0 MGD. Investigate the storm flow separately against the permit.",
      },
      {
        topic: "Solids loading",
        prompt: "A Georgia plant permitted at 2.4 MGD discharged an average of 2.0 MGD yesterday. The flow-weighted total suspended solids concentration was 12 mg/L. Using 8.34, about how many pounds of solids left the plant that day?",
        choices: ["200 lb", "240 lb", "100 lb", "24 lb"],
        correct: 0,
        explanation: "Actual flow × concentration × 8.34 gives 2.0 × 12 × 8.34 = 200.16 lb/day. Using the permitted capacity instead would give about 240 lb/day.",
      },
      {
        topic: "Permit reporting",
        prompt: "A Georgia permittee learns of an effluent limit violation. There is no spill, other emergency or stricter permit deadline. Under Rule 391-3-6-.05(4), what are the oral and written reporting deadlines measured from awareness?",
        choices: ["Oral within 12 hours, written within 24 hours", "Oral within 24 hours, written within five days", "Oral within five days, written within seven days", "Oral within 24 hours, written at month end"],
        correct: 1,
        explanation: "The rule requires the oral report to Georgia’s Environmental Protection Division within 24 hours and the written report within five days. Record the cause, duration and corrective measures. Follow any applicable electronic reporting instructions.",
      },
    ],
  },
  "wpi-class4-wastewater": {
    scope: "Georgia Biological Class I is the highest biological treatment class. The Board links it to WPI Treatment IV. Georgia Biological Class IV has a separate small systems exam.",
    advice: "Hold Georgia Biological Class II before applying. The Board lists no additional Class I course, but requires qualifying operating experience before the exam. Confirm your experience category and exam edition with the Board.",
    notes: [
      {
        title: "Check both major spill thresholds",
        body: "For a publicly owned treatment works discharging to state waters, compare a day’s five-day biochemical oxygen demand or total suspended solids with the weekly average permit limit. The concentration must reach both 150% of the relevant limit and 25 mg/L under this test. Raw sewage has separate criteria.",
      },
      {
        title: "Plan receiving water monitoring",
        body: "For a major spill, Georgia requires the owner to start upstream and downstream monitoring immediately for at least one year. Include dissolved oxygen, fecal coliform bacteria, pH and temperature. The Environmental Protection Division sets frequency and any additional parameters.",
      },
    ],
    sources: [board, outline("Treatment IV", "1156/?tmstv=1683650160"), requirements, treatment, classification, emergencies],
    questions: [
      {
        topic: "Staffing a plant",
        prompt: "A Georgia domestic activated sludge plant is permitted at 4.2 MGD. Which operator certificate meets the minimum responsible charge requirement for this plant?",
        choices: ["Georgia Biological Class II", "Georgia Biological Class I", "Georgia Biological Class IV", "Georgia Wastewater Collection System Operator"],
        correct: 1,
        explanation: "Rule 391-3-6-.12 places this domestic plant above the 3.0 MGD threshold for Class I. Rule 750-3-.02 requires the operator in responsible charge to hold at least the plant’s classification.",
      },
      {
        topic: "Major spill threshold",
        prompt: "A Georgia municipal plant discharges to a river. Its weekly average permit limit for total suspended solids is 16 mg/L. What is the lowest daily concentration that meets the major spill concentration test in Rule 391-3-6-.05(2)(b)1?",
        choices: ["16 mg/L", "24 mg/L", "25 mg/L", "32 mg/L"],
        correct: 2,
        explanation: "A 50% increase gives 16 × 1.5 = 24 mg/L. The rule also requires at least 25 mg/L, so the higher threshold controls. Other permit reporting duties can apply below that level.",
      },
      {
        topic: "Receiving water",
        prompt: "After a major spill, a Georgia municipal owner has started sampling several downstream locations. Which addition supplies the required comparison point for the monitoring program?",
        choices: ["A second sample at the outfall", "A sample of the plant influent", "A sample from the return sludge line", "A sample upstream of the affected reach"],
        correct: 3,
        explanation: "Rule 391-3-6-.05(3)(c) calls for an upstream point and enough downstream sites to show the impact. Upstream conditions provide a reference for interpreting changes below the release.",
      },
    ],
  },
  "wpi-class1-water-coll": {
    scope: "Georgia requires one unnumbered Wastewater Collection System Operator certificate for municipal collection operators. The Board links it to WPI Collection I. There is no Georgia collection grade ladder.",
    advice: "The standard certification route includes 27 hours of approved collection training and three months of experience. Ask the Board about testing while you gain experience, and check the edition on your exam notice.",
    notes: [
      {
        title: "Read a pump cycle",
        body: "Measure the gallons stored between the stop and start levels. With the pump off, divide that volume by the fill time to estimate inflow. If inflow holds steady during pumping, add it to the drawdown rate to find pump output.",
      },
      {
        title: "Recognize a spill",
        body: "Any raw sewage from a publicly owned treatment works that reaches Georgia waters counts as a spill. More than 10,000 gallons or a resulting water quality violation makes it a major spill. Activate the local response plan immediately, even if the volume is still uncertain.",
      },
    ],
    sources: [board, outline("Collection I", "1188/?tmstv=1683666942"), requirements, collection, applications, emergencies],
    questions: [
      {
        topic: "Collection certification",
        prompt: "A municipal sewer operator in Georgia has the Board’s WPI Collection I study guide. Which certificate should the operator select on the Georgia application?",
        choices: ["Biological Wastewater Treatment Class I", "Water Distribution System Operator", "Industrial Wastewater Treatment System Operator", "Wastewater Collection System Operator"],
        correct: 3,
        explanation: "Rule 750-3-.03(e) lists a single collection certificate. The Roman numeral on the study guide describes the WPI exam level. Treatment and drinking water distribution are separate credentials.",
      },
      {
        topic: "Lift station",
        prompt: "A Georgia lift station wet well stores 600 gallons between control levels. It fills in 10 minutes with the pump off and draws down in four minutes with one pump on. Assuming steady inflow, what is the pump rate?",
        choices: ["210 gpm", "150 gpm", "90 gpm", "60 gpm"],
        correct: 0,
        explanation: "The sewer contributes 600 ÷ 10 = 60 gallons per minute (gpm). The well loses 600 ÷ 4 = 150 gpm while pumping. The pump moves both flows, or 150 + 60 = 210 gpm.",
      },
      {
        topic: "Spill response",
        prompt: "A municipal sewer releases 2,000 gallons of raw sewage into a Georgia creek. No water quality violation has been identified. Under Rule 391-3-6-.05, when must the owner notify the Environmental Protection Division?",
        choices: ["After confirming a water quality violation", "When the volume exceeds 10,000 gallons", "Immediately upon learning of the spill", "With the written report within five days"],
        correct: 2,
        explanation: "Raw sewage reached state waters, so immediate notification applies even below the major spill volume threshold. The owner also has local health, posting, media and written reporting duties. Follow the full response plan.",
      },
    ],
  },
};
