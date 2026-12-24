import type { CoursePaths } from "./types";

export default {
  "ut-water-distribution-d1": [{
    id: "d1",
    label: "D1 · Investigate a low-pressure call",
    scope: "Utah drinking water distribution, Grade I. Follow a hillside pressure complaint through six DDW study areas. Confirm your system classification and assignment before choosing a grade.",
    source: {
      title: "Utah Division of Drinking Water · Study Help and D1 topic table",
      url: "https://deq.utah.gov/ddw/study-help",
    },
    steps: [
      {
        module: "Rules",
        task: "Check the discipline and the level on the exam notice.",
        example: "A trainee has approval for D1. A coworker offers a T1 study guide because both say Grade I. Which outline applies to this distribution shift?",
        solution: "Use the D1 distribution outline. T1 covers treatment. DDW lists operations and maintenance, rules, safety and security, math, chemical feed and pumps for D1. Check experience requirements separately from passing the exam.",
      },
      {
        module: "Operation and maintenance",
        task: "Use the complaint pattern to select the first field checks.",
        example: "Three houses above a repaired block have poor flow at every fixture. Below the repair, customers report normal service. What do you verify before blaming individual service meters?",
        solution: "Map the shared feed to the high area, check the recorded valve lineup and compare verified pressure readings on both sides of the repair. Follow the pressure-loss response plan immediately if system integrity may be at risk.",
      },
      {
        module: "Math",
        task: "Calculate how much of the pressure difference elevation explains.",
        example: "Under steady flow two gauges of equal velocity head read 66 and 38 psi. The second is 46.2 ft higher, with no pump between them. At 2.31 ft per psi, what drop remains after correcting for elevation?",
        solution: "The gauges differ by 28 psi. The rise explains 46.2 ÷ 2.31 = 20 psi. That leaves 8 psi of loss. Compare with the expected loss at the same flow before diagnosing a restriction.",
      },
      {
        module: "Pumps",
        task: "Check how much pressure the booster itself adds.",
        example: "At matched flow, inlet and outlet readings change from 24 and 64 psi to 16 and 56 psi. Gauge elevations and pipe sizes have not changed. Has the pressure rise across the pump decreased?",
        solution: "Both pairs give a 40 psi rise. The entire 8 psi drop at discharge also appears at suction. Investigate upstream supply and safe inlet conditions before changing pump settings.",
      },
      {
        module: "Chemical feed",
        task: "Separate dose from residual during the investigation.",
        example: "A controlled check uses a 1.7 mg/L chlorine dose in water with no starting residual. Total residual after the specified contact period is 0.6 mg/L. What is the demand over that period?",
        solution: "Demand is 1.7 − 0.6 = 1.1 mg/L. Record the location, elapsed time and method. This calculation alone cannot establish that a repaired main is ready for service.",
      },
      {
        module: "Safety and security",
        task: "Reassess conditions after the crew leaves the work area.",
        example: "Heavy rain falls before a crew returns to a shielded excavation. The ladder is still in place but water is accumulating. Can the morning inspection support reentry?",
        solution: "Keep the crew out. A competent person must reinspect after the rain and evaluate soil, protective systems, water accumulation and safe access. Correct hazards before authorizing a return.",
      },
    ],
  }],
} satisfies CoursePaths;
