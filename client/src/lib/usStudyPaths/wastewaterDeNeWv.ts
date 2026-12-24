import type { CoursePaths } from "./types";

const delaware = {
  title: "Delaware DNREC · Wastewater operator certification",
  url: "https://dnrec.delaware.gov/water/commercial-government/wastewater-facilities/operators/",
};
const nebraska = {
  title: "Nebraska DWEE · Title 197 operator certification rules",
  url: "https://dwee.nebraska.gov/sites/default/files/titles/Title%20197%20Effective%2004-06-2020.pdf",
};
const westVirginia = {
  title: "West Virginia · 64CSR5, Wastewater Systems and Operators",
  url: "https://apps.sos.wv.gov/adlaw/csr/readfile.aspx?DocId=57052&Format=PDF",
};

export default {
  "de-wastewater-treatment": [
    {
      id: "i",
      label: "Level I",
      scope: "Practice a first shift at a Delaware wastewater facility. DNREC lists multiple-choice and true/false items on the state exam.",
      source: delaware,
      steps: [
        {
          module: "Delaware licensing rules",
          task: "Check who can run the shift.",
          example: "A nonexempt facility has 28 classification points. A new employee passed the Level I exam yesterday and has no license. Can the employee take sole charge?",
          solution: "The facility falls in Class I. A capable Delaware licensed operator must be available, and direct responsible charge needs the appropriate authority. An exam result alone cannot authorize that assignment. Confirm issuance and any restrictions first.",
        },
        {
          module: "Preliminary treatment",
          task: "Localize an obstruction before requesting maintenance.",
          example: "At unchanged inflow, upstream water rises 7 inches and downstream water rises 1 inch. How did the screen head loss change?",
          solution: "The difference grew by 7 − 1 = 6 inches. Verify level readings and observe the cleaner from a safe position. A restricted rack is likely. Keep clear. Authorized staff must isolate energy and verify isolation before any clearing.",
        },
        {
          module: "Laboratory and sampling",
          task: "Review a field pH result.",
          example: "A compliance pH grab was collected at 9:10 a.m. and first tested at 9:32. The meter passed calibration. Can the result be treated as meeting routine Part 136 timing?",
          solution: "The elapsed time is 22 minutes, longer than the 15-minute maximum. Preserve the result, document the timing problem and check the permit’s resampling and reporting instructions. A meter check cannot repair a missed holding time.",
        },
      ],
    },
    {
      id: "ii",
      label: "Level II",
      scope: "Work through a primary clarifier upset that affects aeration and the discharge report.",
      source: delaware,
      steps: [
        {
          module: "Primary treatment",
          task: "Compare the two primary trains.",
          example: "Two identical 1,200 ft² clarifiers receive 960,000 and 480,000 gpd. The first loses solids. What would balancing the split do?",
          solution: "Current overflow rates are 800 and 400 gpd/ft². A balanced 720,000 gpd per clarifier gives 600 gpd/ft² in each. Verify the splitter and check blanket and withdrawal data before and after correction.",
        },
        {
          module: "Activated sludge",
          task: "Measure the extra demand reaching aeration.",
          example: "At 1.44 MGD, primary effluent BOD rises from 120 to 145 mg/L. Estimate the additional daily BOD load using 8.34.",
          solution: "The increase is 1.44 × 25 × 8.34 = 300.24 lb/day. Compare basin oxygen and airflow during the upset. BOD mass alone cannot specify the required blower setting.",
        },
        {
          module: "NPDES permits and reporting",
          task: "Read concentration and removal limits independently.",
          example: "A permit applies standard secondary BOD5 requirements. The seven-day average is 40 mg/L, the thirty-day effluent average is 24 mg/L and the thirty-day influent average is 120 mg/L. Which check fails?",
          solution: "The concentration averages meet 45 and 30 mg/L respectively. Removal is (120 − 24) ÷ 120 × 100 = 80%, below 85%. Retain the results and follow the applicable reporting and notice requirements.",
        },
      ],
    },
    {
      id: "iii",
      label: "Level III · Stretch cases",
      scope: "These three supervisory cases extend the Levels I–II course. They provide limited practice beyond the advertised scope. Prepare separately for the Level III state exam.",
      source: delaware,
      steps: [
        {
          module: "Delaware licensing rules",
          task: "Identify a gap in an experience record.",
          example: "Under the ordinary Level III route, a candidate has the required degree and four years of acceptable Class II operating experience. Eighteen months were in direct responsible charge. Is the standard experience mix complete?",
          solution: "Section 6.2.2 calls for four years at Class II or higher with two years in direct responsible charge. Eighteen months leaves six months of that component. Verify the recorded assignments and any Board-approved substitutions.",
        },
        {
          module: "Activated sludge",
          task: "Reconstruct the decline in solids age.",
          example: "The biological system holds 21,000 lb of solids. Daily losses are 1,200 lb in wasting and 200 lb in effluent. During a carryover event, effluent losses rise to 550 lb/day. What change does that imply at the same inventory?",
          solution: "The initial solids age is 21,000 ÷ 1,400 = 15 days. With the extra loss it is 21,000 ÷ 1,750 = 12 days. Check settling and inventory records before adjusting wasting. Return flow remains internal.",
        },
        {
          module: "Nutrient removal basics",
          task: "Distinguish ammonia control from nutrient removal.",
          example: "Across aeration, ammonia-N drops by 16 mg/L while nitrate-N rises by 15 mg/L and nitrite-N rises by 1 mg/L. Flow and organic nitrogen are unchanged. What should the shift report say?",
          solution: "The increases total 16 mg/L as N, matching the ammonia drop. These readings show oxidation with no net nitrogen decrease. Review the anoxic zone, recycle and available carbon if total nitrogen removal is required.",
        },
      ],
    },
    {
      id: "iv",
      label: "Level IV · Stretch cases",
      scope: "These three management cases supplement the Levels I–II course. They cover selected decisions only. Use separate Level IV materials for the full exam.",
      source: delaware,
      steps: [
        {
          module: "Delaware licensing rules",
          task: "Plan coverage after a classification change.",
          example: "An upgrade moves a nonexempt plant from 75 to 76 assigned points. Its direct responsible charge operator holds Level III. What must the owner verify?",
          solution: "Class IV begins at 76 points. Confirm the final classification with DNREC and arrange appropriate Level IV coverage. Report changes involving licensed operators within 30 days, separately from the annual January report.",
        },
        {
          module: "Solids handling and digestion",
          task: "Challenge an apparent dewatering improvement.",
          example: "A press receives 10,000 dry lb/day. It previously produced 45,000 wet lb/day at 20% solids and now produces 34,000 wet lb/day at 25%. Did capture improve?",
          solution: "The former cake held 9,000 dry lb and the new cake holds 8,500. Capture fell from 90% to 85%. Review the additional 500 lb/day outside the cake balance and evaluate filtrate loads alongside hauling savings.",
        },
        {
          module: "Disinfection",
          task: "Evaluate disinfection resilience.",
          example: "A tracer study finds effective contact time fell from 24 to 15 minutes. Outlet residual ahead of dechlorination stays at 0.8 mg/L. Does the compliance review end there?",
          solution: "Residual times effective contact falls from 19.2 to 12 mg·min/L, a 37.5% drop. Check hydraulics, solids, indicator results and permit obligations. Distinguish contact performance from the final residual limit after dechlorination.",
        },
      ],
    },
  ],
  "ne-wastewater-treatment": [
    {
      id: "l",
      label: "Class L",
      scope: "Work through a municipal lagoon assignment under Title 197. Confirm exemptions with DWEE before relying on the assigned class.",
      source: nebraska,
      steps: [
        {
          module: "Nebraska wastewater operator certification rules",
          task: "Check whether an exemption can be assumed.",
          example: "A new 13-point municipal lagoon will land-apply its effluent. The owner considers skipping operator certification because the plant lacks a stream outfall. What should happen?",
          solution: "Chapter 1 §003 allows a director-granted four-year exemption for qualifying lagoons. New or modified sites must notify the department within 90 days of startup for eligibility. Confirm the decision and renewal date. Without an exemption the points indicate Class L.",
        },
        {
          module: "Lagoons and ponds",
          task: "Allow for a sludge layer in storage.",
          example: "A cell contains 2.4 million gallons below the operating surface, including 0.4 million gallons occupied by deposits. Average inflow is 80,000 gpd. Estimate detention using available water volume.",
          solution: "Subtract deposits first. The working volume is 2,000,000 gallons, giving 25 days. The original geometric estimate would give 30 days. Check flow distribution for further losses of effective contact.",
        },
        {
          module: "Safety",
          task: "Respond to an alarm at a lagoon inlet.",
          example: "A personal gas alarm sounds beside the inlet structure. A coworker no longer smells anything. What should the crew do?",
          solution: "Withdraw to the designated safe location, warn others and follow the gas response plan. Hydrogen sulfide can impair smell. Keep people away until trained personnel assess and control the hazards.",
        },
      ],
    },
    {
      id: "i",
      label: "Class I",
      scope: "Trace intermittent flow problems through the collection system, headworks and laboratory at a municipal plant.",
      source: nebraska,
      steps: [
        {
          module: "Collection systems",
          task: "Separate inflow from groundwater infiltration.",
          example: "The inlet meter shows a sharp spike at the start of rain, followed by elevated night flow for six days. Can one mechanism safely be assumed?",
          solution: "The early spike suggests direct inflow. The sustained night increase also suggests infiltration through defects. Compare sub-basin records with rainfall and groundwater trends to prioritize authorized inspections.",
        },
        {
          module: "Preliminary and primary treatment",
          task: "Estimate opening velocity after partial screen blinding.",
          example: "A screen has 8 ft² of submerged face area. Flow is 6 ft³/s. If 75% is open when clean and 50% remains open during the storm, how does velocity change?",
          solution: "Open area falls from 6 to 4 ft². Velocity rises from 6 ÷ 6 = 1.0 to 6 ÷ 4 = 1.5 ft/s. Compare differential level and cleaner operation from a safe location.",
        },
        {
          module: "Laboratory and process control",
          task: "Recognize a sampling artifact after a storm.",
          example: "Two TSS portions taken from the same bottle read 12 and 44 mg/L. The first came from near the top and the second near the bottom after standing. What should be checked?",
          solution: "Settling can deplete the upper liquid and enrich the bottom. Flag the discrepancy and follow the laboratory procedure for representative mixing and repeat analysis within holding time. Do not silently average the two results.",
        },
      ],
    },
    {
      id: "ii",
      label: "Class II",
      scope: "Check municipal shift coverage and respond to a wetting problem at a fixed-film plant.",
      source: nebraska,
      steps: [
        {
          module: "Nebraska wastewater operator certification rules",
          task: "Interpret the upper Class II point boundary.",
          example: "A municipal facility scores 55 points and has a full Class II operator in direct responsible charge. A Class L operator is proposed as assistant. Is the staffing minimum met?",
          solution: "Class II includes exactly 55 points. Chapter 2 §003 requires an assistant at Class I or higher. The Class L certificate is insufficient for that role even though the primary operator qualifies.",
        },
        {
          module: "Trickling filters and fixed-film",
          task: "Assess a recycle proposal.",
          example: "A 5,000 ft² filter receives 0.5 MGD forward flow plus 0.25 MGD recycle. A proposal raises recycle to 0.40 MGD at night. What hydraulic loading would result?",
          solution: "Current loading is 750,000 ÷ 5,000 = 150 gpd/ft². The proposal gives 180 gpd/ft². Check distributor coverage, the actual design range and downstream capacity. A plugged nozzle may still leave a dry ring.",
        },
        {
          module: "Disinfection and dechlorination",
          task: "Explain a low UV intensity alarm.",
          example: "Soluble BOD and influent UV transmittance are stable. UV intensity drifts downward and inspection reveals scale on sleeves. Which checks come before a power change?",
          solution: "Verify the sensor, sleeve and lamp conditions. Scale can block light despite good water transmittance. Follow the alarm procedure and approved isolation and cleaning instructions, then verify performance and required monitoring.",
        },
      ],
    },
    {
      id: "iii",
      label: "Class III",
      scope: "Track a process change through the biomass inventory, dewatering return and outfall records.",
      source: nebraska,
      steps: [
        {
          module: "Activated sludge",
          task: "Use the correct biomass measure for F/M.",
          example: "An aeration train holds 0.80 MG at 3,000 mg/L MLSS and 2,250 mg/L MLVSS. Primary feed is 1.8 MGD at 160 mg/L BOD. Calculate F/M based on volatile solids.",
          solution: "Divide 1.8 × 160 by 0.8 × 2,250 to get 0.16 lb BOD per lb MLVSS per day. The conversion factors cancel. Using total MLSS instead would give 0.12 and understate the specified ratio.",
        },
        {
          module: "Solids thickening, digestion and dewatering",
          task: "Check an ammonia return peak.",
          example: "A centrifuge produces 18,000 gallons of centrate at 800 mg/L ammonia-N over six hours. What load rate enters aeration if returned uniformly during those hours?",
          solution: "The batch adds 0.018 × 800 × 8.34 = 120.096 lb N. Over six hours this is about 20.0 lb/hour. Compare inlet nitrogen and oxygen trends with return timing and approved equalization capacity.",
        },
        {
          module: "Effluent monitoring and NPDES",
          task: "Handle an extra sample after the return.",
          example: "The permit requires weekly sampling and an arithmetic mean. Four scheduled results total 20 mg/L. An extra valid permit-point measurement by the approved method is 10 mg/L. What is the mean?",
          solution: "The additional qualifying result enters both the sum and the count. The mean is (20 + 10) ÷ 5 = 6 mg/L. Check each individual limit and any notification duty as well.",
        },
      ],
    },
    {
      id: "iv",
      label: "Class IV",
      scope: "Review remote operations, hydraulic capacity and process data for multiple municipal facilities. This course excludes the Industrial I–IV exam series.",
      source: nebraska,
      steps: [
        {
          module: "Nebraska wastewater operator certification rules",
          task: "Review a common remote workstation proposal.",
          example: "One workstation would operate a Class II and a Class III municipal plant. A Class IV operator would lead, backed up by Class III staff. The farther plant is 65 minutes away. Which conditions fail?",
          solution: "Chapter 2 §008 requires Class IV for both the DRC operator and backups at this common workstation. The facility must be less than one hour away. Director authorization, staffing and emergency plans are also required.",
        },
        {
          module: "Preliminary and primary treatment",
          task: "Estimate the equalization volume needed during an outage.",
          example: "During a 90-minute peak the plant receives 3.6 MGD. The remaining primary train can accept 2.0 MGD under the operating plan. How much usable storage is needed for the difference?",
          solution: "Excess flow is 1.6 MGD for 90 ÷ 1,440 of a day, or 100,000 gallons. Verify available operating storage, freeboard and the ability to draw down later without creating a second peak.",
        },
        {
          module: "Laboratory and process control",
          task: "Test whether an apparent biological upset is real.",
          example: "Plant A reports a sudden oxygen decline after probe service while its portable meter reads normally. Plant B reports low oxygen on two instruments with rising uptake. Which finding supports a real demand increase?",
          solution: "Plant B has independent agreement and higher uptake. Follow its low-oxygen response plan. Maintain reliable monitoring at A while checking the serviced probe and calibration. Log both decisions and avoid applying one control change to both sites.",
        },
      ],
    },
  ],
  "wv-wastewater-treatment": [
    {
      id: "h",
      label: "Class H",
      scope: "Study small domestic treatment systems. Restricted Class HR appears only within this Class H path and is limited to an eligible homeowner’s own Class H system.",
      source: westVirginia,
      steps: [
        {
          module: "West Virginia operator certification rules",
          task: "Check the proposed operating assignment.",
          example: "A homeowner has Class HR for a privately owned Class H unit serving one residence. A neighbor requests paid operation of a second Class H unit. Does the restriction allow it?",
          solution: "No. Section 3.11 limits the restricted certificate to the homeowner’s own system. Check the neighbor’s assigned classification and arrange independently qualified coverage. Class H is separate from the numbered operator sequence.",
        },
        {
          module: "Activated sludge",
          task: "Recognize loss of aeration in a package unit.",
          example: "A service alarm appears on a small aerobic system. Surface movement stops and the air pump is silent. Which biological condition is at risk?",
          solution: "Oxygen supply and mixing may both have failed. Keep people away from wastewater and electrical hazards, contact the responsible operator and follow the approved alarm procedure. Restore verified operation before assuming treatment has recovered.",
        },
        {
          module: "Safety",
          task: "Recognize when a reset is unsafe.",
          example: "A tripped breaker supplies a pump with a wet electrical connection. Can the operator unplug it before calling for assistance?",
          solution: "Keep clear of the connection and surrounding water. Prevent access and arrange safe isolation and assessment by qualified personnel. A tripped breaker cannot establish that the equipment is safe to touch.",
        },
      ],
    },
    {
      id: "s",
      label: "Class S",
      scope: "Work through an assigned small domestic lagoon. Class S has its own certificate and is separate from the OIT and Class I–IV sequence.",
      source: westVirginia,
      steps: [
        {
          module: "West Virginia operator certification rules",
          task: "Identify the operator required for a small lagoon.",
          example: "A lagoon has permitted flow of 40,000 gpd and no advanced designation. The owner proposes a Class I employee with no Class S credential. What does the rule say?",
          solution: "At 0.040 MGD the lagoon is within Class S. Section 5.6.2 calls for a Class S operator on call around the clock with sufficient site visits to ensure proper operation. Check the separate S credential.",
        },
        {
          module: "Lagoons and ponds",
          task: "Assess remaining freeboard before a storm.",
          example: "The lagoon has 18 inches of freeboard. A forecast storm would add 4 inches directly over the water surface. Expected net inflow adds another 6 inches. Estimate the remaining gap before waves.",
          solution: "Subtract both increases from 18 inches to get 8 inches. Wave runup could reduce the margin further. Check the approved high-water thresholds, escalate promptly and use only authorized storage or discharge measures.",
        },
        {
          module: "Monitoring, process control and NPDES",
          task: "Explain a green discharge and plan the checks.",
          example: "TSS and total BOD increase, filtered BOD is stable and a bloom is visible. Is a filtered result enough for compliance reporting?",
          solution: "Algal material can raise both TSS and unfiltered demand. Confirm sample timing and collection at the designated point. Report the permit-required test and use the filtered result to help investigate the cause.",
        },
      ],
    },
    {
      id: "i",
      label: "Class I",
      scope: "Follow the operator-in-training route to Class I and practice routine decisions at a domestic lagoon facility.",
      source: westVirginia,
      steps: [
        {
          module: "West Virginia operator certification rules",
          task: "Check which work hours count.",
          example: "A trainee worked 120 hours before OIT issuance and 1,950 qualifying hours afterward. How far is the trainee from the ordinary Class I experience target?",
          solution: "Under §5.5.4 the clock starts at issuance. Table 64-5B lists 2,000 hours as an OIT. The trainee needs 50 more qualifying hours. Verify the approved course, education and examination separately.",
        },
        {
          module: "Lagoons and ponds",
          task: "Estimate treatment time after a wet-weather peak.",
          example: "A Class I lagoon has 6.0 MG of operating water. How does nominal detention change when sustained flow increases from 0.30 to 0.50 MGD?",
          solution: "Divide 6.0 MG by each daily flow. The estimate falls from 20 to 12 days. Compare the flow history and water level with inlet and outlet observations. A shortcut through the lagoon can further reduce effective detention.",
        },
        {
          module: "Disinfection and dechlorination",
          task: "Choose two chlorine monitoring locations.",
          example: "The operator needs to assess chlorine contact and a permit limit after dechlorination. The upstream residual reads 0.7 mg/L and the final outfall reads 0.04 mg/L. Which value serves each purpose?",
          solution: "Use 0.7 mg/L at the contact outlet for the process check and 0.04 mg/L at the permit-designated final point for reporting, assuming valid analyses. Verify prompt testing and any additional reporting duties.",
        },
      ],
    },
    {
      id: "ii",
      label: "Class II",
      scope: "Practice extended aeration process control and the ordinary operator coverage requirements for a Class II facility.",
      source: westVirginia,
      steps: [
        {
          module: "West Virginia operator certification rules",
          task: "Check the special extended aeration threshold.",
          example: "An extended aeration plant is permitted at 0.15 MGD. Is a Class I chief sufficient because flow is below 1 MGD?",
          solution: "Section 4.1.5 puts extended aeration above 0.10 through 1.75 MGD in Class II. The chief must meet or exceed that class. Review the usual 40 on-site hours per week, on-call coverage and additional certified operator requirements under §5.6.5.",
        },
        {
          module: "Activated sludge",
          task: "Distinguish circulation from hydraulic residence.",
          example: "The 0.12 MG basin receives 0.15 MGD forward flow and 0.09 MGD of RAS. Compare detention estimates using forward flow and combined flow.",
          solution: "Forward flow gives 0.12 ÷ 0.15 × 24 = 19.2 hours. Counting the return gives 0.12 ÷ 0.24 × 24 = 12 hours per pass. State the basis and keep solids age separate from both estimates.",
        },
        {
          module: "Laboratory",
          task: "Check whether the BOD run is usable.",
          example: "A bottle starts at 8.4 mg/L dissolved oxygen and finishes at 0.3 mg/L. The method requires at least 1 mg/L remaining. Can the reported demand be accepted from that bottle?",
          solution: "No. Oxygen depletion is 8.1 mg/L, but the residual is too low. Check other valid dilutions and quality controls. Follow the method and reporting requirements if none qualify. A smaller sample fraction may help on a valid repeat.",
        },
      ],
    },
    {
      id: "iii",
      label: "Class III",
      scope: "Evaluate cold-weather nitrogen changes and solids returns at a plant with an advanced treatment designation. Check the additional training and coverage duties.",
      source: westVirginia,
      steps: [
        {
          module: "Nutrient removal",
          task: "Find a bottleneck in nitrogen conversion.",
          example: "After a cold front, effluent ammonia holds steady. Nitrite-N rises from 0.3 to 3.3 mg/L and nitrate-N falls by 3 mg/L. What do the changes indicate?",
          solution: "The nitrite increase matches the nitrate decrease. Check nitrite oxidation, temperature, available oxygen, pH and solids age. The nitrate decrease alone cannot demonstrate improved total nitrogen removal.",
        },
        {
          module: "Solids thickening, digestion and dewatering",
          task: "Check the active feed concentration used for polymer control.",
          example: "A centrifuge handles 4 dry short tons per day. A trial calls for 10 lb active polymer per dry short ton. Concentrate is 40% active and weighs 10 lb/gal. How much concentrate is needed before dilution?",
          solution: "Daily active demand is 40 lb. Each gallon supplies 4 active lb, so the trial requires 10 gal/day of concentrate. Compare capture, centrate quality and wet hauling mass under approved trial conditions.",
        },
        {
          module: "Monitoring, process control and NPDES",
          task: "Evaluate an apparent increase in total phosphorus.",
          example: "Final effluent total phosphorus rises from 0.8 to 1.4 mg/L as P. Matched filtered total phosphorus remains 0.5 mg/L. Where should the operator look?",
          solution: "Estimated particulate phosphorus rises from 0.3 to 0.9 mg/L. Check solids carryover, blanket depth and TSS. Confirm the laboratory compared digested total fractions before attributing the increase to clarification.",
        },
      ],
    },
    {
      id: "iv",
      label: "Class IV",
      scope: "Review a large facility’s staffing, wet-weather capacity and final disinfection controls under the domestic wastewater rule.",
      source: westVirginia,
      steps: [
        {
          module: "West Virginia operator certification rules",
          task: "Prepare the expansion staffing file.",
          example: "A plant is permitted at exactly 6.0 MGD. Its Chief Operator is certified at Class III. A new Class IV operator is being reassigned to the plant. What must be checked?",
          solution: "The facility is Class IV. Confirm a qualified Class IV chief, additional certified coverage, on-site time and on-call arrangements. Section 5.4.4 requires owner notice of reassignment to the Commissioner and Secretary within 24 hours.",
        },
        {
          module: "Preliminary and primary treatment",
          task: "Check whether an outage exceeds the site’s hydraulic target.",
          example: "Three primary clarifiers each provide 2,400 ft². One is out of service during a 6.0 MGD flow period. The site uses a planning threshold of 1,100 gpd/ft². What capacity gap is indicated?",
          solution: "The remaining units provide 4,800 ft² and receive 1,250 gpd/ft². At the stated threshold they can take 5.28 MGD. Review approved equalization or restoration of capacity for the 0.72 MGD gap.",
        },
        {
          module: "Disinfection and dechlorination",
          task: "Interpret a UV alarm during the high-flow period.",
          example: "Lamp power and the online intensity reading are normal. Flow per active bank has risen 50% and solids carryover is visible. Is the earlier exposure estimate reliable?",
          solution: "At fixed volume, nominal exposure time is 1 ÷ 1.5, or two thirds of its former value. Particles may also shield organisms. Check validated reactor limits, available banks, water quality and indicator results, and follow alarm and permit response procedures.",
        },
      ],
    },
  ],
} satisfies CoursePaths;
