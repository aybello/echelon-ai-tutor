import type { CoursePaths } from "./types";

// Direct Ohio EPA certificate levels. Voluntary C2EP levels use a different chart.
const direct = {
  title: "Ohio EPA · WPI exam equivalency chart, June 2025",
  url: "https://dam.assets.ohio.gov/image/upload/epa.ohio.gov/Portals/28/documents/opcert/ABC-EEC.pdf",
};

const classIV = {
  title: "Ohio EPA · Operator certificate classes, page 1",
  url: "https://dam.assets.ohio.gov/image/upload/epa.ohio.gov/Portals/28/documents/opcert/How%20to%20become%20operator%20factsheet.pdf",
};

export default {
  "oh-water-treatment": [
    {
      id: "supply-a",
      label: "Class A",
      scope:
        "Very Small Water System. Follow one well through a routine shift and decide when a change needs attention.",
      source: direct,
      steps: [
        {
          module: "Source water and water quality",
          task: "Trace a change back to the source.",
          example:
            "After heavy rain, raw well water turns cloudy. The finished sample still looks clear. Which checks come first?",
          solution:
            "Compare fresh raw and finished turbidity readings with the well’s normal range. Check the wellhead for runoff from a safe location and follow the site response plan. Appearance alone cannot establish safety.",
        },
        {
          module: "Chemical feed and process control",
          task: "Check the daily chemical inventory.",
          example:
            "A pump normally uses 0.8 gallons of solution per hour of well operation. The well ran 6 hours but the day tank fell only 2 gallons. What is missing?",
          solution:
            "Expected use is 0.8 × 6 = 4.8 gallons. The shortfall is 2.8 gallons. Verify the level scale, pump operation and residual promptly under the site procedure.",
        },
        {
          module: "Monitoring, regulations and reporting",
          task: "Preserve a reliable operating record.",
          example:
            "An operator discovers that yesterday’s required residual result is missing. Today’s reading is 0.7 mg/L. What belongs in the log?",
          solution:
            "Record today’s value with its actual time. Look for the original instrument record, flag the gap and notify the responsible operator. Follow the applicable reporting procedure if the check was missed.",
        },
      ],
    },
    {
      id: "supply-i",
      label: "Class I",
      scope:
        "Practice the first checks on an operating treatment train, from a grab sample to the clearwell.",
      source: direct,
      steps: [
        {
          module: "Laboratory",
          task: "Resolve inconsistent turbidity readings.",
          example:
            "One sample gives 0.17 and 0.46 NTU. A fine bubble is visible on the vial wall. Can the two readings be averaged?",
          solution:
            "The bubble can scatter light and bias the result. Follow the test method to prepare a clean, bubble-free vial, check the instrument and repeat promptly. Document the discrepancy.",
        },
        {
          module: "Filtration",
          task: "Compare filter loading rates.",
          example:
            "Two filters each have 100 square feet of surface. One takes 210 gpm and the other 290 gpm. Which carries the greater hydraulic load?",
          solution:
            "Divide each flow by its area. The rates are 2.1 and 2.9 gpm per square foot. Compare the second filter’s head loss and effluent turbidity with its operating limits.",
        },
        {
          module: "Disinfection and CT",
          task: "Calculate a single segment’s CT.",
          example:
            "At peak flow the approved effective contact time is 18 minutes and the outlet free chlorine residual is 0.9 mg/L. What CT does this segment provide?",
          solution:
            "Multiply concentration by effective time. CT is 0.9 × 18 = 16.2 mg·min/L. Compare it with the required value for the disinfectant, organism, pH and temperature before drawing a conclusion.",
        },
      ],
    },
    {
      id: "supply-ii",
      label: "Class II",
      scope:
        "Diagnose a change in source water and test the effect of a proposed process adjustment.",
      source: direct,
      steps: [
        {
          module: "Coagulation, flocculation and sedimentation",
          task: "Interpret a jar test after a storm.",
          example:
            "At coagulant doses of 20, 30 and 40 mg/L, settled turbidity is 4.2, 1.3 and 1.5 NTU. Which dose deserves a repeat trial?",
          solution:
            "The 30 mg/L jar gave the lowest measured turbidity. Repeat around that dose with the same mixing and settling times. Check pH, alkalinity and filtered quality before a plant adjustment.",
        },
        {
          module: "Chemical feed and process control",
          task: "Convert the trial dose to a feed requirement.",
          example:
            "The trial uses 30 mg/L of dry product. At 1.2 million gallons per day, what dry mass would that dose require? Use 8.34 as the conversion factor.",
          solution:
            "Multiply 30 × 1.2 × 8.34 = 300.24 pounds of dry product per day. A liquid feed setting also requires the solution concentration, density and a verified pump calibration.",
        },
        {
          module: "Filtration",
          task: "Separate an upstream problem from a filter fault.",
          example:
            "Settled turbidity returns to normal but only Filter 3 shows a rising particle count after a wash. Where would you investigate?",
          solution:
            "Follow the filter response limits. Compare the online signal with an independent sample, then check Filter 3’s wash record, return rate and media condition. A common upstream upset would more often affect several filters.",
        },
      ],
    },
    {
      id: "supply-iii",
      label: "Class III",
      scope:
        "Plan around reduced capacity and test whether multiple barriers still meet their operating limits.",
      source: direct,
      steps: [
        {
          module: "Source water and water quality",
          task: "Predict a blend before approving a source change.",
          example:
            "A plant blends 2 MGD at 40 mg/L chloride with 1 MGD at 160 mg/L. Assume chloride is conservative. What should the combined sample show?",
          solution:
            "The flow-weighted concentration is (2 × 40 + 1 × 160) ÷ 3 = 80 mg/L. Compare it with a fully mixed sample and investigate any substantial difference in timing or flow measurements.",
        },
        {
          module: "Corrosion control, fluoridation and softening",
          task: "Look beyond a stable finished pH.",
          example:
            "The proposed blend leaves pH unchanged but alkalinity falls by half. Is the pH result enough to approve the switch?",
          solution:
            "Lower alkalinity reduces buffering capacity. Compare alkalinity, pH, inhibitor residual and other designated parameters with the approved corrosion control plan. Obtain the required review before changing sources.",
        },
        {
          module: "Disinfection and CT",
          task: "Recheck contact time during an outage.",
          example:
            "With one contact basin offline, approved effective time falls from 24 to 15 minutes. Residual stays at 1.2 mg/L. How much CT is lost?",
          solution:
            "CT falls from 28.8 to 18.0 mg·min/L, a loss of 10.8 mg·min/L. Compare the remaining CT with the requirement at peak flow. Use the approved contingency plan if the barrier would fall short.",
        },
      ],
    },
    {
      id: "supply-iv",
      label: "Class IV",
      scope:
        "Ohio-specific management case review. Use Ohio EPA’s current Class IV instructions for the separate assessment.",
      source: classIV,
      steps: [
        {
          module: "Filtration",
          task: "Quantify the reserve available for maintenance.",
          example:
            "Four identical filters are rated at 1.5 MGD each. Peak demand is 4.8 MGD. Can one filter be out of service without another supply?",
          solution:
            "Three filters provide 4.5 MGD, leaving a 0.3 MGD gap at peak demand. Review the duration, storage reserve and other treatment limits before authorizing the outage.",
        },
        {
          module: "Monitoring, regulations and reporting",
          task: "Reconstruct a treatment interruption.",
          example:
            "The historian shows a 17-minute gap during a filter outage. An independent recorder covers the last 12 minutes. What remains unresolved?",
          solution:
            "Five minutes remain unverified. Align the instrument clocks, preserve both records and document the missing interval. Assign responsibility for any required notification and review under the applicable rule.",
        },
        {
          module: "Safety",
          task: "Set a clear incident command boundary.",
          example:
            "A chlorine alarm sounds during maintenance. A contractor offers to enter the room to silence it. What should the shift lead direct?",
          solution:
            "Keep personnel clear, move to the designated safe area and activate the emergency response plan. Account for the contractor and crew. Only authorized, trained and equipped responders may assess the hazardous area.",
        },
      ],
    },
  ],
  "oh-water-distribution": [
    {
      id: "distribution-i",
      label: "Class I",
      scope:
        "Practice field checks on a distribution route, including pressures, isolation limits and residuals.",
      source: direct,
      steps: [
        {
          module: "Pumps and pressure",
          task: "Estimate static pressure at a high service.",
          example:
            "A tank water surface is 115 feet above the gauge. Assume no flow or intervening pressure controls. Use 0.433 psi per foot. What should the gauge show?",
          solution:
            "115 × 0.433 = 49.8 psi, rounded to one decimal. A reading under flow may be lower because of friction. Confirm the gauge and actual tank level before diagnosing a fault.",
        },
        {
          module: "Valves and hydrants",
          task: "Check the boundary of a planned isolation.",
          example:
            "A repair map shows two isolation valves, but a new loop feeds the block from a side street. What must be resolved before work?",
          solution:
            "Trace every supply on the current map and verify valve locations in the field. Include the loop, affected customers and fire protection in the authorized isolation plan. Confirm isolation before disturbing the main.",
        },
        {
          module: "Disinfection and water quality in distribution",
          task: "Compare results along a dead end.",
          example:
            "Fresh samples show free chlorine of 0.8 mg/L at a branch and 0.2 mg/L at the last hydrant. What does the difference tell you?",
          solution:
            "The downstream result is 0.6 mg/L lower. Verify the sampling method, water age and recent demand. Compare with local action limits and follow the approved response procedure.",
        },
      ],
    },
    {
      id: "distribution-ii",
      label: "Class II",
      scope:
        "Coordinate storage, pump operation and protection of the network during unusual demand.",
      source: direct,
      steps: [
        {
          module: "Storage",
          task: "Estimate the time to the reserve level.",
          example:
            "A tank holds 180,000 usable gallons above its required reserve. Demand is 1,100 gpm and available inflow is 800 gpm. How long can that balance last?",
          solution:
            "Net drawdown is 300 gpm. Dividing 180,000 by 300 gives 600 minutes, or 10 hours. Set an earlier response point to allow for rising demand and restoration time.",
        },
        {
          module: "Pumps and pressure",
          task: "Diagnose a pressure loss across a zone.",
          example:
            "During peak demand the discharge gauge holds steady while several remote gauges fall. Overnight all gauges recover. What evidence distinguishes the likely causes?",
          solution:
            "Compare synchronized flow, pressure and tank trends. Verify valve positions and recent changes in the affected corridor. A demand-related loss concentrated downstream suggests a restriction or high friction.",
        },
        {
          module: "Cross-connection control",
          task: "Recognize a backpressure exposure.",
          example:
            "An industrial process line operates at 80 psi. The connected supply drops to 55 psi. Which direction could water move through an unprotected connection?",
          solution:
            "The process side is 25 psi higher, so water could move toward the public main. Initiate the utility’s cross-connection response, arrange authorized isolation and evaluate the hazard and required protection.",
        },
      ],
    },
  ],
  "oh-wastewater-treatment": [
    {
      id: "reclamation-a",
      label: "Class A",
      scope:
        "Small Wastewater Treatment. Build a routine for a small facility using a pond system as the example.",
      source: direct,
      steps: [
        {
          module: "Preliminary and primary treatment",
          task: "Interpret the water levels around a screen.",
          example:
            "The channel upstream of a screen rises 8 inches while the downstream level stays steady at the same incoming flow. What changed?",
          solution:
            "The extra difference in level indicates greater head loss. Check the screen and cleaning mechanism from a safe location. Follow the site procedure for blockage response and energy isolation.",
        },
        {
          module: "Lagoons and ponds",
          task: "Compare morning and afternoon oxygen.",
          example:
            "A pond has 1.2 mg/L dissolved oxygen just before sunrise and 7.4 mg/L in late afternoon. Which sample best shows overnight stress?",
          solution:
            "The predawn reading reflects respiration through the night before photosynthesis adds oxygen again. Check the meter and repeat at consistent depths and times. Review the low value against the pond’s operating plan.",
        },
        {
          module: "Monitoring, process control and NPDES",
          task: "Check what a discharge permit requires.",
          example:
            "The site permit calls for a grab sample during discharge. The pond discharges from noon to 2 p.m. Can a 9 a.m. pond sample serve as that result?",
          solution:
            "The earlier sample falls outside the discharge window. Arrange sampling at the permit location during discharge and record the actual time and conditions. Follow the reporting procedure if the required sample was missed.",
        },
      ],
    },
    {
      id: "reclamation-i",
      label: "Class I",
      scope:
        "Practice basic treatment checks, sample integrity and disinfection calculations in the local reclamation course.",
      source: direct,
      steps: [
        {
          module: "Preliminary and primary treatment",
          task: "Estimate primary settling performance.",
          example:
            "Representative samples contain 240 mg/L suspended solids before primary settling and 96 mg/L after it. Flow is unchanged. What percentage was removed?",
          solution:
            "The concentration drop is 144 mg/L. Divide by 240 and multiply by 100 for 60% removal. Compare with the plant’s normal range under similar flows.",
        },
        {
          module: "Laboratory",
          task: "Identify a sample handling problem.",
          example:
            "Solids have settled in the sample bottle. A technician pours clear liquid from the top for a suspended solids test. How will this affect the result?",
          solution:
            "The portion is likely to contain too few solids. Mix the sample according to the method immediately before withdrawing a representative portion. Repeat the test if the sample is still valid.",
        },
        {
          module: "Disinfection and dechlorination",
          task: "Estimate nominal contact time.",
          example:
            "A basin holds 18,000 gallons at its operating level and receives 600 gpm. What is the theoretical detention time?",
          solution:
            "18,000 ÷ 600 = 30 minutes. Short-circuiting can reduce actual contact. Check the site’s disinfection performance data and discharge limits before judging effectiveness.",
        },
      ],
    },
    {
      id: "reclamation-ii",
      label: "Class II",
      scope:
        "Use process measurements to diagnose solids separation and biological treatment problems.",
      source: direct,
      steps: [
        {
          module: "Activated sludge",
          task: "Calculate a sludge volume index.",
          example:
            "A 30-minute settling test gives 360 mL/L. Mixed liquor suspended solids are 3,000 mg/L. What is the sludge volume index?",
          solution:
            "Convert 3,000 mg/L to 3 g/L. Divide 360 mL/L by 3 g/L to obtain 120 mL/g. Compare with the site trend and clarifier blanket before adjusting the process.",
        },
        {
          module: "Fixed-film: trickling filters and RBCs",
          task: "Account for recirculation in filter loading.",
          example:
            "A trickling filter receives 0.6 MGD of settled wastewater and 0.3 MGD of recycle. The bed area is 15,000 square feet. What hydraulic loading reaches the bed?",
          solution:
            "Total applied flow is 900,000 gallons per day. Dividing by 15,000 gives 60 gallons per day per square foot. The recycle contributes to the hydraulic load on the distributor.",
        },
        {
          module: "Solids thickening, digestion and dewatering",
          task: "Check solids capture at a thickener.",
          example:
            "Incoming sludge carries 800 pounds of dry solids per day. The overflow carries 64 pounds per day. Assume no inventory change or other exits. What fraction is captured?",
          solution:
            "The underflow carries 800 − 64 = 736 pounds per day. Capture is 736 ÷ 800 × 100 = 92%. Compare overflow returns with the headworks loading trend.",
        },
      ],
    },
    {
      id: "reclamation-iii",
      label: "Class III",
      scope:
        "Coordinate sludge age, nutrient removal and chemical control as operating conditions change.",
      source: direct,
      steps: [
        {
          module: "Activated sludge",
          task: "Estimate solids retention time across the system.",
          example:
            "The aeration basins and clarifiers contain 24,000 pounds of solids. Wasting removes 1,800 pounds daily and the effluent carries 200. What is the solids retention time?",
          solution:
            "Daily external losses total 2,000 pounds. The retention time is 24,000 ÷ 2,000 = 12 days. Return sludge stays inside this boundary and is excluded from the losses.",
        },
        {
          module: "Nutrient removal",
          task: "Locate the cause of a nitrogen change.",
          example:
            "After a cold spell, effluent ammonia rises while nitrate falls. Incoming nitrogen is steady. Which process deserves the first check?",
          solution:
            "The pattern suggests less ammonia is being oxidized. Verify the results, then review temperature, aerobic solids age, dissolved oxygen, alkalinity and pH against the plant’s nitrification history.",
        },
        {
          module: "Disinfection and dechlorination",
          task: "Diagnose a rising final chlorine residual.",
          example:
            "Residual entering dechlorination is steady. Flow doubles but the reducing agent pump still delivers the same mass per hour. What happened to dose per gallon?",
          solution:
            "The mass delivered per gallon fell by half. Verify the residual measurements, pump delivery and flow pacing. Follow the approved response for any permit risk before changing chemical settings.",
        },
      ],
    },
    {
      id: "reclamation-iv",
      label: "Class IV",
      scope:
        "Ohio-specific management case review. Check Ohio EPA’s separate Class IV requirements before preparing for assessment.",
      source: classIV,
      steps: [
        {
          module: "Monitoring, process control and NPDES",
          task: "Direct a response to a possible permit exceedance.",
          example:
            "A lab result exceeds the permit’s daily maximum. A supervisor suspects a sample mix-up. What work should proceed in parallel?",
          solution:
            "Preserve the result and custody records. Start the permit notification process within its deadlines while the lab checks identity and quality controls. Document findings and corrective actions, including any justified amendment.",
        },
        {
          module: "Solids thickening, digestion and dewatering",
          task: "Plan for a dewatering outage.",
          example:
            "Available sludge storage is 45,000 gallons. Net accumulation is 12,000 gallons per day. Repairs are estimated at four days. Is the proposed schedule workable?",
          solution:
            "Storage lasts 45,000 ÷ 12,000 = 3.75 days. The four-day shortfall is 3,000 gallons before any contingency margin. Secure authorized backup capacity and set an earlier escalation point.",
        },
        {
          module: "Nutrient removal",
          task: "Evaluate a proposed return stream schedule.",
          example:
            "Dewatering returns 120 pounds of ammonia nitrogen in 6 hours. An equalization option would spread that mass over 24 hours. How does the hourly load change?",
          solution:
            "The average return load drops from 20 to 5 pounds per hour. Daily mass stays at 120 pounds. Check storage, mixing, aeration capacity and permit implications before approving the change.",
        },
      ],
    },
  ],
  "oh-wastewater-collection": [
    {
      id: "collection-i",
      label: "Class I",
      scope:
        "Ohio EPA’s direct chart lists WPI Collection II for Ohio I. Practice field inspection and safe response in the local bank.",
      source: direct,
      steps: [
        {
          module: "Gravity sewers, slope and flow",
          task: "Check the direction and grade of a reach.",
          example:
            "The upstream invert is 814.6 feet and the downstream invert is 813.4 feet on the same datum. The reach is 300 feet long. What is the average slope?",
          solution:
            "The fall is 1.2 feet. Divide by 300 and multiply by 100 for a 0.4% slope toward the lower invert. Endpoint elevations alone cannot reveal an intermediate sag.",
        },
        {
          module: "Inspection, CCTV and condition assessment",
          task: "Document a recurring obstruction.",
          example:
            "A camera sees roots at a joint 82 feet from the upstream manhole. The same reach was cleaned last month. What makes the inspection useful for repair planning?",
          solution:
            "Record both structure IDs, travel direction, measured distance, joint condition and extent of obstruction. Save images and link them to the cleaning history so the crew can locate and assess the defect.",
        },
        {
          module: "Safety and confined space",
          task: "Respond to a failed entry check.",
          example:
            "A permit-required manhole has acceptable readings at the opening, but a remote sample at working depth alarms. A coworker proposes leaning in for a closer look. What should the crew do?",
          solution:
            "Keep everyone outside and suspend the entry. Crossing the opening with any body part counts as entry. Notify the entry supervisor and follow the permit procedure for reassessment before any entry is authorized.",
        },
      ],
    },
    {
      id: "collection-ii",
      label: "Class II",
      scope:
        "Ohio EPA’s direct chart lists WPI Collection III for Ohio II. Evaluate wet-weather capacity and pumping performance.",
      source: direct,
      steps: [
        {
          module: "Infiltration and inflow",
          task: "Identify the right investigation after rainfall.",
          example:
            "One basin spikes within minutes of rain and returns to normal quickly. A second stays elevated for days. Where would you look for direct inflow first?",
          solution:
            "Start with the fast response. Compare rainfall and meter timing, then use approved inspections to trace direct connections. The prolonged increase suggests groundwater infiltration that warrants a separate investigation.",
        },
        {
          module: "Lift stations and pumps",
          task: "Calculate actual pumping capacity during drawdown.",
          example:
            "Wet-well volume falls by 3,600 gallons in 6 minutes while measured inflow is 220 gpm. One pump is running. What is its discharge rate?",
          solution:
            "Net drawdown is 3,600 ÷ 6 = 600 gpm. The pump also moves the incoming flow, so discharge is 600 + 220 = 820 gpm. Compare with earlier tests at similar head.",
        },
        {
          module: "Force mains",
          task: "Distinguish added system resistance from pump wear.",
          example:
            "With the same pump speed and wet-well level, discharge pressure rises while measured flow falls. Which checks would you prioritize?",
          solution:
            "Validate both instruments and compare the operating point with the pump curve. Check downstream level, valve status and possible air binding or obstruction. Higher resistance can move the operating point toward lower flow and higher head.",
        },
      ],
    },
  ],
} satisfies CoursePaths;
