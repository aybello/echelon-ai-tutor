import type { CoursePaths } from "./types";

const pennsylvania = {
  title: "Pennsylvania DEP · Wastewater exam preparation, Class E, Subclass 4 (PDF)",
  url: "https://files.dep.state.pa.us/Water/BSDW/OperatorCertification/Training%20Advice%20for%20WW%20Part%202_2024.pdf",
};
const kentucky = {
  title: "Kentucky · 401 KAR 5:010, section 2, collection system staffing",
  url: "https://apps.legislature.ky.gov/law/kar/titles/401/005/010/",
};
const louisiana = {
  title: "Louisiana Administrative Code · Title 48, Book 2, Chapter 73 (DOCX)",
  url: "https://www.doa.la.gov/media/nddmoi1p/48v2.docx",
};

export default {
  "pa-wastewater-collection-e4": [
    {
      id: "wwe4",
      label: "WWE4 · Follow a peak through the collection system",
      scope: "Prepare for Pennsylvania’s stand-alone Class E, Subclassification 4 wastewater collection exam. Confirm application, education and experience with DEP. Passing the exam alone cannot authorize independent process-control decisions.",
      source: pennsylvania,
      steps: [
        {
          module: "Collection systems",
          task: "Check the assignment before making a process-control decision.",
          example: "A satellite sewer sends flow to a regional plant. A plant operator with Class B wastewater treatment certification alone is asked to make collection process-control decisions. What is missing?",
          solution: "25 Pa. Code §§ 302.104 and 302.1003 require E4 for those collection decisions and owner designation as an available operator. Check the current certificate and assignment. Qualifying collection experience can come from satellite or single-entity systems.",
        },
        {
          module: "Flow, hydraulics and math",
          task: "Find the highest simultaneous loading.",
          example: "Two branches meet just before a station. At 9 a.m. they deliver 410 and 260 gpm. At noon they deliver 330 and 420 gpm. Which recorded interval is more demanding?",
          solution: "Add readings at the junction for each interval. Morning flow totals 670 gpm and noon totals 750 gpm. Adding the two separate branch peaks would give 830 gpm, a combination neither interval recorded.",
        },
        {
          module: "Pumping stations",
          task: "Separate incoming flow from the wet-well drawdown.",
          example: "At noon, one pump lowers the stored volume by 540 gallons in three minutes while the 750 gpm inflow continues. How much is the pump delivering?",
          solution: "The well loses 180 gallons per minute while 750 gpm enters. The pump therefore delivers 930 gpm. Check the actual head and compare with the pump curve before drawing conclusions about equipment condition.",
        },
        {
          module: "Industrial pretreatment",
          task: "Compare a short industrial release with a steady load.",
          example: "An industry normally discharges 12,000 gallons evenly over eight hours. Today it discharges the same volume at the same strength in 30 minutes. What changes at the sewer?",
          solution: "The rate rises from 12,000 ÷ 480 = 25 gpm to 12,000 ÷ 30 = 400 gpm. The mass rate is 16 times higher even though daily mass is unchanged. Notify the appropriate staff and check discharge conditions and downstream capacity.",
        },
        {
          module: "Work hazards",
          task: "Respond to changed conditions during an entry.",
          example: "The utility learns that the release could reach a manhole where a crew is working under a permit. The attendant’s monitor still reads normally. Can work continue?",
          solution: "Order evacuation immediately and account for entrants. A discharge can introduce engulfment or atmospheric hazards before the surface monitor responds. Activate rescue if needed. Reassess isolation, monitoring and authorization before any return.",
        },
      ],
    },
  ],
  "ky-wastewater-collection": [
    {
      id: "class-i",
      label: "Class I · A small town’s recurring stoppage",
      scope: "Check ownership and design capacity before working through a residential sewer complaint. These cases assume domestic sewage and current certificates.",
      source: kentucky,
      steps: [
        {
          module: "Kentucky collection operator certification rules",
          task: "Place the system at the correct boundary.",
          example: "A town operates 7,800 ft of sewer and its own 50,000 gpd treatment plant. Does the short-system treatment certificate provision apply?",
          solution: "The plant is within the lowest capacity band, but the sewer exceeds 5,000 ft. Section 2(1) allows active collection Classes I through IV. The short-system alternative in section 2(6) does not apply.",
        },
        {
          module: "Manholes and appurtenances",
          task: "Use water elevations to narrow the search.",
          example: "Three consecutive manholes are A, B and C in flow order. In dry weather A and B show rising levels above the crowns. The channel at C is almost empty. Where should the crew focus first?",
          solution: "Begin the backup response and investigate B to C from safe locations. A restriction in that reach can raise both upstream levels while cutting delivery to C. Confirm the connections before selecting an access point.",
        },
        {
          module: "Cleaning and maintenance",
          task: "Check the recurrence against past work orders.",
          example: "Roots were cut 85 ft downstream of B twice this year. They return at the same displaced joint. What should be added to the next work order?",
          solution: "Document the joint location, pipe material and recurrence dates. Confirm the defect after safe clearance and refer the joint for repair evaluation. Cutting restores flow while leaving the entry path open.",
        },
      ],
    },
    {
      id: "class-ii",
      label: "Class II · Trace a storm response",
      scope: "Study a district that sends domestic wastewater to someone else’s treatment plant. Use population served and paired flow records.",
      source: kentucky,
      steps: [
        {
          module: "Kentucky collection operator certification rules",
          task: "Choose the applicable staffing provision.",
          example: "A district serves 12,600 people and discharges to a separately owned regional plant rated at 10 MGD. Which minimum collection class applies?",
          solution: "Section 2(7) uses the district’s population for another owner’s receiving plant. At 12,600, the minimum is Class II. Active III or IV collection certificates also qualify.",
        },
        {
          module: "Infiltration and inflow",
          task: "Estimate the extra volume over a matched period.",
          example: "A district meter totals 132,000 gallons during four hours of rain. Comparable dry Saturdays average 365 gpm during those hours. How much flow exceeded baseline?",
          solution: "Four hours is 240 minutes. The dry estimate is 365 × 240 = 87,600 gallons. Subtracting gives 44,400 excess gallons. Check meter condition and travel time before attributing that volume to particular sources.",
        },
        {
          module: "Inspection, CCTV and condition assessment",
          task: "Separate a direct entry path from a buried defect.",
          example: "Surface video shows runoff entering a cover during rain. Three days later a camera records a steady trickle through a joint below the water table. How should the findings be reported?",
          solution: "Record direct inflow at the cover and evidence of groundwater infiltration at the joint. Link each observation to its location, time and conditions. The two clips cannot establish how much of the excess came from each source.",
        },
      ],
    },
    {
      id: "class-iii",
      label: "Class III · Diagnose a station constraint",
      scope: "Combine the primary responsibility rule with checks on shared pumps and discharge piping.",
      source: kentucky,
      steps: [
        {
          module: "Regulations and records",
          task: "Use rated capacity when reconciling staffing records.",
          example: "A municipal utility’s own plant is rated at 4.8 MGD. Dry flow averages only 1.9 MGD. Is a Class II collection certificate sufficient for primary responsibility?",
          solution: "Section 2(3) uses plant design capacity for this assignment. The rating exceeds 2 MGD and falls within 7.5 MGD. Document the need for active Class III or IV collection certification.",
        },
        {
          module: "Lift stations and pumps",
          task: "Measure the actual gain from the lag pump.",
          example: "One pump delivers 640 gpm and both together deliver 980 gpm at comparable wet-well levels. By what percentage does total output rise?",
          solution: "The gain is 340 ÷ 640 × 100 = 53.1%. Increased friction in a shared force main limits the gain. Compare the measured point with the combined curve before blaming a pump.",
        },
        {
          module: "Force mains",
          task: "Estimate how much the shared head loss changes.",
          example: "At 640 gpm, friction loss is 8 ft. For this estimate friction varies with flow squared. What loss should the station expect at 980 gpm?",
          solution: "Multiply 8 by (980 ÷ 640)² to obtain about 18.8 ft. The extra 10.8 ft is friction. Add static head and any separate minor losses when reviewing the operating point.",
        },
      ],
    },
    {
      id: "class-iv",
      label: "Class IV · Plan a regional bypass",
      scope: "Evaluate a high-consequence interceptor repair, starting with a population change and ending with control of the bypass.",
      source: kentucky,
      steps: [
        {
          module: "Kentucky collection operator certification rules",
          task: "Check the staffing requirement after annexation.",
          example: "A district sends domestic flow to a separately owned plant. Population grows from 49,600 to 51,200. What changes under section 2(7)?",
          solution: "The earlier count fell in the Class III or IV band. The new count exceeds 50,000 and requires an active Class IV collection certificate for primary responsibility. Verify current coverage before accepting the assignment.",
        },
        {
          module: "Gravity sewers, slope and flow",
          task: "Compare bypass capacity with simultaneous branch flow.",
          example: "Two branches carry 2.8 and 3.4 cfs at the diversion point. With the largest bypass unit out, the remaining equipment delivers 2,500 gpm. Use 448.8 gpm per cfs. Is that enough?",
          solution: "Together the branches carry 6.2 × 448.8 = 2,782.56 gpm. Remaining capacity falls short by about 283 gpm before any safety margin. Require a revised bypass and contingency plan before isolating the line.",
        },
        {
          module: "Safety and confined space",
          task: "Set a clear stop condition for coordinated work.",
          example: "After a revised plan is approved, a contractor requests an unplanned bypass change while a crew is in the receiving manhole. What should the utility lead do?",
          solution: "Hold the change, order evacuation and confirm everyone is clear. Coordinate control authority and hazard information with the contractor. Reassess flow isolation, alarms and rescue readiness before authorizing another entry.",
        },
      ],
    },
  ],
  "la-wastewater-collection": [
    {
      id: "class-1",
      label: "Class 1 · Inspect a small gravity network",
      scope: "Identify the Louisiana collection category, verify a gravity profile and protect the public during inspection.",
      source: louisiana,
      steps: [
        {
          module: "Louisiana operator certification rules",
          task: "Separate the facility’s class from a new hire’s authority.",
          example: "A sewer serves 680 people. A new employee has passed the Class 1 collection exam but holds only a provisional certificate. Can the employee serve as the facility operator?",
          solution: "The population falls in Class 1. Section 7319 says a provisional certificate does not qualify its holder to serve as operator. Confirm current professional collection coverage and the employee’s remaining qualification requirements.",
        },
        {
          module: "Gravity sewers, slope and flow",
          task: "Read the fall on a low-gradient reach.",
          example: "The upstream invert is 18.42 ft and the downstream invert is 17.37 ft on the same datum. The horizontal distance is 350 ft. What percent grade is shown?",
          solution: "The fall is 1.05 ft. Divide by 350 and multiply by 100 to obtain 0.30%. Verify intermediate elevations before ruling out a local low point in the line.",
        },
        {
          module: "Safety and confined space",
          task: "Respond to atmospheric evidence from outside the opening.",
          example: "An approved remote sample shows 20.9% oxygen at the rim and 19.1% near the channel. May the crew average these to decide whether to enter?",
          solution: "Keep people out. The lower sample is below 19.5% and averaging conceals the hazard. Secure the area and follow the entry plan for evaluation, hazard control and retesting at all relevant levels.",
        },
      ],
    },
    {
      id: "class-2",
      label: "Class 2 · Connect flooding to station alarms",
      scope: "Use the Louisiana population table and station records to investigate direct stormwater entry.",
      source: louisiana,
      steps: [
        {
          module: "Louisiana operator certification rules",
          task: "Check a facility record after a service-area change.",
          example: "A system serving 4,900 people adds exactly 100 residents. A future phase would add another 40. When would the system move to Class 3?",
          solution: "The first phase brings the total to 5,000, still in Class 2 under section 7307. The later count of 5,040 is in Class 3. Plan professional coverage before the second expansion.",
        },
        {
          module: "Infiltration and inflow",
          task: "Interpret two independent field clues.",
          example: "Pump starts increase within minutes of rain. Smoke appears at a nearby drainage inlet during an authorized survey. What remains to be established?",
          solution: "The rapid response suggests direct inflow and smoke demonstrates an air pathway. Confirm the water route with approved tracing or inspection. Neither observation alone measures how much stormwater reaches the station.",
        },
        {
          module: "Lift stations and pumps",
          task: "Quantify the rising-level risk while responding.",
          example: "Inflow reaches 490 gpm. One pump delivers 375 gpm. Only 2,070 gallons remain below the high alarm. At steady rates, when will the alarm level be reached?",
          solution: "Storage falls by 490 − 375 = 115 gallons per minute, leaving 2,070 ÷ 115 = 18 minutes to that level. Start response immediately and verify backup capacity. Flow can rise and the alarm elevation differs from the first backup point.",
        },
      ],
    },
    {
      id: "class-3",
      label: "Class 3 · Investigate a sulfide complaint",
      scope: "Review operator qualifications and connect intermittent pumping to odor and corrosion evidence.",
      source: louisiana,
      steps: [
        {
          module: "Administration, records and regulations",
          task: "Check the mix of qualification points.",
          example: "A Class 3 applicant proposes four education points and one experience point. Does the total alone meet the mix rule in section 7309?",
          solution: "Five points meets the numerical total, but four out of five is 80%. The maximum from either source alone is 75%. Confirm accepted credits, required experience and other qualifications with LDH.",
        },
        {
          module: "Force mains",
          task: "Estimate turnover using run time.",
          example: "A main contains 28,800 gallons. A pump delivers 480 gpm for only 15 minutes each hour. What is the approximate turnover time at that duty cycle?",
          solution: "Average throughput is 480 × 15 ÷ 60 = 120 gpm. Dividing 28,800 by 120 gives 240 minutes, or four hours. The one-hour result from continuous pumping understates the effect of idle periods.",
        },
        {
          module: "Odor, corrosion and hydrogen sulfide control",
          task: "Choose data that can separate gas release from production.",
          example: "Gas readings peak at a turbulent outlet after each restart. What information would help distinguish upstream sulfide buildup from release at the outlet?",
          solution: "Compare time-matched dissolved sulfide and pH records with pump starts and safely obtained gas readings near the transition. Long idle periods can favor production while turbulence promotes release. Track both before recommending controls.",
        },
      ],
    },
    {
      id: "class-4",
      label: "Class 4 · Direct a trunk sewer response",
      scope: "Check shift coverage and use inspection limits and recovery evidence to prioritize a trunk serving more than 25,000 people.",
      source: louisiana,
      steps: [
        {
          module: "Louisiana operator certification rules",
          task: "Review the overnight coverage plan.",
          example: "A 32,000-person system works three shifts. A qualified operator is present for the first two. The night roster lists only an off-site contact who can arrive in 20 minutes. Is that sufficient?",
          solution: "Class 4 applies. Section 7303(C) requires at least one certified operator present on each shift. The separate off-site response rule cannot fill the missing shift. Verify professional category, level and any additional staffing requirements.",
        },
        {
          module: "Inspection, CCTV and condition assessment",
          task: "Calculate the unresolved inspection length.",
          example: "A collapsed section stops a camera 410 ft into a 760 ft trunk. A reverse run safely covers 260 ft from the other end. The footage references are verified. What remains unknown?",
          solution: "The runs cover 670 ft, leaving 90 ft uninspected. Record both stopping points, directions and the unobserved interval. Escalate the collapse urgently and avoid extending visible condition grades across the gap.",
        },
        {
          module: "Cleaning and maintenance",
          task: "Define the acceptance evidence after a controlled repair.",
          example: "Following engineered stabilization and replacement, a contractor submits a debris ticket and a clip showing water entering the repaired reach. Can the utility close the condition review?",
          solution: "Request the required post-repair survey with segment IDs, direction, calibrated footage, visible joints and service connections. Verify coverage of the previous gap and restoration of flow under the acceptance plan. A disposal ticket alone shows material removal.",
        },
      ],
    },
  ],
} satisfies CoursePaths;
