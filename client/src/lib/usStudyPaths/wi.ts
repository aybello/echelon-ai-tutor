import type { CoursePaths } from "./types";

const guides = "https://dnr.wisconsin.gov/sites/default/files/topic/OpCert/";

export default {
  "wi-water-treatment": [
    {
      id: "subclass-s",
      label: "Subclass S",
      scope: "Follow a change in lake water through a municipal surface water plant. S covers surface water treatment. Wisconsin lists groundwater treatment and distribution separately.",
      source: {
        title: "Wisconsin DNR · Surface Water Study Guide, Subclass S",
        url: guides + "DWSGSurfaceWater.pdf",
      },
      steps: [
        {
          module: "Principles, structure and function",
          task: "Explain a sudden change at a lake intake.",
          example: "The lake surface cooled over several windy nights. The surface and bottom temperatures now nearly match. The intake smells earthy and raw turbidity has doubled, with no recent rain.",
          solution: "As the temperature difference shrinks, wind can mix the layers and bring deeper water to the intake. Check temperature and oxygen profiles against past readings. Turnover fits the observations, but the odor alone cannot identify the cause.",
        },
        {
          module: "Operation and maintenance",
          task: "Use a jar test to choose a candidate dose for further checks.",
          example: "Three jars receive the same lake water, mixing and settling time. Alum doses of 14, 20 and 26 mg/L give settled turbidities of 3.4, 1.1 and 1.2 NTU. The last jar falls below the plant’s target pH range.",
          solution: "The 20 mg/L jar produced the clearest settled water. The extra 6 mg/L in the last jar gave no improvement and depressed pH. Repeat the trial and confirm pH, alkalinity and filter performance under the plant’s procedure before a feed change.",
        },
        {
          module: "Surface water math",
          task: "Convert the candidate dose to an hourly dry feed rate.",
          example: "Raw flow holds at 1.8 million gallons per day. Estimate dry alum use at 20 mg/L on a dry product basis. Use 8.34 to convert mg/L times MGD to lb/day. The plant runs continuously.",
          solution: "Daily use is 20 × 1.8 × 8.34 = 300.24 lb/day. Divide by 24 for 12.51 lb/hr. A 30-minute feeder check should show about 6.26 lb of dry product. Compare that mass with actual delivery before relying on a dial setting.",
        },
        {
          module: "Monitoring and troubleshooting",
          task: "Find the filter hidden by a reassuring combined reading.",
          example: "Four filters carry equal flow. Three read 0.08 NTU and the fourth reads 0.40 NTU after a wash. The combined meter reads 0.16 NTU. The fourth filter has triggered its plant alarm.",
          solution: "An equal-flow estimate gives (3 × 0.08 + 0.40) ÷ 4 = 0.16 NTU. The blend can mask a single poor filter. Follow the alarm response immediately, check the individual sample line and meter, and review the filter’s restart and waste cycle.",
        },
        {
          module: "Safety and calculations",
          task: "Check how losing a filter changes the loading on the others.",
          example: "The plant takes one of four equal 200 ft² filters out of service. Total filtered flow is 1,680 gpm. The site’s operating plan caps each remaining filter at 2.5 gpm per ft².",
          solution: "With 600 ft² online, the rate is 1,680 ÷ 600 = 2.8 gpm per ft². The site cap allows 600 × 2.5 = 1,500 gpm. Reduce throughput by at least 180 gpm under the operating plan and verify the flow through each filter.",
        },
        {
          module: "Wisconsin certification rules",
          task: "Match the shift assignment to the correct waterworks subclass.",
          example: "The relief operator has passed the distribution exam. The supervisor asks whether that result by itself qualifies the operator as a Grade 1 surface water operator to take over the lake plant.",
          solution: "D applies to distribution. The lake treatment work falls under S. Grade 1 in S requires passing the S exam and a year of satisfactory experience in that subclass. Check the operator’s current DNR credentials before assigning responsibility.",
        },
      ],
    },
  ],
  "wi-water-distribution": [
    {
      id: "subclass-d",
      label: "Subclass D",
      scope: "Investigate high overnight flow in a municipal distribution zone. D covers the network carrying finished water to customers. Source treatment has separate waterworks subclasses.",
      source: {
        title: "Wisconsin DNR · Distribution Study Guide, Subclass D",
        url: guides + "DWSGDistribution.pdf",
      },
      steps: [
        {
          module: "Principles, structure and function",
          task: "Draw the boundary of the district water balance.",
          example: "A district has one inlet meter, a tank inside the district and a normally closed connection to another zone. Staff see the inlet flow rise while customer demand appears flat.",
          solution: "Trace every route across the boundary on the map and confirm the intertie position. Water entering the district can serve customers, fill the tank or escape. An open intertie would add an unmeasured route and invalidate a one-inlet balance.",
        },
        {
          module: "Distribution math",
          task: "Estimate the flow still unexplained after accounting for storage.",
          example: "Between 1 and 3 a.m. the district received 42,000 gal. Customers used an estimated 9,600 gal and tank volume increased by 18,000 gal. The intertie stayed closed.",
          solution: "Water unaccounted for is 42,000 − 9,600 − 18,000 = 14,400 gal. Over 120 minutes that is 120 gpm. Verify meter timing and any authorized use such as flushing before treating the whole difference as leakage.",
        },
        {
          module: "Monitoring and troubleshooting",
          task: "Decide whether a customer meter error could explain the gap.",
          example: "A large customer’s meter advanced 950 gal while a calibrated test unit measured 1,000 gal. The customer’s recorded overnight use was 3,800 gal at a similar flow rate.",
          solution: "Registration is 950 ÷ 1,000 × 100 = 95%. Estimated actual use is 3,800 ÷ 0.95 = 4,000 gal. The 200 gal difference explains little of the 14,400 gal gap. Check accuracy at other rates and continue the leak survey.",
        },
        {
          module: "Operation and maintenance",
          task: "Plan an isolation without losing a critical service.",
          example: "A leak survey points to a main beside a clinic. The valve map shows a loop, but the last work order says the alternate feed valve was closed for repairs. Its current position is unknown.",
          solution: "Treat the alternate feed as unconfirmed. Reconcile work orders with field checks, identify affected customers and coordinate a supply plan with the clinic. Use the approved valve sequence and monitor pressure throughout the isolation.",
        },
        {
          module: "Safety and calculations",
          task: "Recognize the limit of trench protection during the repair.",
          example: "The crew has a trench box on site. Water is entering the excavation, material is sloughing from one wall and the planned connection lies beyond the end of the box.",
          solution: "Keep the crew out. A shield protects people within its protected area and does not brace the walls. Have the competent person reassess water control, stability, protection and access before work resumes, including the connection area.",
        },
        {
          module: "Wisconsin certification rules",
          task: "Separate distribution experience from groundwater treatment experience.",
          example: "A trainee who passed D has ten months of satisfactory distribution experience and two earlier months solely treating groundwater. The trainee adds the two periods and applies for Grade 1 in D.",
          solution: "DNR looks for a year of satisfactory experience in the appropriate subclass. Ten documented months in D leave two months to establish. Keep the dates and duties separate so DNR can evaluate the distribution experience.",
        },
      ],
    },
  ],
  "wi-wastewater-general": [
    {
      id: "basic-general",
      label: "Basic General",
      scope: "Trace a high-load day from influent sampling to the discharge record. General is the common wastewater exam. Most treatment credentials also require an applicable subclass exam. Basic SS and U are exceptions to the General requirement.",
      source: {
        title: "Wisconsin DNR · Basic General Wastewater Study Guide",
        url: guides + "StudyGuideBasicGeneral.pdf",
      },
      steps: [
        {
          module: "Wastewater characteristics, flow monitoring and sampling",
          task: "Check whether the sample represents the whole day.",
          example: "A food processor sends most of its wastewater during a short cleanup shift. A morning grab looked typical. The plant’s monitoring plan calls for a 24-hour flow-proportional composite for influent BOD.",
          solution: "The grab captures only one moment and could miss the cleanup discharge. Check the sampler’s flow signal, portion count and collection times against the flow record. Follow the monitoring plan for sampling, preservation and any missed portions.",
        },
        {
          module: "Calculations",
          task: "Compare the daily organic load despite a lower concentration.",
          example: "On a usual day the plant receives 0.60 MGD at 250 mg/L BOD. The cleanup day’s composite later shows 200 mg/L at 0.90 MGD. Use 8.34 to convert MGD times mg/L to lb/day.",
          solution: "Usual load is 0.60 × 250 × 8.34 = 1,251 lb/day. Cleanup day brings 0.90 × 200 × 8.34 = 1,501.2 lb/day. The increase of 250.2 lb/day is 20%. The extra flow more than offsets the drop in concentration.",
        },
        {
          module: "Secondary biological treatment",
          task: "Interpret a drop in basin oxygen before laboratory results arrive.",
          example: "During cleanup the aeration basin’s dissolved oxygen falls from 2.2 to 0.7 mg/L. The blower display still shows its usual air rate. Staff have no current BOD result.",
          solution: "More biodegradable material can raise microbial oxygen demand. Verify the probe with an independent reading and check actual air delivery and distribution. Respond under the plant’s oxygen control plan while investigating the incoming load.",
        },
        {
          module: "Final clarification and tertiary treatment",
          task: "Check the solids return path when the blanket rises.",
          example: "The final clarifier blanket rises from 2 ft to 5 ft during the flow peak. The return sludge pump shows a run signal but its flow meter reads near zero. Effluent is becoming cloudy.",
          solution: "A run signal alone cannot confirm sludge removal. Check the return flow indication against independent evidence and review valve positions, pump condition and line restrictions safely. Rising solids and high flow together increase the risk of carryover.",
        },
        {
          module: "Disinfection",
          task: "Recognize why the same UV setting may give less protection.",
          example: "The ultraviolet unit has the usual number of lamps on. Flow is higher, suspended solids have increased and measured UV transmittance has fallen. A colleague says the lamp count proves treatment is adequate.",
          solution: "Higher flow shortens exposure, and particles can shield organisms. Lower transmittance means less light passes through the water. Check validated operating limits, intensity and alarms, follow the response plan and address upstream solids loss.",
        },
        {
          module: "Effluent discharge, permitting and reporting",
          task: "Reconcile an effluent result with the right permit condition.",
          example: "The laboratory reports 24 mg/L effluent suspended solids. The shift sheet shows a monthly average limit of 20 mg/L. The operator has only this one result and has yet to review the full WPDES permit.",
          solution: "Verify the sample point, date, method and units. Review the Wisconsin discharge permit for the averaging calculation, other limits and notification deadlines now. One result alone cannot establish the final monthly average. Preserve it in the reporting record.",
        },
      ],
    },
  ],
  "wi-wastewater-ss-basic": [
    {
      id: "ss-basic",
      label: "SS Basic",
      scope: "Investigate a wet-weather lift station alarm in a sanitary sewer collection system. Wisconsin waives the General wastewater exam for Basic SS. DNR still evaluates subclass experience and certification.",
      source: {
        title: "Wisconsin DNR · Sanitary Sewage Collection System Study Guide",
        url: guides + "StudyGuideSanitarySewer.pdf",
      },
      steps: [
        {
          module: "System components",
          task: "Determine whether a high-level alarm reflects a real rise.",
          example: "The station’s main level transmitter is flat. An independent high float trips and a second pump starts. Rain is heavy and an upstream monitor shows rising depth.",
          solution: "Treat the high level as real and activate the station response plan. Compare safe independent readings, discharge flow and pump status. A fouled or failed transmitter can hide a rise. A start signal cannot prove that the pump is moving sewage.",
        },
        {
          module: "Safety",
          task: "Set the boundary for a wet well investigation.",
          example: "A technician proposes climbing into the wet well to free the transmitter. The portable gas monitor has an overdue calibration, and no entry or rescue team is on site.",
          solution: "Prevent entry and secure the opening. Use remote checks where safe. Escalate to personnel equipped for the required confined-space assessment, isolation, atmospheric testing, entry controls and rescue arrangements. Smell cannot establish safe air.",
        },
        {
          module: "Pump rate",
          task: "Recover actual pump output from a recorded drawdown.",
          example: "After the storm a logged single-pump cycle shows a 1.5 ft drop in 4 minutes in a 10 ft by 8 ft rectangular well. Inflow held at 90 gpm. Use 7.48 gal per ft³ and assume the pump is the only outlet.",
          solution: "Volume fell by 10 × 8 × 1.5 × 7.48 = 897.6 gal. Net drawdown was 897.6 ÷ 4 = 224.4 gpm. The pump also removed the incoming 90 gpm, so output was 314.4 gpm. Compare it with prior cycles at similar discharge head.",
        },
        {
          module: "Operation and maintenance",
          task: "Use the timing of clear water to target two inspections.",
          example: "Flow in one sewer branch surges within minutes of rain and falls quickly. Another branch stays above its dry-weather baseline for days after the rain ends.",
          solution: "The rapid spike suggests direct inflow through openings or connected drains. The longer tail suggests groundwater infiltration through joints or cracks. Compare rainfall and branch flow records and use approved inspections to verify the actual routes.",
        },
        {
          module: "Rehabilitation and replacement",
          task: "Match the repair to the defect seen on the camera.",
          example: "Video shows leaking joints in a round, stable reach. Farther downstream, a section is badly offset and the pipe has partly collapsed. One proposal calls for lining both reaches without further investigation.",
          solution: "Assess the stable reach for sealing or lining, including service connections. A liner follows the available opening and cannot by itself restore a collapsed alignment. Flag the offset for an engineering review of excavation, repair or replacement.",
        },
        {
          module: "Data and records",
          task: "Make the repair location reproducible and the result measurable.",
          example: "The camera log says “leak at 82 ft” on a 300 ft reach from MH-14 to MH-15. The camera actually entered at MH-15 and traveled toward MH-14. The map measures from MH-14.",
          solution: "On the same distance reference, the defect is 300 − 82 = 218 ft from MH-14. Record both structure IDs, direction, measured distance and video reference. Link the work order and compare post-repair flows under similar rainfall and groundwater conditions.",
        },
      ],
    },
  ],
} satisfies CoursePaths;
