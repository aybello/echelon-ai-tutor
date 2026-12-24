import type { CoursePaths } from "./types";

const criteria = "https://gowpi.org/services/2025-need-to-know-criteria/";
const distribution = { title: "WPI · Water Distribution, 2025 Need-to-Know Criteria", url: criteria };
const treatment = { title: "WPI · Wastewater Treatment, 2025 Need-to-Know Criteria", url: criteria };

export default {
  "abc-water-distribution": [
    {
      id: "pressure",
      label: "Trace a pressure complaint",
      scope: "Follow a hilltop complaint from the station to the service. Use the local incident plan whenever pressure or public health may be at risk.",
      source: distribution,
      steps: [
        {
          module: "Distribution system components and hydraulics",
          task: "Separate elevation from losses that depend on flow.",
          example: "A zone inlet gauge reads 69 psi. A school is 69.3 ft higher. At the morning peak the gauge there reads 27 psi. The gauge connections have similar velocity heads. How much of the drop remains after elevation?",
          solution: "The elevation accounts for 69.3 ÷ 2.31 = 30 psi. The observed drop is 42 psi, leaving 12 psi to investigate. Check simultaneous readings, gauge accuracy and losses along the supply path.",
        },
        {
          module: "Pumping and pressure",
          task: "Find the change in station performance before requesting a higher set point.",
          example: "At the same flow, suction pressure fell from 31 to 23 psi while discharge fell from 79 to 71 psi. Both gauges are level and the pipes have the same diameter. Did the pump lose differential head?",
          solution: "Both differences are 48 psi, about 111 ft of head. Start with the loss on the supply side. Review the minimum permitted suction pressure and station protections before considering adjustments.",
        },
        {
          module: "Valves and hydrants",
          task: "Localize a restriction without changing valve positions.",
          example: "Three level gauges on a constant-diameter main show 62, 60 and 43 psi under a test flow. The segments are equally long with no intervening demand. Where would you check first?",
          solution: "The drops are 2 and 17 psi. Verify the gauges and check the second segment for a restriction or partially shut valve. Coordinate any operating change with the control room.",
        },
        {
          module: "Mains, pipe and installation",
          task: "Use inside diameter to estimate the water held in an isolated segment.",
          example: "A drawing shows a 6-inch inside diameter for 840 ft of pipe. What volume should the crew expect in the full barrel, excluding branches and fittings?",
          solution: "The diameter is 0.5 ft. Multiplying 0.785 × 0.5² × 840 × 7.48 gives about 1,233 gallons. This is the physical volume. Follow the approved flushing, disinfection and return-to-service procedure.",
        },
      ],
    },
    {
      id: "residual",
      label: "Investigate a low residual",
      scope: "Use storage records, field chemistry and representative samples. Apply your utility’s reporting rules and approved monitoring plan.",
      source: distribution,
      steps: [
        {
          module: "Storage facilities",
          task: "Check how much of the stored water changes each day.",
          example: "A 600,000-gallon operating volume supplies 120,000 gallons a day through the tank. What simple estimate would justify checking for aged water?",
          solution: "Volume divided by through-flow gives five days. Mixing, stratification and cycling can leave some water much older. Compare outlet residuals with inlet results and review the actual level history.",
        },
        {
          module: "Disinfection and water quality in distribution",
          task: "Compare free and total residual at a single location.",
          example: "On one visit free and total chlorine were 0.7 and 0.9 mg/L. On the next they were 0.3 and 0.9 mg/L. How did combined chlorine change?",
          solution: "Subtract free from total. Combined chlorine rose from 0.2 to 0.6 mg/L. Verify the tests and investigate changes in source chemistry. Free chlorine alone cannot establish how much total residual was consumed.",
        },
        {
          module: "Sampling, corrosion and regulations",
          task: "Preserve the distinction between an investigation and required repeat sampling.",
          example: "At 4 pm the laboratory notifies a US system that a routine sample is total-coliform positive. A crew proposes taking one sample at the nearest hydrant tomorrow evening. What needs attention now?",
          solution: "Notify the responsible operator immediately. Under 40 CFR 141.858 the usual federal rule requires at least three repeats on the same day as one another within 24 hours of notification, normally by 4 pm tomorrow. Use the approved siting plan and check for state directions or exceptions. Confirm E. coli testing of the positive culture. If positive, notify the State by the end of the day of notification under § 141.858(b), subject to its limited after-hours exception.",
        },
      ],
    },
    {
      id: "connections",
      label: "Assess a cross-connection",
      scope: "Work through an industrial connection, a safety boundary and the choice of further practice. Protection and reporting requirements depend on the local authority.",
      source: distribution,
      steps: [
        {
          module: "Backflow and cross-connection control",
          task: "Identify which pressure could push industrial water into a drinking water line.",
          example: "A process pump produces 90 psi, the public main holds 61 psi and a temporary connection joins them. Could a backsiphonage-only device address the pressure condition?",
          solution: "The process side can exceed the main by 29 psi. This is backpressure potential. Escalate immediately, follow the approved isolation and contamination response plan and obtain protection appropriate to the hazard and pressure.",
        },
        {
          module: "Safety",
          task: "Keep a potential exposure from becoming an entry emergency.",
          example: "The passing meter reading was taken at the open hatch. A worker wants to descend into a permit-required vault to inspect the connection. What is missing?",
          solution: "Keep personnel out. The reading cannot establish conditions at every work level. The entry team must address isolation, atmospheric testing, hazard controls, authorization, attendant and rescue arrangements under the entry program.",
        },
        {
          module: "WPI/ABC program overview",
          task: "Compare a missed task with the actual study outline.",
          example: "A trainee budgets 109 scored questions for Class I distribution after adding nine calculations to a 100-question table. How should the study schedule change?",
          solution: "Count the nine within the 100 scored questions. Work calculations into the technical areas. Allow time for up to ten additional unidentified pretest questions on the standardized form and check the version used locally.",
        },
      ],
    },
  ],
  "abc-wastewater-treatment": [
    {
      id: "storm",
      label: "Follow a wet-weather peak",
      scope: "Trace a change in loading from the inlet to final effluent. Distinguish measured plant conditions from estimates and permit limits.",
      source: treatment,
      steps: [
        {
          module: "Preliminary and primary treatment",
          task: "Estimate the spare equalization volume required during a short surge.",
          example: "For 45 minutes the inlet receives 2,700 gpm and the authorized release to treatment stays at 1,900 gpm. How much extra liquid must the basin accommodate?",
          solution: "The net increase is 800 gpm for 45 minutes, or 36,000 gallons. Compare with usable space after accounting for current level, freeboard and other inflows. Escalate a capacity shortfall under the wet-weather plan.",
        },
        {
          module: "Activated sludge",
          task: "Check whether diluted influent actually means a smaller food load.",
          example: "Basin feed changes from 1.2 MGD at 180 mg/L BOD to 2.4 MGD at 110 mg/L. Compare daily mass rates using the same sampling basis.",
          solution: "Before, 1.2 × 180 × 8.34 gives about 1,801 lb/day. After, 2.4 × 110 × 8.34 gives about 2,202 lb/day. The rate increased by about 22% despite dilution.",
        },
        {
          module: "Disinfection and dechlorination",
          task: "Recalculate nominal contact time at peak flow.",
          example: "A full contact basin holds 72,000 gallons. Flow rises from 1,800 to 3,000 gpm while the measured outlet residual remains unchanged. What changed?",
          solution: "Nominal detention falls from 40 minutes to 24 minutes, a 40% decrease. Check the actual flow path, effective contact time and disinfection results. A stable residual alone cannot establish performance.",
        },
        {
          module: "Monitoring, process control and NPDES",
          task: "Read two independent permit conditions.",
          example: "An illustrative permit limits the daily maximum to 45 mg/L and the monthly average to 30 mg/L. Valid results show 48 mg/L on one day and a monthly average of 27 mg/L. What belongs in the review?",
          solution: "The daily maximum was exceeded by 3 mg/L even though the average was below its limit. Record both results, notify the responsible person promptly and follow the actual permit’s notification and reporting instructions.",
        },
      ],
    },
    {
      id: "solids",
      label: "Reconcile the solids balance",
      scope: "Connect nutrient removal, dry solids and laboratory records. Use paired samples and check the assumptions behind a reported percentage.",
      source: treatment,
      steps: [
        {
          module: "Nutrient removal",
          task: "Check the nitrogen species before reporting removal.",
          example: "At equal flows, ammonia-N drops from 19 to 3 mg/L while nitrate-N rises from 2 to 18 mg/L. Other nitrogen fractions are stable. What happened to the measured nitrogen?",
          solution: "The sum is 21 mg/L as N on both sides. The 16 mg/L shift is consistent with nitrification. Look for a separate nitrogen export or conversion to gas before claiming net removal.",
        },
        {
          module: "Solids thickening, digestion and dewatering",
          task: "Use a conserved fraction to check a stabilization claim.",
          example: "A digester receives 8,000 dry lb/day at 75% volatile and discharges 5,000 dry lb/day at 60% volatile. Does the fixed mass agree, and what volatile reduction is indicated?",
          solution: "Fixed mass is 8,000 × 0.25 = 2,000 lb/day in and 5,000 × 0.40 = 2,000 out. Volatile mass falls from 6,000 to 3,000 lb/day, a 50% decrease. Verify steady inventory and all streams before attributing that loss to digestion.",
        },
        {
          module: "Laboratory",
          task: "Check whether the filter record supports the result.",
          example: "Filtering 250 mL raises dry filter mass from 1.4320 g to 1.4405 g. A technician reports 8.5 mg/L TSS. What was omitted?",
          solution: "The gain is 0.0085 g or 8.5 mg on the filter. Divide by 0.250 L to get 34 mg/L. Review method checks and document the corrected calculation before releasing data.",
        },
      ],
    },
    {
      id: "attached-growth",
      label: "Compare attached growth and ponds",
      scope: "Use operating records to interpret wetting, oxygen and equipment hazards. Finish by mapping missed skills to your assigned class outline.",
      source: treatment,
      steps: [
        {
          module: "Fixed-film: trickling filters and RBCs",
          task: "Count recirculation in the hydraulic load.",
          example: "A 5,000 sq ft trickling filter receives 0.75 MGD forward flow and 0.50 MGD return flow. A log shows 150 gpd/sq ft. What should it show for total applied flow?",
          solution: "Add both streams before dividing by plan area. The total is 1,250,000 ÷ 5,000 = 250 gpd/sq ft. The logged 150 covers only the forward flow.",
        },
        {
          module: "Lagoons and ponds",
          task: "Choose sampling times that reveal a daily oxygen swing.",
          example: "Two visits after lunch found DO above 7 mg/L near the surface, yet a facultative pond has recurring early morning odors. What additional evidence would you seek?",
          solution: "Use safe approved stations to compare pre-dawn and afternoon oxygen profiles at the same points and depths. Photosynthesis pauses in darkness while respiration continues. Review weather and loading as well. Treat suspected hazardous air under the emergency plan.",
        },
        {
          module: "Safety",
          task: "Recognize a hidden restart hazard.",
          example: "An RBC stops on overload. The drive has remote reset capability and the shaft may rotate under an uneven load. Can the crew begin inspecting the chain inside its guard?",
          solution: "Keep the guard in place. Authorized workers must isolate all energy sources, prevent unexpected rotation, control stored energy and verify the safe condition under the lockout procedure before access.",
        },
        {
          module: "WPI/ABC program overview",
          task: "Plan review time using the assigned class.",
          example: "A Class I candidate has practiced equipment and process questions only. The 2025 standardized table gives those sections 39 and 38 scored questions. What fraction of the scored outline is still untouched?",
          solution: "The other 23 of 100 scored questions cover laboratory work and safety-related duties. Include both in review and use the current class-specific table if the assigned exam changes.",
        },
      ],
    },
  ],
} satisfies CoursePaths;
