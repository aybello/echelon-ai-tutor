import type { CeuCurriculum } from "../../../shared/ceuLearning";
import { reviseFigures } from "./figures";

// Module IDs are unique across the catalogue. Match the original text exactly
// once so an upstream edition change cannot silently undo a correction.
type Edits = [string | RegExp, string][];
const lessons: Record<string, Edits> = {
  "friction-pumps": [
    [
      /The rule is plain: \*\*NPSHa.*?cavitates \(Module 4\)\./,
      "At the actual flow and speed, **NPSHa must exceed NPSHr by the positive margin specified for this pump and service**. Check the manufacturer's curve and the application requirements. Equality leaves no margin and cavitation may already be occurring (Module 4).",
    ],
  ],
  "measurement-fundamentals": [
    [
      /^\*\*Verification\*\* checks.*$/m,
      "**Calibration** establishes the relationship between indications and reference values, including their uncertainties. **Verification** checks whether a specified requirement, such as an error tolerance, is met. **Adjustment** changes the instrument, for example by setting zero or span. Record the as-found readings. Only authorized staff should adjust the instrument under the approved procedure, then recalibrate, verify and document the as-left condition.",
    ],
  ],
  limits: [
    [
      "91.3 min x 0.35 = 31.9 min",
      "(1,150 m³ ÷ 12.6 m³/min) × 0.35 ≈ 31.94 min",
    ],
    [
      /This is the earliest practical arrival basis.*?for contact time\./,
      "T10 estimates the 10th percentile of hydraulic residence time. Some water can arrive sooner. In a step tracer test, this corresponds to a normalized outlet response of 10% under the tested conditions.",
    ],
    [
      "0.7854 x (0.00635 m)2 = 3.167 x 10-5 m2",
      "0.7854 × (0.00635 m)² ≈ 3.167 × 10⁻⁵ m²",
    ],
    [
      "3.167 x 10-5 m2 x 24 m = 7.601 x 10-4 m3",
      "3.167 × 10⁻⁵ m² × 24 m ≈ 7.601 × 10⁻⁴ m³",
    ],
    ["7.601 x 10-4 m3 x 1,000 L/m3", "7.601 × 10⁻⁴ m³ × 1,000 L/m³"],
    [
      "Step 6. Instrument lag.",
      "Step 6. Analyzer response. The manual gives the time to reach 90% of a step change. The reading starts changing earlier. Treat this as a response allowance for screening only.",
    ],
    [
      /Step 7\. Earliest time[\s\S]*?To challenge the analyzer/,
      `Step 7. Illustrative screening estimate using T10 and the assumed delays.
08:14 + (31.94 + 1.90 + 1.50) min ≈ 08:49

Step 8. Illustrative estimate using theoretical detention time instead.
08:14 + (91.27 + 1.90 + 1.50) min ≈ 09:49

**Answer.** These two calculations use different descriptions of the same tank. Neither estimate locates a particular parcel. They give no first-arrival time or upper bound. The theoretical time is simply volume divided by flow. Short-circuiting, mixing and changing levels all affect the actual response. To align the inlet and outlet trends, use a measured residence-time distribution at comparable flow and level, synchronized clocks, sample-line delay and the analyzer's actual response. To challenge the analyzer`,
    ],
  ],
  "ct-inputs": [
    ["The two values below", "The three values below"],
    ["| 7.0 | 73 |", "| 7.0 | 73 |\n| 7.5 | 88 |"],
    [
      /Rule B, linear interpolation[\s\S]*?92\.2 mg·min\/L = 0\.87/,
      `Rule B, linear interpolation between the two adjacent entries only where the governing method permits it.
Fraction = (7.6 − 7.5) ÷ (8.0 − 7.5) = 0.20
Required = 88 + (105 − 88) × 0.20 = 91.4 mg·min/L
Ratio = 80.0 mg·min/L ÷ 91.4 mg·min/L ≈ 0.88`,
    ],
    [
      "92.2 mg·min/L ÷ 100 min = 0.922 mg/L",
      "91.4 mg·min/L ÷ 100 min = 0.914 mg/L",
    ],
    [
      "Carrying 0.87 forward as 0.9 and then as 1.0",
      "Reporting a ratio of 0.96 as 1.0",
    ],
  ],
  "feed-calibration": [
    [
      "12 percent available chlorine by volume",
      "12% w/v available chlorine (12 g per 100 mL)",
    ],
    ["= 15.04 kg/h of product", "= 15.0423 kg/h of product"],
    [
      "15.04 kg/h x 0.485 = 7.296 kg/h",
      "15.0423 kg/h × 0.485 = 7.2955155 kg/h",
    ],
    [
      "7.296 kg/h / 210 m3/h = 0.03474 kg/m3",
      "7.2955155 kg/h ÷ 210 m³/h = 0.03474055 kg/m³",
    ],
    ["0.03474 kg/m3 x 1000 = 34.7", "0.03474055 kg/m³ × 1000 ≈ 34.7"],
    [
      "38.4 mg/L minus 34.7 mg/L = 3.7 mg/L as dry alum, a 9.5 percent shortfall.",
      "Using unrounded values, the shortfall is about 3.7 mg/L as dry alum (9.5%).",
    ],
  ],
  "response-plan": [
    [
      "Priority order: capacity, evidence, communication",
      "Parallel response under pressure",
    ],
    [
      "These three run in parallel, but they are not equal when you are short of people.",
      "Protect workers and the public. Make required notifications as soon as a trigger is met, using what is known. Assign safe capacity work, reporting and evidence capture in parallel. Escalate staffing gaps immediately.",
    ],
    [
      /Capacity actions come first.*?change the outcome\./,
      "Capacity actions change the net fill rate.",
    ],
    [" Everything else records or reports what happened.", ""],
    [
      "Evidence tasks come second, but they cannot be deferred to the end of the shift because most of the evidence is perishable.",
      "Capture evidence as events unfold because it can disappear quickly.",
    ],
    [
      "Communication comes third in effort but not in importance, and it is governed, not discretionary.",
      "Do not wait for repairs, complete logs or a final volume estimate to notify. Record who was contacted and when, and follow up as required.",
    ],
  ],
  "activated-sludge-basics": [
    [
      /Its suspended solids, called .*?how much biomass the tank holds\./,
      "Mixed liquor suspended solids (MLSS) is the total concentration of suspended material in this mixture, including microbes and inert particles. Multiply concentration by the volume of mixed liquor, with consistent units, to estimate solids inventory in the tank.",
    ],
    [
      "The return rate and the waste rate are adjusted together, because changing one moves the other.",
      "For a boundary around aeration and secondary clarification, RAS redistributes solids inside the boundary. Wasting and solids carried out in the effluent remove mass from the system. Check the blanket, flows and concentrations together.",
    ],
  ],
};

const feedEvidence: Edits = [
  ["= 11.02 L/h measured", "= 11.016 L/h measured"],
  [
    "(11.02 L/h minus 15.0 L/h) / 15.0 L/h x 100 = -26.5 percent",
    "(11.016 − 15.0) ÷ 15.0 × 100 = −26.56%, or −26.6%",
  ],
  [
    "11.02 L/h x 1.335 kg/L = 14.71 kg/h",
    "11.016 L/h × 1.335 kg/L = 14.70636 kg/h",
  ],
  [
    "14.71 kg/h x 0.492 = 7.238 kg/h",
    "14.70636 kg/h × 0.492 = 7.23552912 kg/h",
  ],
  [
    "7.238 kg/h / 185 m3/h = 0.03913 kg/m3 = 39.1",
    "7.23552912 kg/h ÷ 185 m³/h ≈ 0.039111 kg/m³ ≈ 39.1",
  ],
  ["= 9.854 kg/h", "= 9.8523 kg/h"],
  [
    "9.854 kg/h / 185 m3/h = 0.05327 kg/m3 = 53.3",
    "9.8523 kg/h ÷ 185 m³/h ≈ 0.053256 kg/m³ ≈ 53.3",
  ],
];

function edit(text: string, changes: Edits) {
  for (const [from, to] of changes) {
    if (text.split(from).length !== 2)
      throw new Error("Check CEU revision against source: " + from);
    text = text.replace(from, to);
  }
  return text;
}

export function reviseLessons(course: CeuCurriculum) {
  for (const m of course.modules) {
    if (lessons[m.id]) m.lesson = edit(m.lesson, lessons[m.id]);
    if (m.id === "feed-calibration")
      m.evidence = edit(m.evidence, feedEvidence);
    m.lesson = reviseFigures(m.id, m.lesson);
  }
}
