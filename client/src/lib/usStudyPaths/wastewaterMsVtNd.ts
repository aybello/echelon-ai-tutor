import type { CoursePaths } from "./types";

const mississippi = {
  title: "Mississippi DEQ · Wastewater rules 3.1, 3.3 and 3.4",
  url: "https://www.mdeq.ms.gov/wp-content/uploads/2017/06/11-Miss.-Admin.-Code-Pt.-6.-Ch.-3.pdf",
};
function vermontDomestic(grade: 1 | 2 | 3 | 4 | 5, listing: string) {
  return {
    title: `PSI · Vermont Domestic Municipal Pollution Abatement Grade ${grade}`,
    url: `https://test-takers.psiexams.com/abc-vt/test/${listing}`,
  };
}
const northDakota = {
  title: "North Dakota Administrative Code · 33.1-19-01, §§ 03, 09 and 11",
  url: "https://www.legis.nd.gov/information/acdata/pdf/33.1-19-01.pdf",
};

export default {
  "ms-wastewater-treatment": [
    {
      id: "i",
      label: "Class I",
      scope: "Read a stabilization lagoon’s daily oxygen cycle and check an unexpected rise in solids. The local course and shared WPI practice have separate passes.",
      source: mississippi,
      steps: [
        {
          module: "Mississippi operator certification rules",
          task: "Compare two facilities with the same design flow.",
          example: "Site A has a waste stabilization lagoon without mechanical aeration. Site B has an aerated lagoon. Each was designed for 0.18 million gallons per day (MGD). Can a Class I operator meet both treatment minimums?",
          solution: "Rule 3.3 assigns the stabilization lagoon to I and the aerated lagoon to II at all capacities. Class I meets the first minimum only. A larger design flow alone would leave these two lagoon rows unchanged.",
        },
        {
          module: "Lagoons and ponds",
          task: "Choose when to repeat a dissolved oxygen check.",
          example: "Surface oxygen at the stabilization lagoon is 8.1 mg/L at 4 p.m. and 1.3 mg/L just before sunrise. Which reading should drive the next low-oxygen check?",
          solution: "Repeat the pre-dawn check at the same location and depth with a verified meter. Respiration continues overnight while algal photosynthesis stops. The afternoon reading alone hides that daily low. Check additional safe sampling points before inferring conditions throughout the pond.",
        },
        {
          module: "Laboratory and process control",
          task: "Identify what the filter retained.",
          example: "A filter gains 9 mg in dry mass after filtering 250 mL of green lagoon effluent. How does this compare with yesterday’s 21 mg/L suspended solids?",
          solution: "Divide 9 mg by 0.250 L to get 36 mg/L, up 15 mg/L. Algae can contribute to that mass. Check observations, sample location and laboratory controls before attributing the increase to escaping bottom sludge.",
        },
      ],
    },
    {
      id: "ii",
      label: "Class II",
      scope: "Trace a small trickling filter’s recycle flow and investigate a dry section of the bed.",
      source: mississippi,
      steps: [
        {
          module: "Mississippi operator certification rules",
          task: "Choose the correct process row and flow.",
          example: "A trickling filter designed for 290,000 gallons per day received 315,000 gallons yesterday. Which treatment class falls on each side of the design threshold?",
          solution: "The design capacity is 0.29 MGD, below 0.30 MGD, so Class II applies under the standard table. A redesign to exactly 0.30 MGD would reach III. Report the hydraulic excursion through the operating procedure and confirm any reclassification with MDEQ.",
        },
        {
          module: "Activated sludge and secondary treatment",
          task: "Measure the hydraulic contribution of recycle.",
          example: "On a normal day, the distributor receives 220,000 gallons of primary effluent plus 110,000 gallons of recycle over 5,500 square feet. What loading would be missed if only forward flow were counted?",
          solution: "Total loading is 330,000 ÷ 5,500 = 60 gallons per day per square foot. Forward flow alone gives 40. The missing 20 represents a third of the liquid applied, so a recycle interruption can impair wetting even at steady influent flow.",
        },
        {
          module: "Pumps, equipment and maintenance",
          task: "Separate a supply problem from a local obstruction.",
          example: "A camera shows a dry ring on the bed. The distributor is turning, recycle flow is normal and one nozzle has no visible spray. What work order makes sense?",
          solution: "Record the nozzle location, pressure and spray pattern. Request an inspection for obstruction or damage under the equipment isolation procedure. Increasing the recycle setpoint could overload the wet areas while leaving that ring dry.",
        },
      ],
    },
    {
      id: "iii",
      label: "Class III",
      scope: "Check an activated sludge capacity boundary, compare solids age with a process target and investigate rising ammonia.",
      source: mississippi,
      steps: [
        {
          module: "Mississippi operator certification rules",
          task: "Separate the facility class from exam eligibility.",
          example: "An activated sludge plant is designed for exactly 2.0 MGD. A trainee passed Class I and wants to sit for the minimum treatment class. What must the trainee address first?",
          solution: "Rule 3.3 includes 2.0 MGD in Class III for activated sludge. Rule 3.4 requires proof of passing Class II before the Class III exam. Check MDEQ’s training and application requirements as well. Passing an exam alone does not confer a certificate.",
        },
        {
          module: "Activated sludge and secondary treatment",
          task: "Include effluent solids in the age calculation.",
          example: "The aeration basins and final clarifiers hold 24,000 lb of solids. Wasting removes 1,600 lb/day and effluent carries 400 lb/day. The plant is targeting 14 days. Does the estimate meet the target?",
          solution: "Total loss is 2,000 lb/day. Solids retention time is 24,000 ÷ 2,000 = 12 days, two days short. Ignoring the effluent loss gives a misleading 15 days. Check the cause of the carryover before changing wasting.",
        },
        {
          module: "Nutrient removal",
          task: "Check buffering alongside solids age.",
          example: "Influent alkalinity is 165 mg/L as CaCO₃. The plant oxidizes 20 mg/L ammonia nitrogen. Allow 7.14 mg/L of alkalinity per mg/L nitrogen oxidized and assume no recovery. How much buffering remains?",
          solution: "The estimated consumption is 142.8 mg/L, leaving 22.2 mg/L as CaCO₃. Confirm basin alkalinity, pH and dissolved oxygen. Both falling pH and the short solids age can limit nitrification, so check both before choosing a response.",
        },
      ],
    },
    {
      id: "iv",
      label: "Class IV",
      scope: "Plan a wet-weather review for a large activated sludge plant, from staffing through outfall reporting.",
      source: mississippi,
      steps: [
        {
          module: "Mississippi operator certification rules",
          task: "Review staffing before commissioning.",
          example: "An approved expansion increases activated sludge design capacity from 1.95 to 2.10 MGD. The assigned operator holds Class III treatment and II-C collection. What changes under the standard table?",
          solution: "The design crosses the 2.0 MGD upper limit of III. A Class IV treatment operator is needed for the new classification. II-C covers collection. Confirm the assigned class and arrange qualified coverage before bringing the expansion online.",
        },
        {
          module: "Disinfection",
          task: "Estimate the impact of an outage during peak flow.",
          example: "Two 55,000-gallon basins normally share 2.0 MGD. During a 4.0 MGD peak, one basin is unavailable. How much nominal detention time remains?",
          solution: "Normal detention is 110,000 ÷ 2,000,000 × 1,440 = 79.2 minutes. During the outage it is 55,000 ÷ 4,000,000 × 1,440 = 19.8 minutes, one quarter of normal. Verify the actual flow path, residual and monitoring results against the site plan.",
        },
        {
          module: "Permits, regulations and reporting",
          task: "Check a mass limit separately from a concentration limit.",
          example: "A hypothetical permit sets daily maxima of 20 mg/L and 500 lb/day for suspended solids. A representative daily result is 17 mg/L and daily flow averages 4.0 MGD. Is either maximum exceeded?",
          solution: "The concentration is below 20 mg/L. The load is 17 × 4.0 × 8.34 = 567.12 lb/day, above 500. Preserve the underlying records, verify units, alert the responsible operator and follow the permit’s reporting requirements.",
        },
      ],
    },
  ],
  "vt-wastewater-treatment": [
    {
      id: "domestic-i",
      label: "Domestic I",
      scope: "Follow a first shift at a domestic facility. Identify the license office, locate a screen restriction and prepare a safe handoff.",
      source: vermontDomestic(1, "X65XZNMQ"),
      steps: [
        {
          module: "Vermont operator licensing rules",
          task: "Identify the relevant license and authority.",
          example: "A town requires Domestic I for a wastewater position. The applicant finds Industrial Dairy I on a form and knows the town sends some records to DEC. Which license and office should the applicant use?",
          solution: "Select Domestic I and follow the Office of Professional Regulation (OPR) application instructions. The grade number alone leaves the wastewater type unresolved. DEC rules govern facility classification and license scope.",
        },
        {
          module: "Preliminary and primary treatment",
          task: "Compare the levels across the inlet screen.",
          example: "At stable flow, levels upstream and downstream of the screen were 3.4 and 3.2 ft. They now read 4.0 and 3.2 ft on the same datum. What changed?",
          solution: "The difference rose from 0.2 to 0.8 ft, four times the initial head loss. With the downstream level steady, check the screen for restriction from a safe position and verify the cleaner status.",
        },
        {
          module: "Safety",
          task: "Respond to a stopped automatic screen rake.",
          example: "The rake is stationary and debris is backed up. The selector still reads AUTO. A coworker proposes pulling a rag from the teeth. What goes in the handoff?",
          solution: "Keep everyone clear of the moving parts and report the restriction, water levels and AUTO status. A level signal can restart the rake. Authorized personnel must isolate hazardous energy and verify safe conditions before servicing.",
        },
      ],
    },
    {
      id: "domestic-ii",
      label: "Domestic II",
      scope: "Use field and lab evidence to evaluate a snowmelt event without confusing dilution with treatment.",
      source: vermontDomestic(2, "M8ABXQY5"),
      steps: [
        {
          module: "Wastewater characteristics",
          task: "Compare daily organic mass through a flow change.",
          example: "Before thaw, 0.40 MGD carries 225 mg/L BOD₅. After thaw, 0.75 MGD carries 120 mg/L. Which day has the higher incoming load?",
          solution: "Both products equal 90 before conversion. Multiplying by 8.34 gives 750.6 lb/day on each day. The influent became more dilute while the daily organic mass held steady. Check hydraulic capacity separately.",
        },
        {
          module: "Lagoons and ponds",
          task: "Estimate the consequence of a sustained inflow increase.",
          example: "A lagoon holds 12 million gallons at its current operating level. Compare nominal detention at the two sustained flows of 0.40 and 0.75 MGD.",
          solution: "The estimates are 12 ÷ 0.40 = 30 days and 12 ÷ 0.75 = 16 days. The shorter estimate assumes sustained high flow. Review the hydrograph and water level trend before applying a steady-flow estimate.",
        },
        {
          module: "Laboratory and process control",
          task: "Audit the sampler’s weighting.",
          example: "Equal-volume aliquots should be collected after every 25,000 gallons. The logger records 16 on the 0.40 MG day and 16 again on the 0.75 MG day. What should the second count be with a fresh counter each day?",
          solution: "750,000 ÷ 25,000 = 30. Fourteen expected triggers are missing. Check the totalizer, trigger wiring and sampler logs. Document the discrepancy and follow the sampling plan before accepting that composite.",
        },
      ],
    },
    {
      id: "domestic-iii",
      label: "Domestic III",
      scope: "Investigate a secondary clarifier under stress and separate an equipment fault from a change in settling.",
      source: vermontDomestic(3, "BMY5N7WG"),
      steps: [
        {
          module: "Activated sludge and secondary treatment",
          task: "Compare settled volume at different solids concentrations.",
          example: "Two one-liter mixed liquor samples settle for 30 minutes. Yesterday 2,400 mg/L MLSS settled to 240 mL. Today 3,000 mg/L settles to 300 mL. Did sludge volume index rise?",
          solution: "Convert solids to grams per liter. Yesterday’s SVI was 240 ÷ 2.4 = 100 mL/g and today’s is 300 ÷ 3 = 100 mL/g. The larger settled volume follows the higher concentration. Check inventory and clarifier loading.",
        },
        {
          module: "Pumps, equipment and maintenance",
          task: "Quantify a return flow shortfall.",
          example: "A return sludge pump normally delivers 320 gallons per minute. A verified meter shows 240 for 45 minutes at the usual speed. How much less volume returned than expected?",
          solution: "The 80-gallon-per-minute deficit over 45 minutes equals 3,600 gallons. Check valve indications, suction conditions and pump alarms. Compare blanket depth and return solids concentration before estimating the mass of solids retained in the clarifier.",
        },
        {
          module: "Plant operations",
          task: "Decide whether to end enhanced monitoring.",
          example: "After return flow recovers, blanket readings every 30 minutes are 4.6, 4.2 and 3.9 ft. The site action threshold is 3.5 ft. Can the next shift close the incident?",
          solution: "The blanket fell 0.7 ft over the hour but remains 0.4 ft above the site threshold. Hand over the trend, restored pump flow and latest effluent solids. Continue checks under the site plan until its closure criteria are met.",
        },
      ],
    },
    {
      id: "domestic-iv",
      label: "Domestic IV",
      scope: "Reconcile nitrogen, phosphorus and sludge measurements during a change in nutrient removal.",
      source: vermontDomestic(4, "RZH7TARF"),
      steps: [
        {
          module: "Nutrient removal",
          task: "Account for oxidized nitrogen.",
          example: "Ammonia falls from 26 to 3 mg/L as N while nitrate rises from 2 to 23 mg/L as N across an aerobic stage. Flow is unchanged. How much of the ammonia decrease appears as additional nitrate?",
          solution: "Ammonia decreases by 23 and nitrate increases by 21 mg/L as N. That accounts for 21 ÷ 23 ≈ 91% of the decrease. Check other nitrogen forms and solids uptake before claiming overall nitrogen removal.",
        },
        {
          module: "Laboratory and process control",
          task: "Distinguish dissolved phosphorus from total phosphorus.",
          example: "Matched samples downstream of clarification show 0.25 mg/L dissolved phosphorus and 1.15 mg/L total phosphorus, both as P. What fraction of total phosphorus is associated with retained particles?",
          solution: "The difference is 0.90 mg/L. Dividing by 1.15 gives about 78%. Confirm the paired sampling and analytical methods, then inspect solids carryover before assuming the precipitation process needs more chemical.",
        },
        {
          module: "Solids handling and digestion",
          task: "Budget for an increase in captured dry solids.",
          example: "Additional capture sends 360 lb/day more dry solids to a press. Assume complete capture in cake at 18% solids by weight. What additional wet hauling weight accumulates over seven days?",
          solution: "360 ÷ 0.18 = 2,000 lb/day of wet cake, or one US short ton per day. Over seven days that is seven extra wet tons. Verify the actual cake percentage and capture before scheduling trucks.",
        },
      ],
    },
    {
      id: "domestic-v",
      label: "Domestic V",
      scope: "Review a senior operator’s licensing plan and evaluate whether a disinfection outage can be managed under a hypothetical permit.",
      source: vermontDomestic(5, "BMY5N7WU"),
      steps: [
        {
          module: "Vermont operator licensing rules",
          task: "Choose the domestic examination from the state table.",
          example: "An applicant for Domestic V has prepared for a fourth-level exam in another jurisdiction. Which pairing should the applicant verify with OPR before scheduling?",
          solution: "Table 2 pairs Domestic V with the Grade 5 examination. Confirm eligibility and any credit for prior credentials directly with OPR. A fourth-level label elsewhere establishes no Vermont equivalence on its own.",
        },
        {
          module: "Disinfection",
          task: "Translate tracer evidence into an operating constraint.",
          example: "A remaining basin holds 150,000 gallons at 6.0 MGD. A tracer study at that flow and configuration found effective contact time equal to 55% of nominal time. The site target is 22 minutes. Is it met?",
          solution: "Nominal time is 150,000 × 1,440 ÷ 6,000,000 = 36 minutes. Effective time is 0.55 × 36 = 19.8 minutes, 2.2 short. Escalate the shortfall and review approved capacity and contingency options before authorizing the outage.",
        },
        {
          module: "Permits, regulations and reporting",
          task: "Check a proposed schedule against a daily maximum.",
          example: "A hypothetical permit limits total residual chlorine in any grab to 0.10 mg/L. The day’s valid results are 0.04, 0.06 and 0.14 mg/L. What must the supervisor flag?",
          solution: "The highest grab, 0.14 mg/L, exceeds 0.10 by 0.04 mg/L. The 0.08 mg/L average would hide that exceedance. Preserve results and timing, initiate the approved response and follow the permit’s notification requirements.",
        },
      ],
    },
  ],
  "nd-wastewater-treatment": [
    {
      id: "ia",
      label: "Grade IA",
      scope: "Check a small nonmechanical pond’s classification, available storage and winter inspection hazards.",
      source: northDakota,
      steps: [
        {
          module: "North Dakota operator certification rules",
          task: "Identify the small-plant category and its exception.",
          example: "A stabilization pond serving 420 population equivalent (PE) requires minor control and has no mechanical treatment. What class applies, and what should a new operator confirm about certification?",
          solution: "The standard nonmechanical row below 500 PE is Class IA. DEQ describes certification as voluntary for qualifying nonmechanical plants below 500 PE. Confirm the facility’s designation with DEQ. A mechanical plant of the same size can have different requirements.",
        },
        {
          module: "Lagoons and ponds",
          task: "Read a freeboard change from a fixed reference.",
          example: "The crest elevation is 102.80 ft. The water surface rises from 99.95 to 100.65 ft. How much freeboard remains, and how much was used?",
          solution: "Subtract the water elevation from the crest. Freeboard fell from 2.85 ft to 2.15 ft, a loss of 0.70 ft. Compare the remaining margin with the site’s action level and expected inflow. A storage estimate alone cannot authorize a discharge.",
        },
        {
          module: "Safety",
          task: "Choose a safe way to confirm an uncertain reading.",
          example: "Ice obscures the lower gauge marks and the usual bank approach is glazed. A remote reading suggests another rise. What should the operator do before relying on it?",
          solution: "Stay off the ice and restrict access to the slippery approach. Use an approved alternate observation point or independent instrument, report the uncertain level and escalate under the high-water plan. Record which values were estimated.",
        },
      ],
    },
    {
      id: "i",
      label: "Grade I",
      scope: "Plan a possible lagoon release, including classification, a water balance and the permit decision.",
      source: northDakota,
      steps: [
        {
          module: "North Dakota operator certification rules",
          task: "Apply the lower and upper endpoints for nonmechanical ponds.",
          example: "A minor-control nonmechanical pond serves exactly 500 population equivalent (PE). A second, similar pond serves 9,999 PE. Are they in the same standard class, and what happens at 10,000?",
          solution: "Both fall within Class I because the range starts at 500 and ends below 10,000 PE. The standard nonmechanical row becomes Class II at 10,000. Use the assigned class when checking the grade for direct responsible charge.",
        },
        {
          module: "Lagoons and ponds",
          task: "Estimate the water added by a storm.",
          example: "An 8-acre pond receives 1.5 inches of rain directly on the surface. Ignore evaporation and other flows. Use 43,560 square feet per acre and 7.48 gallons per cubic foot. How much water was added?",
          solution: "Rain depth is 1.5 ÷ 12 = 0.125 ft. Multiplying by 8 × 43,560 gives 43,560 cubic feet. That is about 325,829 gallons. Check the actual level and inflow before projecting available storage.",
        },
        {
          module: "Monitoring, process control and NPDES",
          task: "Separate an open release window from discharge authorization.",
          example: "The example permit allows discharge this month after all required pre-release results meet its limits. One result is pending and storage is shrinking. What is the next decision?",
          solution: "The release window is open. The missing result still prevents a release. Escalate the storage risk, check laboratory status and follow the approved contingency and notification plan. Document available freeboard and the pending result.",
        },
      ],
    },
    {
      id: "ii",
      label: "Grade II",
      scope: "Investigate a moderate-control oxidation ditch during a cold spell and check a questionable oxygen signal.",
      source: northDakota,
      steps: [
        {
          module: "North Dakota operator certification rules",
          task: "Compare facilities with matching populations.",
          example: "Two sites each serve 6,400 population equivalent (PE). One uses a moderate-control oxidation ditch and the other a minor-control nonmechanical pond. Which operator grade minimums apply to direct responsible charge under the standard classifications?",
          solution: "The ditch is Class II and the pond is Class I. They require treatment Grades II and I respectively, or higher. Use the actual DEQ assignments before finalizing coverage.",
        },
        {
          module: "Activated sludge",
          task: "Check whether a solids increase is real.",
          example: "An oxidation ditch holding 0.60 million gallons has mixed liquor suspended solids of 2,500 mg/L. A repeat representative sample next week measures 2,900 mg/L at unchanged volume. By how many pounds did the suspended solids inventory increase?",
          solution: "The concentration rose by 400 mg/L. Multiply 0.60 × 400 × 8.34 = 2,001.6 lb of additional suspended solids. Compare wasting records and clarifier inventories before treating the entire increase as new growth.",
        },
        {
          module: "Monitoring, process control and NPDES",
          task: "Evaluate disagreement between two meters.",
          example: "After online probe service, the display drops to 0.6 mg/L dissolved oxygen. A calibrated portable probe at the same point, depth and time reads 2.1 mg/L. Is a change in aeration justified by the display alone?",
          solution: "The meters disagree by 1.5 mg/L. Check instrument status, calibration, probe installation and compensation settings. Repeat the paired readings and monitor the process under the site plan. The display alone cannot establish an oxygen deficit.",
        },
      ],
    },
    {
      id: "iii",
      label: "Grade III",
      scope: "Check a high-control fixed-film facility, determine the load on a single operating filter and verify downstream solids.",
      source: northDakota,
      steps: [
        {
          module: "North Dakota operator certification rules",
          task: "Assign the highest required treatment class.",
          example: "A high-control trickling filter serves 8,500 population equivalent (PE). A second process at the plant is Class II and handles a larger flow. Can a Grade II wastewater treatment operator take direct responsible charge?",
          solution: "The high-control filter below 10,000 PE is Class III. Under the mixed-process rule it sets the plant minimum even with the smaller flow. Direct responsible charge requires a current wastewater treatment certificate at Grade III or higher.",
        },
        {
          module: "Fixed-film: trickling filters and RBCs",
          task: "Assess the hydraulic impact of filter maintenance.",
          example: "Two identical 7,500-square-foot beds split 0.90 MGD forward flow and 0.45 MGD recycle. If one bed is isolated and flows stay constant, what happens to hydraulic loading?",
          solution: "Total applied flow is 1,350,000 gallons per day. Loading rises from 1,350,000 ÷ 15,000 = 90 to 1,350,000 ÷ 7,500 = 180 gallons per day per square foot. Confirm rated capacity and distribution before taking a bed offline.",
        },
        {
          module: "Laboratory",
          task: "Check solids results following a sloughing event.",
          example: "Two equal 200 mL effluent aliquots leave 5.6 and 6.4 mg of dry residue on separate filters. The laboratory uses a 15% relative percent difference limit for this exercise. Do the duplicates agree?",
          solution: "The results are 28 and 32 mg/L. Their absolute difference is 4 and the mean is 30 mg/L. Relative percent difference is 4 ÷ 30 × 100 ≈ 13.3%, within the example criterion. Agreement alone cannot rule out a shared bias.",
        },
      ],
    },
    {
      id: "iv",
      label: "Grade IV",
      scope: "Check a high-control expansion at the population boundary and reconcile the effects of increased treatment on nitrogen and solids handling.",
      source: northDakota,
      steps: [
        {
          module: "North Dakota operator certification rules",
          task: "Reassess the treatment lead and collection assignment independently.",
          example: "A high-control activated sludge facility now serves exactly 10,000 population equivalent (PE). Its collection system remains Class II. The lead holds Grade III treatment and Grade IV collection. Which direct responsible charge assignment needs new coverage?",
          solution: "At 10,000 PE the standard high-control treatment row is Class IV. Grade III falls short. Grade IV collection covers the Class II collection minimum but cannot fill the treatment gap. Arrange Grade IV treatment coverage and verify DEQ’s assigned classes.",
        },
        {
          module: "Nutrient removal",
          task: "Estimate the added oxygen requirement for nitrification.",
          example: "At 2.5 MGD an upgrade oxidizes an additional 6 mg/L of ammonia nitrogen. Use 8.34 for mass conversion and 4.57 lb oxygen per lb nitrogen oxidized. How much additional oxygen is required daily?",
          solution: "Additional nitrogen oxidized is 2.5 × 6 × 8.34 = 125.1 lb/day. The corresponding oxygen demand is 125.1 × 4.57 ≈ 572 lb/day. Check actual transfer efficiency and peak loads before translating demand into blower capacity.",
        },
        {
          module: "Solids thickening, digestion and dewatering",
          task: "Close the dry solids balance across a thickener.",
          example: "The thickener receives 12,500 lb/day dry solids. Underflow captures 94%. Assume stable inventory and only one overflow stream at 0.15 MGD. What suspended solids concentration would account for the missing mass if all losses are suspended?",
          solution: "The remaining 6% is 750 lb/day in overflow. Divide 750 by (0.15 × 8.34) to get about 600 mg/L. Compare with a representative overflow sample and check inventory changes before adding this return load to the headworks balance.",
        },
      ],
    },
  ],
} satisfies CoursePaths;
