// ECHELON AI TUTOR — US operator formula sheets (US customary units)
// Data-driven formula reference shared by every US state practice bank, keyed by
// stream. Content is standard public-domain operator math (ABC/WPI-style formula
// manual); original wording and worked examples. Not an official exam document.

export interface UsFormula {
  name: string;
  formula: string;
  units?: string;
  variables?: { sym: string; desc: string }[];
  example?: { problem: string; solution: string; answer: string };
  tip?: string;
}
export interface UsFormulaCategory {
  id: string;
  label: string;
  icon: string;
  color: string;
  bg: string;
  formulas: UsFormula[];
}

// Shared building-block categories --------------------------------------------
const CORE_CONVERSIONS: UsFormulaCategory = {
  id: "conversions", label: "Conversions & Core Relationships", icon: "🔁", color: "#1D4ED8", bg: "#EFF6FF",
  formulas: [
    { name: "Pounds Formula", formula: "lb/day = MGD × mg/L × 8.34", units: "lb/day",
      variables: [ { sym: "MGD", desc: "Flow (million gallons/day)" }, { sym: "mg/L", desc: "Concentration" }, { sym: "8.34", desc: "lb per gallon of water" } ],
      example: { problem: "A plant treats 2.5 MGD and doses 9 mg/L of chlorine. How many lb/day?", solution: "lb/day = 2.5 × 9 × 8.34", answer: "187.65 lb/day" },
      tip: "Use flow × concentration × 8.34 for loading in lb/day. For chemical product feed, also account for the active ingredient fraction." },
    { name: "Flow / Volume / Velocity", formula: "Q = A × V", units: "cfs with A in sq ft and V in ft/s",
      variables: [ { sym: "Q", desc: "Flow rate" }, { sym: "A", desc: "Cross-sectional area (sq ft)" }, { sym: "V", desc: "Velocity (ft/s)" } ],
      example: { problem: "A 1.0 ft² channel flows at 2 ft/s. Flow in cfs?", solution: "Q = 1.0 × 2", answer: "2 cfs (≈ 898 gpm)" },
      tip: "1 cfs = 448.8 gpm = 0.646 MGD. Keep area in sq ft and velocity in ft/s." },
    { name: "Volume Conversions", formula: "1 cu ft = 7.48 gal;  1 MG = 1,000,000 gal",
      example: { problem: "A tank holds 20,000 cu ft. Gallons?", solution: "20,000 × 7.48", answer: "149,600 gal" },
      tip: "Circular tank volume = 0.785 × D² × depth (cu ft), then × 7.48 for gallons." },
    { name: "Detention Time", formula: "DT = Volume ÷ Flow", units: "hours",
      variables: [ { sym: "Volume", desc: "Tank volume (gal)" }, { sym: "Flow", desc: "Flow (gal/hr)" } ],
      example: { problem: "A 50,000 gal basin at 100,000 gal/hr. DT?", solution: "DT = 50,000 ÷ 100,000", answer: "0.5 hr (30 min)" },
      tip: "Match units: gallons ÷ gallons-per-hour → hours. Convert MGD to gal/hr by × 1,000,000 ÷ 24." },
  ],
};
const AREA_GEOMETRY: UsFormula[] = [
  { name: "Area of a Circle", formula: "A = 0.785 × D²", units: "sq ft",
    variables: [ { sym: "D", desc: "Diameter (ft)" } ],
    example: { problem: "Tank diameter 60 ft. Surface area?", solution: "A = 0.785 × 60²", answer: "2,826 sq ft" } },
];

// Water treatment -------------------------------------------------------------
const WATER_TREATMENT: UsFormulaCategory[] = [
  CORE_CONVERSIONS,
  { id: "disinfection", label: "Disinfection & CT", icon: "🧪", color: "#0369A1", bg: "#F0F9FF",
    formulas: [
      { name: "Chlorine Dose / Demand / Residual", formula: "Dose = Demand + Residual", units: "mg/L",
        variables: [ { sym: "Dose", desc: "Chlorine applied" }, { sym: "Demand", desc: "Chlorine consumed" }, { sym: "Residual", desc: "Chlorine remaining" } ],
        example: { problem: "Residual target 0.5 mg/L, demand 2.3 mg/L. Required dose?", solution: "Dose = 2.3 + 0.5", answer: "2.8 mg/L" } },
      { name: "CT (disinfection)", formula: "CT = Residual × Contact Time", units: "mg·min/L",
        variables: [ { sym: "Residual", desc: "Disinfectant residual (mg/L)" }, { sym: "Contact Time", desc: "T10 contact time (min)" } ],
        example: { problem: "Residual 1.0 mg/L, effective T10 contact time 45 min. CT?", solution: "CT = 1.0 × 45", answer: "45 mg·min/L" },
        tip: "Compare the achieved CT to the CT required for the target log-inactivation at the measured pH and temperature." },
      { name: "Chlorine Feed Rate", formula: "lb/day = MGD × dose(mg/L) × 8.34",
        example: { problem: "3 MGD at a 2.8 mg/L dose. Feed rate?", solution: "3 × 2.8 × 8.34", answer: "70.1 lb/day" } },
    ] },
  { id: "clarification-filtration", label: "Clarification & Filtration", icon: "🌀", color: "#2563EB", bg: "#EFF6FF",
    formulas: [
      ...AREA_GEOMETRY,
      { name: "Surface Overflow Rate", formula: "SOR = Flow (gpd) ÷ Surface Area (sq ft)", units: "gpd/sq ft",
        example: { problem: "1.0 MGD over a 2,826 sq ft clarifier. SOR?", solution: "1,000,000 ÷ 2,826", answer: "354 gpd/sq ft" } },
      { name: "Filtration Rate", formula: "Rate = Flow (gpm) ÷ Filter Area (sq ft)", units: "gpm/sq ft",
        example: { problem: "700 gpm over a 350 sq ft filter. Rate?", solution: "700 ÷ 350", answer: "2.0 gpm/sq ft" },
        tip: "Backwash rate uses the same form. Use the approved filter loading and backwash rates for the installed filter." },
      { name: "Weir Overflow Rate", formula: "WOR = Flow (gpd) ÷ Weir Length (ft)", units: "gpd/ft",
        example: { problem: "1.0 MGD over 190 ft of weir. WOR?", solution: "1,000,000 ÷ 190", answer: "5,263 gpd/ft" } },
    ] },
];

// Water distribution ----------------------------------------------------------
const WATER_DISTRIBUTION: UsFormulaCategory[] = [
  CORE_CONVERSIONS,
  { id: "pressure-hydraulics", label: "Pressure & Hydraulics", icon: "📈", color: "#0369A1", bg: "#F0F9FF",
    formulas: [
      { name: "Pressure ↔ Head", formula: "psi = Head (ft) ÷ 2.31;  Head (ft) = psi × 2.31", units: "psi / ft",
        example: { problem: "A tank water surface is 115 ft above a service. Static pressure?", solution: "115 ÷ 2.31", answer: "49.8 psi" },
        tip: "1 psi = 2.31 ft of head. Static pressure assumes no flow and the tank vented to atmosphere." },
      { name: "Pipe Volume", formula: "Vol (gal) = 0.785 × D² × L × 7.48", units: "gal",
        variables: [ { sym: "D", desc: "Inside diameter (ft)" }, { sym: "L", desc: "Length (ft)" } ],
        example: { problem: "A 0.667 ft (8-in) main, 1,000 ft long. Volume?", solution: "0.785 × 0.667² × 1,000 × 7.48", answer: "≈ 2,612 gal" },
        tip: "Use pipe volume to size flushing, disinfection, and chlorine slug doses." },
    ] },
  { id: "disinfection-quality", label: "Disinfection & Water Quality", icon: "🧪", color: "#2563EB", bg: "#EFF6FF",
    formulas: [
      { name: "Chlorine Dose (mains disinfection)", formula: "lb = MG × dose(mg/L) × 8.34",
        example: { problem: "Dose a 2,612 gal section (0.002612 MG) to 50 mg/L.", solution: "0.002612 × 50 × 8.34", answer: "≈ 1.09 lb" } },
      { name: "Flushing Velocity", formula: "V (ft/s) = Flow (cfs) ÷ Area (sq ft)", units: "ft/s",
        example: { problem: "0.7 cfs through a 0.35 sq ft (8-in) main. Velocity?", solution: "0.7 ÷ 0.35", answer: "2.0 ft/s" },
        tip: "Use the flushing velocity and pressure limits in the utility procedure. Confirm available flow and safe discharge conditions." },
      { name: "Tank Turnover", formula: "Turnover (days) = Storage Volume ÷ Daily Demand",
        example: { problem: "0.5 MG tank, 0.25 MGD demand. Turnover?", solution: "0.5 ÷ 0.25", answer: "2 days" },
        tip: "Long turnover ages water and loses chlorine residual — a water-quality red flag in storage." },
    ] },
];

// Wastewater treatment --------------------------------------------------------
const WASTEWATER_TREATMENT: UsFormulaCategory[] = [
  CORE_CONVERSIONS,
  { id: "loading", label: "Loadings & Clarifiers", icon: "⚖️", color: "#166534", bg: "#F0FDF4",
    formulas: [
      ...AREA_GEOMETRY,
      { name: "BOD / Solids Loading", formula: "lb/day = MGD × conc(mg/L) × 8.34",
        example: { problem: "2 MGD at 200 mg/L BOD. Loading?", solution: "2 × 200 × 8.34", answer: "3,336 lb/day BOD" } },
      { name: "Organic Loading Rate", formula: "lb BOD/day ÷ [process volume (cu ft) ÷ 1,000]", units: "lb BOD/day/1,000 cu ft",
        tip: "Trickling filters and aeration basins are rated by organic loading; ponds by lb BOD/day/acre." },
      { name: "Hydraulic / Surface Overflow Rate", formula: "gpd/sq ft = Flow (gpd) ÷ Surface Area (sq ft)",
        example: { problem: "0.8 MGD over a 1,250 sq ft clarifier. SOR?", solution: "800,000 ÷ 1,250", answer: "640 gpd/sq ft" } },
    ] },
  { id: "activated-sludge", label: "Activated Sludge Process Control", icon: "🫧", color: "#15803D", bg: "#F0FDF4",
    formulas: [
      { name: "F/M Ratio", formula: "F/M = lb BOD applied/day ÷ lb MLVSS under aeration", units: "per day",
        example: { problem: "3,336 lb/day BOD, 8,000 lb MLVSS. F/M?", solution: "3,336 ÷ 8,000", answer: "0.42 /day" },
        tip: "Compute lb MLVSS = basin MG × MLVSS mg/L × 8.34. Compare F/M to the plant process design and operating target." },
      { name: "Sludge Volume Index (SVI)", formula: "SVI = (Settled Vol mL/L × 1,000) ÷ MLSS (mg/L)", units: "mL/g",
        example: { problem: "Settleability 300 mL/L, MLSS 2,500 mg/L. SVI?", solution: "(300 × 1,000) ÷ 2,500", answer: "120 mL/g" },
        tip: "Compare 30-minute SVI with the plant trend, microscopy and effluent solids. SVI alone does not identify the cause of poor settling." },
      { name: "Mean Cell Residence Time (MCRT)", formula: "MCRT = lb MLSS in system ÷ lb SS leaving/day",
        tip: "Also called Sludge Age / Solids Retention Time; the primary 'knob' for activated-sludge control." },
      { name: "Solids Wasting Rate", formula: "WAS solids (lb/day) = WAS flow (MGD) × WAS TSS (mg/L) × 8.34",
        tip: "RAS returns settled solids to aeration; WAS removes solids from the system. Set rates using the plant solids balance and operating procedure." },
    ] },
  { id: "disinfection-ww", label: "Disinfection", icon: "🧪", color: "#0369A1", bg: "#F0F9FF",
    formulas: [
      { name: "Chlorine / Dechlor Feed", formula: "lb/day = MGD × dose(mg/L) × 8.34",
        example: { problem: "1.5 MGD effluent dosed 6 mg/L. Feed?", solution: "1.5 × 6 × 8.34", answer: "75.1 lb/day" } },
    ] },
];

// Wastewater collection -------------------------------------------------------
const WASTEWATER_COLLECTION: UsFormulaCategory[] = [
  CORE_CONVERSIONS,
  { id: "gravity-flow", label: "Gravity Sewers & Flow", icon: "📉", color: "#92400E", bg: "#FEF3C7",
    formulas: [
      { name: "Slope / Grade", formula: "Slope = Rise ÷ Run (ft/ft or %)", units: "ft/ft or %",
        example: { problem: "A sewer drops 2 ft over 400 ft. Slope?", solution: "2 ÷ 400", answer: "0.005 ft/ft (0.5%)" },
        tip: "Use the applicable sewer design criteria and the actual flow depth when checking self-cleaning conditions." },
      { name: "Velocity", formula: "V (ft/s) = Flow (cfs) ÷ Area (sq ft)", units: "ft/s",
        example: { problem: "1.2 cfs in a pipe flowing 0.6 sq ft. Velocity?", solution: "1.2 ÷ 0.6", answer: "2.0 ft/s" },
        tip: "Compare velocity with the applicable design criteria and pipe material limits. Flow depth affects the wetted area." },
      { name: "Pipe Volume", formula: "Vol (gal) = 0.785 × D² × L × 7.48",
        example: { problem: "A 1.0 ft (12-in) sewer, 300 ft. Volume?", solution: "0.785 × 1.0² × 300 × 7.48", answer: "≈ 1,761 gal" } },
    ] },
  { id: "lift-stations", label: "Lift Stations & Pumps", icon: "⚙️", color: "#B45309", bg: "#FEF3C7",
    formulas: [
      { name: "Wet-Well Pump-Down / Detention", formula: "Time = Wet-well Volume ÷ (Pump rate − Inflow)",
        example: { problem: "A 1,500 gal effective volume, pump 150 gpm, inflow 50 gpm.", solution: "1,500 ÷ (150 − 50)", answer: "15 min to draw down" } },
      { name: "Pump Capacity Check", formula: "gpm = Volume pumped (gal) ÷ Run time (min)",
        example: { problem: "With no inflow, a pump removes 1,000 gal in 8 min. Capacity?", solution: "1,000 ÷ 8", answer: "125 gpm" },
        tip: "With continuing inflow, pump capacity equals drawdown volume divided by time plus inflow. Compare like-for-like conditions before diagnosing a fault." },
      { name: "Infiltration / Inflow", formula: "Excess wet-weather flow = measured flow − comparable dry-weather flow",
        tip: "A wet-weather increase can indicate infiltration or inflow. Use flow monitoring and field investigation to locate and confirm the source." },
    ] },
];

// Combined water supply (treatment + distribution) ----------------------------
const WATER_SUPPLY: UsFormulaCategory[] = [
  CORE_CONVERSIONS,
  WATER_TREATMENT[1], // disinfection & CT
  WATER_DISTRIBUTION[1], // pressure & hydraulics
  WATER_TREATMENT[2], // clarification & filtration
];

export type UsFormulaStream =
  | "water-treatment" | "water-distribution" | "wastewater-treatment"
  | "wastewater-collection" | "water-supply";

const SETS: Record<UsFormulaStream, UsFormulaCategory[]> = {
  "water-treatment": WATER_TREATMENT,
  "water-distribution": WATER_DISTRIBUTION,
  "wastewater-treatment": WASTEWATER_TREATMENT,
  "wastewater-collection": WASTEWATER_COLLECTION,
  "water-supply": WATER_SUPPLY,
};

/**
 * Pick the formula set for a course. `track` is the registry track
 * (water-treatment / water-distribution / wastewater-treatment /
 * wastewater-collection). Combined water-supply banks (IL, KS, MN) carry track
 * "water-treatment" but set stream hints in their id; callers may pass an
 * explicit stream to override.
 */
export function getUsFormulaCategories(stream: string): UsFormulaCategory[] {
  if (stream in SETS) return SETS[stream as UsFormulaStream];
  return WATER_TREATMENT;
}

export const US_FORMULA_STREAMS = Object.keys(SETS) as UsFormulaStream[];
