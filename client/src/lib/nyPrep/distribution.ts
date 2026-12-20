import type { GradeGuide } from "./types";

const rule = (number: string, topic: string) => ({
  title: `10 NYCRR § ${number} · ${topic} (Cornell LII)`,
  url: "https://www.law.cornell.edu/regulations/new-york/10-NYCRR-" + number,
});

const certification = [
  rule("5-4.1", "Purchasing systems and operating experience"),
  rule("5-4.2", "System classification and responsible charge"),
  rule("5-4.3", "Experience, education and course hours"),
  rule("5-4.4", "Substitutions"),
  rule("5-4.5", "Validated examinations"),
];

const operations = [
  {
    title: "WPI · Water distribution math conversions for practice",
    url: "https://gowpi.org/wp-content/uploads/2024/05/WPI-FCT-2024-WT.pdf",
  },
  {
    title: "US EPA · Distribution system tools and resources",
    url: "https://www.epa.gov/dwreginfo/drinking-water-distribution-system-tools-and-resources",
  },
  {
    title: "US EPA · Managing pressure and protecting water quality",
    url: "https://www.epa.gov/system/files/documents/2021-12/ds-toolbox-fact-sheets_pressure-management.pdf",
  },
];

const distribution: GradeGuide[] = [
  {
    grade: "C",
    title: "Small-system distribution",
    scope: "Study the distribution duties of a Grade C operator. The same New York grade can cover basic treatment and distribution at qualifying small systems. Review the Grade C treatment material as well. A system that buys its water may require Grade D even below 1,000 people.",
    eligibility: "Table 5-4.3 lists a high school or New York equivalency diploma, six months of operating experience at a Grade C or higher water treatment plant, at least 18 hours of Grade C training and a validated exam. Ask the health department to review your duties and any substitutions before relying on distribution experience alone.",
    sections: [
      {
        title: "Identify the system and the responsible operator",
        lesson: "Start with the system record. Grade C can apply to a basic system designed for 1,000 people or fewer. New York normally counts four residents per dwelling unit unless the supplier demonstrates another figure. Count units within buildings. A building with six apartments can have a single meter. Check the supply arrangement separately because a qualifying purchasing system has its own rule.",
        fieldCheck: "Trace the supply from source to customer. Check the approved population, processes and operator designation. If the operator in responsible charge changes, the owner has one month to notify the State in writing.",
      },
      {
        title: "Connect tank level to customer pressure",
        lesson: "In a single zone fed by a vented tank, start at the water surface. Subtract the gauge elevation using the same elevation datum. At rest each foot of water contributes about 0.433 psi. During flow, friction along the supply path consumes some head. A high street may lose service first even while a gauge near the well looks normal.",
        fieldCheck: "Pair the gauge reading with the tank level, time, pump status and demand. For a reading taken under flow, record how much water was moving.",
      },
      {
        title: "Investigate water that spends too long in the main",
        lesson: "On a dead end serving seasonal homes, demand can collapse when residents leave. Divide volume by daily throughput for a first estimate of turnover time. Mixing, short flow paths and closed valves can leave pockets of older water. Disinfectant can decay as water ages. A low result at one tap calls for a prompt instrument and sampling check alongside comparison with upstream sites.",
        fieldCheck: "Mark the supply point, last active connection and dead end on a map. Compare valid readings and recent demand at each point. Follow the system response plan for abnormal results.",
      },
      {
        title: "Protect service connections",
        lesson: "A submerged hose creates a route from a vessel back into drinking water. A supply pressure drop can cause backsiphonage. A customer pump can drive water backward by backpressure. New York requires service protection appropriate to the hazard. A certified backflow prevention device tester must inspect and test protective devices at installation, after each repair and annually thereafter.",
        fieldCheck: "Match the service address and device serial number to the test record. Check for recent repairs and confirm the supplier has reviewed and retained the result. Escalate a suspected backflow event immediately.",
      },
    ],
    worked: {
      problem: "A vented tank is the only supply to a hillside street. At the evening peak the water surface is at elevation 688 ft and the street gauge is at 594 ft. The estimated friction loss at that flow is 15 ft. What pressure should you expect, and what should you check if the gauge reads 25 psi?",
      steps: [
        "Find the head available before friction. The elevation difference is 688 − 594 = 94 ft. This would give about 40.7 psi at rest.",
        "Subtract the 15 ft flow loss. The remaining 79 ft gives 79 × 0.433 = 34.2 psi at the gauge.",
        "The reading is about 9.2 psi lower than predicted. That is roughly 21 ft of unaccounted head at this flow.",
        "Follow the pressure response procedure. Verify the gauge and simultaneous tank level, compare nearby pressures and check demand, valve status and possible leakage before attributing the difference to one cause.",
      ],
      takeaway: "Separate the pressure change due to elevation from the change due to flow. A prediction helps locate a problem. Site procedures determine the response.",
    },
    sources: [
      ...certification,
      rule("5-1.31", "Cross-connection control and testing"),
      ...operations,
      {
        title: "US EPA · Water age and disinfectant residual",
        url: "https://www.epa.gov/system/files/documents/2022-04/ds-toolbox-fact-sheets_water-age-mgt_final-508_revised.pdf",
      },
    ],
    questions: [
      {
        section: 0,
        prompt: "A basic well system supplies 200 single-family homes and 25 duplexes. Each duplex has two dwellings and one meter. No other population figure has been demonstrated. What population should you bring to the classification review?",
        choices: ["900 people", "1,000 people", "1,100 people", "250 people"],
        correct: 1,
        explanation: "Count 200 + (25 × 2) = 250 dwellings. At four residents per unit that gives 1,000. Counting each duplex meter as one home would produce 900 and understate the population.",
      },
      {
        section: 0,
        prompt: "A candidate has the required diploma, 18 hours of approved Grade C training and six months repairing service lines. Which detail needs review against the Grade C experience row before applying?",
        choices: [
          "Whether the candidate has a separate tester certificate",
          "Whether the repairs covered at least 1,000 customers",
          "Whether a second distribution course was completed",
          "Whether the work includes qualifying plant operation",
        ],
        correct: 3,
        explanation: "Table 5-4.3 describes six months of operation at a minimum Grade C treatment plant. Take the actual tasks and dates to the health department for evaluation. The distribution duties of a certified C operator are distinct from the entry requirements.",
      },
      {
        section: 0,
        prompt: "A small community system changes its designated operator in responsible charge. What specific reporting duty does § 5-4.2 place on the owner?",
        choices: [
          "Notify the State in writing within one month of the change",
          "Update the designation at the next operator renewal",
          "Submit the new name with the next annual water quality report",
          "Give verbal notice at the next scheduled sanitary survey",
        ],
        correct: 0,
        explanation: "Section 5-4.2(a)(2) gives the owner no more than one month to submit written notice of the replacement. An annual report or renewal may occur long after that deadline.",
      },
      {
        section: 1,
        prompt: "Two calibrated gauges on a quiet, connected main are 36 ft apart vertically. No pump or pressure control lies between them. The lower gauge reads 55 psi. What should the upper gauge read at rest? Use 0.433 psi per foot.",
        choices: ["19.0 psi", "70.6 psi", "39.4 psi", "15.6 psi"],
        correct: 2,
        explanation: "Climbing 36 ft uses 36 × 0.433 = 15.6 psi of pressure head. Subtract that difference from 55 psi. The 15.6 psi figure alone is the change between gauges.",
      },
      {
        section: 1,
        prompt: "An open tank has a constant horizontal area of 600 ft². Its water depth drops 1.5 ft in 30 minutes while the well pump is off. The tank is the only supply. What average rate left the tank? Use 7.48 US gal per ft³.",
        choices: ["224.4 gpm", "149.6 gpm", "30.0 gpm", "6,732 gpm"],
        correct: 0,
        explanation: "The volume withdrawn is 600 × 1.5 = 900 ft³, or 6,732 gal. Divide by 30 minutes to find 224.4 gpm. This includes every withdrawal, including any leakage.",
      },
      {
        section: 1,
        prompt: "Two streets at similar elevations share a tank. Both show normal static pressure. During equivalent draw tests only the east street loses much more pressure than usual. What would best locate the extra head loss?",
        choices: [
          "Compare the two street elevations with the tank floor",
          "Compare pressures along the east feed during a test draw",
          "Repeat a static reading only at the west street gauge",
          "Review the tank’s annual maximum water surface elevation",
        ],
        correct: 1,
        explanation: "Matched pressure readings taken under flow can bracket a restriction. A partly closed valve may allow normal pressure at rest while producing a large loss when water moves.",
      },
      {
        section: 2,
        prompt: "A tank holds an average of 48,000 gal. Daily flow through it drops from 24,000 to 8,000 gal. What happens to the nominal turnover time?",
        choices: ["It falls from 6 days to 2 days", "It rises from 2 days to 3 days", "It stays at 2 days", "It rises from 2 days to 6 days"],
        correct: 3,
        explanation: "Divide average volume by throughput. The original estimate is 48,000 ÷ 24,000 = 2 days. The new estimate is 48,000 ÷ 8,000 = 6 days. Individual parcels can remain longer in a poorly mixed tank.",
      },
      {
        section: 2,
        prompt: "After a seasonal campground closes, valid disinfectant readings remain steady at the plant and tank outlet but decline repeatedly at the end of the campground branch. Which explanation should the operator investigate first?",
        choices: [
          "A systemwide drop in chemical feed at the plant",
          "Longer residence as fewer customers draw from the branch",
          "Greater turnover from increased use at the campground",
          "Reduced contact time throughout the supply network",
        ],
        correct: 1,
        explanation: "The timing and location point to reduced flow and more time for disinfectant decay along the branch. Compare meter use and nearby readings before settling on a cause.",
      },
      {
        section: 2,
        prompt: "A field instrument gives an unusually low residual at the far end of a main. Its check standard is also outside the allowed range. How should that result be handled?",
        choices: [
          "Average the reading with the most recent valid result",
          "Replace the reading with that day’s verified plant result",
          "Flag, escalate and retest promptly with a verified instrument",
          "Apply the difference from the check standard as a fixed correction",
        ],
        correct: 2,
        explanation: "The failed check undermines the measurement. Preserve the original record and follow the response procedure while obtaining a valid result. The bias may vary across the measuring range.",
      },
      {
        section: 3,
        prompt: "A hose end lies below the liquid surface in an open wash tank. During an upstream main failure, pressure at the hose connection falls below atmospheric pressure. Which mechanism threatens the supply?",
        choices: ["Thermal expansion", "Positive pump backpressure", "Normal tank drawdown", "Backsiphonage"],
        correct: 3,
        explanation: "Atmospheric pressure on the wash tank can push liquid through the submerged hose toward the low-pressure supply. No downstream pressure pump is needed for backsiphonage.",
      },
      {
        section: 3,
        prompt: "A containment device passed its annual test in March. A repair crew replaces an internal component in June. Which event now triggers another inspection and test under New York’s containment rule?",
        choices: [
          "The next billing quarter",
          "The next annual anniversary",
          "Completion of the repair",
          "A future change of property owner",
        ],
        correct: 2,
        explanation: "Section 5-1.31 requires a certified tester to inspect and test after each repair, even when the annual test was recent. The supplier must review and maintain the test record.",
      },
      {
        section: 3,
        prompt: "A former office now houses a commercial laundry with chemical feed equipment. The service pipe size and customer meter are unchanged. What should guide the supplier’s review of service protection?",
        choices: [
          "The new hazards posed by the service connection",
          "The meter diameter recorded when the office was built",
          "The date of the next scheduled customer meter replacement",
          "The number of monthly bills issued for the property",
        ],
        correct: 0,
        explanation: "New chemical connections can change the risk to the supply even if demand and meter size stay constant. Under § 5-1.31 the required protection must reflect the hazard at the service.",
      },
    ],
  },
  {
    grade: "D",
    title: "Distribution networks and purchased water",
    scope: "Grade D covers distribution systems serving more than 1,000 people and qualifying purchasing systems responsible only for distribution. This guide follows New York operator duties. Confirm the classification and exam on your approval with the health department.",
    eligibility: "Table 5-4.3 lists a high school or New York equivalency diploma, one year of operation and maintenance experience on a distribution system serving 1,000 people or more, at least 15 hours of Grade D training and a validated exam. Check proposed substitutions with the health department.",
    sections: [
      {
        title: "Locate the boundary between suppliers",
        lesson: "A purchasing system under § 5-4.1(s) buys some or all of its water, lies wholly or partly outside the seller’s normal service area or political jurisdiction, adds no further treatment and sells no water to another system. A small purchasing district can therefore need a Grade D operator. Check the experience rule separately. It includes systems serving exactly 1,000. Design work alone earns no operating experience.",
        fieldCheck: "Mark meters at supply boundaries, any additional treatment and any onward sales. For a combined monitoring schedule across suppliers, obtain State approval. An agreement between utilities alone cannot change monitoring duties.",
      },
      {
        title: "Read a pressure zone under load",
        lesson: "To compare gauges at different elevations, convert psi to feet of water by dividing by 0.433 and add the gauge elevation. This gives the hydraulic grade at each point. Between similar pipes, a large fall in hydraulic grade during a draw can reveal head loss. Account for pumps, pressure control valves and zone boundaries first. A pump trip or rapid valve movement can also produce brief high and low pressures that hourly logs miss.",
        fieldCheck: "Synchronize the pressure traces with the pump event log. Compare readings on both sides of any pressure control before attributing a drop to the main.",
      },
      {
        title: "Balance a metered district",
        lesson: "Set one time window for every meter and tank. Water available for use and losses equals imports plus local production, less exports and any increase in stored volume. A tank drawdown adds supply. Deduct metered use and authorized unmetered use, such as recorded flushing. The remainder can include meter error, mismatched times or missing records as well as leakage.",
        fieldCheck: "Verify meter multipliers, direction and timestamps. Use each tank’s level-to-volume chart and reconcile overnight industrial demand before sending crews to find a leak.",
      },
      {
        title: "Coordinate incident notifications",
        lesson: "A pressure loss can allow contamination through leaks or cross-connections. Activate the response plan and notify the responsible operator promptly. Under § 5-1.77 the supplier must notify the State within 24 hours of learning of an actual or potential public health hazard. If a public health hazard exists, Tier 1 public notice and State consultation are due within 24 hours under § 5-1.78, with additional telephone duties. A supplier’s notice to a consecutive system leaves that system responsible for reaching its own users.",
        fieldCheck: "Log when the issue became known, affected zones, contacts, corrective work and expected recovery. For a consecutive system receiving groundwater, check § 5-1.76 and Table 11B immediately. Unless the treatment exception applies, a positive distribution total coliform result triggers notice to the State and all applicable wholesalers within 24 hours.",
      },
    ],
    worked: {
      problem: "A purchasing district has no local production or exports. During one 24-hour interval the inlet meter records 412,000 gal. The district tank starts at 96,000 gal and ends at 132,000 gal. Customer meters record 340,000 gal and the crew documents 11,000 gal of authorized flushing. What volume remains unexplained, and how large is it as an average flow?",
      steps: [
        "The tank gained 132,000 − 96,000 = 36,000 gal. This water remains in storage at the end of the interval.",
        "Subtract the gain from imports. The district had 412,000 − 36,000 = 376,000 gal available for use and losses.",
        "Accounted use totals 340,000 + 11,000 = 351,000 gal. The difference is 376,000 − 351,000 = 25,000 gal.",
        "Over 1,440 minutes the difference averages 25,000 ÷ 1,440 ≈ 17.4 gpm. Check whether all meter records span the same interval and verify the storage change.",
      ],
      takeaway: "The unexplained volume gives the crew a scale for the investigation. A daily balance alone cannot locate a leak or establish its actual flow rate.",
    },
    sources: [
      ...certification,
      rule("5-1.52", "Tables for follow-up and notification"),
      rule("5-1.76", "Consecutive public water systems"),
      rule("5-1.77", "State notification"),
      rule("5-1.78", "Public notification"),
      ...operations,
    ],
    questions: [
      {
        section: 0,
        prompt: "A district of 740 people lies outside the city seller’s normal service area. It buys all its finished water from the city, adds no treatment and supplies only its own users. Which classification should the district check for its distribution operator in responsible charge?",
        choices: [
          "Grade C because the population is below 1,000",
          "Grade IIB because the city operates a small groundwater plant",
          "Grade D because the district meets the purchasing system definition",
          "The city’s treatment grade because its plant produces the water",
        ],
        correct: 2,
        explanation: "The district meets the purchasing definition in § 5-4.1(s) and handles distribution only. Section 5-4.2 includes this situation in Grade D even with fewer than 1,000 residents.",
      },
      {
        section: 0,
        prompt: "Which employment record most directly meets the standard Grade D experience row in Table 5-4.3, assuming the listed duties were performed satisfactorily?",
        choices: [
          "12 months operating and maintaining a system serving exactly 1,000 people",
          "18 months designing a new network for a district of 6,000 people",
          "12 months maintaining a purchasing district serving 850 people",
          "10 months operating mains and two months on network design for 2,400 people",
        ],
        correct: 0,
        explanation: "The experience row includes 1,000 people and requires a year of distribution operation and maintenance. A purchasing district can require Grade D without meeting the standard experience population threshold. Design time is excluded under § 5-4.1(o).",
      },
      {
        section: 0,
        prompt: "An intermunicipal agreement proposes treating a wholesale supplier and two consecutive systems as one for regulatory monitoring. Under § 5-1.76(a), what permits the systems to implement a modified schedule?",
        choices: [
          "A shared operator signs the three systems’ annual reports",
          "Each system uses the same laboratory and sampling contractor",
          "The wholesale supplier adopts the plan in its service agreement",
          "The State approves a joint schedule for the affected systems",
        ],
        correct: 3,
        explanation: "The State can allow combined monitoring when justified. A service agreement or common laboratory does not by itself change the monitoring obligation of any system.",
      },
      {
        section: 1,
        prompt: "During steady flow in a uniform main, an upstream gauge at elevation 250 ft reads 52 psi. A downstream gauge at 270 ft reads 39 psi. No pump or regulating valve lies between them. What is the approximate head loss? Use 0.433 psi per foot.",
        choices: ["50 ft", "10 ft", "30 ft", "20 ft"],
        correct: 1,
        explanation: "The 13 psi pressure drop is about 30 ft of water. The main rises 20 ft, leaving about 10 ft of head loss. Comparing just the two pressures would count the rise as friction.",
      },
      {
        section: 1,
        prompt: "After a booster station trip, customers report a brief bang and a loss of flow. Five-minute pressure averages look normal. Which evidence would best test for a pressure transient?",
        choices: [
          "Daily production totals from each station on the system",
          "An average of hourly static readings across the zone",
          "A single gauge reading after the pump has restarted",
          "High-frequency pressure traces timed to each pump trip",
        ],
        correct: 3,
        explanation: "Pressure waves can include alternating peaks and troughs that disappear in an average. A rapid time series can show the size, duration and timing of the event relative to the trip.",
      },
      {
        section: 1,
        prompt: "A reducing valve holds 55 psi just downstream under steady flow. A customer sits 40 ft higher and the path loses another 8 ft to friction. With no other controls, estimate customer pressure using 0.433 psi per foot.",
        choices: ["41.1 psi", "7.0 psi", "34.2 psi", "37.7 psi"],
        correct: 2,
        explanation: "Elevation and friction together consume 48 ft, or about 20.8 psi. Subtract that pressure from 55 psi. Using only the elevation change would overestimate pressure at the customer.",
      },
      {
        section: 2,
        prompt: "Over six hours a district imports 160,000 gal, exports 12,000 gal and draws 9,000 gal from storage. Local metered use totals 145,000 gal and authorized flushing uses 3,000 gal. With no other sources, what volume remains unexplained?",
        choices: ["9,000 gal", "27,000 gal", "12,000 gal", "21,000 gal"],
        correct: 0,
        explanation: "Drawdown contributes water. The local supply is 160,000 − 12,000 + 9,000 = 157,000 gal. Deduct 148,000 gal of authorized use to get 9,000 gal. Ignoring the export would overstate the difference.",
      },
      {
        section: 2,
        prompt: "The supply meter reports midnight to midnight. A large customer reports 06:00 to 06:00. Its batch process starts at different times each night. What should you do before interpreting day-to-day swings in the water balance?",
        choices: [
          "Treat each first six hours of plant use as unmetered demand",
          "Use the monthly average customer demand on each high-flow day",
          "Rebuild the totals from interval reads using the same time window",
          "Subtract the highest batch volume recorded during the previous month",
        ],
        correct: 2,
        explanation: "A batch near midnight can be counted in different reporting days. Align the clocks and accounting periods before attributing the changing difference to physical loss.",
      },
      {
        section: 2,
        prompt: "From 02:00 to 04:00 the sole inlet averages 68 gpm. A tank fills by 2,400 gal over those two hours and known customers use 30 gpm on average. There are no exports. What average flow remains to investigate?",
        choices: ["38 gpm", "18 gpm", "58 gpm", "48 gpm"],
        correct: 1,
        explanation: "Storage absorbs 2,400 ÷ 120 = 20 gpm. Subtract both tank filling and customer use from the inlet. That leaves 68 − 20 − 30 = 18 gpm, which still needs checks for unrecorded uses and meter error.",
      },
      {
        section: 3,
        prompt: "A consecutive system receives groundwater from two wholesalers that each operate wells. The system learns of a total coliform positive distribution result. The four-log treatment exception does not apply. Who must the consecutive system notify within 24 hours under § 5-1.76(b)?",
        choices: [
          "The State and both groundwater wholesalers supplying the district",
          "Only the wholesaler nearest the sample location and the laboratory",
          "The State and the wholesaler supplying the larger share of demand",
          "Both wholesalers, with State notification left to the larger supplier",
        ],
        correct: 0,
        explanation: "The consecutive system must contact the State and all applicable groundwater wholesalers within the stated window. Follow Table 11B as well. Contacting one supplier does not establish which source contributed water at that point.",
      },
      {
        section: 3,
        prompt: "The supplier learns of a potential public health hazard after a main break. The investigation is ongoing. Under § 5-1.77(a), when is State notification due?",
        choices: [
          "Within 48 hours because the hazard is still under investigation",
          "Within 24 hours of learning of the potential hazard",
          "Within 24 hours of receiving laboratory confirmation",
          "Within 48 hours of returning the isolated main to service",
        ],
        correct: 1,
        explanation: "The 24-hour limit starts when the supplier learns of an actual or potential public health hazard. Escalate promptly. The outer limit never overrides an instruction or response plan requiring earlier action.",
      },
      {
        section: 3,
        prompt: "A wholesaler informs a consecutive district of a public health hazard affecting all district users. Who has the public notice duty to the district’s users under § 5-1.78(a)(1)?",
        choices: [
          "The regional laboratory that confirmed the hazard",
          "The wholesaler alone because it produces the water",
          "The owner of the interconnection meter by default",
          "The district that serves the affected users",
        ],
        correct: 3,
        explanation: "The wholesaler notifies the consecutive system, which is responsible for reaching its own users. Follow Tier 1 directions, including timely State consultation and required telephone contacts. The handoff between utilities does not complete public notice.",
      },
    ],
  },
];

export default distribution;
