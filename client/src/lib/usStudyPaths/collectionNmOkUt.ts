import type { CoursePaths } from "./types";

const utah = {
  title: "Utah Division of Water Quality · Wastewater certification exams",
  url: "https://deq.utah.gov/dwq/ww-opcert-exams",
};

export default {
  "nm-cs1-wastewater-collection": [
    {
      id: "cs1",
      label: "CS1 · Respond to a neighborhood backup",
      scope: "New Mexico Level 1 collection practice. Confirm facility requirements and eligibility with NMED. The standard pathway includes a diploma or GED, one year of qualifying experience and ten training credits.",
      source: {
        title: "New Mexico Environment Department · Certification exams and CS1 resources",
        url: "https://www.env.nm.gov/drinking_water/certification-renewal-requirements/",
      },
      steps: [
        {
          module: "Regulations",
          task: "Verify qualified coverage for the response.",
          example: "NMED has confirmed a CS1 requirement. A relief operator holds a valid New Mexico WW1 certificate. Does that credential cover the required collection functions?",
          solution: "Yes. Under 20.7.4.14(G) NMAC, WW1 includes CS1 functions. Verify current credentials, assignment and qualified coverage. A CS1 certificate alone does not establish WW1 treatment authority.",
        },
        {
          module: "Collection system",
          task: "Use the map to narrow the search.",
          example: "Flow goes from A to B to C. Both A and B are backed up, but C has shallow flow. Two streets drain to B through separate branches. Which reach deserves attention first?",
          solution: "Investigate B to C. A restriction there could affect both branches and A while limiting flow at C. Verify the mapped connections, protect affected people and activate the response plan before assigning the cause.",
        },
        {
          module: "Safety awareness",
          task: "Reassess a change in work scope.",
          example: "A surface camera cannot pass a blockage. Someone proposes entering the manhole using the existing traffic plan. The upstream lift station cycles automatically. What has changed?",
          solution: "Entry adds atmospheric, access and engulfment hazards. Keep personnel outside pending the applicable entry assessment, control of upstream flows, authorization and rescue provisions. Maintain traffic protection as a separate control.",
        },
        {
          module: "Collection system math",
          task: "Reconcile net drawdown with actual output.",
          example: "During a four-minute test, wet well storage falls by 720 US gallons while sewage enters at 95 gpm. What does the discharge meter need to show for the balance to close?",
          solution: "Storage falls by 720 ÷ 4 = 180 gpm. The pump must remove that amount plus 95 gpm of incoming flow, giving 275 gpm. A different result calls for a check of timing, inflow and the volume chart.",
        },
        {
          module: "Cross-connection control",
          task: "Recognize a potable supply hazard during cleanup.",
          example: "A fill hose connected to a potable supply is submerged in a wash tank. Nearby firefighting lowers water pressure. Which backflow mechanism is possible?",
          solution: "A pressure drop can cause backsiphonage through the submerged hose. Stop the unsafe arrangement and notify the responsible personnel. Verify the supplier’s required separation or approved protection before further use.",
        },
      ],
    },
  ],
  "ok-wastewater-collection": [
    {
      id: "technician",
      label: "Class T · Wastewater collection practice",
      scope: "Oklahoma has one Distribution and Collection Technician credential. This course focuses on wastewater collection. Also study potable distribution and storage for the combined exam. Class T duties require appropriate general supervision.",
      source: {
        title: "Oklahoma DEQ · Chapter 710, including §§ 3-32 and 5-59 (PDF)",
        url: "https://oklahoma.gov/content/dam/ok/en/deq/documents/rules/710.pdf",
      },
      steps: [
        {
          module: "Oklahoma operator certification rules",
          task: "Distinguish the technician credential from responsible charge.",
          example: "A utility lists Class T for sewer maintenance. A passing technician asks to cover a vacant operator-in-charge position alone. Does the technician credential authorize this?",
          solution: "No. Section 252:710-5-59 covers supervised duties on distribution, storage, total retention lagoon and collection systems. Confirm the designated operator’s credentials against the applicable system classification. Passing the technician exam cannot substitute for responsible-charge coverage.",
        },
        {
          module: "Infiltration and inflow",
          task: "Separate an immediate inflow source from delayed seepage.",
          example: "A storm sends runoff through a damaged cover. Three days later the road is dry but groundwater is still entering through the barrel joint. Will replacing the cover address both observations?",
          solution: "The damaged cover admits direct inflow. Groundwater through the joint is infiltration. Record both paths, evaluate the joint separately and check drainage, venting and traffic requirements before a cover change.",
        },
        {
          module: "Lift stations and pumps",
          task: "Estimate how rapidly the remaining storage is being used.",
          example: "During the storm, 480 gpm enters a station and the one available pump delivers 390 gpm. A verified volume chart shows 3,150 gallons to the high alarm. How long at these rates?",
          solution: "The well gains 90 gpm. Divide 3,150 by 90 to obtain 35 minutes to the alarm. Initiate the approved response now. This projection cannot establish the overflow time or guarantee the rates will stay constant.",
        },
        {
          module: "Administration, records and regulations",
          task: "Hand off an unresolved equipment problem.",
          example: "The alarm clears when flow falls, but the standby unit remains unavailable. What belongs in the handoff?",
          solution: "Record the station, times, measured trend, available capacity and open repair order. Identify the person handling follow-up and the contingency arrangements. Alarm clearance proves neither the repair nor restoration of backup capacity.",
        },
      ],
    },
  ],
  "ut-wastewater-collection": [
    {
      id: "grade-i",
      label: "Grade I · Trace flow and check conditions",
      scope: "Start with the fundamentals in Utah’s shared collection bank. DWQ allows any exam grade. An unrestricted Grade I certificate requires qualifying experience as well as a pass.",
      source: utah,
      steps: [
        {
          module: "Collection system components and pipe materials",
          task: "Trace where pumped conveyance begins.",
          example: "A building drain reaches a lateral, a gravity main and then a wet well. A pump discharges over a ridge. Where does the force main begin?",
          solution: "At the pump discharge piping carrying pressurized flow toward the ridge. The incoming main still conveys sewage by gravity. Mark the transition and confirm the receiving structure on the asset map.",
        },
        {
          module: "Gravity sewers, slope and flow",
          task: "Calculate a downhill pipe grade.",
          example: "Two ends of the same 360 ft horizontal reach have inverts of 486.20 and 484.76 ft. What is the downhill grade?",
          solution: "Subtract to find 1.44 ft of fall. Divide by 360 and multiply by 100 for 0.40%. Use the pipe elevations because the surface can rise even while the sewer falls.",
        },
        {
          module: "Safety and confined space",
          task: "Recognize the limits of a single measurement.",
          example: "A monitor beside an open cover shows normal oxygen. A crew member suggests this clears the entire shaft. What is missing?",
          solution: "A surface oxygen reading cannot rule out toxic gas, flammability, changing flow or hazards deeper in the space. Keep personnel outside pending the applicable assessment, monitoring, entry controls and rescue planning.",
        },
      ],
    },
    {
      id: "grade-ii",
      label: "Grade II · Diagnose a recurring obstruction",
      scope: "Use inspection evidence and operating records in the same Utah collection bank. Confirm grade-specific education and experience with DWQ. These cases organize practice across chapters.",
      source: utah,
      steps: [
        {
          module: "Inspection, CCTV and condition assessment",
          task: "Locate a defect across opposite camera runs.",
          example: "A sewer is 515 ft long between matching reference points. A reverse run places a root mass 128 ft from the downstream end. How far from the upstream end is it?",
          solution: "Subtract 128 from 515 to get 387 ft from the upstream reference. Match the adjacent joint and service openings before merging records from the two directions.",
        },
        {
          module: "Cleaning and maintenance",
          task: "Separate symptom relief from prevention.",
          example: "A cutter removes roots at 387 ft. Six weeks later the next run shows new roots at the same displaced joint. What follow-up would change the long-term risk?",
          solution: "Assess the defective joint and support for repair. Cutting frees the opening temporarily. Preserve before-and-after footage and use the recurrence interval to plan interim inspections.",
        },
        {
          module: "Manholes and appurtenances",
          task: "Check the access point after paving.",
          example: "The cover is 0.25 ft below the new pavement and street runoff enters through the seat. Must the outgoing sewer also be raised 0.25 ft?",
          solution: "No. Review an approved frame and seat correction at the surface, including traffic loads and venting. Keep pipe elevations and the hydraulic channel unchanged unless a separate design requires otherwise.",
        },
      ],
    },
    {
      id: "grade-iii",
      label: "Grade III · Interpret a station performance test",
      scope: "Focus on pump performance, system head and gas monitoring. Utah’s four routes share practice material and a mock. Check the current collection outline and Grade III qualification requirements separately.",
      source: utah,
      steps: [
        {
          module: "Lift stations and pumps",
          task: "Identify the added delivery from the lag pump.",
          example: "A station delivers 510 gpm on one pump and 825 gpm on two pumps. Inflow holds at 710 gpm. How does the well trend change?",
          solution: "One pump lets storage rise 200 gpm. Two pumps draw it down 115 gpm. The second unit adds 315 gpm to station delivery. Shared system resistance can limit the gain from parallel operation.",
        },
        {
          module: "Force mains",
          task: "Distinguish higher friction from added static lift.",
          example: "At equal elevations on a uniform main, two gauges differ by 14 psi. A previous test at the same rate showed 9 psi. Use 2.31 ft per psi. How much additional head is lost?",
          solution: "The pressure difference rose by 5 psi, equal to 11.55 ft of additional head loss. Verify gauges and valve positions before investigating deposits or trapped gas in that section.",
        },
        {
          module: "Odor, corrosion and hydrogen sulfide control",
          task: "Choose evidence that captures transient hazards.",
          example: "Weekly afternoon readings are low. Reports of odor cluster just after the station restarts at dawn. Why could both observations be accurate?",
          solution: "A short release during the first cycle can disappear before the scheduled reading. Compare suitably monitored gas trends with synchronized pump events under the safety plan. Odor cannot establish safe conditions.",
        },
      ],
    },
    {
      id: "grade-iv",
      label: "Grade IV · Prioritize investment and verify coverage",
      scope: "Use the shared collection bank for capacity and management decisions. DWQ’s current form has 110 questions with 100 scored. This practice route does not establish official topic weighting or unrestricted certification.",
      source: utah,
      steps: [
        {
          module: "Infiltration and inflow",
          task: "Estimate a project’s local contribution.",
          example: "Flow increases by 260 gpm at an upstream meter and 430 gpm at the downstream meter over the same two-hour storm response. Assume matched timing, stable sanitary use and negligible storage change. What excess entered between meters?",
          solution: "Subtract the upstream increase from the downstream increase. The reach contributes an average of 170 gpm, or 20,400 gallons over 120 minutes. Confirm the entry paths before specifying repairs.",
        },
        {
          module: "Administration, records and regulations",
          task: "Compare risk after an initial repair proposal.",
          example: "Two reaches have equal likelihood of failure. One serves a clinic with no bypass, the other an accessible storage yard. The yard repair costs less. What makes the first reach a stronger priority?",
          solution: "Service loss at the clinic has greater consequences and fewer recovery options. Document critical customers, outage duration and contingency needs alongside cost. Compare the remaining risk after each repair.",
        },
        {
          module: "Utah collection operator certification rules",
          task: "Separate an exam choice from certified coverage.",
          example: "At a Grade III facility, the proposed chief operator making process decisions in direct responsible charge holds Grade II and has applied for the Grade IV exam. Is that application enough?",
          solution: "No. R317-10-5 requires the designated chief in this role to meet at least the facility classification. Maintain qualified coverage and verify the actual certificate. Permission to take the Grade IV exam cannot fill the Grade III coverage requirement.",
        },
      ],
    },
  ],
} satisfies CoursePaths;
