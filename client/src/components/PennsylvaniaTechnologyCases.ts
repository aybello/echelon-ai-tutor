import type { PennsylvaniaTechnology } from "@shared/pennsylvaniaTechnology";

// Official pages and workbook links checked 2026-12-24. Summaries, examples,
// calculations and diagrams are original Echelon material.
const dep = "https://www.pa.gov/agencies/dep/programs-and-services/water/bureau-of-safe-drinking-water/operator-certification/";
const training = "https://files.dep.state.pa.us/Water/BSDW/OperatorCertification/";
const code = "https://www.pacodeandbulletin.gov/display/pacode?file=/secure/pacode/data/025/chapter302/";
export const pennsylvaniaReferences = [
  ["DEP class and technology definitions", dep + "initial-certification/definitions-of-classes-and-subclasses"],
  ["Wastewater exam study recommendations (PDF)", training + "Training%20Advice%20for%20WW%20Part%202_2024.pdf"],
  ["DEP training module index", dep + "operator-certification-training/department-training-modules"],
  ["Exam requirements · 25 Pa. Code § 302.702", code + "s302.702.html&d=reduce"],
  ["System classification · 25 Pa. Code § 302.902", code + "s302.902.html&d=reduce"],
] as const;
export const pennsylvaniaWorkbooks = {
  6: ["Solids handling", "ww06_solids_handling_wb.pdf"],
  8: ["Advanced treatment", "ww08_advanced_wastewater_wb.pdf"],
  12: ["Laboratory practice", "ww12_laboratory_overview_wb_final.pdf"],
  15: ["Activated sludge fundamentals", "ww15_act_sludge_1_wb.pdf"],
  16: ["Process control and settling", "ww16_sludge_2_wb.pdf"],
  17: ["Process variants and batch reactors", "ww17_sludge_3_wb.pdf"],
  18: ["Nutrient removal", "ww18_sludge_4_wb.pdf"],
  19: ["Ponds and lagoons", "ww19_ponds_wb.pdf"],
  20: ["Trickling filters", "WW-20%20Trickling%20Filter_WB_Final.pdf"],
  21: ["Rotating biological contactors", "WW-21%20RBC_WB_Final.pdf"],
  30: ["Safety", "DW_WW-30%20Safety_wb_final.pdf"],
} as const;
type Workbook = keyof typeof pennsylvaniaWorkbooks;
export const workbookHref = (n: Workbook) => training + "TrainingModules/" + pennsylvaniaWorkbooks[n][1];

type Case = {
  title: string;
  lesson: string;
  question: string;
  reasoning: string;
  modules: Workbook[];
};
type Calculation = {
  title: string;
  fields: [string, string];
  initial: [number, number];
  formula: string;
  result: (a: number, b: number) => number;
  units: string;
  meaning: string;
};
type Track = {
  lead: string;
  caption: string;
  cases: Case[];
  calculation: Calculation;
  safety: string;
};

export const pennsylvaniaCases: Record<PennsylvaniaTechnology, Track> = {
  "activated-sludge": {
    lead: "Start here for a conventional aeration basin, oxidation ditch, extended aeration plant or sequencing batch reactor. Follow the suspended solids through treatment.",
    caption: "In a conventional plant, settled solids split into a return stream and a waste stream. A batch reactor can settle and decant in the same basin.",
    cases: [
      {
        title: "Track the solids inventory",
        lesson: "An aeration basin keeps floc in suspension. A secondary clarifier separates solids from the treated water. Return activated sludge (RAS) moves biomass back to aeration. Waste activated sludge (WAS) sends solids out of the biological process for further handling.",
        question: "A system holds 12,000 lb of suspended solids. Each day 900 lb leave in WAS and 100 lb in the effluent. How long do the solids stay on average?",
        reasoning: "Solids retention time is 12,000 ÷ (900 + 100) = 12 days. Use one solids basis throughout. RAS circulates within this boundary, so its mass does not count as a daily loss. If WAS falls and other terms stay fixed, calculated solids age rises.",
        modules: [6, 15, 16],
      },
      {
        title: "Read the settling test",
        lesson: "Pair a 30-minute settling test with mixed liquor suspended solids (MLSS) from the same representative sample. The sludge volume index (SVI) shows the settled volume occupied by one gram of solids. Record the blanket appearance and clarity above it too.",
        question: "Two samples settle to 300 mL/L. One contains 2,000 mg/L MLSS and one contains 3,000 mg/L. Do they settle equally well per gram?",
        reasoning: "No. Divide 300 mL/L by 2 and 3 g/L respectively. The first occupies 150 mL/g and the second 100 mL/g. Compare the trend with clarifier loading, blanket depth and microscopy before attributing poor compaction to filaments.",
        modules: [12, 16],
      },
      {
        title: "Separate ammonia removal from nitrate removal",
        lesson: "Nitrification converts ammonia to oxidized nitrogen under aerobic conditions and consumes alkalinity. Denitrification reduces nitrate toward nitrogen gas in an anoxic zone with a suitable electron donor. The two steps depend on different conditions.",
        question: "Ammonia rises after several cold days. A single daytime oxygen reading looks normal. Which evidence would help explain the change?",
        reasoning: "Verify the sample and compare temperature, solids age, pH, alkalinity and oxygen profiles during peak load. Cold conditions slow nitrifiers. A spot reading can miss an earlier oxygen shortfall. A nitrate increase with low ammonia would point toward a different question about denitrification.",
        modules: [8, 12, 18],
      },
      {
        title: "Read a batch cycle",
        lesson: "A typical sequencing batch reactor fills, reacts, settles, decants and idles. Settling requires a quiet interval. Decanting withdraws clarified liquid above the settled blanket. Some designs combine or modify phases.",
        question: "The log shows a 240-minute cycle. Fill takes 50 minutes, react 100, decant 30 and idle 10. What time remains for settling, and what should you compare if decant solids rise?",
        reasoning: "240 − 50 − 100 − 30 − 10 = 50 minutes. Check recorded phase times against actual mixer and decanter events. Relate blanket height to withdrawal level and verify settling behavior before concluding that cycle length caused carryover.",
        modules: [17],
      },
    ],
    calculation: {
      title: "Sludge volume index",
      fields: ["Settled volume at 30 min (mL/L)", "MLSS (mg/L)"],
      initial: [360, 3000],
      formula: "Settled volume × 1,000 ÷ MLSS",
      result: (volume, mlss) => volume * 1000 / mlss,
      units: "mL/g",
      meaning: "The factor 1,000 converts the solids concentration from milligrams to grams per liter. Keep MLSS fixed and increase the settled volume. Each gram now occupies more space.",
    },
    safety: "Treat open basin edges as fall hazards. Take samples from designated locations and follow site procedures for guarding, flotation and rescue. Never reach past a guard to clear a mixer.",
  },
  "fixed-film": {
    lead: "Start here for a trickling filter or rotating biological contactor (RBC). Biomass grows on media. The key distinction is how the process brings wastewater and oxygen to that film.",
    caption: "A distributor wets stationary filter media. In an RBC, the media rotates between air and wastewater. Both processes shed solids that require separation.",
    cases: [
      {
        title: "Follow flow through the trickling filter",
        lesson: "A distributor spreads wastewater over media. As water passes the biofilm, microorganisms use biodegradable material. Underdrains collect treated flow and allow ventilation. The downstream clarifier captures loosened growth.",
        question: "A distributor arm moves, yet one sector stays dry while the rest of the filter is wet. Why check spray coverage before interpreting the whole filter as overloaded?",
        reasoning: "Rotation alone does not establish uniform wetting. A restricted nozzle or uneven pattern can leave usable media dry and concentrate loading elsewhere. Compare the distribution pattern with flow records and inspect only from an approved safe point.",
        modules: [20],
      },
      {
        title: "Separate hydraulic load from organic load",
        lesson: "For a trickling filter, hydraulic application includes flow returned to the distributor. Divide total applied gallons per day by the plan area. Organic loading uses mass of pollutants and often a media volume basis. Always read the units first.",
        question: "Influent is 0.40 MGD and recycle is 0.20 MGD. The same filter now receives 0.40 MGD of recycle. What changed?",
        reasoning: "Applied flow rose from 0.60 to 0.80 MGD, a one-third increase. Recycle divided by influent rose from 0.5 to 1.0. The fresh influent mass did not change if its concentration stayed the same. The recycled organic mass cannot be estimated without its concentration.",
        modules: [20],
      },
      {
        title: "Distinguish sloughing from ponding",
        lesson: "Sloughing releases biofilm into the filter effluent. Ponding means water collects above areas where it cannot drain freely. Growth, debris and distribution problems can restrict void spaces and airflow.",
        question: "After a season change, filter discharge carries brown solids. The surface drains evenly. Where should the next checks focus?",
        reasoning: "Check whether solids are reaching and being captured by the secondary clarifier, then compare the effluent trend with past sloughing events. Discharge solids alone do not demonstrate surface ponding. Standing water and reduced ventilation would support that concern.",
        modules: [20],
      },
      {
        title: "Compare RBC stages",
        lesson: "An RBC alternately exposes biofilm to wastewater and air. The first stage often receives the greatest biodegradable load. Later stages can support nitrification if the organic load and operating conditions permit it.",
        question: "A stage receives 36 lb of BOD per day on 12,000 ft² of media. What is the load per 1,000 ft², and what would uneven growth suggest?",
        reasoning: "36 ÷ (12,000 ÷ 1,000) = 3 lb BOD per 1,000 ft² per day. Use the disc surface area assigned to that stage. Uneven growth can impose unbalanced loads on the shaft. Check rotation and drive records from outside the guarded area and report unusual movement.",
        modules: [21],
      },
    ],
    calculation: {
      title: "Trickling filter hydraulic loading",
      fields: ["Applied flow including recycle (MGD)", "Filter plan area (ft²)"],
      initial: [0.60, 5000],
      formula: "Total flow in MGD × 1,000,000 ÷ plan area",
      result: (flow, area) => flow * 1_000_000 / area,
      units: "gal/ft²/day",
      meaning: "Each million gallons per day (MGD) contributes 1,000,000 gallons. Increasing recycle increases the water applied to a fixed area. Keep the RBC disc area separate from the filter footprint.",
    },
    safety: "A stopped distributor or RBC may still have stored energy. Keep clear of rotating equipment and follow the facility’s energy isolation and verification procedure before authorized maintenance.",
  },
  ponds: {
    lead: "Start here for facultative or aerated treatment ponds and lagoons. DEP also lists anaerobic processes and wetlands in this subclass. Identify your actual process before interpreting an oxygen reading.",
    caption: "A facultative pond has an oxygenated upper zone and an anaerobic bottom layer. The boundary shifts with light, mixing and organic load.",
    cases: [
      {
        title: "Identify the oxygen source",
        lesson: "In a facultative pond, surface exchange and algal photosynthesis help supply oxygen near the surface. Deeper settled solids can decompose without oxygen. An aerated lagoon relies on mechanical oxygen transfer, with mixing intensity dependent on its design.",
        question: "One pond has low oxygen near the bottom and measurable oxygen near the surface. Has the entire system failed?",
        reasoning: "A depth gradient can be expected in a facultative pond. Compare readings at consistent depths, locations and times with the operating history. A low reading throughout the water column of a normally aerobic cell warrants a different investigation.",
        modules: [19],
      },
      {
        title: "Compare dawn with afternoon",
        lesson: "Photosynthesis adds oxygen in daylight and removes carbon dioxide. Respiration continues at night. In a productive pond, dissolved oxygen and pH may both be higher late in the day than just before sunrise.",
        question: "An afternoon reading is 8 mg/L but odors are reported before sunrise. What evidence would the afternoon check miss?",
        reasoning: "A daytime value can miss the overnight minimum. Compare calibrated early-morning and afternoon readings at matched locations and depths, including weather and loading history. Cloud cover can reduce the day’s oxygen production.",
        modules: [19],
      },
      {
        title: "Test the detention-time assumption",
        lesson: "Nominal detention time equals working volume divided by flow. For cells in series, add their operating volumes and use the through-flow once. In parallel, use each cell’s own flow. Sludge accumulation and short-circuiting can reduce effective treatment time.",
        question: "Two parallel cells each hold 3 million gallons. One receives 0.20 MGD and the other 0.10 MGD. What does the combined average hide?",
        reasoning: "The two nominal times are 15 and 30 days. A total-volume calculation gives 6 ÷ 0.30 = 20 days and obscures the unequal split. Compare inlet conditions and flow distribution before using that average to explain performance.",
        modules: [19],
      },
      {
        title: "Investigate elevated effluent solids",
        lesson: "Algae can contribute to suspended solids even when a pond removes much of the incoming organic load. Wind, seasonal turnover and localized short-circuiting can also change the sample at an outlet.",
        question: "Green effluent appears after several sunny days. What observations help distinguish algal solids from a hydraulic problem?",
        reasoning: "Compare suspended-solids trends with sample appearance, microscopy where available, weather, flows and the daily oxygen pattern. Check for a direct flow path from inlet to outlet. Color alone cannot establish the cause or change permit reporting obligations.",
        modules: [19],
      },
    ],
    calculation: {
      title: "Nominal detention time",
      fields: ["Working volume (million gal)", "Through-flow (MGD)"],
      initial: [6, 0.24],
      formula: "Working volume in million gallons ÷ flow in MGD",
      result: (volume, flow) => volume / flow,
      units: "days",
      meaning: "Doubling the daily through-flow halves the nominal time. Actual travel time can be shorter if flow bypasses part of the cell. Use working water volume after accounting for accumulated sludge.",
    },
    safety: "A steep bank or slippery liner can prevent a person from climbing out. Use authorized sampling points and the facility’s fall protection, flotation and rescue procedures.",
  },
};
