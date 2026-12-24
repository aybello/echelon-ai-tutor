import type { CoursePaths } from "./types";

const minnesota = {
  title: "Minnesota Rules · Chapter 9400, operator certification",
  url: "https://www.revisor.mn.gov/rules/9400/full",
};

const wpi = {
  title: "WPI · 2025 Need-to-Know Criteria for wastewater collection",
  url: "https://gowpi.org/services/2025-need-to-know-criteria/",
};

export default {
  "mn-wastewater-collection": [
    {
      id: "s-d",
      label: "S-D · Trace a small town backup",
      scope: "Minnesota Type S practice for systems serving fewer than 1,500 people. Start with system classification and follow a complaint through field checks and closeout.",
      source: minnesota,
      steps: [
        {
          module: "Minnesota collection operator certification rules",
          task: "Separate the collection assignment from treatment.",
          example: "A town operates the sewers and pumps serving 1,260 residents. A different utility treats the wastewater, and the operations are distinctly separate. Does the receiving plant’s Class B rating determine the sewer class?",
          solution: "Use the service population for the separately operated Type S facility. Its 1,260 people put it in S-D under Rule 9400.0500, subpart 4. Verify the operator’s own certification separately.",
        },
        {
          module: "Gravity sewers, slope and flow",
          task: "Identify the first reach to check.",
          example: "Reports come from two homes on different laterals. From safe observation points, the crew confirms that both laterals feed a backed-up manhole. The next manhole downstream has little flow. Where would you investigate?",
          solution: "Check the common reach between those structures. A blockage there can hold water above both service connections and reduce flow below it. Protect affected residents and follow the backup response plan while confirming the cause.",
        },
        {
          module: "Cleaning and maintenance",
          task: "Plan for recovery before starting a pass.",
          example: "The downstream recovery unit has 520 gallons of liquid space left. A jetter will use 35 gpm for 12 minutes. If all jet water returns to the unit, how much room remains for other recovered material?",
          solution: "Jetting contributes 35 × 12 = 420 gallons, leaving 100 gallons of nominal space. Incoming sewage, grit, foaming and the unit’s operating limits can reduce the usable margin. Arrange additional capacity or shorten the pass as needed.",
        },
        {
          module: "Inspection, CCTV and condition assessment",
          task: "Record the location of a recurring obstruction.",
          example: "The footage counter reads 4 ft at the upstream pipe opening and 127 ft at a root mass. The surveyed reach is 300 ft long. Where should a crew approaching from the other pipe opening look?",
          solution: "The roots start 127 − 4 = 123 ft from the upstream opening, or 300 − 123 = 177 ft from downstream. Preserve the original readings, survey direction and endpoint IDs. Schedule a check for the entry defect after clearing the reach.",
        },
      ],
    },
    {
      id: "s-c",
      label: "S-C · Diagnose a spring flow increase",
      scope: "Minnesota Type S practice for systems serving 1,500 through 14,999 people. Examine seasonal flow, manhole defects and the evidence needed to evaluate a repair.",
      source: minnesota,
      steps: [
        {
          module: "Infiltration and inflow",
          task: "Quantify the added water during a thaw.",
          example: "A district serving 6,200 people measures 270 gpm for four hours during a thaw. Its usual flow over the same hours is 195 gpm. How much extra water passed the meter?",
          solution: "Subtract the matching baseline and multiply by elapsed minutes. The excess is (270 − 195) × 240 = 18,000 gallons. That volume may combine direct meltwater entry and groundwater seepage. Check normal demand and meter conditions before assigning a source.",
        },
        {
          module: "Manholes and appurtenances",
          task: "Match the repairs to the observed entry paths.",
          example: "A crew observes meltwater pouring through a cover at noon. Two days later the pavement is dry, but water still enters through the joint between barrel sections. Would a sealed cover resolve both?",
          solution: "Treat the cover opening as direct inflow and the buried joint as suspected groundwater infiltration. Evaluate drainage, load and ventilation requirements before a cover change. Check groundwater and joint condition separately, then inspect both paths under comparable conditions.",
        },
        {
          module: "Lift stations and pumps",
          task: "Determine whether the pump can recover storage.",
          example: "The station receives 270 gpm and one running pump discharges 330 gpm. There are 1,800 gallons between the current level and the stop point. How long should drawdown take?",
          solution: "The well loses 330 − 270 = 60 gpm, so 1,800 ÷ 60 = 30 minutes at steady rates. A longer drawdown calls for checks on actual inflow, pump delivery and level readings before assigning a pump fault.",
        },
        {
          module: "Administration, records and regulations",
          task: "Assess the renewal record for the assigned operator.",
          example: "An S-C operator has 16 approved hours in the preceding three years. Six cover wastewater and ten cover other related subjects. What still needs attention?",
          solution: "Rule 9400.1200 requires at least eight of the 16 required hours in approved wastewater courses. Obtain two more approved wastewater hours within the applicable period. Confirm course acceptance and the renewal filing requirements with MPCA.",
        },
      ],
    },
    {
      id: "s-b",
      label: "S-B · Review a station outage",
      scope: "Minnesota Type S practice for systems serving 15,000 through 49,999 people. Check staffing, remaining capacity and stored energy during an outage.",
      source: minnesota,
      steps: [
        {
          module: "Minnesota collection operator certification rules",
          task: "Check a candidate’s advancement record.",
          example: "A district serving 22,000 is preparing an S-B application for an operator with a qualifying diploma and six accepted years of relevant operation. The operator has held S-C for nine months. Is that record enough on the usual route?",
          solution: "The S-B prior certification condition in Rule 9400.0700, subpart 7 requires one year as S-C or a Class C facility operator. The listed S-C record is three months short. Document the remaining time and confirm all qualifying work and education with MPCA.",
        },
        {
          module: "Lift stations and pumps",
          task: "Project the time to an alarm with one pump unavailable.",
          example: "A station receives 825 gpm and the remaining pump delivers 675 gpm. The calibrated chart shows 2,700 gallons left to the high-level setpoint. How should the operator use those figures?",
          solution: "The well gains 150 gpm and reaches the alarm in 2,700 ÷ 150 = 18 minutes if rates hold. Activate the contingency plan immediately. Check the actual trend and available response time. The alarm elevation need not be the overflow elevation.",
        },
        {
          module: "Force mains",
          task: "Check the pressure that remains after shutdown.",
          example: "A full branch is connected to an open water surface 69.3 ft above a gauge. There is no flow. For water-like wastewater use 2.31 ft per psi. How much gauge pressure could remain at the branch?",
          solution: "Static pressure is 69.3 ÷ 2.31 = 30 psi. The column can still release liquid after a motor stops. Require the approved hydraulic and electrical isolation procedure, stored energy control and verification at the work location.",
        },
        {
          module: "Safety and confined space",
          task: "Evaluate a proposed entry after the pump trips.",
          example: "A mechanic proposes entering a wet well after checking air at the hatch. An upstream automatic gate can still release a surge. Would continuous ventilation control the remaining problem?",
          solution: "No. The gate presents an engulfment hazard. Keep personnel clear pending approved flow and energy controls, atmospheric assessment, authorization and rescue provisions. The atmospheric-only alternate procedure cannot cover an uncontrolled inflow hazard.",
        },
      ],
    },
    {
      id: "s-a",
      label: "S-A · Prioritize work across a district",
      scope: "Minnesota Type S practice for systems serving 50,000 or more people. Evaluate qualification records, rehabilitation results and risk across multiple assets.",
      source: minnesota,
      steps: [
        {
          module: "Minnesota collection operator certification rules",
          task: "Review experience and management duties separately.",
          example: "The operator of a 58,000-person system has held S-B for three years and documents eight qualifying years on the diploma route. Only 18 months involved management. What gap remains for an S-A application?",
          solution: "Rule 9400.0700 requires at least two years of management within the qualifying experience. The record is six months short despite sufficient prior certification time. Document the actual duties and level of the work for MPCA review.",
        },
        {
          module: "Infiltration and inflow",
          task: "Measure the impact of a lining project.",
          example: "At comparable high groundwater, dry-weather volume drops from 1.20 to 1.05 MGD. Customer flow is 0.90 MGD both times. What reduction in estimated infiltration can the district report?",
          solution: "Estimated infiltration falls from 0.30 to 0.15 MGD, a 50% decrease. Total metered volume fell by 12.5%. Name the denominator and document the comparable groundwater, customer use and meter conditions.",
        },
        {
          module: "Odor, corrosion and hydrogen sulfide control",
          task: "Anticipate a side effect of reduced flow.",
          example: "A branch force main holds 42,000 gallons. Average throughput drops from 350 to 280 gpm after the work. How should the district update its sulfide surveillance?",
          solution: "Average detention rises from 120 to 150 minutes, a 25% increase. Review pump cycles, temperature and protected monitoring data at the outlet. Longer detention can favor sulfide production. It cannot predict a gas concentration by itself.",
        },
        {
          module: "Inspection, CCTV and condition assessment",
          task: "Prioritize two equally deteriorated reaches.",
          example: "One crown defect is under the only access road to a hospital. A similar defect lies under an unused service road. Both have comparable estimated failure likelihood. Which deserves earlier engineering review?",
          solution: "Prioritize the hospital approach because the consequences of failure are more severe. Verify actual access, structural evidence, exposure and interim controls. Record uncertainty for both reaches and preserve the lower-priority item in the work plan.",
        },
      ],
    },
  ],
  "newea-collection-grade-1": [
    {
      id: "grade-i",
      label: "Grade I · Work a New England storm call",
      scope: "NEWEA’s voluntary regional collection program. Full Grade I requires an exam pass and at least one year of qualifying experience. Less than one year leads to the Grade I-OIT exam route.",
      source: {
        title: "NEWEA · Collection Systems Certification Program, June 2026 (PDF)",
        url: "https://www.newea.org/wp-content/uploads/2026/06/CS-BROCHURE-Rev-06_2026-1.pdf",
      },
      steps: [
        {
          module: "Safety and administrative procedures",
          task: "Identify which work belongs on a Grade I application.",
          example: "An applicant has nine months of qualifying field collection work and five months performing only treatment plant laboratory duties. Can those periods be combined to meet the first year?",
          solution: "The laboratory period does not document collection duties. With nine qualifying months, review the Grade I-OIT exam route. Record actual sewer or pumping station work, dates and responsibilities. Education cannot replace the required year.",
        },
        {
          module: "Collection system monitoring, evaluation and adjustment",
          task: "Align the rain gauge and the sewer logger.",
          example: "A rain gauge records a burst at 09:10. A sewer logger stamps the first rise at 09:24, but its clock was eight minutes fast. The rain gauge clock was accurate. What was the observed lag?",
          solution: "Subtract eight minutes from the logger time to obtain 09:16. The lag is six minutes. Preserve raw times and document the offset. A rapid rise supports investigating direct inflow but cannot identify a specific connection.",
        },
        {
          module: "Collection system operation, maintenance and restoration",
          task: "Choose the next field check.",
          example: "Flow drops quickly after the rain. Smoke previously appeared at a nearby yard drain. Can the utility count that drain as the full source of the excess flow?",
          solution: "Smoke identifies an air path. Verify the drainage connection through an approved tracing or inspection method. Assess its actual flow and check for other paths before attributing the entire peak to one property.",
        },
        {
          module: "Equipment operation, evaluation and maintenance",
          task: "Respond to a failed remote sampling check.",
          example: "A monitor responds to test gas at its inlet, but it fails the manufacturer’s blocked-line check with the field hose attached. Can the crew rely on a low reading obtained through that hose?",
          solution: "No. The sample may never reach the sensor. Take the failed setup out of use and obtain a verified working system. Maintain access restrictions. A bump response at the instrument does not verify the entire sampling path.",
        },
        {
          module: "Lift station operation and maintenance",
          task: "Interpret short cycles after a controls change.",
          example: "An 8 ft by 6 ft rectangular well used to cycle through 2 ft of depth. The new control band spans 1.5 ft. At 7.48 gallons per cubic foot, how much cycle storage was lost?",
          solution: "The lost depth is 0.5 ft. Multiply 8 × 6 × 0.5 × 7.48 to obtain 179.52 gallons less storage per cycle. Shorter cycles are plausible at unchanged flow. Review approved start limits and control settings before making changes.",
        },
        {
          module: "Applied math",
          task: "Explain why concentration and load can move differently.",
          example: "Daily flow rises from 0.30 to 0.60 MGD while flow-weighted suspended solids fall from 200 to 125 mg/L. Using 8.34, how did the daily load change?",
          solution: "Before the storm, 0.30 × 200 × 8.34 = 500.4 lb/day. During it, 0.60 × 125 × 8.34 = 625.5 lb/day. The higher flow more than offsets dilution, raising the daily load by 125.1 lb/day or 25%.",
        },
      ],
    },
  ],
  "abc-wastewater-collection": [
    {
      id: "gravity",
      label: "Gravity sewers · Check a replacement reach",
      scope: "Technical practice using US measurements. Confirm your jurisdiction’s exam version and relevant WPI outline before planning class-specific preparation.",
      source: wpi,
      steps: [
        {
          module: "Collection system components and pipe materials",
          task: "Check the transition at the repair limit.",
          example: "A new PVC spool and an existing clay pipe have the same nominal diameter. The crew measures different outside diameters. Is a standard straight coupling selected by nominal size sufficient?",
          solution: "Verify both actual diameters and material compatibility against the approved transition fitting and installation details. Nominal sizes alone do not establish compression, seal or support at the change in material.",
        },
        {
          module: "Manholes and appurtenances",
          task: "Find the actual pipe drop.",
          example: "The upstream manhole rim is at 612.4 ft and its outlet is 9.1 ft below the rim. The next rim is at 609.0 ft and the inlet is 7.2 ft below it. How far does the pipe fall?",
          solution: "The upstream invert is 612.4 − 9.1 = 603.3 ft. Downstream it is 609.0 − 7.2 = 601.8 ft. The pipe drops 1.5 ft even though the rims differ by 3.4 ft. Verify a common elevation datum.",
        },
        {
          module: "Gravity sewers, slope and flow",
          task: "Relate average slope to a pool on video.",
          example: "The replacement reach drops 1.5 ft over a horizontal run of 375 ft. The endpoints match design, but water stands at midreach after cleaning. Does the average slope exclude a sag?",
          solution: "The average downward slope is 1.5 ÷ 375 × 100 = 0.40%. A local depression can coexist with that average. Check intermediate elevations and downstream water levels before assigning the cause.",
        },
        {
          module: "Inspection, CCTV and condition assessment",
          task: "Distinguish a counter offset from a scale error.",
          example: "A counter zeroed at the opening reads 102 ft over a known 100 ft and 204 ft over a known 200 ft. A defect appears at 306 ft. What station should be checked if the error is proportional?",
          solution: "The counter reads 2% high. Divide 306 by 1.02 to obtain 300 ft from the starting opening. Keep the raw footage, record the check and verify the location before excavation.",
        },
      ],
    },
    {
      id: "pumping",
      label: "Pumping · Reconcile flow and energy",
      scope: "Shared collection practice on pump cycles, operating head and detention. These exercises use US units with water-like wastewater.",
      source: wpi,
      steps: [
        {
          module: "Lift stations and pumps",
          task: "Use fill and drawdown to check capacity.",
          example: "A 1,260-gallon operating band fills in seven minutes with the pump off. One pump drains that band in three minutes. What discharge rate is consistent with steady inflow and no drainback?",
          solution: "Inflow is 1,260 ÷ 7 = 180 gpm. Net drawdown is 1,260 ÷ 3 = 420 gpm. The pump removes both, giving 600 gpm. The ten-minute cycle also predicts six starts per hour for a single pump.",
        },
        {
          module: "Force mains",
          task: "Convert hydraulic power to shaft power.",
          example: "At 600 gpm the pump overcomes 48 ft of static lift and 18 ft of total losses. Use 3,960 for hydraulic horsepower and 80% pump efficiency. What power reaches the shaft?",
          solution: "Total head is 66 ft. The liquid receives 600 × 66 ÷ 3,960 = 10 hp. Dividing by 0.80 gives 12.5 hp at the shaft. Motor and drive losses would increase electrical input.",
        },
        {
          module: "Odor, corrosion and hydrogen sulfide control",
          task: "Account for idle time in a full main.",
          example: "A main stores 10,800 gallons. The pump delivers 600 gpm for three minutes out of every ten. How does the pump-on exchange time compare with mean detention at that duty cycle?",
          solution: "Continuous pumping would exchange the volume in 18 minutes. Average flow is 600 × 3 ÷ 10 = 180 gpm, giving 60 minutes of mean detention. Investigate sulfide with approved monitoring. Residence time cannot establish exposure.",
        },
        {
          module: "Administration and records",
          task: "Verify the daily volume before submitting a report.",
          example: "At the same 600 gpm operating point a pump logs 7.2 hours on a 24-hour day. A report lists 864,000 gallons. What value does runtime support?",
          solution: "Multiply 7.2 × 60 × 600 to obtain 259,200 gallons. The report used 24 hours of continuous pumping. Check the totalizer, operating point and any other active units. Preserve the original entry and explain any correction.",
        },
      ],
    },
    {
      id: "response",
      label: "Field response · Investigate a storm backup",
      scope: "Cross-topic practice on measurement, response and documentation. Apply the governing permit, local reporting rules and employer procedures in the field.",
      source: wpi,
      steps: [
        {
          module: "Infiltration and inflow",
          task: "Compare excess storm volumes across two basins.",
          example: "Basin A runs 300 gpm above baseline for 20 minutes. Basin B runs 90 gpm above baseline for two hours. Which adds more volume to a shared interceptor?",
          solution: "A adds 6,000 gallons. B adds 10,800 gallons. B contributes 4,800 more gallons despite its lower rate. Use timing and coincident peaks separately when checking short-term capacity.",
        },
        {
          module: "Cleaning and maintenance",
          task: "Respond to reduced downstream capacity.",
          example: "A crew arrives for routine jetting. Water is rising fast in the downstream manhole and the dispatcher reports a basement backup nearby. Should the scheduled cleaning proceed?",
          solution: "Defer the routine pass and initiate the utility’s backup response. Protect affected people, check downstream conditions safely and arrange appropriate recovery and flow management. Added jet water or displaced debris could worsen the backup.",
        },
        {
          module: "Safety and confined space",
          task: "Protect the crew when communications fail.",
          example: "During a later permitted inspection, the attendant loses the required communication link and cannot restore it through an approved backup. The entrant remains visible and the monitor shows normal air. Can work continue?",
          solution: "Order evacuation using the planned emergency signal and initiate rescue procedures if needed. Maintain the attendant post. Normal gas readings do not replace required communication. Document and resolve the problem before another entry.",
        },
        {
          module: "Administration and records",
          task: "Account for a changing release rate.",
          example: "One incident generates four calls. Field estimates put the release at 25 gpm for eight minutes and 10 gpm for the next 12 minutes. How should volume and incident count be recorded?",
          solution: "Link all four calls to one verified incident. Estimate 25 × 8 + 10 × 12 = 320 gallons. Record the rates, times, evidence, uncertainty and notifications. Follow reporting deadlines without waiting for the final estimate.",
        },
      ],
    },
  ],
} satisfies CoursePaths;
