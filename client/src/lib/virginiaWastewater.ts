import type { LocalWastewaterStudy } from "./usLocalWastewater";

// DPOR maps local Class 4 to WPI I and local Class 1 to WPI IV. The linked
// bulletin offers two editions. Keep that distinction visible for every grade.
const sources = [
  {
    title: "Virginia DPOR · Applications and exam class conversions",
    url: "https://www.dpor.virginia.gov/Boards/WWWOOSSP",
  },
  {
    title: "Virginia · Operator licensing rules and experience table",
    url: "https://law.lis.virginia.gov/admincodefull/title18/agency160/chapter30/",
  },
  {
    title: "WPI · Wastewater treatment exam editions",
    url: "https://www.gowpi.org/services/abc-testing/standardized-exams/standardized-wastewater-treatment-operator-exams/",
  },
];

const edition = "DPOR’s exam link lists 2019 and 2025 guides. Confirm your exam edition before buying.";

export const virginiaWastewater: Readonly<Record<string, LocalWastewaterStudy>> = {
  "wpi-class1-wastewater": {
    scope: "Apply for Virginia Wastewater Works Class 4. The Virginia Board pairs this license with WPI treatment Class I. This plan uses the 2025 guide for practice.",
    advice: "With a high school diploma or equivalent, the standard Class 4 route requires six months of qualifying experience at a Class 4 or higher facility. Apply to the Board for approval before scheduling. " + edition,
    sources,
    notes: [
      { title: "Read both sides of a screen", body: "A screen holds back rags and debris. At steady flow, a rising upstream level with little change downstream suggests more resistance across the screen. Report the change and follow the site’s safe cleaning procedure." },
      { title: "Turn readings into a level difference", body: "Check that both readings use the same reference elevation. Subtract the downstream level from the upstream level, then multiply feet by 12 to get inches. Compare the result with this screen’s operating limits." },
    ],
    questions: [
      {
        topic: "Screen levels",
        prompt: "The water surface upstream of a screen is at 102.5 ft. Downstream it is at 101.75 ft on the same plant datum. What level difference should the operator record in inches?",
        choices: ["0.75 in", "7.5 in", "9 in", "15 in"],
        correct: 2,
        explanation: "The difference is 102.5 − 101.75 = 0.75 ft. Multiply by 12 inches per foot to get 9 inches. Use a common reference point for both measurements.",
      },
      {
        topic: "Virginia exam selection",
        prompt: "An operator receives Board approval for Virginia Wastewater Works Class 4. Which exam registration and study guide belong together?",
        choices: ["Virginia Class 1 and WPI treatment I", "Virginia Class 4 and WPI treatment I", "Virginia Class 4 and WPI treatment IV", "Virginia Class 1 and WPI collection IV"],
        correct: 1,
        explanation: "Use the Virginia class on the Board approval when registering. DPOR pairs Virginia Wastewater Works Class 4 with the WPI Class I treatment guide. Virginia Class 1 is the highest license.",
      },
      {
        topic: "Headworks observation",
        prompt: "Inlet flow is steady. The upstream channel level has risen over three checks, the downstream level is unchanged, and the screen rake shows an alarm. What best explains the pattern?",
        choices: ["A higher river level backing up both channels", "An increase in the day’s influent flow", "Debris leaving the screen faster than usual", "Accumulated debris increasing resistance at the screen"],
        correct: 3,
        explanation: "The growing level difference localizes the restriction to the screen. The alarm supports a check of the cleaning system by the qualified crew under the plant’s safety procedures.",
      },
    ],
  },
  "wpi-class2-wastewater": {
    scope: "Virginia Wastewater Works Class 3 pairs with WPI treatment Class II. Class 3 licensees may operate Class III and IV treatment works. This plan uses the 2025 guide for practice.",
    advice: "The standard high school diploma route to Virginia Class 3 requires a year of qualifying experience at Class 4 or higher. The Board limits each 12 months of work to one year of credit. " + edition,
    sources,
    notes: [
      { title: "Check how an automatic sampler was set", body: "For a flow-proportional composite, one method takes a fixed volume each time a specified volume of wastewater passes. Compare the sampler’s trigger count with the flow totalizer and check for missed draws." },
      { title: "Weight each period by volume", body: "During a storm, much of the day’s flow may pass in just a few hours. For each period, multiply its representative concentration by its volume. Divide the sum of these products by the total volume." },
    ],
    questions: [
      {
        topic: "Composite concentration",
        prompt: "During a Virginia rainstorm, 300,000 gallons pass at 12 mg/L suspended solids and another 100,000 gallons at 32 mg/L. What concentration represents the combined volume?",
        choices: ["17 mg/L", "22 mg/L", "27 mg/L", "44 mg/L"],
        correct: 0,
        explanation: "The first period carries three quarters of the water. The volume-weighted result is (3 × 12 + 1 × 32) ÷ 4 = 17 mg/L. The simple average of 22 mg/L would give equal weight to unequal volumes.",
      },
      {
        topic: "Sampler setup",
        prompt: "A sampler should take one equal aliquot every 10,000 gallons. After one draw, the totalizer advances 240,000 gallons and the log records only 16 more draws. What should the operator investigate?",
        choices: ["Whether to treat 16 draws as the planned count", "Whether the sampler used too large a bottle", "Why eight expected draws are missing", "Why the sampler took eight extra draws"],
        correct: 2,
        explanation: "The flow calls for 240,000 ÷ 10,000 = 24 new draws. Compare the trigger and pump logs to locate the eight missing draws. Follow the sampling plan for documenting and evaluating the gap.",
      },
      {
        topic: "Experience credit",
        prompt: "A Virginia Class 3 applicant logs 2,200 hours of qualifying work over 12 months at a Class 4 facility. What is the most experience that period can earn under the full-time rule?",
        choices: ["Nine months", "Twelve months", "Fifteen months", "Eighteen months"],
        correct: 1,
        explanation: "Virginia recognizes at least 1,760 hours or 220 workdays in a 12-month period as a full year. Extra hours in that period cannot raise the credit above one year.",
      },
    ],
  },
  "wpi-class3-wastewater": {
    scope: "Virginia Wastewater Works Class 2 pairs with WPI treatment Class III. A Class 2 license covers Class II, III and IV treatment works. This plan uses the 2025 guide for practice.",
    advice: "On the high school diploma route, plan for two years of qualifying experience at a Class 3 or higher wastewater facility before substitutions. Check other education routes with the Board. " + edition,
    sources,
    notes: [
      { title: "Review a nutrient load report", body: "A lower concentration can accompany a larger daily discharge. Pair each day’s total nitrogen concentration in mg/L with that day’s flow in MGD and multiply by 8.34 to estimate pounds per day." },
      { title: "Trace a reporting discrepancy", body: "Compare the sample date and outfall ID with the flow record, then check units, meter totals and the laboratory report. Keep the original entries and document any correction through the permit reporting procedure." },
    ],
    questions: [
      {
        topic: "Daily nitrogen load",
        prompt: "A Virginia outfall discharged 2.0 MGD at 6 mg/L total nitrogen yesterday and 3.0 MGD at 5 mg/L today. How did the daily load change, to the nearest pound?",
        choices: ["It fell by 25 lb.", "It fell by 8 lb.", "It rose by 8 lb.", "It rose by 25 lb."],
        correct: 3,
        explanation: "The change is (3 × 5 − 2 × 6) × 8.34 = 25.02 lb/day. The higher volume more than offset the drop in concentration.",
      },
      {
        topic: "License scope",
        prompt: "A relief operator holds a full Virginia Class 2 wastewater works license. Which assignment falls outside the operating scope of that license?",
        choices: ["Class I treatment works", "Class II treatment works", "Class III treatment works", "Class IV treatment works"],
        correct: 0,
        explanation: "Virginia’s Class 2 license covers Class II through IV. Class I treatment works require a Virginia Class 1 license. The Roman numeral on a WPI study guide does not grant operating authority.",
      },
      {
        topic: "Outfall records",
        prompt: "A utility has two permitted outfalls. A report uses outfall A’s laboratory result but both outfalls’ combined flow for A’s daily nitrogen load. What would correct the mismatch?",
        choices: ["Average the two outfalls’ concentrations.", "Use A’s design flow for the month.", "Use A’s verified discharge volume for that same day.", "Divide the combined flow equally between the two outfalls."],
        correct: 2,
        explanation: "The sample and flow must describe the same discharge point and period. Recalculate with the verified flow for A, retain the original record and follow the correction procedure.",
      },
    ],
  },
  "wpi-class4-wastewater": {
    scope: "Virginia Class 1 is the highest wastewater works license and covers all four treatment works classifications. Study with WPI treatment Class IV. The 2025 guide provides this plan’s practice targets.",
    advice: "The standard Class 1 application requires a current Class 2 wastewater works license. With a high school diploma or equivalent, the experience requirement before substitutions is three years at Class 2 or higher. " + edition,
    sources,
    notes: [
      { title: "Plan shutdowns against the storm forecast", body: "Compare the forecast peak with the capacity available during the outage. For every interval when inflow exceeds that capacity, multiply the difference by time in days. Check storage below the operating ceiling and preserve the emergency reserve." },
      { title: "Test an outage assumption", body: "Two trains can share a critical feed pump, power source or valve. Trace the proposed isolation on the current drawings, verify equipment availability with the crew and confirm the contingency plan before signing off." },
    ],
    questions: [
      {
        topic: "Maintenance storage",
        prompt: "With one train offline, a Virginia plant can treat 6 MGD. A storm will send 9 MGD for four hours. Storage totals 650,000 gallons, including a 200,000-gallon emergency reserve. How does the required storage compare with the space available for planned use?",
        choices: ["150,000 gallons spare", "50,000 gallons short", "50,000 gallons spare", "200,000 gallons short"],
        correct: 1,
        explanation: "Excess volume is (9 − 6) × 4 ÷ 24 = 0.50 million gallons. Planned use allows 0.65 − 0.20 = 0.45 million gallons. The plan falls short by 50,000 gallons, so reassess the outage before starting.",
      },
      {
        topic: "Shared equipment",
        prompt: "An outage plan assumes the second treatment train can run independently. The isolation drawing shows one shared electrical feeder. Which evidence matters most before approving the outage?",
        choices: ["The second train’s average annual flow", "The first train’s last inspection date", "The two trains’ combined design capacity", "Verified power availability to the second train during isolation"],
        correct: 3,
        explanation: "Shared power can remove both trains from service at once. Have qualified staff verify the isolation boundaries and the alternate supply under the approved procedure before counting the second train as available.",
      },
      {
        topic: "Board application",
        prompt: "An operator with a qualifying engineering degree wants to apply for Virginia Class 1 wastewater works under the standard examination table. What current license is required even on the degree route?",
        choices: ["Virginia Class 2 wastewater works", "Virginia Class 3 wastewater works", "Virginia Class 2 waterworks", "Virginia Class 4 wastewater works"],
        correct: 0,
        explanation: "Every Class 1 row in Virginia’s examination table calls for a current Class 2 license in the same category. Education can change the experience requirement while this license prerequisite remains.",
      },
    ],
  },
};
