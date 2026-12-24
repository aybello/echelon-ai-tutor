import type { CoursePaths } from "./types";

const newMexico = {
  title: "New Mexico Environment Department · Water Supply guidebooks",
  url: "https://www.env.nm.gov/drinking_water/certification-renewal-requirements/",
};
const oklahoma = {
  title: "Oklahoma DEQ · OAC 252, Chapter 710",
  url: "https://oklahoma.gov/content/dam/ok/en/deq/documents/rules/710.pdf",
};
const utah = {
  title: "Utah Division of Drinking Water · Study Help by grade",
  url: "https://deq.utah.gov/ddw/study-help",
};

export default {
  "nm-water-treatment": [
    {
      id: "ws1",
      label: "Water Supply 1 · WS1",
      source: newMexico,
      scope: "Follow a groundwater production shift. Check what your certificate covers before taking on another process.",
      steps: [
        {
          module: "New Mexico operator certification rules",
          task: "Check the assignment after a project change.",
          example: "A system serving 1,650 people produces groundwater only. Its owner now proposes adding chlorination. Can a WS1 operator cover both stages alone?",
          solution: "The 501–5,000 column of 20.7.4.12 NMAC lists WS1 for groundwater production alone and WS2 for chlorination. Arrange appropriate certified coverage before commissioning. The equipment change matters even though population is unchanged.",
        },
        {
          module: "Wells and source water production",
          task: "Compare two well tests using the same reference mark.",
          example: "At 360 gpm the static depth is 86 ft and the pumping depth is 116 ft. Last year the same test gave 15 gpm per foot. What changed?",
          solution: "Drawdown is 116 − 86 = 30 ft. Specific capacity is 360 ÷ 30 = 12 gpm/ft, down 20%. Check test duration, recovery, flow calibration and nearby pumping before attributing the loss to the well.",
        },
        {
          module: "Storage",
          task: "Estimate time above reserve during an outage.",
          example: "A tank holds 142,000 gal and must retain 70,000 gal. A second well supplies 140 gpm against demand of 260 gpm. When is the reserve reached?",
          solution: "Usable storage is 72,000 gal. Net withdrawal is 120 gpm, giving 600 minutes or 10 hours at steady rates. Start the contingency process early and track actual level and demand.",
        },
      ],
    },
    {
      id: "ws2",
      label: "Water Supply 2 · WS2",
      source: newMexico,
      scope: "Track a change in well blend through chemical feed, filtration and disinfection. Use the stated process assumptions for each calculation.",
      steps: [
        {
          module: "Fluoridation",
          task: "Recalculate background fluoride before setting a target.",
          example: "A 180 gpm well supplies 0.20 mg/L fluoride and a 120 gpm well supplies 0.60 mg/L. How much must be added for an illustrative 0.70 mg/L target?",
          solution: "The first well supplies 60% of the flow. Background is 0.60 × 0.20 + 0.40 × 0.60 = 0.36 mg/L. The required addition is 0.34 mg/L. Verify with a representative finished sample and the approved operating plan.",
        },
        {
          module: "Aeration, filtration and iron/manganese removal",
          task: "Locate the cause of an iron complaint.",
          example: "Total iron after a pressure filter rises from 0.08 to 0.32 mg/L while dissolved iron holds at 0.04 mg/L. What fraction changed?",
          solution: "Particulate iron went from 0.04 to 0.28 mg/L. Look for solids passing the bed and check flow, differential pressure and wash history. Increasing oxidation alone may leave that failure unresolved.",
        },
        {
          module: "Disinfection",
          task: "Separate demand from CT.",
          example: "With no incoming chlorine a dose of 2.3 mg/L leaves 1.0 total and 0.8 free at the outlet. Effective time is 22 minutes. What two values go in the log?",
          solution: "Demand is 2.3 − 1.0 = 1.3 mg/L. Free chlorine CT is 0.8 × 22 = 17.6 mg·min/L. Compare that CT with the applicable requirement at the measured pH and temperature.",
        },
      ],
    },
    {
      id: "ws3",
      label: "Water Supply 3 · WS3",
      source: newMexico,
      scope: "Use the common chapters for higher-level decisions before the separate WS3 practice set. Review the current NMED guide for other WS3 topics.",
      steps: [
        {
          module: "New Mexico operator certification rules",
          task: "Map a multi-process plant to the certification table.",
          example: "A 7,200-person system operates pressure filters and proposes adding ion exchange. Its operator holds WS3. Which treatment rows apply and is DS2 work also included?",
          solution: "Pressure filtration is listed at WS2 and ion exchange at WS3 for that population. WS3 covers both, and 20.7.4.14(E) includes DS2 duties. Check coverage for the rest of the treatment train separately.",
        },
        {
          module: "Chemical stabilization and corrosion control",
          task: "Quantify an alkalinity deficit.",
          example: "After treatment the water has 24 mg/L alkalinity as CaCO3. A bench target is 39 mg/L. Assume 1.68 mg/L pure sodium bicarbonate per 1 mg/L alkalinity increase at 1.0 MGD. What daily mass follows?",
          solution: "A 15 mg/L gap requires 25.2 mg/L bicarbonate. Multiply by 1.0 × 8.34 to get 210.17 lb/day. Verify the product basis and actual pH response before considering a process adjustment.",
        },
        {
          module: "Mechanical systems and pumps",
          task: "Check whether an apparent pump gain is real.",
          example: "At 660 gpm and 120 ft of head, a pump now needs 30 shaft hp. It previously needed 25 hp at the same duty. What changed?",
          solution: "Water power remains 660 × 120 ÷ 3,960 = 20 hp. Pump efficiency dropped from 20/25 = 80% to 20/30 ≈ 67%. Verify the instrument readings and inspect for recirculation or wear under the maintenance plan.",
        },
        {
          module: "Sampling, reporting and regulations",
          task: "Reconstruct a sampling event.",
          example: "A chain-of-custody entry shows Well 4 at 09:00. The bottle says Well 2, and its operator log shows both wells running. Can the result be assigned by production volume?",
          solution: "Production does not identify the tap. Hold the assignment, contact the lab, preserve the conflicting entries and check original collection evidence. If the identity remains unresolved, arrange a valid replacement and address any missed deadline.",
        },
      ],
    },
  ],
  "ok-water-treatment": [
    {
      id: "class-d",
      label: "Waterworks D",
      source: oklahoma,
      scope: "Practice daily checks on a small supply, from verifying a result to deciding when maintenance can begin.",
      steps: [
        {
          module: "Source water and water quality",
          task: "Use a raw-water trend to choose the next test.",
          example: "After a thaw, specific conductance rises while turbidity stays near baseline. Salt was recently applied upstream. What evidence would strengthen the runoff hypothesis?",
          solution: "Compare sodium and chloride with pre-thaw values and the timing of runoff. Conductance responds to several ions and does not identify the salt. A normal turbidity reading cannot exclude dissolved material.",
        },
        {
          module: "Laboratory",
          task: "Verify a surprising residual.",
          example: "A test run 35 minutes after sampling gives 0.15 mg/L. A live analyzer at the same tap shows 0.65 mg/L. Which reading should you use to assess current conditions?",
          solution: "Immediately collect and test a fresh sample with a verified method and compare it with the simultaneous analyzer reading. Record both results and the original delay. Apply the low-residual procedure while investigating.",
        },
        {
          module: "Safety",
          task: "Check isolation before opening a pump.",
          example: "The motor is locked out. A pressure gauge on the pump side of the discharge valve still reads 26 psi. Is maintenance ready to start?",
          solution: "No. Treat the pressure as live. Have authorized staff isolate all paths, control stored energy and verify the safe state under the energy-control procedure. Include common headers and automatic valves in the review.",
        },
      ],
    },
    {
      id: "class-c",
      label: "Waterworks C",
      source: oklahoma,
      scope: "Connect jar tests to full-scale clarification and filter performance during a storm.",
      steps: [
        {
          module: "Coagulation, flocculation and sedimentation",
          task: "Select a defensible jar-test result.",
          example: "Two jars give 1.2 and 0.7 NTU. The first settled for 10 minutes and the second for 25. Which dose should be transferred to the plant?",
          solution: "Neither result isolates the dose effect. Repeat at matched temperature, mixing, sampling depth and settling time. Compare settled turbidity, pH and floc characteristics before considering an authorized change.",
        },
        {
          module: "Chemical feed and process control",
          task: "Translate the selected dose into a pump check.",
          example: "For this exercise, a dry-equivalent dose of 20 mg/L is needed at 1.2 MGD. Each gallon of liquid carries 4 lb of dry equivalent. What continuous output is expected?",
          solution: "The dry requirement is 1.2 × 20 × 8.34 = 200.16 lb/day. Divide by 4 and then 24 to get 2.085 gal/hr. Use a timed calibration at operating backpressure to confirm delivery.",
        },
        {
          module: "Filtration",
          task: "Anticipate the next filter constraint.",
          example: "Three identical beds each have 300 ft² of surface. Total flow is 2,700 gpm and the site limit is 4 gpm/ft². Can one bed come offline without reducing flow?",
          solution: "Two beds give 600 ft². The resulting 4.5 gpm/ft² exceeds the stated limit. At most 2,400 gpm fits this check. Coordinate at least a 300 gpm reduction and verify the other process constraints.",
        },
      ],
    },
    {
      id: "class-b",
      label: "Waterworks B",
      source: oklahoma,
      scope: "Evaluate an alternate source through metals removal, disinfection and reporting.",
      steps: [
        {
          module: "Iron, manganese and specialized treatment",
          task: "Check whether oxidation is limiting treatment.",
          example: "Iron removal stays steady after a switch. The water pH falls and dissolved manganese at the filter inlet climbs from 0.02 to 0.17 mg/L. What should the team examine before changing backwash?",
          solution: "Examine oxidant demand, contact time and pH with paired samples around the contactor. Manganese can stay soluble when iron oxidizes successfully. Backwash alone cannot convert dissolved manganese into filterable particles.",
        },
        {
          module: "Disinfection and CT",
          task: "Test the operating margin at greater flow.",
          example: "The approved effective time is 44 minutes. At constant volume and baffling, production rises 25%. Outlet residual is 1.0 mg/L at that higher flow and the exercise requires 40 mg·min/L. Is there a margin?",
          solution: "Effective time falls to 44 ÷ 1.25 = 35.2 minutes. CT is 35.2 mg·min/L, a deficit of 4.8. Activate the approved response for insufficient CT and document the affected period.",
        },
        {
          module: "Monitoring, regulations and reporting",
          task: "Calculate a single-site annual average.",
          example: "A TTHM location has four quarterly results of 55, 69, 81 and 71 µg/L. Another site is lower. Which concentration enters this location’s annual comparison?",
          solution: "The sum is 276 µg/L, giving 69 µg/L or 0.069 mg/L at this site. Use its own locational running annual average. Check other evaluation triggers separately and retain all four observations.",
        },
      ],
    },
    {
      id: "class-a",
      label: "Waterworks A",
      source: oklahoma,
      scope: "Plan coverage and assess the consequences of a process change across multiple treatment barriers.",
      steps: [
        {
          module: "Oklahoma operator certification rules",
          task: "Plan responsible charge during a vacancy.",
          example: "The superintendent of a Class A plant is retiring. A Class B shift leader proposes taking responsible charge while the vacancy is advertised. What must be arranged?",
          solution: "OAC 252:710-3-34 permits one class below for shift leadership. Responsible charge requires a valid credential at least at the facility class. Arrange Class A coverage and verify the distinct assignments.",
        },
        {
          module: "Corrosion control, fluoridation and softening",
          task: "Evaluate a secondary disinfectant switch.",
          example: "Finished pH and alkalinity are unchanged in a trial, but oxidation conditions at lead-bearing pipe surfaces will change. Which risk remains?",
          solution: "Existing lead scale can change stability. Review corrosion-control studies, representative tap results and applicable agency approvals before implementation. Calcium carbonate saturation alone cannot establish control of lead release.",
        },
        {
          module: "Disinfection and CT",
          task: "Combine inactivation ratios across different conditions.",
          example: "For the same target, two approved segments achieve 21 and 24 mg·min/L. Their respective required CT values are 35 and 60. What margin is available?",
          solution: "The ratios are 21/35 = 0.60 and 24/60 = 0.40. They sum to 1.00, meeting the exercise target exactly with no margin. Recheck the limiting temperature, pH, flow and residual before relying on the result.",
        },
      ],
    },
  ],
  "ut-water-treatment": [
    {
      id: "t1",
      label: "Treatment I · T1",
      source: utah,
      scope: "Start with the Utah treatment assignment and the first checks on a small filtration shift. Practice pump and site security decisions alongside basic math.",
      steps: [
        {
          module: "Utah certification rules",
          task: "Check the discipline before booking.",
          example: "Two systems each serve 900 people. One only chlorinates well water. The other operates filtration, with no higher grade from complexity. Which is the T1 example?",
          solution: "The filtration system fits the DDW Treatment I population band. Groundwater chlorination alone falls under Distribution. Confirm the required grade in each system’s WaterLink IPS report.",
        },
        {
          module: "Groundwater and specialized treatment",
          task: "Recognize a suction-side fault.",
          example: "A raw-water pump sounds like gravel, suction pressure has dropped and flow fluctuates. The strainer differential has nearly doubled. Which fault fits?",
          solution: "The increasing strainer loss reduces suction head and may cause cavitation. Protect the pump under the site procedure and arrange qualified inspection after safe isolation. Check for stable flow and pressure after correction.",
        },
        {
          module: "Water treatment math",
          task: "Separate water power from shaft input.",
          example: "The clean pump now delivers 330 gpm against 72 ft. Pump efficiency is 75%. What are water and shaft horsepower?",
          solution: "Water power is 330 × 72 ÷ 3,960 = 6 hp. Input at the shaft is 6 ÷ 0.75 = 8 hp. Electrical input must also account for motor and drive losses.",
        },
        {
          module: "Safety",
          task: "Respond to evidence of unauthorized access.",
          example: "An unoccupied chemical room has a damaged door. The entry alarm was acknowledged from an unknown account overnight. Is it safe to go inside for a quick inventory?",
          solution: "Stay clear, notify the response team from a safe point and follow the security and water safety procedures. Preserve logs, keep others away and leave hazard and contamination assessment to qualified responders.",
        },
      ],
    },
    {
      id: "t2",
      label: "Treatment II · T2",
      source: utah,
      scope: "Follow a winter cold front from the intake through floc formation and clarification.",
      steps: [
        {
          module: "Source water and water quality",
          task: "Choose the right sampling window.",
          example: "Turbidity usually peaks 25 minutes after creek stage starts to rise. Today stage begins rising at 06:20. The regular sample is due at 08:00. What extra checks matter?",
          solution: "The expected peak is around 06:45. Add event sampling on the rising limb, around the peak and into recovery. Keep the scheduled sample and record intake conditions for comparison.",
        },
        {
          module: "Coagulation and flocculation",
          task: "Replicate cold plant conditions.",
          example: "A jar test at 19°C clears well. The plant treats 6°C water and has weak floc. What must change before comparing doses?",
          solution: "Repeat with fresh 6°C water and comparable pH, mixing and sampling times. Cold water can slow floc growth and settling. Vary one factor at a time and record the condition with each result.",
        },
        {
          module: "Sedimentation and clarification",
          task: "Recheck overflow when a basin is isolated.",
          example: "Two 60 by 25 ft basins share 1.8 MGD. One is isolated. The site permits 800 gpd/ft² per operating basin. What is the new flow limit?",
          solution: "One basin has 1,500 ft². At 800 gpd/ft² it can accept 1.2 MGD. Reduce the planned rate by at least 0.6 MGD or arrange approved additional capacity before isolation.",
        },
      ],
    },
    {
      id: "t3",
      label: "Treatment III · T3",
      source: utah,
      scope: "Reconcile feed, filter and contact-basin evidence during a high-flow event.",
      steps: [
        {
          module: "Chemical feed and process control",
          task: "Find a false high feed command.",
          example: "A controller sees 2.4 MGD when a verified reference shows 2.0. The chemical pump follows its command and solution strength is correct. What dose results from a 15 mg/L setpoint?",
          solution: "The controller supplies 2.4/2.0 = 1.20 times the intended mass. Actual dose is 18 mg/L. Follow the feed deviation response and confirm both flows and pump delivery before restoring control.",
        },
        {
          module: "Filtration",
          task: "Investigate a single-filter event.",
          example: "One unit rises from 0.07 to 0.31 NTU in 12 minutes while all other units remain low. Combined effluent is stable. Can the event be closed?",
          solution: "No. The other units can mask a problem. Confirm with a representative sample, check loading and instrument condition, follow run termination and diversion criteria, and retain the individual trend for reporting review.",
        },
        {
          module: "Disinfection and CT",
          task: "Evaluate a baffling change.",
          example: "A basin holds 150,000 gal at 2,500 gpm. An engineering check changes the approved factor from 0.70 to 0.50. Free outlet residual remains 1.1 mg/L. How much CT is lost?",
          solution: "Nominal detention is 60 minutes. Effective time falls from 42 to 30 minutes, so CT drops from 46.2 to 33.0 mg·min/L. The lost 13.2 requires immediate comparison with the current target.",
        },
      ],
    },
    {
      id: "t4",
      label: "Treatment IV · T4",
      source: utah,
      scope: "Work through a capacity review that links process reliability, monitoring obligations and staffing.",
      steps: [
        {
          module: "Water treatment math",
          task: "Compare two operating schedules.",
          example: "A filter bank has 1,200 ft² in service for 16 hours at 3,600 gpm, then 900 ft² in service for eight hours at 3,150 gpm. Which period has higher loading?",
          solution: "The first period is 3.0 gpm/ft² and the second is 3.5 gpm/ft². The smaller bank has higher loading despite lower total flow. Compare the second rate with approved limits and projected head loss.",
        },
        {
          module: "Monitoring and regulations",
          task: "Decide whether routine reporting can wait.",
          example: "At 14:00 on Tuesday a utility learns of a confirmed Tier 1 violation. A customer report goes out Friday. How should the two communications be coordinated?",
          solution: "Begin response and state consultation immediately. Give required notice as soon as practical, no later than 14:00 Wednesday. Retain distribution records and include applicable information in the routine report as well.",
        },
        {
          module: "Utah certification rules",
          task: "Check staffing after reclassification.",
          example: "An upgrade raises a treatment plant from Grade III by population to Grade IV by points. The existing crew is Grade III. Who decides the transition and what coverage must be planned?",
          solution: "Grade IV governs. The Director determines the certification timing after the upgrade. Plan appropriate coverage for direct responsible charge and for each shift under 24-hour shift operation. Confirm the determination with DDW.",
        },
      ],
    },
  ],
} satisfies CoursePaths;
