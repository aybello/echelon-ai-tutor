import type { WaterLesson } from "./types";

const lesson: WaterLesson = {
  title: "New Hampshire water distribution",
  summary: "Follow a growing town’s distribution crew through a service expansion, spring flushing, valve maintenance and a storage tank investigation.",
  boundary: "Independent practice for distribution Grades I–IV. Grade I-A is a combined small-system route. These exercises give no certification or renewal credit. Confirm the current exam scope with NHDES.",
  authority: "New Hampshire Department of Environmental Services (NHDES)",
  nextStep: "Ask the owner for the assigned distribution grade. Match it to the duties and experience in your application, then confirm the current exam instructions with NHDES.",
  table: {
    title: "Initial distribution classification",
    headings: ["Grade", "People served"],
    rows: [
      ["I-A", "Apply the no-fire-protection criteria below first"],
      ["I", "Up to 1,500, excluding I-A"],
      ["II", "1,501–15,000"],
      ["III", "15,001–50,000"],
      ["IV", "50,001 or more"],
    ],
    note: "Env-Dw 502.16, Table 502-4. The small-system test also uses system type and, for community systems, service connections. Check for an adjustment under 502.17.",
  },
  units: [
    {
      title: "Check the grade before expanding service",
      objective: "Use population, fire protection and service connections to identify the initial distribution grade.",
      paragraphs: [
        "A town clerk sends two counts for a proposed extension. One counts water bills, the other counts residents served. Several apartment buildings share a single service connection. For the ordinary Grades I–IV population bands, use the people served. Keep the service connection count available for the separate Grade I-A test.",
        "Under Env-Dw 502.16, a community water system without fire protection initially falls in I-A if it serves fewer than 500 people OR has fewer than 200 service connections. Either condition works. A non-transient non-community system without fire protection qualifies at any population. Fire protection rules out both initial I-A routes.",
        "Grade I-A combines treatment and distribution for qualifying small systems. For Grades I–IV, the application identifies treatment, distribution or both. Under 502.17, NHDES can adjust the distribution grade up or down one level within I-A through IV for complexity and skill. Under 502.18, the operator’s distribution grade must be at least as high as the assigned system grade.",
      ],
      example: {
        problem: "A town with fire protection serves 14,950 people. A housing development adds 250 people through just 12 new connections. Which initial grade should the planner flag?",
        steps: [
          "Fire protection takes the initial Grade I-A route out of consideration.",
          "Add the new residents to the current population. The extension brings the total to 14,950 + 250 = 15,200 people.",
          "Grade II ends at 15,000. The projected population crosses into Grade III. Confirm the assigned grade and operator coverage with NHDES.",
        ],
        takeaway: "A small change in connections can move a system across a population threshold.",
      },
      questions: [
        {
          prompt: "A community system without fire protection serves 650 people through 185 service connections. What is its initial distribution grade?",
          choices: ["I-A", "I", "II", "III"],
          correct: 0,
          explanation: "The community system meets the fewer-than-200-connections test even though it serves more than 500 people. Table 502-4 allows either threshold without fire protection.",
        },
        {
          prompt: "A village of 480 people has 160 service connections and provides fire protection. Which feature puts the system in initial Grade I instead of I-A?",
          choices: ["The village population", "The service count", "The community designation", "The fire protection service"],
          correct: 3,
          explanation: "Both I-A entries require a system without fire protection. This village therefore falls into the ordinary band for up to 1,500 people.",
        },
        {
          prompt: "A campus is classified as a non-transient non-community system. It serves 2,100 people without fire protection. Which entry in Table 502-4 applies first?",
          choices: ["The 1,501–15,000 population band", "The I-A rule for this system type", "The under-200 connection threshold", "The rule for a Grade I community"],
          correct: 1,
          explanation: "For a non-transient non-community system without fire protection, the I-A row applies at any population. The connection threshold belongs to the community system row.",
        },
        {
          prompt: "A system serving 9,800 people with fire protection has an NHDES adjustment up one grade for complexity. What is the lowest distribution grade that covers the adjusted system?",
          choices: ["I", "II", "III", "IV"],
          correct: 2,
          explanation: "The initial population band is Grade II. An upward adjustment makes the assigned grade III, so Grade III is the minimum for that assignment.",
        },
      ],
    },
    {
      title: "Plan spring flushing and verify velocity",
      objective: "Select a notice method and convert a measured flow into velocity for the pipe being flushed.",
      paragraphs: [
        "After a winter of low demand, a crew plans to flush a dead end. Env-Dw 504.05 sets a baseline of at least once every two years and more often when cleanliness requires it. A longer interval requires drought conditions that limit production capacity or a department waiver based on records. Schedule during minimum demand whenever possible.",
        "Give at least one week’s notice to all affected premises. For a public water system serving fewer than 100 people, use first-class mail, email or hand delivery. At 100 or more, options also include other electronic means such as reverse 911 or a newspaper of general circulation. Count people across the system. If it has a website, post there at least a week ahead as well.",
        "The crew must maintain at least 3 feet per second during flushing and continue until the water runs clear. For a full round pipe, cross-sectional area equals π times inside diameter squared divided by four. Divide flow in cubic feet per second by area in square feet to get velocity. Use the approved flushing plan, protect service pressure and follow local discharge requirements.",
      ],
      example: {
        problem: "The planner needs a flow estimate for an 8-inch inside diameter main at 3 feet per second. Use 7.48 US gallons per cubic foot.",
        steps: [
          "Convert the inside diameter to feet. The area is π × (8 ÷ 12)² ÷ 4, about 0.349 square feet.",
          "Multiply by the target velocity. A flow of 0.349 × 3 is about 1.047 cubic feet per second.",
          "Multiply by 7.48 gallons per cubic foot and 60 seconds per minute to get about 470 gallons per minute (gpm). Verify actual flow and clarity in the field.",
        ],
        takeaway: "A flow reading has meaning only in relation to the bore of the main. Doubling the diameter requires four times the flow for the same velocity.",
      },
      questions: [
        {
          prompt: "A system serves 86 people and has a website. The main will be flushed in nine days. Which notice plan meets the rule for these facts?",
          choices: ["Post online today and telephone each affected home", "Publish in the local paper and post online today", "Email all affected premises and post online today", "Hand-deliver notices and post online in five days"],
          correct: 2,
          explanation: "Email provides written notice for the smaller system. The website supplement and direct notice both go out at least one week before the work.",
        },
        {
          prompt: "A system has 72 billing accounts but serves 141 people. It has no website. Which count determines whether reverse 911 is an available flushing notice method?",
          choices: ["The 72 billing accounts", "The 141 individuals served", "The active hydrants in the zone", "The homes on the affected street"],
          correct: 1,
          explanation: "Env-Dw 504.05(d) uses individuals served by the system. At 141 people the system may use reverse 911, with notice reaching all affected premises at least a week ahead.",
        },
        {
          prompt: "A 6-inch inside diameter main carries 300 gpm. Its full cross-sectional area is 0.196 square feet. Using 7.48 gallons per cubic foot, what is the approximate velocity?",
          choices: ["0.67 ft/s", "1.70 ft/s", "2.55 ft/s", "3.41 ft/s"],
          correct: 3,
          explanation: "Convert 300 ÷ 7.48 ÷ 60 to about 0.668 cubic feet per second. Divide by 0.196 square feet to get approximately 3.41 feet per second.",
        },
        {
          prompt: "Which field entry documents both the minimum flushing velocity and the required visual endpoint?",
          choices: ["3.2 ft/s throughout, clear at finish", "2.8 ft/s throughout, clear at finish", "3.5 ft/s throughout, slight haze at finish", "3.1 ft/s throughout, stopped at ten minutes"],
          correct: 0,
          explanation: "The 3.2 ft/s entry documents sustained velocity above 3 ft/s and clear water. A time limit by itself gives no evidence of clarity.",
        },
      ],
    },
    {
      title: "Build a valve rotation the next crew can use",
      objective: "Check the annual count, individual valve history, outage notice and accuracy of location records.",
      paragraphs: [
        "A road resurfacing project uncovers several valve boxes that are missing from the digital map. Env-Dw 504.08 requires an annual update of record drawings and location records using the best available information. Mark every unconfirmed location as estimated. A valve box visible on the road may still need field verification against the asset record.",
        "Under 504.06, fully turn every distribution valve at least once every 12 months or use a schedule in the system’s operations and maintenance manual or rules. That schedule must cover at least 20% annually and every valve at least once in five years. A longer cycle requires a department waiver. Schedule work to minimize customer impacts and record completion by valve ID.",
        "A separate repair may interrupt service. Under 503.18, notify affected customers at least two days before ordinary planned work likely to cause an outage. Follow the applicable delivery requirements and supplement notice on the system website if one exists. For unexpected rescheduling outside the owner’s control or an unanticipated interruption during maintenance, give as much advance notice as practicable.",
      ],
      example: {
        problem: "A documented rotation covers 237 valves. The crew has fully turned 44 distinct valves this year. How many more are needed to reach the annual minimum?",
        steps: [
          "Calculate 237 × 0.20 = 47.4 valves. Round up to 48 because a partial valve cannot count.",
          "Subtract 44 completed valves from 48. At least four additional distinct valves are needed.",
          "Sort the unfinished records by last full operation date. If six valves are due under the five-year limit, complete all six even though four would meet the annual count.",
        ],
        takeaway: "Track both the number of distinct valves completed and the age of the oldest outstanding work.",
      },
      questions: [
        {
          prompt: "A system with 320 valves uses a documented rotation. Crews have completed 60 distinct valves and repeated 12 of those for repairs. How many more distinct valves must they complete to meet the annual minimum?",
          choices: ["0", "4", "12", "16"],
          correct: 1,
          explanation: "Twenty percent of 320 is 64. The 12 repeated operations add no distinct valves to the 60 already counted. Four remain for the annual target.",
        },
        {
          prompt: "A crew turns the same 25% of valves every year for five years. There is no waiver. Which requirement has the crew missed?",
          choices: ["A minimum of one third each year", "A two-year rotation for every valve", "All valves turned fully in five years", "Half of all valves turned fully each year"],
          correct: 2,
          explanation: "Repeating the same group leaves the other 75% untouched for the entire five-year period. The schedule has to meet both coverage tests.",
        },
        {
          prompt: "An old sketch places a buried valve beside a stone wall. No one has confirmed the location. How should the location appear during the annual update?",
          choices: ["Estimated on all records", "Confirmed on the record drawing", "Estimated only on the crew’s copy", "Verified on the digital map only"],
          correct: 0,
          explanation: "Env-Dw 504.08(b) requires the estimated designation on all records until the information is positively confirmed.",
        },
        {
          prompt: "A scheduled valve replacement is likely to interrupt service. There is no flushing or unexpected rescheduling. What is the ordinary minimum advance notice period under 503.18(a)?",
          choices: ["12 hours", "24 hours", "One week", "Two days"],
          correct: 3,
          explanation: "The planned-outage provision requires at least two days. The one-week interval belongs to the distribution flushing notice rule.",
        },
      ],
    },
    {
      title: "Explain a tank drawdown",
      objective: "Reconcile storage and inflow, then separate routine operator checks from tank integrity evaluations.",
      paragraphs: [
        "A storage trend drops overnight even though the inlet meter advances. Use the tank’s level-to-volume chart for each timestamp. For a tank with a single metered inlet, no overflow and no other transfers, total outflow equals starting volume plus measured inflow minus ending volume. Match the meter interval to the storage readings before comparing with zone demand.",
        "For storage with no treatment, Env-Dw 503.11 normally requires inspection at least every 30 days. If a knowledgeable, noncertified worker performs those checks at a community or non-transient non-community system, 503.12 also requires a certified operator to inspect the system and review the records at least every 90 days. Check for any NHDES-approved reduction in routine frequency.",
        "Env-Dw 504.09 separately requires a tank inspection at least every five years to the maximum extent practical. Evaluate structural strength, corrosion, integrity and water quality. A tank of 20,000 gallons or less and under 20 years old is exempt from internal inspection unless visible damage, diminished integrity or possible adverse effects on water quality warrant it. The broader evaluation still applies.",
      ],
      example: {
        problem: "Between 1 a.m. and 3 a.m., storage falls from 132,000 to 96,000 gallons while 6,000 gallons enter. There are no other transfers or overflows. What is the average outflow?",
        steps: [
          "The tank supplies 132,000 − 96,000 = 36,000 gallons from stored water.",
          "Add the 6,000 gallons that entered. Total outflow is 42,000 gallons over two hours.",
          "Divide by 120 minutes to obtain 350 gpm. Compare with historical demand, meter timing and scheduled uses before attributing any difference to leakage.",
        ],
        takeaway: "The change in storage alone understates outflow whenever the tank also receives water.",
      },
      questions: [
        {
          prompt: "During one hour, a tank receives 18,000 gallons and storage rises from 70,000 to 76,000 gallons. With no other transfers or overflow, what is the average outflow?",
          choices: ["100 gpm", "300 gpm", "400 gpm", "200 gpm"],
          correct: 3,
          explanation: "The tank retains 6,000 of the incoming 18,000 gallons. The remaining 12,000 gallons leave in 60 minutes, averaging 200 gpm.",
        },
        {
          prompt: "Qualified noncertified staff inspect a community system’s untreated storage every 30 days. Under the ordinary schedule, what additional work must a certified operator perform at least every 90 days?",
          choices: ["Inspect the system and review inspection records", "Review the log and approve the annual drawings", "Inspect the tank interior and test the service meters", "Review production totals and verify valve rotations"],
          correct: 0,
          explanation: "Env-Dw 503.12(c)(4) requires both a certified operator’s inspection and a records review when staff perform the routine inspections.",
        },
        {
          prompt: "Each tank appears sound and has no suspected water quality impact. Which one qualifies for the internal inspection exception in 504.09(b)?",
          choices: ["18,000 gallons, 20 years old", "21,000 gallons, 12 years old", "20,000 gallons, 19 years old", "25,000 gallons, 8 years old"],
          correct: 2,
          explanation: "The capacity limit includes exactly 20,000 gallons. The age limit is strictly less than 20 years. Only the 19-year-old, 20,000-gallon tank meets both tests.",
        },
        {
          prompt: "A 12-year-old, 15,000-gallon tank shows visible damage during an evaluation. How does that affect the internal inspection exception?",
          choices: ["The exception lasts until age 20", "The damage removes the exception", "The exception lasts for five more years", "The next routine check replaces it"],
          correct: 1,
          explanation: "Visible damage defeats the exception even when both size and age qualify. Refer the condition for the required inspection under the system’s safety procedures.",
        },
      ],
    },
  ],
  sources: [
    { title: "New Hampshire Env-Dw 502–504 · Distribution grades, operations and maintenance", url: "https://www.gc.nh.gov/rules/state_agencies/env-dw500.html" },
    { title: "New Hampshire RSA 332-E · Water works operator certification", url: "https://gc.nh.gov/rsa/html/XXX/332-E/332-E-mrg.htm" },
  ],
};

export default lesson;
