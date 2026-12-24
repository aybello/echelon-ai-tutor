import type { CoursePaths } from "./types";

const newMexico = {
  title: "New Mexico Environment Department · Utility operator exams",
  url: "https://www.env.nm.gov/drinking_water/uocp-exams/",
};
const oklahoma = {
  title: "Oklahoma DEQ · Chapter 710 operator certification rules",
  url: "https://oklahoma.gov/content/dam/ok/en/deq/documents/rules/710.pdf",
};
const utah = {
  title: "Utah Division of Water Quality · Wastewater exam preparation",
  url: "https://deq.utah.gov/dwq/ww-opcert-exam-prep",
};

export default {
  "nm-wastewater-treatment": [
    {
      id: "ww1",
      label: "WW1",
      scope: "Trace a wet-weather event through a raw wastewater lagoon. Use these selected fundamentals alongside the WW1 materials. SWW and SWWA are separate credentials.",
      source: newMexico,
      steps: [
        {
          module: "New Mexico wastewater operator certification rules",
          task: "Identify the process before looking up the level.",
          example: "A raw wastewater lagoon serves 1,250 people. The municipality is considering an aerated lagoon. Which entries apply in the public wastewater facility table?",
          solution: "Find 501–5,000 people in 20.7.4.13(A) NMAC. The raw wastewater lagoon lists WW1. An aerated lagoon in the same band lists WW2. Confirm the proposed process and staffing with NMED before changing operation.",
        },
        {
          module: "Collection systems",
          task: "Trace a sharp rise in incoming flow.",
          example: "The inlet flow rises within minutes of rain, then returns to normal as runoff stops. The dry-weather night flow is steady. Which sources should the crew investigate first?",
          solution: "A fast response points to direct inflow. Compare upstream meter records with rainfall and check authorized inspection records for connected drains and low manhole covers. A sustained rise after the rain would also suggest groundwater infiltration.",
        },
        {
          module: "Wastewater treatment ponds and lagoons",
          task: "Estimate how much detention the extra water costs.",
          example: "The lagoon has 3.6 million gallons of working volume. Compare theoretical detention at 120,000 and 180,000 gallons per day. Does a one-hour surge establish the second value?",
          solution: "Divide 3,600,000 gallons by each sustained rate to get 30 and 20 days. The higher sustained flow would cut detention by a third. For a brief surge, review the complete flow record and storage change before drawing that conclusion.",
        },
      ],
    },
    {
      id: "ww2",
      label: "WW2",
      scope: "Follow a solids problem from primary clarification through a trickling filter to compliance sampling. Use the NMED WW2 guide for the complete outline.",
      source: newMexico,
      steps: [
        {
          module: "Primary sedimentation",
          task: "Distinguish insufficient settling area from poor sludge removal.",
          example: "Primary effluent TSS rises at unchanged flow. The blanket is climbing, the withdrawal pump shows normal run hours and a drawdown check shows half the usual volume. What should be checked first?",
          solution: "Run hours show time commanded, while drawdown checks delivery. Verify the levels, valve position and pump performance, then investigate a restriction under the isolation procedure. The declining removal volume explains why solids may have accumulated.",
        },
        {
          module: "Trickling filters",
          task: "Separate recirculation from new organic loading.",
          example: "A filter has 8,000 square feet of plan area. Primary flow remains 0.8 MGD. Recycle rises from 0.4 to 0.8 MGD. How does hydraulic loading change?",
          solution: "The bed sees both streams. The old rate is 1,200,000 ÷ 8,000 = 150 gpd/ft². The new rate is 200 gpd/ft². Check wetting and capacity separately from fresh BOD loading, which also needs the primary effluent concentration.",
        },
        {
          module: "Laboratory procedures",
          task: "Choose the correct analytical authority.",
          example: "The shift’s WW2 operator has no additional laboratory certificate. A DPD kit is available for total chlorine, but a colleague proposes titration. Can the methods be exchanged solely on that operator’s authority?",
          solution: "No. Under 20.7.4.13(C) and .14(H) NMAC, WW2 covers the DPD determination. Titration requires higher laboratory authority. Confirm the approved method, analyst and quality checks in time to meet the holding limit.",
        },
      ],
    },
    {
      id: "ww3",
      label: "WW3",
      scope: "Supplement the WW3 guide with a secondary aeration upset. This shared course has limited activated sludge and nutrient coverage. Review those topics separately.",
      source: newMexico,
      steps: [
        {
          module: "General wastewater facility operation",
          task: "Check whether a change of process changes the staffing requirement.",
          example: "A utility serving 4,600 people replaces secondary trickling filtration with secondary aeration. Can its WW2 staffing assumption simply carry over?",
          solution: "The 501–5,000 column in 20.7.4.13(A) NMAC lists WW2 for secondary trickling filters and WW3 for secondary aeration. Confirm operating coverage for the proposed train before commissioning it.",
        },
        {
          module: "Mechanical systems and pumps",
          task: "Reconcile a return pump display with measured delivery.",
          example: "One return sludge pump should deliver 300 gpm for 16 hours daily. A verified meter totals 216,000 gallons in that time. How large is the shortfall?",
          solution: "The target is 300 × 60 × 16 = 288,000 gallons. Actual delivery is 72,000 gallons lower, a 25% deficit. Verify elapsed run time, suction conditions and head. Check the secondary blanket before assuming a speed increase is safe.",
        },
        {
          module: "Primary sedimentation",
          task: "Estimate the food-to-microorganism ratio after a settling upset.",
          example: "Primary effluent BOD increases from 100 to 150 mg/L at 1.2 MGD. The activated sludge basin holds 0.50 MG at 2,400 mg/L MLVSS. How much does F/M change, using only the primary effluent as food?",
          solution: "The 8.34 factor appears in both load and inventory and cancels. Divide 1.2 × 100 and then 1.2 × 150 by 0.50 × 2,400. F/M rises from 0.10 to 0.15 lb BOD per lb MLVSS per day. Recheck primary removal and oxygen demand before changing the biomass inventory.",
        },
        {
          module: "Laboratory procedures",
          task: "Decide whether the clarifier is seeing a change in settleability.",
          example: "The same basin still has 2,400 mg/L MLVSS. Its MLSS is 3,000 mg/L. The 30-minute settled volume rises from 270 to 450 mL/L at unchanged MLSS. Which solids measurement belongs in the index?",
          solution: "Use total MLSS, or 3 g/L. The sludge volume index rises from 270 ÷ 3 = 90 to 450 ÷ 3 = 150 mL/g. Verify test conditions and examine floc, oxygen and blanket trends. The index alone cannot establish the cause or justify a wasting change.",
        },
        {
          module: "Sampling, reporting and regulations",
          task: "Reconstruct a decline in solids age.",
          example: "The biological process holds 12,000 lb of solids. Daily wasting removes 900 lb. Final effluent losses rise from 100 to 300 lb per day. Estimate the change in solids age at that inventory.",
          solution: "Divide inventory by all external losses. Solids age falls from 12,000 ÷ 1,000 = 12 days to 12,000 ÷ 1,200 = 10 days. Internal returns stay inside the balance. Verify TSS and flow records and compare ammonia with the solids loss trend.",
        },
        {
          module: "Solids digestion and handling",
          task: "Account for nitrogen returning from dewatering.",
          example: "Effluent ammonia rises during a daily eight-hour dewatering shift. Centrate contributes 12,000 gallons per shift at 700 mg/L ammonia-N. How big is the return load when the pump runs?",
          solution: "The shift returns 0.012 × 700 × 8.34 = 70.06 lb as N. Uniform return during those eight hours adds about 8.76 lb/hour. Compare the return schedule with inlet ammonia, oxygen and alkalinity and allow for travel time before attributing the upset to low solids age.",
        },
      ],
    },
    {
      id: "ww4",
      label: "WW4",
      scope: "Supplement advanced treatment study with a polishing and reuse decision. Review the current WW4 process-control, nutrient and regulatory material separately.",
      source: newMexico,
      steps: [
        {
          module: "General wastewater facility operation",
          task: "Locate a nitrogen bottleneck before selecting an upgrade.",
          example: "A plant oxidizes ammonia to nitrate effectively. Its anoxic zone still discharges elevated nitrate despite very low dissolved oxygen. Readily biodegradable carbon at the inlet has declined. Which checks distinguish carbon limitation from failed recycle?",
          solution: "Verify actual nitrate mass reaching the anoxic zone using measured recycle flow and concentration. Profile nitrate and oxygen through the zone. If nitrate is arriving and removal is weak, review available carbon and compare controlled denitrification tests with and without added carbon before proposing a feed system.",
        },
        {
          module: "Mechanical systems and pumps",
          task: "Check internal recycle capacity against the nitrogen balance.",
          example: "The design assumes 3.0 MGD of nitrate recycle at 9 mg/L as N. Pump testing shows 2.0 MGD at the same concentration. How much less nitrate reaches the anoxic zone each day from this stream?",
          solution: "The estimated shortfall is (3.0 − 2.0) × 9 × 8.34 = 75.06 lb N/day. This is an internal transfer, so it cannot be counted as removal. Check pump head and delivery, oxygen carryover and available carbon before increasing recycle.",
        },
        {
          module: "Laboratory procedures",
          task: "Determine whether final filtration alone could meet a phosphorus target.",
          example: "Matched total and filtered total phosphorus tests give 1.4 and 0.9 mg/L as P. A proposed upgrade targets 0.6 mg/L. Assume the filter removes particles only. Would complete particulate capture suffice?",
          solution: "The estimated particulate portion is 1.4 − 0.9 = 0.5 mg/L. Even perfect capture leaves 0.9 mg/L, or 0.3 mg/L above target. Verify the filtered result and evaluate enhanced biological uptake or precipitation followed by solids separation.",
        },
        {
          module: "Effluent polishing",
          task: "Decide whether the remaining filters can carry peak flow.",
          example: "Four identical filters each have 150 ft² of area. One is washing. Peak flow is 1,800 gpm and the site’s operating ceiling is 3.5 gpm/ft². How much flow exceeds that ceiling?",
          solution: "Only 450 ft² remain. At the site ceiling they can accept 1,575 gpm, leaving 225 gpm to manage. Check available approved storage and wash sequencing. Protect the filtration barrier and follow the high-flow plan.",
        },
        {
          module: "Disinfection and dechlorination",
          task: "Interpret a fall in effective chlorine exposure.",
          example: "Effective contact time falls from 20 to 12 minutes. The same outlet residual of 0.7 mg/L is measured before dechlorination. Compare the two residual-time products.",
          solution: "The products are 14 and 8.4 mg·min/L, a 40% drop. An unchanged residual can mask shorter exposure. Check actual hydraulics, solids and indicator results against site requirements before changing feed.",
        },
        {
          module: "Cross-connection control",
          task: "Review the proposed reuse connection.",
          example: "A contractor proposes connecting a potable backup hose directly to the pressurized reuse header. The design shows only a shutoff valve. What must happen before opening that connection?",
          solution: "Keep the systems separated. A closed valve alone cannot prevent contamination from backpressure or backsiphonage. Obtain review of the hazard, required separation or approved protection, inspection and testing. Verify reuse authorization independently of the discharge permit.",
        },
      ],
    },
  ],
  "ok-wastewater-treatment": [
    {
      id: "d",
      label: "Class D",
      scope: "Practice routine checks, measurements and safe escalation on a lagoon shift. Check the facility’s assigned class and your actual duties.",
      source: oklahoma,
      steps: [
        {
          module: "Lagoons and ponds",
          task: "Choose the most informative time to check oxygen.",
          example: "A facultative pond reads 9 mg/L dissolved oxygen at 4 p.m. Each morning the inlet looks dark. Does the afternoon reading establish adequate overnight oxygen?",
          solution: "Respiration continues after sunset as photosynthesis stops. From designated safe points, compare readings near dawn and later in the day at the same depths and locations. Review loading and weather alongside the lowest readings.",
        },
        {
          module: "Laboratory",
          task: "Estimate suspended solids in the green outlet sample.",
          example: "A dry filter weighs 1.1530 g before filtration and 1.1590 g after filtering and drying a well-mixed 200 mL aliquot. What TSS does that represent?",
          solution: "The filter gained 0.0060 g, or 6 mg. Divide by 0.200 L to obtain 30 mg/L. Algae contribute to this mass. Check the method controls and observe the solids before assigning a cause.",
        },
        {
          module: "Safety",
          task: "Respond to a personal gas alarm.",
          example: "On the return walk near the inlet, the hydrogen sulfide alarm activates. A coworker says the odor has already faded. Can the inspection continue?",
          solution: "Withdraw to the designated safe area, warn others and follow the site emergency procedure. Smell can fade during hazardous exposure. Keep personnel out until trained staff assess conditions and authorize return.",
        },
      ],
    },
    {
      id: "c",
      label: "Class C",
      scope: "Investigate uneven flow, film loss and chlorine demand. The separate Distribution and Collection credential has its own scope.",
      source: oklahoma,
      steps: [
        {
          module: "Preliminary and primary treatment",
          task: "Set a flow split that equalizes overflow rates.",
          example: "Two primary basins have surface areas of 1,500 and 2,500 ft². Total flow is 2 MGD. How much belongs in the smaller basin for equal surface loading?",
          solution: "The smaller basin has 1,500 ÷ 4,000 = 37.5% of the area. Its share is 0.75 MGD, leaving 1.25 MGD for the larger basin. Each receives 500 gpd/ft². Verify actual flows after adjustment.",
        },
        {
          module: "Fixed-film: trickling filters and RBCs",
          task: "Trace a sudden increase in detached growth.",
          example: "After a hydraulic surge, pieces of dark growth appear at the trickling filter outlet. Filtered BOD stays near normal but final TSS rises. Which two process checks help explain the pattern?",
          solution: "Check for filter sloughing and review secondary clarification. A hydraulic change can detach film while the remaining growth still treats soluble BOD. Inspect blanket depth, overflow rate and withdrawal performance before blaming loss of biological activity.",
        },
        {
          module: "Disinfection and dechlorination",
          task: "Quantify the increase in chlorine demand.",
          example: "At a fixed dose of 3.8 mg/L and the same contact period, total residual falls from 1.1 to 0.4 mg/L. How much additional chlorine demand is indicated?",
          solution: "Demand rises from 2.7 to 3.4 mg/L, an increase of 0.7 mg/L. Confirm the sampling point ahead of dechlorination, feed delivery and solids trend. Investigate shielding and contact conditions as well as demand.",
        },
      ],
    },
    {
      id: "b",
      label: "Class B",
      scope: "Reconcile a plant solids balance with the nitrogen load returning from sludge processing.",
      source: oklahoma,
      steps: [
        {
          module: "Activated sludge",
          task: "Estimate allowable wasting on a dry-mass basis.",
          example: "A system holds 18,000 lb of solids. The target solids age is 15 days and the final effluent carries out 180 lb/day. What daily waste mass would balance this target?",
          solution: "Total allowable loss is 18,000 ÷ 15 = 1,200 lb/day. Subtract 180 lb/day lost in effluent to obtain 1,020 lb/day of intentional wasting. Check the inventory and measured waste concentration before converting this to pump time.",
        },
        {
          module: "Solids thickening, digestion and dewatering",
          task: "Find the missing dry mass in a centrifuge run.",
          example: "Feed supplies 2,000 lb of dry solids. The centrifuge produces 8,000 lb of wet cake at 22% solids. If there is no inventory change and centrate is the only other stream, what returns?",
          solution: "Cake contains 8,000 × 0.22 = 1,760 dry pounds. The remaining 240 lb leave with centrate. Capture is 88%. Compare the measured centrate flow and solids with this estimate before revising polymer feed.",
        },
        {
          module: "Nutrient removal",
          task: "Identify the hourly ammonia shock.",
          example: "Dewatering returns 96 lb of ammonia-N each day over four hours. The upstream process normally receives 16 lb per hour. How would approved equalization over 24 hours change the peak?",
          solution: "The four-hour return contributes 24 lb/hour, giving a combined 40 lb/hour. A uniform return contributes 4 lb/hour, giving 20 lb/hour. Equalization halves that peak while leaving total daily ammonia load unchanged.",
        },
      ],
    },
    {
      id: "a",
      label: "Class A",
      scope: "Evaluate staffing, discharge reporting and treatment capacity as the responsible operator of an assigned Class A facility.",
      source: oklahoma,
      steps: [
        {
          module: "Oklahoma operator certification rules",
          task: "Distinguish shift supervision from responsible charge.",
          example: "A Class A plant wants its Class B shift supervisor to assume responsible charge permanently. Does the supervisor’s current assignment establish authority?",
          solution: "No. OAC 252:710-3-34 permits one class lower for specified supervisory duties. Responsible charge requires certification meeting or exceeding the facility class. Arrange Class A coverage and check the employment notice obligations.",
        },
        {
          module: "Monitoring, process control and NPDES",
          task: "Review an additional valid outfall result.",
          example: "The permit uses an arithmetic monthly mean. Two scheduled results are 12 and 18 mg/L. An extra permit-method measurement at the same point is 24 mg/L. What mean belongs in the calculation?",
          solution: "Include the qualifying additional measurement under 40 CFR 122.41(l)(4)(ii). The mean is (12 + 18 + 24) ÷ 3 = 18 mg/L. Preserve the records and check each separate limit and notification duty.",
        },
        {
          module: "Nutrient removal",
          task: "Assess the alkalinity budget during a capacity review.",
          example: "Assume 7.14 mg/L alkalinity as CaCO₃ is consumed per mg/L ammonia-N oxidized and 3.57 is recovered per mg/L nitrate-N denitrified. The plant oxidizes 20 and denitrifies 12 mg/L as N. What remains from 160 mg/L of alkalinity?",
          solution: "Oxidation consumes 142.8 mg/L and denitrification restores 42.84 mg/L. The estimate is 160 − 142.8 + 42.84 = 60.04 mg/L as CaCO₃. Compare measured buffering and pH with the plant’s target before recommending any chemical change.",
        },
      ],
    },
  ],
  "ut-wastewater-treatment": [
    {
      id: "i",
      label: "Grade I",
      scope: "Practice the regular treatment track from the inlet to the outfall. Utah publishes separate criteria for the combined Small Lagoon System Grade I exam.",
      source: utah,
      steps: [
        {
          module: "Preliminary and primary treatment",
          task: "Distinguish a blocked screen from downstream backwater.",
          example: "Flow remains steady. Water levels upstream and downstream of the screen both rise 5 inches. What happened to head loss across the screen?",
          solution: "Head loss is the difference between the two levels. Adding 5 inches to each leaves the difference unchanged. Check downstream controls and confirm both level readings from a safe location before attributing the rise to screenings.",
        },
        {
          module: "Safety",
          task: "Recognize a hazardous restart condition.",
          example: "A screen rake stops on overload. The control panel is set to automatic and a rag is visible near the chain. Does the stopped rake make hand clearing safe?",
          solution: "No. A reset or remote signal could start the rake. Keep clear and report the obstruction. Authorized workers must isolate all energy, secure potential movement and verify isolation under the equipment procedure before clearing.",
        },
        {
          module: "Laboratory procedures",
          task: "Choose the right bottles at the outfall.",
          example: "The sampling kit contains a sterile bottle with sodium thiosulfate and a separate approved chlorine test container. Which result would be compromised by using the sterile bottle for both?",
          solution: "Thiosulfate neutralizes chlorine to protect the indicator bacteria sample. It would bias the residual low. Use the separate container and test residual immediately within the applicable holding time. Preserve and transport the bacteria sample under its own method.",
        },
      ],
    },
    {
      id: "ii",
      label: "Grade II",
      scope: "Connect biomass inventory, settling observations and UV performance during a solids excursion.",
      source: utah,
      steps: [
        {
          module: "Activated sludge",
          task: "Separate a concentration change from a settling change.",
          example: "A 30-minute settle test rises from 240 to 360 mL/L. Corresponding MLSS rises from 2,000 to 3,000 mg/L. Is the higher settled volume evidence that the sludge volume index increased?",
          solution: "Convert MLSS to 2 and 3 g/L. Dividing the settled volumes by those concentrations gives 120 mL/g in both tests. The unchanged index still warrants a review of blanket depth, loading and supernatant clarity.",
        },
        {
          module: "Monitoring, process control and NPDES",
          task: "Quantify the solids excursion.",
          example: "At 1.5 MGD the flow-weighted effluent TSS rises from 8 to 20 mg/L. Use 8.34 to find the increase in daily solids loss. What should be compared with it?",
          solution: "The additional load is 1.5 × (20 − 8) × 8.34 = 150.12 lb/day. Compare that loss with intentional wasting and inventory. Review the actual UPDES permit averaging period and any notification requirement separately.",
        },
        {
          module: "Disinfection and dechlorination",
          task: "Interpret a UV alarm downstream of solids carryover.",
          example: "The bank reports normal lamp power. UV transmittance drops while final TSS increases. Why might the organisms still receive less UV exposure?",
          solution: "Particles can shield organisms and absorb or scatter light. Confirm transmittance, flow and intensity readings, check sleeve condition under the safety procedure and correct the upstream loss of solids. Follow the validated operating limits and alarm plan.",
        },
      ],
    },
    {
      id: "iii",
      label: "Grade III",
      scope: "Diagnose a winter nutrient excursion and its effects on sludge handling and operating costs.",
      source: utah,
      steps: [
        {
          module: "Nutrient removal",
          task: "Locate the nitrogen conversion that changed.",
          example: "After cooling, outlet ammonia-N holds at 0.5 mg/L. Nitrite-N rises from 0.2 to 4.2 mg/L and nitrate-N falls from 10 to 6 mg/L. Does the lower nitrate establish better nitrogen removal?",
          solution: "The four-unit nitrate decrease is matched by a four-unit nitrite increase. The sum of the three measured forms remains 10.7 mg/L as N. Check nitrite oxidation, temperature, oxygen and solids age. Include organic nitrogen and flow before calculating total removal.",
        },
        {
          module: "Solids thickening, digestion and dewatering",
          task: "Evaluate an instruction to reduce wasting.",
          example: "Wasting would fall from 1,500 to 1,200 dry lb/day. At 3% solids by weight and 8.34 lb/gal, how much less sludge would enter digestion each day if this were the only change?",
          solution: "The reduction is 300 dry lb/day. Each gallon carries 8.34 × 0.03 = 0.2502 dry lb, so the reduction is about 1,199 gal/day. Check the effect of retained solids on clarification and aeration before changing wasting.",
        },
        {
          module: "Administration and math",
          task: "Estimate the cost of a temporary blower schedule.",
          example: "A proposed schedule adds 12 kW of measured electrical demand for 10 hours a day over 30 days. At $0.11 per kWh, what extra energy charge should the operator expect?",
          solution: "Additional consumption is 12 × 10 × 30 = 3,600 kWh. The energy component is $396. Check demand charges separately and verify that the extra air addresses the measured oxygen profile.",
        },
      ],
    },
    {
      id: "iv",
      label: "Grade IV",
      scope: "Review a facility upgrade, including the official rating, peak solids load and nutrient-control tradeoffs.",
      source: utah,
      steps: [
        {
          module: "Utah wastewater operator certification rules",
          task: "Plan staffing when an upgrade changes the rating.",
          example: "The division issues a new rating of 76 treatment points, up from 75. Which threshold has been crossed and what must the staffing plan address?",
          solution: "Class IV starts at 76 under R317-10-6. Check the chief and process supervisors in direct responsible charge, facility-level on-duty or on-call coverage, and each other role. R317-10-5 gives one year from notification for the appropriate direct-responsibility credentials after re-rating.",
        },
        {
          module: "Activated sludge",
          task: "Check solids loading with a clarifier unavailable.",
          example: "Three identical clarifiers each have 4,000 ft². One is offline. Forward flow is 4 MGD, return flow is 2 MGD and MLSS is 3,000 mg/L. What solids loading reaches the two units in service?",
          solution: "Mixed liquor carries (4 + 2) × 3,000 × 8.34 = 150,120 lb/day. Divide by 8,000 ft² for about 18.8 lb/day/ft². Verify the split and compare with settling and blanket trends. Return flow belongs in this solids balance.",
        },
        {
          module: "Nutrient removal",
          task: "Resolve competing needs for readily available carbon.",
          example: "A recycle change increases nitrate entering the anaerobic selector. Phosphorus release falls even though the measured influent organic load is stable. Which mechanism and checks should guide the response?",
          solution: "Denitrifiers can consume carbon needed by phosphorus-accumulating organisms. Profile nitrate, oxygen and readily available carbon at each return and through the selector. Confirm routing and test approved adjustments while tracking both nitrogen and phosphorus outcomes.",
        },
      ],
    },
  ],
} satisfies CoursePaths;
