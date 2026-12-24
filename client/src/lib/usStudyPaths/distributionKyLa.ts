import type { CoursePaths } from "./types";

const kentucky = {
  title: "Kentucky · 401 KAR 8:030, system classification and staffing",
  url: "https://apps.legislature.ky.gov/law/kar/titles/401/008/030/",
};
const louisiana = {
  title: "Louisiana · Administrative Code, Title 48, Part V, Chapter 73",
  url: "https://www.doa.la.gov/media/nddmoi1p/48v2.docx",
};

export default {
  "ky-water-distribution": [
    {
      id: "id",
      label: "Class ID",
      source: kentucky,
      scope: "Work through a small pressure zone, from Kentucky staffing limits to a customer complaint and the tank supplying that address.",
      steps: [
        {
          module: "The distribution operator",
          task: "Recognize when a population change affects coverage.",
          example: "A standalone Kentucky distribution system serves 1,490 people. A subdivision adds ten residents. Can a Class ID operator continue in direct responsible charge solely on that certificate?",
          solution: "The new count is exactly 1,500. That is the first Class II population under 401 KAR 8:030. Arrange active Class IID or higher distribution coverage and verify the change with the Cabinet.",
        },
        {
          module: "Water quality",
          task: "Use the direction of clearing as a clue.",
          example: "After a supply change, a glass of cold tap water looks white. The lower half clears first, the top clears a minute later and nothing settles. What does that suggest?",
          solution: "Rising air bubbles fit the pattern. Sediment would tend to settle from the top down. Check nearby reports, pressure history and any advisories. Clarity alone cannot establish safety.",
        },
        {
          module: "Storage",
          task: "Predict gauge pressure from a tank level.",
          example: "A vented tank surface is at 724 ft. At rest, a gauge in the same open zone sits at 620 ft. The gauge shows 31 psi. Is that consistent with the elevations?",
          solution: "The 104 ft difference should give about 104 ÷ 2.31 = 45 psi. Verify the gauge, actual levels, valve positions and zone connections. A 14 psi difference deserves investigation under the site pressure procedure.",
        },
      ],
    },
    {
      id: "iid",
      label: "Class IID",
      source: kentucky,
      scope: "Review a Kentucky main extension, trace the sampling obligations and check the residual at a new service.",
      steps: [
        {
          module: "Pipes and services",
          task: "Identify every branch requiring clearance.",
          example: "A new half-mile main with one supply connection ends in two dead-end branches. A map shows a single sample 800 ft downstream of the existing main and none at the ends. What is missing?",
          solution: "The 800 ft site covers the connection criterion. Include both dead ends, with no branch omitted. Kentucky also specifies one-mile intervals on longer runs. Confirm disinfection, flushing, negative results, submission and applicable clearance requirements.",
        },
        {
          module: "Bacteriological sampling",
          task: "Keep clearance and routine monitoring separate.",
          example: "The schedule calls for ten routine samples this month. Nine are recorded plus three special construction samples. Has the routine count been met?",
          solution: "Only nine routine samples count. Collect the remaining approved routine sample within the monitoring period. Keep the three special records with the extension and check the siting plan for ongoing coverage.",
        },
        {
          module: "Disinfection",
          task: "Read the right chlorine result.",
          example: "A new tap in a Kentucky chloraminated network has total chlorine of 0.61 mg/L and free chlorine of 0.14 mg/L. How should the operator assess the result?",
          solution: "Combined chlorine is 0.61 − 0.14 = 0.47 mg/L. This is below the 0.5 mg/L combined minimum in 401 KAR 8:150. Promptly escalate, verify, correct and follow the applicable public notice procedure.",
        },
      ],
    },
    {
      id: "iiid",
      label: "Class IIID",
      source: kentucky,
      scope: "Investigate a low-pressure incident across a large zone and assess a possible service connection hazard.",
      steps: [
        {
          module: "Basic hydraulics",
          task: "Separate an elevation effect from loss of hydraulic grade.",
          example: "A downhill main loses 30 feet of elevation. During a steady-flow check the pressure rises from 50 to 58 psi. Velocity heads are equal. What head is lost along the main?",
          solution: "Pressure head gains 8 × 2.31 = 18.48 ft. The elevation drop contributes 30 ft, leaving 11.52 ft of head loss. A pressure rise can coexist with energy loss.",
        },
        {
          module: "Centrifugal pumps",
          task: "Check standby capacity at the required head.",
          example: "A pressure zone requires 1,050 gpm at 145 ft of head. With one unit unavailable, the two remaining pump curves give 540 and 460 gpm at that head. What does this tell the shift lead?",
          solution: "At common head the parallel pumps supply 1,000 gpm, a 50 gpm gap. Check the actual operating point, pressure limits and available storage. Escalate under the contingency plan before assuming the peak can be covered.",
        },
        {
          module: "Cross-connection control",
          task: "Assess a reversal during a short pressure dip.",
          example: "A process line remained at 52 psi while the main fell to 38 psi. The facility relies on a vacuum breaker. Why is the protection questionable?",
          solution: "There was a 14 psi backpressure differential. A vacuum breaker addresses backsiphonage only. Activate the incident response, protect the supply and eliminate the hazard. Confirm Cabinet requirements for approval and air gap separation.",
        },
      ],
    },
  ],
  "la-water-distribution": [
    {
      id: "class-1",
      label: "Class 1",
      source: louisiana,
      scope: "Connect Louisiana distribution duties with a customer issue and a basic pipe measurement.",
      steps: [
        {
          module: "Louisiana certification rules",
          task: "Match the work to the certificate category.",
          example: "A system serves 720 people. A production operator runs its wells. A new employee will be responsible for finished-water mains. Which category and class apply to that assignment?",
          solution: "Finished-water conveyance to consumers is distribution. The population falls in Class 1. Check current professional Water Distribution coverage separately from the well operator’s Production certificate.",
        },
        {
          module: "Class 1 - foundational distribution concepts",
          task: "Distinguish hardness from a new water quality event.",
          example: "A customer reports poor soap lather and hard white deposits on a kettle. The water is clear. Which results would help explain the complaints?",
          solution: "Check calcium, magnesium and hardness at the supply and the affected area. Minerals can remain dissolved until heating promotes scale. A clear appearance cannot confirm overall potability.",
        },
        {
          module: "Class 1 - foundational math",
          task: "Find the area a flow calculation needs.",
          example: "A service drawing shows a six-inch outside diameter and a half-inch wall on each side. What area carries water when this line runs full?",
          solution: "The inside diameter is 6 − 2 × 0.5 = 5 inches. Convert to feet and square the diameter. The flow area is 0.785 × (5 ÷ 12)² ≈ 0.136 sq ft.",
        },
      ],
    },
    {
      id: "class-2",
      label: "Class 2",
      source: louisiana,
      scope: "Plan checks at a storage facility, estimate turnover and verify the status of a new operator.",
      steps: [
        {
          module: "Class 2 - distribution concepts",
          task: "Distinguish mixing from renewal of stored water.",
          example: "A mixer eliminates a temperature difference between the top and bottom of a tank, but both residual readings stay low. Daily drawdown is small. What should be checked next?",
          solution: "The mixer reduced layering. It did not bring fresh water into the tank. Compare inlet residual, actual exchange, water age and demand, then follow the site response procedure.",
        },
        {
          module: "Class 2 - applied calculations",
          task: "Use through-flow without counting it twice.",
          example: "A tank contains 360,000 gallons and receives 120,000 gallons each day. Outflow equals inflow. What is the nominal time for one volume to pass?",
          solution: "Use one flow through the tank. Dividing 360,000 by 120,000 gives three days. Adding inflow and outflow would incorrectly halve the estimate. Real residence times can vary with mixing.",
        },
        {
          module: "Louisiana certification rules",
          task: "Check experience before relying on an exam result.",
          example: "A Louisiana Class 2 candidate with a diploma passed the exam and has 1.5 qualifying experience points. No additional education is documented. Is the point requirement complete?",
          solution: "Two points beyond the diploma are required. The applicant is 0.5 point short. Check accepted credits with LDH. A provisional certificate alone cannot cover the designated operator role.",
        },
      ],
    },
    {
      id: "class-3",
      label: "Class 3",
      source: louisiana,
      scope: "Evaluate a growing service area and compare its water balance with the supply reserve.",
      steps: [
        {
          module: "Louisiana certification rules",
          task: "Check coverage after an expansion.",
          example: "Service population grows from 4,900 to 5,300. The designated operator holds a professional Class 2 distribution certificate and has passed Class 3 but holds only a provisional Class 3 certificate. What gap remains?",
          solution: "The new population requires Class 3. Arrange valid professional Class 3 or higher distribution coverage. Passing the higher exam does not by itself convert provisional status.",
        },
        {
          module: "Class 3 - system planning and operation concepts",
          task: "Check recovery after the daily peak.",
          example: "A zone uses 1,400 gpm for two hours while supply is 1,000 gpm. The normal operating band holds 60,000 gal. Later the zone can refill at a net 200 gpm. What does the plan require?",
          solution: "The peak draws 400 × 120 = 48,000 gal, leaving 12,000 gal in the operating band. Recovering that draw takes 48,000 ÷ 200 = 240 minutes. Check the four-hour recovery window and keep emergency reserves separate.",
        },
        {
          module: "Class 3 - applied calculations",
          task: "Avoid calling every missing gallon leakage.",
          example: "Input is 2.50 MG, billed authorized use 2.12 MG and authorized flushing 0.08 MG. Storage is unchanged. Estimated meter under-registration is 0.05 MG with no other apparent losses. What remains as real loss?",
          solution: "Non-revenue water is 2.50 − 2.12 = 0.38 MG. Subtract flushing to get 0.30 MG of losses. Deduct 0.05 MG apparent loss, leaving an estimated 0.25 MG real loss. Confirm boundary meters and timing.",
        },
      ],
    },
    {
      id: "class-4",
      label: "Class 4",
      source: louisiana,
      scope: "Review an acceptance test, compare service costs and check whether the shift plan covers the expanded station.",
      steps: [
        {
          module: "Class 4 - advanced calculations",
          task: "Interpolate the expected head before judging a test.",
          example: "The submitted pump curve gives 164 ft at 1,100 gpm and 144 ft at 1,500 gpm. A field test gives 151 ft at 1,300 gpm. Using linear interpolation, what difference should be investigated?",
          solution: "The test flow is halfway between the two points. Expected head is 154 ft. The field result is 3 ft low. Check speed, impeller, gauge datum, repeatability and the agreed acceptance tolerance before making a decision.",
        },
        {
          module: "Class 4 - planning and program concepts",
          task: "Compare payback at the actual duty.",
          example: "A replacement costs $24,000 more than a rebuild. Its expected energy savings are $5,000 per year and additional annual maintenance is $1,000. What does a simple payback calculation show?",
          solution: "Annual net savings are $4,000, giving six years of simple payback. Compare useful life, downtime risk and discounted costs before approving the project. A five-year planning horizon alone would not recover the premium.",
        },
        {
          module: "Louisiana certification rules",
          task: "Separate shift presence from response time.",
          example: "A facility plans three shifts. Certified operators are present on the first two. The night crew can call a certified operator living 20 minutes away. Is that arrangement sufficient?",
          solution: "Section 7303 requires at least one certified operator present on each shift for a multi-shift system. The one-hour off-site response provision does not fill the vacant night position. Revise the roster and confirm the required categories and class.",
        },
      ],
    },
  ],
} satisfies CoursePaths;
