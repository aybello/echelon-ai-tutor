import type { CoursePaths } from "./types";

const delaware = {
  title: "Delaware Administrative Code · 16 DE Admin. Code 4463",
  url: "https://regulations.delaware.gov/AdminCode/title16/4463",
};
const nebraska = {
  title: "Nebraska DWEE · Title 179, Chapter 10",
  url: "https://dwee.nebraska.gov/sites/default/files/titles/Title%20179%20Effective%2003-18-2025.pdf",
};
const westVirginia = {
  title: "West Virginia Secretary of State · 64 CSR 4, Public Water Systems Operators",
  url: "https://apps.sos.wv.gov/adlaw/csr/ruleview.aspx?document=17826",
};

export default {
  "de-water-treatment": [
    {
      id: "base",
      label: "Base level · Treatment foundations",
      source: delaware,
      scope: "Practice a small well-system shift on the base-level and OIT route. Check supervision requirements and the actual license before taking responsibility.",
      steps: [
        {
          module: "Delaware licensing and endorsements",
          task: "Review a proposed duty change.",
          example: "A well system uses liquid hypochlorite and distributes 410 gpm at 20 psi. Its owner plans to add a cartridge filter. What changes for the operator?",
          solution: "The base scope includes hypochlorination and this lower-flow distribution work. Appendix A lists cartridge treatment under Filtration. Check that the assigned operator and person in direct responsible charge have the applicable coverage before starting the unit.",
        },
        {
          module: "Disinfection endorsement",
          task: "Reconstruct demand from the shift log.",
          example: "A well has no incoming chlorine. A 2.6 mg/L dose leaves 1.1 mg/L total and 0.8 mg/L free after 25 minutes. What was consumed and what remains combined?",
          solution: "Demand is 2.6 − 1.1 = 1.5 mg/L at 25 minutes. The combined fraction is 1.1 − 0.8 = 0.3 mg/L. Subtracting free from applied would incorrectly count that combined chlorine as consumed.",
        },
        {
          module: "Water quality, sampling and regulations",
          task: "Resolve a questionable reading before handoff.",
          example: "A previous shift recorded 0.2 mg/L free chlorine from a bottle driven back from a remote tap. An immediate test on a fresh sample at the tap reads 0.7 mg/L. Should the log show their average?",
          solution: "Keep both observations with times and methods. Transport can lower the first result. Verify the immediate test with a checked kit and follow the low-residual and reporting procedures. Averaging would conceal the handling difference.",
        },
      ],
    },
    {
      id: "disinfection",
      label: "Disinfection · Exposure and controls",
      source: delaware,
      scope: "Use the endorsement categories to review chlorine, UV and alarms. Confirm the specific unit processes on your license.",
      steps: [
        {
          module: "Disinfection endorsement",
          task: "Compare effective contact after a flow change.",
          example: "A 60,000 gal tank changes from 1,000 to 1,500 gpm. With a baffling factor of 0.5 and a steady 1.2 mg/L outlet residual, can it still deliver a practice target of 30 mg·min/L?",
          solution: "Effective time drops from 30 to 20 minutes. CT falls from 36 to 24 mg·min/L, six below target. Follow the approved response to protect supply and check the applicable target at actual temperature and pH.",
        },
        {
          module: "Water quality, sampling and regulations",
          task: "Bound a UV validation excursion.",
          example: "A reactor requires at least 85% UV transmittance at its approved conditions. The confirmed reading is 82% from 10:10 to 10:18 at 450 gpm. What can the operator document?",
          solution: "About 8 × 450 = 3,600 gal passed during the recorded interval. Trace where it went, including diversion and storage. Preserve sensor and flow records, check for a longer affected period and use the approved off-specification procedure. Lamp status alone cannot justify credit.",
        },
        {
          module: "Safety",
          task: "Control access after a gas alarm.",
          example: "A maintenance contractor waiting outside the chlorination room proposes opening the door to see if the detector is faulty. What should the shift operator do?",
          solution: "Keep people clear, move to the designated safe location and activate the emergency plan. Give responders the detector location, time and personnel status. Leave entry and verification to the equipped response team.",
        },
      ],
    },
    {
      id: "chemical-feed",
      label: "Chemical feed · Product strength and dosing",
      source: delaware,
      scope: "Work from an active dose to a verified pump setting. Separate product purity, calibration and finished-water response.",
      steps: [
        {
          module: "Chemical feed endorsement",
          task: "Translate an inhibitor dose into liquid feed.",
          example: "A 0.75 MGD plant needs 2.0 mg/L of active inhibitor. Product weighs 10 lb/gal and is 30% active. What solution volume should the operator expect each day?",
          solution: "Active requirement is 0.75 × 2.0 × 8.34 = 12.51 lb/day. Each gallon supplies 3 lb active, so predicted drawdown is 4.17 gal/day. Verify that the dose and product label express the same active ingredient.",
        },
        {
          module: "Treatment math",
          task: "Check actual pump capacity.",
          example: "The target is 3.6 gal/hr. An installed pump draws 18 US fluid ounces in three minutes at normal operating pressure. How far is it from target?",
          solution: "Output is 18 ÷ 3 × 60 ÷ 128 = 2.8125 gal/hr, about 22% below target. Verify column isolation, timing, injection pressure and active concentration before adjusting the pump under procedure.",
        },
        {
          module: "Safety",
          task: "Evaluate a shared unloading area.",
          example: "An acid drum and a hypochlorite tote have separate connections, but both spill trays drain to one sump. Can this arrangement contain a simultaneous leak safely?",
          solution: "The common sump allows acid and hypochlorite to mix and release chlorine gas. Hold the transfer until approved segregation and independent compatible containment are in place. Check labels, the SDS and emergency access before unloading.",
        },
      ],
    },
    {
      id: "filtration",
      label: "Filtration · Media and membranes",
      source: delaware,
      scope: "Practice filter loading, individual barrier performance and reverse osmosis. Use Appendix A to check the particular filtration process.",
      steps: [
        {
          module: "Filtration endorsement",
          task: "Schedule an outage within a loading constraint.",
          example: "Three beds of 180 sq ft each treat 1,260 gpm. One is due for backwash. What reduction keeps the remaining beds at or below a site limit of 3 gpm/sq ft?",
          solution: "Two beds offer 360 sq ft, enough for 1,080 gpm at the limit. Reduce production by at least 180 gpm before the outage, verify the split and watch each outlet for disturbed deposits.",
        },
        {
          module: "Water quality, sampling and regulations",
          task: "Separate an instrument concern from a failed barrier test.",
          example: "One membrane rack fails the approved pressure-decay control limit. Its outlet turbidity is 0.04 NTU and the combined reading is 0.03 NTU. Which evidence governs?",
          solution: "Remove the affected unit from service under the integrity procedure. Low turbidity can conceal a small breach. Preserve both sets of data, investigate and repair as needed, then demonstrate restored integrity before return.",
        },
        {
          module: "Treatment math",
          task: "Check recovery and salt rejection separately.",
          example: "An RO unit receives 500 gpm at 800 mg/L dissolved solids. It produces 375 gpm of permeate at 40 mg/L. What are the two performance percentages?",
          solution: "Recovery is 375 ÷ 500 = 75% of water flow. Salt rejection is (800 − 40) ÷ 800 = 95% on a concentration basis. The remaining 125 gpm leaves as concentrate if there are no other losses.",
        },
      ],
    },
    {
      id: "surface-water",
      label: "Surface water · Coagulation through settling",
      source: delaware,
      scope: "Follow storm runoff through a conventional treatment train. Use changing source quality and individual basin data to choose the next check.",
      steps: [
        {
          module: "Surface water operations (coagulation to sedimentation)",
          task: "Decide whether to repeat a dose comparison.",
          example: "At 16 mg/L alum a jar reaches 1.1 NTU in eight minutes. At 22 mg/L another reaches 0.8 NTU in twelve minutes. Has the higher dose proved better?",
          solution: "The second jar had four extra minutes to settle. Repeat both at equal temperature, mixing, sampling depth and settling time. Include pH and alkalinity in the comparison before considering a plant trial.",
        },
        {
          module: "Chemical feed endorsement",
          task: "Estimate the alkalinity available after coagulation.",
          example: "The raw water has 32 mg/L alkalinity as calcium carbonate. A jar dose is 38 mg/L alum. For this test each mg/L consumes 0.50 mg/L alkalinity. What remains?",
          solution: "Estimated consumption is 19 mg/L, leaving 13 mg/L as calcium carbonate. That estimate cannot predict pH by itself. Check the measured coagulation pH and settled-water performance across the trial range.",
        },
        {
          module: "Treatment math",
          task: "Balance flow to unequal clarifiers.",
          example: "A 900 sq ft clarifier and a 1,500 sq ft clarifier share 1.68 MGD. What flow should each carry to equalize the surface overflow rate?",
          solution: "Combined area is 2,400 sq ft. Dividing 1,680,000 gpd by that area gives 700 gpd/sq ft. Allocate 630,000 and 1,050,000 gpd respectively. Verify the actual inlet split, weirs and outlet turbidities.",
        },
      ],
    },
    {
      id: "other-treatment",
      label: "Other specified treatment · Air and ion transfer",
      source: delaware,
      scope: "Compare aeration, dechlorination and electrodialysis. Reverse osmosis appears as a downstream process listed under Filtration.",
      steps: [
        {
          module: "Other specified treatment (aeration, dechlorination, membranes)",
          task: "Trace a volatile contaminant through aeration.",
          example: "Water enters a packed tower at 40 µg/L and leaves at 6 µg/L. Exhaust is drawn toward a nearby building intake. Does the water result resolve that concern?",
          solution: "The water concentration dropped 85%, but air stripping transfers material into the exhaust. Review the discharge path, intake separation and any required air controls with the safety lead. A low outlet water result cannot clear an inhalation hazard.",
        },
        {
          module: "Water quality, sampling and regulations",
          task: "Select the right residual before a sensitive membrane.",
          example: "A dechlorination outlet receives chloraminated water. Free chlorine reads 0.01 mg/L but total is 0.31 mg/L. Can the downstream process rely on the free result?",
          solution: "About 0.30 mg/L is combined chlorine. Check total residual after mixing and reaction against the downstream protection criterion. Follow the protective procedure if out of range and verify analyzer performance and reducing-agent delivery.",
        },
        {
          module: "Treatment math",
          task: "Close an electrodialysis salt balance.",
          example: "A steady unit receives 100 gpm at 600 mg/L and produces 80 gpm at 250 mg/L. Assuming two outlets and no storage or salt loss, what concentration should the other outlet carry?",
          solution: "Concentrate flow is 20 gpm. Using common flow units, (100 × 600 − 80 × 250) ÷ 20 = 2,000 mg/L. A large mismatch calls for checking flows, sample timing and unmeasured streams.",
        },
      ],
    },
  ],
  "ne-water-treatment": [
    {
      id: "grade-iii",
      label: "Grade III · Filtered-system foundations",
      source: nebraska,
      scope: "Use these treatment cases as a bridge within Nebraska’s integrated operator ladder. Grade IV distribution practice is separate. Check the state’s Grade III study materials for broader coverage.",
      steps: [
        {
          module: "Nebraska licensing rules",
          task: "Match each duty to its minimum grade.",
          example: "A community of 1,650 filters well water to remove iron staining. It proposes the same Grade IV operator for shift process decisions and responsible charge. Which role needs higher coverage?",
          solution: "Aesthetic filtration places the small system in Class III under 179 NAC 10-004. Grade IV meets the basic process-decision minimum, but responsible charge requires Grade III or higher. Arrange both roles before assigning the shift.",
        },
        {
          module: "Groundwater and specialized treatment",
          task: "Check declining well performance.",
          example: "At 300 gpm a well draws down 20 ft. Six months later a comparable test at the same rate draws down 25 ft. What has changed?",
          solution: "Specific capacity fell from 15 to 12 gpm per foot of drawdown, a 20% decline. Check reference elevations, recovery, test duration, neighboring wells and meter accuracy before diagnosing the screen or aquifer.",
        },
        {
          module: "Monitoring and regulations",
          task: "Verify the nitrate sample after a well switch.",
          example: "One well supplies 150 gpm at 2 mg/L as N and a second supplies 350 gpm at 8 mg/L as N. Where should the estimated blend be checked?",
          solution: "The expected blend is (150 × 2 + 350 × 8) ÷ 500 = 6.2 mg/L as N. Use the designated entry point after complete mixing and a certified laboratory for compliance. Preserve the pump lineup and sampling time.",
        },
      ],
    },
    {
      id: "grade-ii",
      label: "Grade II · Plant operations",
      source: nebraska,
      scope: "Work through the treatment portion of Nebraska public water operation. Grade II requires a previous Grade III examination pass and qualifying education and experience.",
      steps: [
        {
          module: "Coagulation and flocculation",
          task: "Find a weak link after changing wells.",
          example: "The alum dose stays fixed. Raw pH is unchanged but alkalinity falls from 74 to 30 mg/L as calcium carbonate. Rapid-mix pH falls and the settled water deteriorates. Which bench comparison will help?",
          solution: "Lower alkalinity means less buffering. Compare doses at several controlled coagulation pH values using the new blend. Hold mixing and settling constant. Compare settled turbidity and remaining alkalinity before selecting a controlled trial.",
        },
        {
          module: "Filtration",
          task: "Account for wash and startup losses.",
          example: "A bed runs 20 hours at 750 gpm, including 12 minutes sent to waste. It then uses 27,000 gal of finished water for backwash. What net contribution did this cycle make?",
          solution: "Gross flow through the bed is 900,000 gal. Subtract 9,000 gal for startup and 27,000 gal for wash to get 864,000 gal. Use this net basis when comparing water available to storage.",
        },
        {
          module: "Disinfection and CT",
          task: "Verify two sequential contact segments.",
          example: "One segment provides 15 mg·min/L against a requirement of 30. The second provides 18 against 40 for the same target. Do they meet the goal together?",
          solution: "The ratios are 0.50 and 0.45, totaling 0.95. That leaves 5% of the target unmet. Follow the approved response, verify effective times and outlet residuals and check the required CT for each segment’s conditions.",
        },
      ],
    },
    {
      id: "grade-i",
      label: "Grade I · Multi-system supervision",
      source: nebraska,
      scope: "Review treatment decisions spanning operators, parallel processes and contingencies. Grade I follows a Grade II examination pass within Nebraska’s public water licensing system.",
      steps: [
        {
          module: "Nebraska licensing rules",
          task: "Assess shared responsible charge.",
          example: "A filtered community system serving 17,000 and an unfiltered one serving 1,100 want to share a Grade II operator. The sites are 29 miles apart. Is distance enough?",
          solution: "The filtered system is Class I. Shared responsible charge needs Grade I even though the second system is smaller. Each system needs a written coordination plan and local contact. Check actual travel and supervisory time and obtain Department approval.",
        },
        {
          module: "Chemical feed and process control",
          task: "Diagnose a biased flow signal.",
          example: "A feeder targets 20 mg/L and follows a meter displaying 3.0 MGD. A verified reference shows 2.5 MGD. Product strength and pump delivery are correct. What dose is being applied?",
          solution: "The command assumes 3.0 ÷ 2.5 = 1.20 times the actual flow. Applied dose is 24 mg/L, 20% high. Check the input scaling and affected interval and use the approved fallback while correcting the signal.",
        },
        {
          module: "Water treatment math",
          task: "Budget time for an outage.",
          example: "Demand is 2,250 gpm and the remaining train safely produces 1,550 gpm. Storage starts at 510,000 gal with a 230,000 gal reserve. How much time is available at steady rates?",
          solution: "Usable volume is 280,000 gal. At a 700 gpm deficit this lasts 400 minutes, or 6 hours 40 minutes. Set action points well before reserve and reassess demand, level and approved alternative supply through the outage.",
        },
      ],
    },
  ],
  "wv-water-treatment": [
    {
      id: "class-i",
      label: "Class I · From OIT to plant duties",
      source: westVirginia,
      scope: "Begin with the OIT route and a small groundwater system. Compare documented experience with Table 64-4A and review the approved Class I course requirement.",
      steps: [
        {
          module: "West Virginia operator certification rules",
          task: "Check which hours count toward Class I.",
          example: "An OIT reports 180 hours before the certificate was issued, 1,280 qualifying treatment hours after issuance and 780 more exclusively in distribution. What gap remains?",
          solution: "Exclude the pre-issue hours. At most 600 distribution hours can count. That leaves 1,880 eligible hours against 2,000, a gap of 120 qualifying treatment hours. Have the Chief Operator verify duties and dates.",
        },
        {
          module: "Source water and water quality",
          task: "Assess a storm response at a well.",
          example: "After heavy rainfall, turbidity jumps from 0.12 to 1.4 NTU at a limestone well. Water temperature changes rapidly, then both return near baseline. What should be reported?",
          solution: "Report the magnitude, timing and recovery alongside rainfall, pumping and wellhead observations. Fast recharge through fractures may bypass natural filtration. Follow source protection procedures and seek state assessment where surface influence is suspected.",
        },
        {
          module: "Laboratory",
          task: "Resolve an apparent increase in free chlorine.",
          example: "A DPD free chlorine test reads 0.45 mg/L in the prescribed window and 0.70 several minutes later. Combined chlorine may be present. Which result should guide the next check?",
          solution: "The late reading may include chloramine interference. Repeat immediately on a fresh sample with verified reagents and the correct timing. Keep the on-time reading and document the discrepancy. Do not average results taken at different reaction times.",
        },
      ],
    },
    {
      id: "class-ii",
      label: "Class II · Operating coverage and treatment",
      source: westVirginia,
      scope: "Follow a small surface-water system through staffing, clarification and filter performance. Check the Class II experience split and any approved alternatives in §8.",
      steps: [
        {
          module: "West Virginia operator certification rules",
          task: "Check an uncovered operating shift.",
          example: "A 6,400-person community river plant plans an operating shift with only a Class I operator who has passed the Class II exam. No written waiver has been issued. Can that arrangement begin?",
          solution: "This is a Class II facility. Maintain Class II or higher presence in the primary facility while operating. Passing the exam allows consideration of a limited waiver. It does not grant one. Confirm required additional staffing and authorized coverage.",
        },
        {
          module: "Coagulation, flocculation and sedimentation",
          task: "Investigate unequal settled-water quality.",
          example: "Two equal basins share 1.2 MGD. One receives 780,000 gpd and shows higher effluent turbidity. The same floc reaches both. How far is the busier basin above an equal share?",
          solution: "An equal share is 600,000 gpd. The busier basin runs 180,000 gpd, or 30%, above that share. Check flow controls, weir levels and sludge depth before changing chemistry across both trains.",
        },
        {
          module: "Filtration",
          task: "Explain a winter backwash problem.",
          example: "At the same wash rate, a 30-inch sand bed expands to 36 inches in summer and 39 inches in winter. How has expansion changed?",
          solution: "Summer expansion is 6 ÷ 30 = 20%. Winter is 9 ÷ 30 = 30%. Higher viscosity in cold water increases drag. Compare with the approved expansion range and inspect wash troughs for media loss.",
        },
      ],
    },
    {
      id: "class-iii",
      label: "Class III · Process and staffing review",
      source: westVirginia,
      scope: "Prepare for higher-level operating decisions at a medium surface-water plant. Check the 90 CEU and experience provisions of Table 64-4A before applying.",
      steps: [
        {
          module: "West Virginia operator certification rules",
          task: "Count everyone supplied by the plant.",
          example: "A river system serves 8,900 directly plus 2,400 through another system. Which levels cover the Chief Operator and the minimum primary-facility presence?",
          solution: "The combined population is 11,300, placing it in Class III. The Chief Operator must hold Class III or higher. At least Class II must be present at the primary facility while operating. Confirm additional staffing duties independently.",
        },
        {
          module: "Disinfection and CT",
          task: "Identify an inadequate parallel contact train.",
          example: "Two trains each need 25 mg·min/L. Train A has 1.1 mg/L and 30 effective minutes. Train B has 0.9 mg/L and 24 effective minutes. Can the plant rely on average CT?",
          solution: "A provides 33 and B provides 21.6 mg·min/L. B misses its target by 3.4 even though a simple average exceeds 25. Evaluate each path independently and initiate the protective response for the deficient train.",
        },
        {
          module: "Corrosion control, fluoridation and softening",
          task: "Check a change in fluoride background.",
          example: "The source rises from 0.18 to 0.42 mg/L fluoride. Total flow remains 1.5 MGD and the practice target is 0.70 mg/L. How much less fluoride mass is needed each day?",
          solution: "The required added dose falls by 0.24 mg/L. Multiply 0.24 × 1.5 × 8.34 to get about 3.00 lb/day less active fluoride. Correct for the product basis separately and verify finished concentration downstream of mixing.",
        },
      ],
    },
    {
      id: "class-iv",
      label: "Class IV · Large-system oversight",
      source: westVirginia,
      scope: "Assess operator qualifications and process risks across a large treated surface supply. Use the ordinary requirements unless a documented substitution applies.",
      steps: [
        {
          module: "West Virginia operator certification rules",
          task: "Audit a Class IV application.",
          example: "A Class III operator has 180 qualifying CEUs, 8,450 hours at Class II and 1,750 at Class III. No substitutions apply. Are the experience thresholds met?",
          solution: "The 10,200 total hours clear the 10,000 requirement, but 2,000 must be at Class III or higher. Document another 250 hours at that level. Verify all course, education and examination evidence separately.",
        },
        {
          module: "Chemical feed and process control",
          task: "Trace an underfeed through the return line.",
          example: "A coagulant pump draws 30 gal/hr from the supply. A verified relief return carries 6 gal/hr back to storage. If that is the sole diversion and the command assumes a 25 mg/L dose, what reaches the main?",
          solution: "Net injection is 24 gal/hr, 80% of measured draw. At the same strength and water flow, actual dose is 20 mg/L. Assess affected water immediately and have qualified staff check the restriction under isolation. Preserve pressure protection.",
        },
        {
          module: "Monitoring, regulations and reporting",
          task: "Evaluate a single Stage 2 location.",
          example: "One quarterly TTHM site reports 75, 86, 84 and 83 µg/L. Other sites run lower. For a complete four-quarter window and an 80 µg/L limit, how should the team respond?",
          solution: "The locational running annual average is 328 ÷ 4 = 82 µg/L. Lower results elsewhere cannot offset it. Follow violation reporting and notice procedures, then investigate water age and organic precursors while maintaining required disinfection.",
        },
      ],
    },
  ],
} satisfies CoursePaths;
