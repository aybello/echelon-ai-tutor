import type { CoursePaths } from "./types";

const colorado = {
  title: "Colorado Regulation 100 · sections 100.9, 100.10 and 100.14",
  url: "https://www.sos.state.co.us/CCR/GenerateRulePdf.do?ruleVersionId=11407&fileName=5%20CCR%201003-2",
};
const iowa = {
  title: "IAWEA · Voluntary Collection System Operator Certification Program",
  url: "https://www.iawea.org/collection-systems-2/",
};
const missouri = {
  title: "MWEA · Collection Systems Certification Resources",
  url: "https://mwea.org/Continuing_Education",
};

// Cases progress in complexity. Facility classification, operator eligibility
// and the exact test a candidate will sit are separate decisions.
export default {
  "co-wastewater-collection": [
    {
      id: "class-1",
      label: "Class 1 · Read a gravity sewer",
      scope: "Trace a slow reach from the as-built drawing to the maintenance record. Independent practice for Colorado collection operators.",
      source: colorado,
      steps: [
        {
          module: "Collection system basics",
          task: "Read the invert elevations in the direction of flow.",
          example: "The invert at a trailhead is 6,144.20 ft. At the next manhole, 450 horizontal feet downstream, it is 6,142.85 ft. What slope should the profile show?",
          solution: "The drop is 6,144.20 − 6,142.85 = 1.35 ft. Divide by 450 ft and multiply by 100 for a 0.30% slope. The profile tells you the overall fall. It cannot rule out a sag between the manholes.",
        },
        {
          module: "Inspection and maintenance",
          task: "Use a camera log to test the sag hypothesis.",
          example: "A camera enters standing water at 185 ft and emerges at 219 ft. The downstream channel is flowing freely. How much pipe was difficult to see?",
          solution: "The submerged interval is 219 − 185 = 34 ft. Record its position and the direction of travel. Check for deposits or a downstream restriction and use a profile survey to confirm a low point before specifying repairs.",
        },
        {
          module: "Collection operations",
          task: "Turn repeat work orders into a useful follow-up.",
          example: "A crew cleared the reach three times in 18 weeks. Each call mentions grit at the same location. What information should the next crew get?",
          solution: "Give the crew the access points, camera direction, affected interval, past removal quantities and dates. Schedule a check before the next expected buildup. Three visits alone cannot establish a safe cleaning interval.",
        },
      ],
    },
    {
      id: "class-2",
      label: "Class 2 · Check station capacity",
      scope: "Work through a lift station upgrade and a drawdown test. The Division determines the collection system class. Use the assigned class for exam planning.",
      source: colorado,
      steps: [
        {
          module: "Colorado operator certification rules",
          task: "Apply the complexity check after the population check.",
          example: "A system serving 2,900 has one qualifying municipal lift station outside the treatment property. Its firm capacity is 0.50 MGD. Which minimum does the station indicate under section 100.9.2?",
          solution: "The population initially indicates Class 1. A qualifying station with firm capacity of 0.35 to 2.49 MGD raises the minimum to Class 2. Check the other features and confirm the assigned class with the Division.",
        },
        {
          module: "Lift stations",
          task: "Include incoming flow in the pump check.",
          example: "During an approved single-pump test, usable wet-well volume falls by 960 gal in 4 minutes. Incoming flow holds at 110 gpm. What is pump discharge?",
          solution: "The net fall is 960 ÷ 4 = 240 gpm. The pump also moves the 110 gpm arriving during the test. Discharge is 350 gpm at this operating point. Compare it with the expected output at the same head.",
        },
        {
          module: "Safety",
          task: "Plan for a pump that can start remotely.",
          example: "A technician sees the stopped pump marked OFF on the control screen. The panel also accepts remote commands. Is the pump ready for hands-on service?",
          solution: "A screen indication cannot establish isolation. Follow the equipment-specific hazardous energy procedure. Authorized personnel isolate the energy sources, apply the required controls, address stored energy and verify isolation before servicing.",
        },
      ],
    },
    {
      id: "class-3",
      label: "Class 3 · Investigate an industrial upset",
      scope: "Combine a system classification check with incident response. These cases illustrate one industrial service area.",
      source: colorado,
      steps: [
        {
          module: "Colorado operator certification rules",
          task: "Separate total industrial accounts from significant industrial users.",
          example: "A system serves 18,000 people and has 14 industrial accounts. Three are formally designated significant industrial users. What does the complexity table indicate?",
          solution: "Population suggests Class 2 initially. Three or more significant industrial users indicate a Class 3 minimum. Count the designated users, then confirm the classification with the Division.",
        },
        {
          module: "Odor and corrosion control",
          task: "Recognize an atmospheric emergency before attempting a diagnosis.",
          example: "At the receiving manhole, a worker’s gas monitor alarms. The worker no longer smells the odor reported by dispatch. What takes priority?",
          solution: "Withdraw to safety and warn others. Activate the site emergency procedure and keep personnel clear. Smell can fade even while the hazard persists. Leave investigation and any rescue to the designated responders.",
        },
        {
          module: "Regulations and programs",
          task: "Give the pretreatment coordinator a defensible timeline.",
          example: "A permitted discharge started at 08:15. The first alarm was at 08:52. The normal travel time is 30 to 50 minutes. Does this establish the source?",
          solution: "The 37-minute gap fits the travel window but cannot identify the source. Share the alarm, flow, discharge and monitoring records promptly. Check other contributors and preserve samples under the incident procedure.",
        },
      ],
    },
    {
      id: "class-4",
      label: "Class 4 · Allocate capacity across districts",
      scope: "Review service population, coincident peaks and a capital repair decision. These independent cases use hypothetical system records.",
      source: colorado,
      steps: [
        {
          module: "Colorado operator certification rules",
          task: "Use the service population specified in the rule.",
          example: "The busiest month averages 96,000 residents and 6,800 additional transient visitors served per day. What does the first classification table indicate?",
          solution: "The average daily population served that month is 102,800. This exceeds 100,000 and places the system in the Class 4 population band. Verify the service counts and the Division’s determination.",
        },
        {
          module: "Inflow and infiltration",
          task: "Check whether district peaks actually coincide.",
          example: "At noon the east and west districts deliver 3.1 and 1.8 MGD to a junction. At 14:00 the rates are 2.3 and 2.9 MGD. Which observed total is greater?",
          solution: "Noon totals 4.9 MGD. At 14:00 the total is 5.2 MGD. Adding the two district maxima gives 6.0 MGD at no observed time. Check the full synchronized series before estimating capacity.",
        },
        {
          module: "Rehabilitation",
          task: "Choose the missing survey before funding a liner.",
          example: "The junction backs up despite recent cleaning. A video shows submerged joints but cannot establish the grade. A contractor proposes lining to reduce leakage. What evidence is missing?",
          solution: "Survey the profile and evaluate downstream levels and hydraulic capacity. A liner can seal a sound alignment but generally follows a sag and reduces inside diameter. Compare alternatives against the measured restriction and the consequences of another backup.",
        },
      ],
    },
    {
      id: "class-s",
      label: "Class S Wastewater · Collection practice",
      scope: "Study the collection portion of the small-system certificate. Prepare separately for wastewater treatment and confirm both facility classes.",
      source: colorado,
      steps: [
        {
          module: "Colorado operator certification rules",
          task: "Check all three conditions in section 100.10.5(e).",
          example: "A community serves exactly 3,300 people. The assigned facilities are Class D wastewater treatment and Class 1 collection. Is the population too high for Class S Wastewater?",
          solution: "No. The ceiling includes 3,300. Both required facility classes also fit. Confirm the operator’s own certification and current assignment separately. A change to Class 2 collection would put this combination outside Class S.",
        },
        {
          module: "Lift stations",
          task: "Estimate available time while the outage response is underway.",
          example: "A failed station has 4,500 gal of usable storage before the emergency limit. Flow is steady at 90 gpm and no water leaves. How soon could the level reach the limit?",
          solution: "At the observed rate, 4,500 ÷ 90 = 50 minutes. This is an estimate, not a safe waiting period. Keep the emergency plan active, track the rising level and update the estimate as flow changes.",
        },
        {
          module: "Regulations and programs",
          task: "Coordinate restoration with the receiving plant.",
          example: "The backup pump can send 240 gpm. The downstream plant asks to hold inflow to 180 gpm. Incoming flow is still 90 gpm. What could an approved 180 gpm discharge recover in 20 minutes?",
          solution: "Net recovery is 180 − 90 = 90 gpm, or 1,800 gal over 20 minutes. Coordinate the pumping arrangement and receiving limits under the response plan and verify actual discharge and level trends.",
        },
      ],
    },
  ],
  "ia-wastewater-collection": [
    {
      id: "grade-1",
      label: "IAWEA Grade 1 · Trace a backup",
      scope: "Start with gravity flow, crew safety and defect location. IAWEA offers voluntary collection certification separately from Iowa DNR treatment credentials.",
      source: iowa,
      steps: [
        {
          module: "Iowa collection certification",
          task: "Find the right exam for a new collection operator.",
          example: "A trainee wants to demonstrate foundational collection maintenance knowledge. The choices on a training calendar include a lagoon course and the IAWEA collection exam. Which should the trainee investigate?",
          solution: "IAWEA describes Grade 1 as foundational collection operation and maintenance. Check the current spring or fall conference registration for its paper exam. Lagoon treatment follows a separate path.",
        },
        {
          module: "Safety",
          task: "Plan the first visit to a busy road.",
          example: "Two nearby homes report sewage backups. The nearest access cover is in an active traffic lane. What must the crew arrange before opening the cover?",
          solution: "Follow the emergency response procedure and establish the approved traffic controls and safe work area. Plan how to guard the opening and assess atmospheric hazards. A backup report gives no authorization to enter a manhole.",
        },
        {
          module: "Collection system basics",
          task: "Narrow the likely obstruction to one reach.",
          example: "Flow runs from A through B to C. Levels at A and B are unusually high. C has only a trickle. Where should an authorized inspection begin?",
          solution: "Prioritize the B-to-C reach. High levels upstream and little downstream flow suggest a restriction there. Confirm the flow direction and consider diversions or pump changes before deciding on a repair.",
        },
      ],
    },
    {
      id: "grade-2",
      label: "IAWEA Grade 2 · Find wet-weather flow",
      scope: "Use a storm record to choose a field check and judge a repair. The voluntary IAWEA program supplies the grade names. These exercises use one example basin.",
      source: iowa,
      steps: [
        {
          module: "Inflow and infiltration",
          task: "Estimate the excess volume during a short storm.",
          example: "The basin averages 530 gpm for 40 minutes in a storm. A comparable dry window averages 215 gpm. Assume other contributions are unchanged. How much extra flow arrived?",
          solution: "Subtract the baseline to get 315 gpm. Multiply by 40 minutes for 12,600 extra gallons. This estimate includes the wet-weather response during that window only. A later groundwater contribution may persist.",
        },
        {
          module: "Inspection and maintenance",
          task: "Choose a check for a suspected direct connection.",
          example: "The rise starts within minutes of rainfall. A roof downspout disappears below ground near a sanitary lateral. How would the crew verify the route?",
          solution: "Check plans, obtain authorization and use an approved dye test with observations at the appropriate receiving points. Record timing and conditions. A fast rise alone cannot prove that this property contributes inflow.",
        },
        {
          module: "Collection operations",
          task: "Compare conditions before claiming success.",
          example: "A storm after the repair produces half the excess volume. The event also delivers half as much rain. Can the utility claim the repair removed half the inflow?",
          solution: "The storms differ. Compare similar rainfall intensity, duration, antecedent moisture and basin use across several events. Confirm the new drainage route and keep the measured volumes separate from the estimated effect of the repair.",
        },
      ],
    },
    {
      id: "grade-3",
      label: "IAWEA Grade 3 · Evaluate pump performance",
      scope: "Compare pump tests with operating records and a temporary pumping plan. This is independent preparation for the voluntary collection program.",
      source: iowa,
      steps: [
        {
          module: "Lift stations",
          task: "Recover pump discharge from a test with steady inflow.",
          example: "An approved test records a 1.5 ft drop in 3 minutes in a rectangular well 12 ft by 8 ft. Inflow is 125 gpm. Use 7.48 gal per cubic foot.",
          solution: "The level drop represents 12 × 8 × 1.5 = 144 ft³. Divide 144 × 7.48 by 3 for 359.04 gpm net drawdown. Add 125 gpm for about 484 gpm of pump discharge.",
        },
        {
          module: "Inspection and maintenance",
          task: "Check the cause before ordering a rebuild.",
          example: "The previous discharge test showed 550 gpm. Since then, the downstream operating level has risen. What else should be checked before calling the pump worn?",
          solution: "Compare suction levels, discharge head, speed and the test method. Higher head can reduce flow on the same pump curve. Check the instruments and valve positions before arranging any isolated equipment inspection.",
        },
        {
          module: "Safety",
          task: "Check the air supply for a temporary work zone.",
          example: "An engine-driven bypass pump sits beside a ventilation intake. Wind has shifted toward the intake. The crew is preparing a permit entry. What needs to change?",
          solution: "Hold entry and keep personnel clear of exhaust. Reassess engine and intake placement so the air supply stays clean. Recheck the atmosphere, controls and permit conditions with the entry supervisor before proceeding.",
        },
      ],
    },
    {
      id: "grade-4",
      label: "IAWEA Grade 4 · Prioritize rehabilitation",
      scope: "Work through a risk-based capital decision and a verification plan for the advanced voluntary collection credential.",
      source: iowa,
      steps: [
        {
          module: "Collection operations",
          task: "Rank two reaches with the utility’s screening rule.",
          example: "The utility multiplies likelihood by consequence. Reach E scores 4 and 2. Reach F scores 3 and 5. Which gets the first engineering review?",
          solution: "E scores 8 and F scores 15. Review F first under this screening rule, then check the evidence behind each rating. Urgent hazards still require immediate response regardless of the ranking.",
        },
        {
          module: "Rehabilitation",
          task: "Match a proposed repair to the actual defect.",
          example: "Reach F has leaking joints, a stable profile and no measured deformation. An adjacent reach has a deep sag and recurring deposits. Could joint grouting address both issues?",
          solution: "Grouting may seal leaking joints in a structurally sound reach. It cannot restore the grade of the adjacent pipe. Review structural condition, survey the sag and compare grade correction options separately.",
        },
        {
          module: "Inflow and infiltration",
          task: "Verify whether the leakage reduction meets the target.",
          example: "Under comparable groundwater conditions, estimated infiltration falls from 68 to 42 gpm. The project target is a 35% reduction. What should the review record?",
          solution: "The drop is 26 gpm. Relative to the original 68 gpm, 26 ÷ 68 × 100 = 38.2%. The measured comparison exceeds the target. Report the observation period and measurement uncertainty before making a long-term claim.",
        },
      ],
    },
  ],
  "mo-wastewater-collection": [
    {
      id: "level-d",
      label: "MWEA D · Work a service call",
      scope: "Follow a crew from shift briefing through blockage removal and documentation. Missouri’s voluntary MWEA collection program is separate from state treatment exams.",
      source: missouri,
      steps: [
        {
          module: "Missouri collection certification",
          task: "Use the correct application for a collection assignment.",
          example: "A crew member has eight months of qualifying sewer maintenance experience. Which listed MWEA level meets that experience figure?",
          solution: "The application lists a six-month minimum for D and two years for C. Eight months meets the D figure only. MWEA reviews the duties and dates, so check the current application before registering.",
        },
        {
          module: "Inspection and maintenance",
          task: "Avoid moving the blockage into the next reach.",
          example: "A crew plans to jet a line from its downstream access point. Previous work orders mention heavy grit just upstream. Where should the removal plan focus?",
          solution: "Plan to capture and remove the displaced grit at the downstream access point. Rear-facing jets help move debris back toward the crew. Verify the downstream reach remains clear and dispose of the material properly.",
        },
        {
          module: "Collection operations",
          task: "Leave a record a second crew can reproduce.",
          example: "The access points are 410 ft apart. The crew cleared roots 135 ft upstream from the downstream end. A camera crew will start from the upstream end. Where should it look?",
          solution: "The expected position is 410 − 135 = 275 ft from the upstream access point. Include both structure IDs, direction of travel, reference position and any distance uncertainty in the work order.",
        },
      ],
    },
    {
      id: "level-c",
      label: "MWEA C · Manage a force main",
      scope: "Use pumping and piping calculations to investigate odor complaints. These cases support the voluntary MWEA collection route.",
      source: missouri,
      steps: [
        {
          module: "Collection system basics",
          task: "Estimate the volume of a full circular force main.",
          example: "A full main is 1,800 ft long with an inside diameter of 8 inches. Use area = 0.785 × diameter squared and 7.48 gal per cubic foot. How much does it hold?",
          solution: "Convert the diameter to 8 ÷ 12 ft before squaring. Volume is 0.785 × (8 ÷ 12)² × 1,800 = 628 ft³. Multiplying by 7.48 gives about 4,697 gal.",
        },
        {
          module: "Lift stations",
          task: "Distinguish pumping time from elapsed time.",
          example: "The main holds about 4,697 gal. The pump delivers 310 gpm while running, with only 15 minutes of runtime per hour. How long is one nominal volume turnover?",
          solution: "The hourly throughput is 310 × 15 = 4,650 gal. One nominal turnover takes about 4,697 ÷ 4,650 = 1.01 hours at the average rate. Actual travel time depends on the start and stop sequence.",
        },
        {
          module: "Odor and corrosion control",
          task: "Explain why complaints cluster at the outlet.",
          example: "Complaints rise on hot mornings when pump starts are infrequent. The force main empties into a turbulent drop. What mechanism should the investigation consider?",
          solution: "Warm wastewater and long holding periods can favor sulfide formation as oxygen is depleted. Turbulence can release dissolved hydrogen sulfide. Use authorized gas monitoring and operating records. Smell cannot establish a safe atmosphere.",
        },
      ],
    },
    {
      id: "level-b",
      label: "MWEA B · Lead an overflow response",
      scope: "Rehearse public protection, spill estimation and follow-up. Apply the current local response plan and applicable reporting rules to real incidents.",
      source: missouri,
      steps: [
        {
          module: "Safety",
          task: "Set priorities near a public trail.",
          example: "Sewage is crossing a trail during a storm. The spill boundary is moving and the cause is unknown. A bystander offers to lift a cover. What should the lead do?",
          solution: "Keep the public away, prevent unauthorized work and activate the emergency plan immediately. Initiate required notifications while trained responders assess hazards and control the release safely. Avoid contact with sewage and flooded electrical equipment.",
        },
        {
          module: "Regulations and programs",
          task: "Estimate a range while documenting uncertainty.",
          example: "The crew estimates a continuous overflow between 65 and 90 gpm for a confirmed 24 minutes. An earlier start is possible. What volume can the initial log support?",
          solution: "For the confirmed period, 65 × 24 = 1,560 gal and 90 × 24 = 2,160 gal. Mark the range as an estimate for that interval only. Record the possible earlier start and update reports as evidence improves.",
        },
        {
          module: "Inflow and infiltration",
          task: "Choose follow-up evidence after the site is secured.",
          example: "A meter upstream peaked within eight minutes of the storm. The flow stayed high for two days afterward. What two mechanisms could explain the pattern?",
          solution: "A quick spike is consistent with direct inflow. An extended tail can indicate groundwater infiltration. Check rainfall, upstream pump cycles, meter accuracy and field observations before assigning the cause.",
        },
      ],
    },
    {
      id: "level-a",
      label: "MWEA A · Plan a critical repair",
      scope: "Evaluate standby capacity, acceptance evidence and release of a repaired reach. Independent cases for the voluntary MWEA collection program.",
      source: missouri,
      steps: [
        {
          module: "Lift stations",
          task: "Check the bypass plan with the largest unit unavailable.",
          example: "At the planned common discharge head, three bypass pumps contribute 680, 520 and 420 gpm. The project requires 1,000 gpm with the largest offline. Does the proposed setup pass?",
          solution: "The remaining pumps contribute 520 + 420 = 940 gpm, leaving a 60 gpm shortfall at the stated head. Revise the plan before taking the main out of service. Confirm combined performance, power and controls under test.",
        },
        {
          module: "Rehabilitation",
          task: "Reconcile the contractor’s completion claim.",
          example: "The pre-lining log lists 22 active connections and four abandoned taps. The post-lining video shows 22 openings, including one at a known abandoned tap. Can the crew accept by count?",
          solution: "No. At most 21 of those openings can match active connections. Reconcile each location, arrange correction of the abandoned opening and confirm every active service before acceptance under the project procedure.",
        },
        {
          module: "Collection operations",
          task: "Separate emergency readiness from project completion.",
          example: "The contractor submits a successful leakage test. A downstream alarm still fails its communication check. The project requires working alarms before bypass removal. What stays open?",
          solution: "The leakage result addresses pipe integrity only. Maintain the approved protective arrangements, resolve and retest the alarm path, document receipt by the duty operator and obtain the required release before removing bypass protection.",
        },
      ],
    },
  ],
} satisfies CoursePaths;
