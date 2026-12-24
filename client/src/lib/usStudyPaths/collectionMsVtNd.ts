import type { CoursePaths } from "./types";

const mississippi = {
  title: "MDEQ · Wastewater operator certification, Rules 3.3 and 3.4",
  url: "https://www.mdeq.ms.gov/wp-content/uploads/2017/06/11-Miss.-Admin.-Code-Pt.-6.-Ch.-3.pdf",
};
const vermont = {
  title: "NEWEA · Collection Systems Certification Program, June 2026",
  url: "https://www.newea.org/wp-content/uploads/2026/06/CS-BROCHURE-Rev-06_2026-1.pdf",
};
const northDakota = {
  title: "North Dakota · System classifications and operator grades, NDAC 33.1-19-01",
  url: "https://www.legis.nd.gov/information/acdata/pdf/33.1-19-01.pdf",
};
const advanced = {
  title: "North Dakota DEQ · Grade III and IV collection study guide",
  url: "https://deq.nd.gov/Publications/MF/OperatorTrainingGuides/SG-WWC-III-and-IV.wpd.pdf",
};

export default {
  "ms-wastewater-collection": [
    {
      id: "class-i-c",
      label: "Class I-C · Investigate a storm peak",
      scope: "Use the voluntary Mississippi collection program’s capacity boundary, then follow a wet-weather complaint from the meter to the work order.",
      source: mississippi,
      steps: [
        {
          module: "Mississippi collection certification",
          task: "Choose the figure that determines the system class.",
          example: "A sewer is rated at exactly 1.0 MGD. A logger reports a brief storm peak equivalent to 1.3 MGD. Which class fits the documented capacity?",
          solution: "One million gallons per day is included in Class I-C under Rule 3.3. Record the peak for a capacity investigation. A short-term meter reading alone does not change the rated capacity.",
        },
        {
          module: "Inflow and infiltration",
          task: "Estimate the added volume during the peak.",
          example: "A branch usually carries 95 gpm at noon. During a storm it averages 245 gpm for 20 minutes. How much extra water entered during that interval?",
          solution: "Subtract the comparable dry flow first. The excess is 245 − 95 = 150 gpm. Over 20 minutes that adds 3,000 gallons. A rapid response suggests inflow. Check the entry path before assigning a cause.",
        },
        {
          module: "Inspection and maintenance",
          task: "Turn timing evidence into a repair check.",
          example: "A crew films runoff entering a low cover during the peak. A nearby pipe joint looks damp in dry weather. Which finding should guide the first follow-up?",
          solution: "Log the cover location, time and visible entry. Request an approved repair that preserves access, ventilation and road safety. Repeat the observation in comparable rain and investigate the damp joint separately.",
        },
      ],
    },
    {
      id: "class-ii-c",
      label: "Class II-C · Manage a station outage",
      scope: "Practice supervisory decisions for a larger Mississippi system. Confirm the candidate’s experience and references separately from the facility capacity.",
      source: mississippi,
      steps: [
        {
          module: "Mississippi collection certification",
          task: "Check a candidate’s experience against the two-year route.",
          example: "An applicant with a GED has 28 months of collection work. Ten months were on a 2.4 MGD Class II-C system and the rest on I-C. Does that record meet the stated experience split?",
          solution: "The total exceeds two years, but the II-C portion is two months short of one year. Document the assignment dates and confirm any credits with MDEQ. Rule 3.4 also requires the written exam and two professional references.",
        },
        {
          module: "Lift stations",
          task: "Calculate the remaining storage window while response is underway.",
          example: "Incoming flow is 760 gpm. Temporary pumping removes 510 gpm and 4,500 gallons remain before the first backup point. How fast will that margin disappear?",
          solution: "Net accumulation is 760 − 510 = 250 gpm. The margin lasts 4,500 ÷ 250 = 18 minutes at steady rates. Escalate immediately and monitor upstream levels. A rising inflow shortens the window.",
        },
        {
          module: "Regulations and programs",
          task: "Keep the reporting work moving alongside field response.",
          example: "An overflow is confirmed before extra pumping arrives. Volume is still uncertain. What should the shift lead assign now?",
          solution: "Protect the public and start the response plan. Assign someone to notify and record times, affected locations and estimates. MDEQ calls for verbal notice within 24 hours and the NeT-SewerOverflow report within five days. Follow earlier deadlines where applicable.",
        },
      ],
    },
  ],
  "vt-wastewater-collection": [
    {
      id: "grade-i",
      label: "Grade I · Trace a blocked branch",
      scope: "Prepare for voluntary NEWEA collection certification. Operator-in-training status can apply at any grade. Confirm Vermont treatment licensing separately.",
      source: vermont,
      steps: [
        {
          module: "Vermont collection certification",
          task: "Separate the system score from the operator’s status.",
          example: "A village has 20 system points. An applicant has passed the Grade I test and met the education requirement but lacks qualifying operating time. What should each record show?",
          solution: "Twenty points is the upper end of Grade I for the system. Ask NEWEA about Grade I operator-in-training status for the applicant. The system score cannot supply the missing experience.",
        },
        {
          module: "Collection system basics",
          task: "Narrow the location using more than one complaint.",
          example: "Three neighbors on separate laterals report backups. The upstream manhole is surcharged and the next downstream channel is nearly empty. Which reach needs attention first?",
          solution: "Prioritize the common main between the observations. A restriction there can raise the upstream level while starving the downstream reach. Start the backup response and confirm the layout before dispatching cleaning equipment.",
        },
        {
          module: "Safety",
          task: "Keep the response from creating a second emergency.",
          example: "A worker proposes leaning through the opening to photograph the obstruction. The crew has only a phone and traffic cones. Can they proceed?",
          solution: "Stop. Crossing the opening with any body part can constitute entry. Secure the area, apply traffic and atmospheric safeguards and arrange an approved remote inspection from outside. Entry requires the site’s full applicable controls.",
        },
      ],
    },
    {
      id: "grade-ii",
      label: "Grade II · Verify lift station performance",
      scope: "Use a small station’s run log and level readings to distinguish increased incoming flow from reduced pump output.",
      source: vermont,
      steps: [
        {
          module: "Collection operations",
          task: "Normalize the run log before comparing periods.",
          example: "The lead pump ran for 28 hours in seven days last month. This week’s partial log shows 18 hours in three days. Has daily run time gone up?",
          solution: "The earlier average was 28 ÷ 7 = 4 hours per day. The recent average is 18 ÷ 3 = 6 hours per day, a 50% rise. Check lead rotation and the other pump’s hours before inferring a station-wide increase.",
        },
        {
          module: "Lift stations",
          task: "Recover actual pump discharge from a drawdown test.",
          example: "With one pump running, calibrated wet-well volume drops 960 gallons in four minutes. Incoming flow continues at 65 gpm. What is pump output?",
          solution: "Net drawdown is 960 ÷ 4 = 240 gpm. The pump also removes incoming flow, so discharge is 240 + 65 = 305 gpm. Compare with a prior test under similar head and valve conditions.",
        },
        {
          module: "Inflow and infiltration",
          task: "Select evidence for the next investigation.",
          example: "Drawdown matches the last test. Run time remains high for days after snowmelt. Cameras show steady clear streams at several joints. What mechanism fits?",
          solution: "Persistent flow through defects suggests groundwater infiltration. Pair the camera chainages with groundwater and dry-period flow records. Compare the basin’s excess flow before and after targeted repairs.",
        },
      ],
    },
    {
      id: "grade-iii",
      label: "Grade III · Plan a sewer repair",
      scope: "Use condition data to compare repair methods and measure results in a Vermont collection district.",
      source: vermont,
      steps: [
        {
          module: "Inspection and maintenance",
          task: "Reconcile two camera runs from opposite ends.",
          example: "A 680 ft reach shows a root mass 235 ft from the upstream end. The reverse survey reports roots 445 ft from the downstream end. How many sites do these distances suggest?",
          solution: "Convert to a common origin. From upstream the second location is 680 − 445 = 235 ft. Compare connection positions and footage calibration before counting two repairs at what appears to be one site.",
        },
        {
          module: "Rehabilitation",
          task: "Identify the defect a lining proposal leaves unresolved.",
          example: "After roots are removed, a survey confirms a 42 ft sag that traps sediment. The proposal would line the existing pipe in place. What concern remains?",
          solution: "A liner generally follows the existing profile. It may seal defects while retaining the sag. Request a grade-correction alternative and compare excavation, bypass, access, capacity and service reconnection requirements.",
        },
        {
          module: "Collection operations",
          task: "Check whether the intervention reduced repeat work.",
          example: "The reach needed eight cleanings over the previous 24 months and one in the first full year after repair. What is the annualized reduction?",
          solution: "The baseline is four cleanings per year. Dropping to one saves three of four, or 75%. Check comparable maintenance triggers and seasonal conditions before projecting future costs.",
        },
      ],
    },
    {
      id: "grade-iv",
      label: "Grade IV · Review a regional expansion",
      scope: "Combine NEWEA system classification, pumping resilience and corrosion risk in an expansion review. Operator certification requires a separate application.",
      source: vermont,
      steps: [
        {
          module: "Vermont collection certification",
          task: "Determine whether a revised system score crosses a grade boundary.",
          example: "A system has 54 points. Its largest pipe changes from 36 to 48 inches. Assume every other factor stays unchanged. What does the new score indicate?",
          solution: "Section 9.2 assigns three points up to 42 inches and six above. Replace the old points to get 54 − 3 + 6 = 57. Grade IV starts at 56. Confirm the completed worksheet with NEWEA.",
        },
        {
          module: "Lift stations",
          task: "Assess capacity with the largest unit unavailable.",
          example: "The two remaining pumps together deliver 840 gpm at the actual system head. The proposed peak is 930 gpm for 45 minutes. How much usable storage would bridge that deficit?",
          solution: "The shortfall is 90 gpm, requiring 90 × 45 = 4,050 gallons before any allowance for uncertainty. Verify usable storage to the first limiting level and plan standby capacity with the engineer.",
        },
        {
          module: "Odor and corrosion control",
          task: "Account for low flows in the first construction phase.",
          example: "A new main holds 36,000 gallons. Early connections supply only 6,000 gallons per hour on average. What issue should the commissioning plan address?",
          solution: "Nominal turnover takes six hours. Intermittent pumping may leave sewage stagnant longer. Track pump cycles and sulfide near the discharge using safe monitoring procedures, then review ventilation and corrosion protection.",
        },
      ],
    },
  ],
  "nd-wastewater-collection": [
    {
      id: "grade-ia",
      label: "Grade IA · Check a small system",
      scope: "Use North Dakota’s small-system rules and follow a basic inspection. Check the statutory exclusion under NDCC 23.1-07-07 before assuming a credential is required.",
      source: northDakota,
      steps: [
        {
          module: "North Dakota operator certification rules",
          task: "Distinguish a system classification from an operator mandate.",
          example: "A small system serves 340 people and has a confirmed population equivalent of 410. Which class does the population suggest, and what does the statutory exclusion mean?",
          solution: "The population suggests Class IA, subject to DEQ’s assignment. The population equivalent is below 500, so the collection operators fall under the statutory exclusion. Grade IA is available. Check employer and other applicable requirements separately.",
        },
        {
          module: "Collection system components and pipe materials",
          task: "Recognize what a wastewater test measures.",
          example: "A report shows 180 mg/L five-day biochemical oxygen demand and 95 mg/L total suspended solids. Which figure describes the oxygen demand of material in the sewer?",
          solution: "The 180 mg/L BOD₅ result measures oxygen used under the test conditions. The 95 mg/L TSS measures retained solids. Neither figure establishes the oxygen level or safety of the air above the wastewater.",
        },
        {
          module: "Manholes and appurtenances",
          task: "Check a manhole record for a mislabeled depth.",
          example: "A survey lists rim elevation 1,461.8 ft and outlet invert 1,454.3 ft. An inspection form says the outlet is 5.7 ft below the rim. Should that entry be accepted?",
          solution: "The vertical separation is 1,461.8 − 1,454.3 = 7.5 ft. Flag the discrepancy and verify the survey datum, structure ID and outlet before correcting the record.",
        },
        {
          module: "Safety and confined space",
          task: "Recognize the limits of a surface inspection.",
          example: "An operator working alone sees a tool drop below the rim. There is no odor. Can the operator climb down to retrieve it?",
          solution: "Keep clear of the opening and secure it. Smell cannot establish a safe atmosphere. Use a safe non-entry method or arrange a properly evaluated entry with all required personnel, controls and rescue arrangements.",
        },
        {
          module: "Administration, records and regulations",
          task: "Explain an indicator result to a customer.",
          example: "A report on a sewage release lists high fecal indicator bacteria. A resident asks whether it proves which pathogen made a swimmer ill. What can the report support?",
          solution: "It indicates fecal contamination and potential exposure to pathogens. It cannot identify a specific cause of illness. Record and escalate the result under the incident plan, keep people away from the affected area and direct health questions to public health officials.",
        },
      ],
    },
    {
      id: "grade-i",
      label: "Grade I · Follow a gravity main",
      scope: "Connect a Class I system assignment with profile reading and routine cleaning decisions. DEQ publishes a shared collection study guide for Grades IA, I and II.",
      source: northDakota,
      steps: [
        {
          module: "North Dakota operator certification rules",
          task: "Verify the category and level of the person in charge.",
          example: "DEQ has assigned Class I to a collection system serving 980 population equivalent. The supervisor has Grade II distribution and Grade I collection. Which certificate matters?",
          solution: "Grade I collection matches the Class I system for direct responsible charge. The distribution grade covers a different category. Keep the current collection certificate with the assignment record.",
        },
        {
          module: "Gravity sewers, slope and flow",
          task: "Calculate a downstream invert from the profile.",
          example: "A 375 ft horizontal run falls at 0.48%. The upstream invert is 1,057.60 ft. What downstream invert would the drawing predict?",
          solution: "Convert 0.48% to 0.0048. The fall is 375 × 0.0048 = 1.80 ft. Subtract it from 1,057.60 ft to obtain 1,055.80 ft. Compare with the survey using the same elevation datum.",
        },
        {
          module: "Safety and confined space",
          task: "Recognize a trench hazard before investigating a buried defect.",
          example: "An excavation in ordinary soil is six feet deep. The sides are vertical, with no protective system. A repairer offers to step in for a single photo. What should the lead decide?",
          solution: "Keep everyone out. The short duration offers no cave-in protection. Arrange competent-person inspection, an appropriate protective system and safe access under the excavation plan before any entry.",
        },
        {
          module: "Cleaning and maintenance",
          task: "Decide whether the planned cleaning can start.",
          example: "The outlet manhole is nearly full and rising. The crew is scheduled to flush grit toward it. What takes priority?",
          solution: "Postpone flushing and begin the surcharge response. Check for downstream restrictions, station alarms and threatened backups from safe locations. Restore a reliable flow path and arrange debris recovery before resuming routine cleaning.",
        },
        {
          module: "Lift stations and pumps",
          task: "Recognize an electrical hazard during the surcharge response.",
          example: "The station alarm is active, water has reached the control cabinet and a coworker proposes wading over to reset the breaker. How should the crew respond?",
          solution: "Keep people clear of the water and equipment. Treat them as energized. Call qualified electrical personnel for isolation and verification and initiate the emergency flow-control plan from a safe location. A remote stop command cannot prove the cabinet is safe.",
        },
      ],
    },
    {
      id: "grade-ii",
      label: "Grade II · Localize excess flow",
      scope: "Use measured flow, camera evidence and station data to isolate the source of an unusually high night flow.",
      source: northDakota,
      steps: [
        {
          module: "Infiltration and inflow",
          task: "Calculate a basin’s excess nighttime contribution.",
          example: "During a stable hour the downstream meter averages 315 gpm and the upstream meter 185 gpm. Expected sanitary flow between them is 55 gpm. What remains unexplained?",
          solution: "Subtract upstream and local sanitary contributions. The excess is 315 − 185 − 55 = 75 gpm, or 4,500 gallons in the hour. Verify timing, meter accuracy and any intermittent industrial flow before blaming leakage.",
        },
        {
          module: "Inspection, CCTV and condition assessment",
          task: "Locate the next inspection without overstating the footage.",
          example: "Night footage shows clear water entering at a lateral connection 112 ft from the camera launch. Can the main be scheduled for lining based on this image?",
          solution: "Record the connection, reference manhole, direction and time. Inspect the lateral and connection under the utility’s access rules. The image shows an entry location but cannot distinguish a lateral defect from a connected drain farther upstream.",
        },
        {
          module: "Cleaning and maintenance",
          task: "Prevent a cross-connection during equipment setup.",
          example: "A crew wants to fill a jet truck with potable water through a hose submerged in the tank. Could a pressure loss contaminate the supply?",
          solution: "Yes. A pressure drop can draw contaminated water back through a submerged hose. Stop the setup. Use approved filling facilities and required backflow protection, such as a compliant air gap. A hose shutoff alone is insufficient.",
        },
        {
          module: "Lift stations and pumps",
          task: "Estimate the added pumping time caused by the excess.",
          example: "The unexplained 75 gpm persists for six hours. A single pump delivers 450 gpm. At constant output, how much extra running time does this volume require?",
          solution: "The extra volume is 75 × 360 = 27,000 gallons. Divide by 450 gpm for 60 additional minutes. Compare combined run logs and check for overlapping pumps or a change in discharge head.",
        },
        {
          module: "Odor, corrosion and hydrogen sulfide control",
          task: "Evaluate changing wastewater chemistry.",
          example: "Two samples contain the same total dissolved sulfide at equal temperature. One has pH 6.5 and the other 8.5. Which has the larger fraction as dissolved hydrogen sulfide?",
          solution: "At pH 6.5 more sulfide is present as molecular H₂S, which can escape into the air. The higher pH favors the ionized form. Neither pH reading establishes safe air. Follow the gas monitoring and exposure-control plan.",
        },
      ],
    },
    {
      id: "grade-iii",
      label: "Grade III · Explain declining pump output",
      scope: "Work through advanced DEQ study topics by connecting system head, air binding and maintenance history.",
      source: advanced,
      steps: [
        {
          module: "Lift stations and pumps",
          task: "Rebuild total dynamic head for a field test.",
          example: "The wet-well surface is at 884 ft and the open receiving surface at 922 ft. Friction and minor losses total 17 ft at measured flow. Neglect velocity-head differences. What head is required?",
          solution: "Static lift is 922 − 884 = 38 ft. Add 17 ft for a total of 55 ft. Check the measured flow against the correct impeller and speed curve at that head.",
        },
        {
          module: "Force mains",
          task: "Investigate why two pumps show the same change.",
          example: "Each pump now produces less flow at greater discharge pressure when run alone. Wet-well levels and pump speeds are comparable. A summit air valve has missed two service visits. What would you check?",
          solution: "Verify instruments and valve positions, then investigate shared restrictions such as trapped gas at the crest. A common change in both tests points toward the shared main. Arrange an authorized inspection with pressure, gas and entry controls.",
        },
        {
          module: "Safety and confined space",
          task: "Evaluate the sampling plan before sending a crew to the discharge.",
          example: "A complaint prompts wastewater sampling. The plan specifies a grab sample from a designated surface port. Someone suggests dipping a container inside a nearby manhole. What problems would this create?",
          solution: "The alternate location may sample different flows and can expose workers to gases, falls and splashes. Use the authorized point and method with required safeguards. Record location, time and sample custody. Seek approval if the point is unavailable.",
        },
        {
          module: "Administration, records and regulations",
          task: "Quantify the recovery after a documented repair.",
          example: "One pump delivered 550 gpm before an obstructed air valve was serviced and 660 gpm afterward at comparable conditions. How should the result be logged?",
          solution: "The gain is 110 ÷ 550 × 100 = 20% of the pre-service flow. Record both flow and pressure readings, speed, levels, valve ID, work performed and test times. Schedule another check for recurrence.",
        },
        {
          module: "Gravity sewers, slope and flow",
          task: "Check a proposed gravity relief line against the project criteria.",
          example: "The approved design requires a minimum slope of 0.40% for this run. The upstream invert is 945.80 ft and the downstream invert 944.60 ft, 400 horizontal feet away. Is the design criterion met?",
          solution: "The fall is 1.20 ft, so slope is 100 × 1.20 ÷ 400 = 0.30%. The project requires 1.60 ft of fall. Flag the 0.40 ft shortfall for engineering review. The stated slope is specific to this design.",
        },
      ],
    },
    {
      id: "grade-iv",
      label: "Grade IV · Evaluate a high-consequence main",
      scope: "Bring together DEQ’s advanced topics on surge, septic wastewater and emergency management for a regional force main.",
      source: advanced,
      steps: [
        {
          module: "Force mains",
          task: "Read a pressure transient against the design record.",
          example: "A high-speed recorder shows a rise from 62 to 119 psi during a pump trip. The engineer’s stated peak limit for a fitting is 110 psi. How large was the surge and how much was the limit exceeded?",
          solution: "The pressure rise was 119 − 62 = 57 psi. The peak exceeded the fitting limit by 9 psi. Follow the abnormal-pressure plan, preserve the trace and obtain engineering review before repeating the trip.",
        },
        {
          module: "Odor, corrosion and hydrogen sulfide control",
          task: "Predict the effect of an extended low-flow period.",
          example: "The main contains 84,000 gallons. Average throughput falls from 700 to 280 gpm. What happens to nominal residence time?",
          solution: "Residence increases from 84,000 ÷ 700 = 120 minutes to 84,000 ÷ 280 = 300 minutes. Longer detention can favor sulfide formation. Include the discharge structure in a safe monitoring and corrosion inspection plan.",
        },
        {
          module: "Lift stations and pumps",
          task: "Compare suction conditions with the manufacturer’s requirement.",
          example: "At the proposed emergency duty point the engineer calculates 12 ft of available net positive suction head. The pump curve lists 14 ft required. Is this duty acceptable?",
          solution: "Available head is already 2 ft below the stated requirement before any additional margin. Cavitation and loss of performance are concerns. Have the engineer review suction losses, minimum liquid level and pump selection before accepting the arrangement.",
        },
        {
          module: "Safety and confined space",
          task: "Direct an emergency response at the receiving structure.",
          example: "During authorized entry the gas alarm sounds and the entrant stops responding. The attendant has a planned non-entry retrieval system and designated rescue service. What must happen immediately?",
          solution: "Summon emergency rescue immediately, order other entrants out and initiate planned non-entry retrieval if safe and trained to do so. Prevent unauthorized entry and relay entrant count, location and hazards. The attendant must never improvise an entry rescue.",
        },
        {
          module: "Administration, records and regulations",
          task: "Check standby power sizing before accepting an emergency plan.",
          example: "A generator has a continuous rating of 90 kW. The running load totals 72 kW, but the file contains no starting data for the largest pump. Does the 18 kW difference prove it can start?",
          solution: "No. Starting current can impose a brief demand well above running load. Obtain motor starting requirements, generator transient capacity, allowable voltage dip and the start sequence. Have qualified staff verify the design and perform an authorized load test.",
        },
      ],
    },
  ],
} satisfies CoursePaths;
