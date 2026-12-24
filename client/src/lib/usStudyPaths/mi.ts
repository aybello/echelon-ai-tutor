import type { CoursePaths } from "./types";

const limited = {
  title: "Michigan EGLE · Limited treatment D-4 through D-1",
  url: "https://www.michigan.gov/egle/-/media/Project/Websites/egle/Documents/Programs/DWEHD/Operator-Certification/D1-D4-Guide.pdf",
};

const complete = {
  title: "Michigan EGLE · Filtration F-4 through F-1",
  url: "https://www.michigan.gov/egle/-/media/Project/Websites/egle/Documents/Programs/DWEHD/Operator-Certification/F1-F4-Guide.pdf",
};

const distribution = {
  title: "Michigan EGLE · Distribution S-4 through S-1",
  url: "https://www.michigan.gov/egle/-/media/Project/Websites/egle/Documents/Programs/DWEHD/Operator-Certification/S1-S4-Guide.pdf",
};

const levelFive = {
  title: "Michigan EGLE · Level 5 operator resources",
  url: "https://www.michigan.gov/egle/about/organization/drinking-water-and-environmental-health/drinking-water-operator-certification/materials/noncommunity",
};

const municipalCD = {
  title: "Michigan EGLE · Class C and D wastewater study guide",
  url: "https://www.michigan.gov/egle/-/media/Project/Websites/egle/Documents/Programs/WRD/Operator-Certification/wastewater-Class-C-and-D-study-guide.pdf",
};

const municipalB = {
  title: "Michigan EGLE · Class B wastewater study guide",
  url: "https://www.michigan.gov/egle/-/media/Project/Websites/egle/Documents/Programs/WRD/Operator-Certification/wastewater-Class-B-study-guide.pdf",
};

const municipalA = {
  title: "Michigan EGLE · Class A wastewater study guide",
  url: "https://www.michigan.gov/egle/-/media/Project/Websites/egle/Documents/Programs/WRD/Operator-Certification/wastewater-Class-A-study-guide.pdf",
};

export default {
  "mi-water-treatment": [
    {
      id: "d-5",
      label: "D-5",
      scope: "Noncommunity limited treatment. Check a school’s well, treatment records and sample results before reopening.",
      source: levelFive,
      steps: [
        {
          module: "Source water and water quality",
          task: "Look upstream of the treatment equipment.",
          example: "A school’s well cap shifted during summer construction. The last treated sample was satisfactory. Can the school rely on that result?",
          solution: "The sample describes conditions before the damage. Document the breach from a safe location, notify the responsible operator and follow the local health department’s precautions and clearance requirements before use.",
        },
        {
          module: "Chemical feed and process control",
          task: "Reconstruct the feed rate from an operating log.",
          example: "The well pump ran 150 minutes yesterday. A meter recorded 1.2 gallons of solution during that run. What average pump output should appear in the log?",
          solution: "Convert runtime to hours. 150 ÷ 60 = 2.5 hours, so 1.2 ÷ 2.5 = 0.48 gallons per operating hour. Compare it with the verified feed setting for that run.",
        },
        {
          module: "Monitoring, regulations and reporting",
          task: "Resolve a sample location discrepancy.",
          example: "The lab report lists the kitchen tap. The field sheet lists the well sampling port. Can the operator file this as a treated water result?",
          solution: "The two points represent different water. Trace the sample ID and collection record with the lab. Flag the uncertainty, arrange replacement sampling if needed and check the reporting deadline with the responsible operator.",
        },
      ],
    },
    {
      id: "d-4",
      label: "D-4",
      scope: "Entry-level limited treatment. Follow a well’s daily readings through iron removal and disinfection.",
      source: limited,
      steps: [
        {
          module: "Iron, manganese and specialized treatment",
          task: "Calculate the fraction of iron removed.",
          example: "Raw and treated iron are 1.6 and 0.4 mg/L for the same run. What percentage did the treatment unit remove?",
          solution: "The drop is 1.6 − 0.4 = 1.2 mg/L. Divide by the raw concentration. 1.2 ÷ 1.6 × 100 = 75% removed. The remaining concentration is one quarter of the original.",
        },
        {
          module: "Disinfection and CT",
          task: "Separate chlorine demand from residual.",
          example: "For a fixed contact period, the applied chlorine dose is 1.7 mg/L and the measured total chlorine residual is 0.6 mg/L. What is the demand?",
          solution: "Demand equals the applied dose minus the total residual at the stated time. Here it is 1.7 − 0.6 = 1.1 mg/L. A different contact period could give a different result.",
        },
        {
          module: "Laboratory",
          task: "Spot a problem with duplicate measurements.",
          example: "Two chlorine readings from one sample disagree. The first was read on time and the second vial sat on the bench for 20 minutes. Should you average them?",
          solution: "The vials were read under different conditions. Record the timing issue and repeat the check on fresh water using the method’s prescribed timing. Averaging would hide the discrepancy.",
        },
      ],
    },
    {
      id: "d-3",
      label: "D-3",
      scope: "Intermediate limited treatment. Diagnose changing groundwater quality as a second well comes online.",
      source: limited,
      steps: [
        {
          module: "Source water and water quality",
          task: "Predict a blend before treatment.",
          example: "Well 1 contributes 300 gpm at 160 mg/L hardness. Well 2 adds 100 gpm at 320 mg/L. Both values are as CaCO₃. What enters the softener?",
          solution: "Divide the combined hardness flow by total flow. (300 × 160 + 100 × 320) ÷ 400 = 200 mg/L as CaCO₃. A simple average would give too much weight to the smaller well.",
        },
        {
          module: "Corrosion control, fluoridation and softening",
          task: "Compare softener runs at different raw hardness.",
          example: "A vessel previously treated 80,000 gallons per cycle at 150 mg/L hardness. Estimate the volume at 200 mg/L with the same exchange capacity and negligible outlet hardness.",
          solution: "The available capacity removes a fixed mass of hardness. Estimated volume is 80,000 × 150 ÷ 200 = 60,000 gallons. Verify the estimate against actual breakthrough data and the approved operating procedure.",
        },
        {
          module: "Chemical feed and process control",
          task: "Check whether feed follows combined flow.",
          example: "Delivered solution stays at 0.9 gal/h when total flow rises from 300 to 400 gpm. With unchanged strength, how much of the original dose remains?",
          solution: "The same chemical mass now treats more water. Dose ratio = 300 ÷ 400 = 0.75, so the dose per gallon falls 25%. Check the combined flow signal, pump feedback and treated results.",
        },
      ],
    },
    {
      id: "d-2",
      label: "D-2",
      scope: "Advanced limited treatment. Compare parallel iron filters and decide whether the measurements support a maintenance request.",
      source: limited,
      steps: [
        {
          module: "Iron, manganese and specialized treatment",
          task: "Estimate the contribution of each filter.",
          example: "Filter A sends 600 gpm at 0.05 mg/L iron. Filter B sends 200 gpm at 0.45 mg/L. What would a perfectly mixed outlet show?",
          solution: "The blend is (600 × 0.05 + 200 × 0.45) ÷ 800 = 0.15 mg/L. B carries 90 of 120 proportional iron load units, or 75%, while supplying only 25% of the water.",
        },
        {
          module: "Laboratory",
          task: "Test whether sampling explains the difference.",
          example: "The operator learns that A’s sample was filtered in the lab and B’s was analyzed for total iron. How does this change the comparison?",
          solution: "Filtering can remove particulate iron. Treat the blend estimate as provisional and obtain matched total iron measurements at both outlets and the blend. Compare samples from the same operating period.",
        },
        {
          module: "Monitoring, regulations and reporting",
          task: "Build an evidence-based work request.",
          example: "Matched samples confirm that B’s iron increases near the end of each run. A supervisor asks whether the media must be replaced. What evidence would help?",
          solution: "Plot B’s effluent iron against gallons treated, head loss and raw iron. Compare wash records and flow changes with A. Request a targeted inspection when those records point to a persistent equipment problem.",
        },
      ],
    },
    {
      id: "d-1",
      label: "D-1",
      scope: "Highest limited treatment level. Plan for a well outage while protecting treatment performance and reliable records.",
      source: limited,
      steps: [
        {
          module: "Source water and water quality",
          task: "Calculate available production during an outage.",
          example: "A 3.8 MGD well is unavailable. Two remaining wells can each deliver 2,200 gpm for 20 hours today. Expected demand is 5.6 million gallons. How large is the supply gap?",
          solution: "Combined production is 2 × 2,200 × 60 × 20 = 5,280,000 gallons. Demand exceeds production by 320,000 gallons before losses. Review usable storage, treatment constraints and approved supply contingencies.",
        },
        {
          module: "Chemical feed and process control",
          task: "Estimate the load on the remaining feed equipment.",
          example: "At 4,400 gpm the approved process calls for 2.0 mg/L as active chemical. Duty equipment can deliver 4.0 lb/h. Use 8.34 lb per million gallons per mg/L. Is there spare capacity?",
          solution: "Flow is 4,400 × 60 ÷ 1,000,000 = 0.264 million gallons per hour. Required feed is 0.264 × 2 × 8.34 = 4.40 lb/h. Escalate the 0.40 lb/h shortfall before authorizing that flow.",
        },
        {
          module: "Corrosion control, fluoridation and softening",
          task: "Set review conditions for a source change.",
          example: "The proposed contingency well has similar hardness but much lower alkalinity. What should the operating team resolve before relying on the new blend?",
          solution: "Lower buffering can change pH stability and corrosion control. Review blend chemistry, the approved corrosion control targets and required agency coordination. Assign sampling locations, review times and a response if conditions drift.",
        },
      ],
    },
    {
      id: "f-5",
      label: "F-5",
      scope: "Noncommunity complete treatment. Track surface water from a camp intake to the first user.",
      source: levelFive,
      steps: [
        {
          module: "Source water and water quality",
          task: "Check when the raw water changed.",
          example: "A camp opens after a windy night. Intake turbidity is now 9 NTU, up from 2 NTU yesterday. Yesterday’s finished water was clear. Which readings matter now?",
          solution: "Wind can resuspend sediment near the intake. Verify the current raw reading and trace the affected water through the plant using travel time and current filter data. Follow the facility response plan if a treatment barrier is in doubt.",
        },
        {
          module: "Filtration",
          task: "Distinguish a running filter from a working filter.",
          example: "A small filter shows its usual flow, but the effluent turbidity display has shown exactly 0.00 NTU since startup. What would you check?",
          solution: "Confirm that fresh sample reaches the instrument and review its status and calibration. Compare with a properly collected check sample. Follow the startup procedure for holding water until filter performance is verified.",
        },
        {
          module: "Disinfection and CT",
          task: "Use effective contact time at peak demand.",
          example: "The approved effective contact time before the first tap is 18 minutes at peak flow. The free chlorine residual there is 0.8 mg/L. What CT is available?",
          solution: "Multiply concentration by effective time. 0.8 × 18 = 14.4 mg·min/L. Compare with the required CT for the actual water temperature, pH, disinfectant and treatment objective.",
        },
      ],
    },
    {
      id: "f-4",
      label: "F-4",
      scope: "Entry-level complete treatment. Observe floc formation, measure filter loading and verify turbidity readings.",
      source: complete,
      steps: [
        {
          module: "Coagulation, flocculation and sedimentation",
          task: "Find the first stage that changed.",
          example: "After a mixer repair, floc is sparse leaving the flocculator and settled water is cloudier. Raw turbidity is steady. Where should the operator start?",
          solution: "Review mixer status and the normal mixing sequence against the repair record. Verify chemical delivery and pH as well. Poor floc formation reaches the settling basin before the filters see the extra solids.",
        },
        {
          module: "Filtration",
          task: "Compute a filter’s surface loading.",
          example: "A filter is 10 ft wide and 12 ft long. It takes 300 gpm. What loading rate belongs on the shift sheet?",
          solution: "Surface area is 10 × 12 = 120 ft². Divide flow by area. 300 ÷ 120 = 2.5 gpm/ft². Compare the rate with this filter’s approved operating range.",
        },
        {
          module: "Laboratory",
          task: "Recognize an optical interference.",
          example: "A portable meter reports high turbidity just after a cold sample vial fogs in a warm room. Why repeat the measurement?",
          solution: "Condensation outside the vial can scatter light. Follow the method to prepare a clean, clear vial and repeat the check promptly. Record the original observation and the verified result.",
        },
      ],
    },
    {
      id: "f-3",
      label: "F-3",
      scope: "Intermediate complete treatment. Relate cold-water settling performance to downstream filter behavior.",
      source: complete,
      steps: [
        {
          module: "Coagulation, flocculation and sedimentation",
          task: "Choose what to hold constant in a jar test.",
          example: "After a spring thaw, a team compares two coagulant doses. One jar is at 5°C and the other has warmed to 18°C. Can they attribute the clearer water to dose?",
          solution: "Temperature also changes floc formation and settling. Repeat with the same fresh raw water, temperature, mixing and settling periods. Vary dose alone and record settled turbidity and pH.",
        },
        {
          module: "Filtration",
          task: "Compare runs of unequal length.",
          example: "A 150 ft² filter treated 180,000 gallons last run and 126,000 gallons this run. Both runs ended at the same head loss. How far did output per unit area fall?",
          solution: "Divide each volume by 150 ft². Output fell from 1,200 to 840 gal/ft². The loss is 360 ÷ 1,200 = 30%. Compare settled turbidity and loading rates before assigning a cause.",
        },
        {
          module: "Disinfection and CT",
          task: "Evaluate a colder-water CT target.",
          example: "A site worksheet requires 45 mg·min/L today. Its approved effective time is 50 min and the outlet residual is 0.8 mg/L. Does this segment alone meet the target?",
          solution: "Available CT is 50 × 0.8 = 40 mg·min/L. The segment is 5 mg·min/L short. Verify the inputs and follow the approved response procedure immediately. Yesterday’s warmer-water target cannot establish today’s performance.",
        },
      ],
    },
    {
      id: "f-2",
      label: "F-2",
      scope: "Advanced complete treatment. Evaluate a planned basin outage at peak production.",
      source: complete,
      steps: [
        {
          module: "Coagulation, flocculation and sedimentation",
          task: "Check settling capacity with one basin unavailable.",
          example: "Three basins offer 2,000 ft² each. At 4.2 MGD, how does surface overflow rate change when one is offline and the flow stays constant?",
          solution: "With three basins, 4,200,000 ÷ 6,000 = 700 gal/day/ft². With two, 4,200,000 ÷ 4,000 = 1,050 gal/day/ft². That 50% increase warrants comparison with approved limits and settling performance.",
        },
        {
          module: "Filtration",
          task: "Allow for a coincident filter wash.",
          example: "At the same 4.2 MGD, four 300 ft² filters are available until one starts a wash. What rate would the three remaining filters carry if flow splits evenly?",
          solution: "Convert 4,200,000 ÷ 1,440 to about 2,917 gpm. Divide by 3 × 300 = 900 ft² to get 3.24 gpm/ft². Verify actual individual rates and limits before committing to the outage.",
        },
        {
          module: "Monitoring, regulations and reporting",
          task: "Choose a trigger for reassessing the outage.",
          example: "Combined filtered turbidity looks normal while a single filter repeatedly spikes after washing. Which data should drive the review?",
          solution: "Review the individual filter trace with wash times, valve status, sample flow and return-to-service checks. A blend can mask a short event. Apply the individual filter response and reporting requirements before proceeding.",
        },
      ],
    },
    {
      id: "f-1",
      label: "F-1",
      scope: "Highest complete treatment level. Lead a multi-train response when a raw water change affects several barriers.",
      source: complete,
      steps: [
        {
          module: "Source water and water quality",
          task: "Trace a source event across two trains.",
          example: "An intake monitor detects a rapid rise in color at 08:00. Water takes 25 minutes to reach Train A and 65 minutes to reach Train B. At 08:40 only A is affected. Does that isolate the cause to A?",
          solution: "Expected arrival is 08:25 at A and 09:05 at B. Only A has received the changed water so far. Alert both crews and compare results after aligning the sample times with hydraulic travel.",
        },
        {
          module: "Chemical feed and process control",
          task: "Separate active mass from delivered product.",
          example: "For planning, a verified trial uses 12 mg/L of active coagulant at 8 MGD. The product is 40% active by mass. Use a factor of 8.34. How many pounds of product would a day require?",
          solution: "Active mass is 12 × 8 × 8.34 = 800.64 lb/day. Divide by 0.40 to get 2,001.6 lb/day of product. Check stock and equipment capacity before considering any approved process change.",
        },
        {
          module: "Disinfection and CT",
          task: "Evaluate cumulative disinfection credit.",
          example: "The approved worksheet adds CT ratios for the same target organism. Segment 1 provides 24 against 40 required and segment 2 provides 18 against 50. Does their sum reach 1.0?",
          solution: "Compute each ratio separately. 24 ÷ 40 + 18 ÷ 50 = 0.60 + 0.36 = 0.96. The required credit is short. Initiate the site response, verify each segment’s conditions and document the affected period.",
        },
      ],
    },
  ],
  "mi-water-distribution": [
    {
      id: "s-5",
      label: "S-5",
      scope: "Untreated nontransient noncommunity supplies and qualifying small distribution systems. Check a school’s plumbing and sampling points.",
      source: levelFive,
      steps: [
        {
          module: "Backflow and cross-connection control",
          task: "Recognize a possible contamination route.",
          example: "A hose from a school service sink lies submerged in a mop bucket. What could happen if supply pressure falls?",
          solution: "A pressure drop can draw bucket water back through the hose by backsiphonage. Stop use of the connection, report the hazard and have the responsible operator verify approved protection and assess possible exposure.",
        },
        {
          module: "Pumping and pressure",
          task: "Interpret a small pressure tank’s cycle.",
          example: "A pump is off while a steady 4 gpm demand draws the pressure tank from cutout to cut-in in 3 minutes. How much usable water did the tank deliver?",
          solution: "Drawdown equals 4 × 3 = 12 gallons. That is the water available between these pressure settings. The vessel’s total volume includes the air space.",
        },
        {
          module: "Sampling, corrosion and regulations",
          task: "Match the tap to the monitoring purpose.",
          example: "The approved bacteriological sampling point is closed for renovation. A nearby fountain has a cartridge filter. Is it an automatic substitute?",
          solution: "A fixture filter can change the sample. Check the sampling plan and coordinate an acceptable alternate point with the responsible operator and local health department. Record the actual location.",
        },
      ],
    },
    {
      id: "s-4",
      label: "S-4",
      scope: "Entry-level distribution. Read a pressure gauge, verify an asset and follow up on a water quality call.",
      source: distribution,
      steps: [
        {
          module: "Distribution system components and hydraulics",
          task: "Convert static head to gauge pressure.",
          example: "A gravity tank’s water surface is 115.5 ft above a gauge in the same zone. With no flow and 2.31 ft per psi, what pressure is expected?",
          solution: "Divide elevation head by 2.31. The gauge should read about 50 psi. Use the water surface elevation because the pressure depends on the depth below that surface.",
        },
        {
          module: "Valves and hydrants",
          task: "Check a hydrant identification conflict.",
          example: "A hydrant inspection tag reads H-24 but the map shows H-42 at this corner. How should the crew record the inspection?",
          solution: "Record the location, visible tag and discrepancy. Reconcile them with the asset register and surrounding landmarks before attaching a result to either record. Incorrect identification could misdirect the next crew.",
        },
        {
          module: "Disinfection and water quality in distribution",
          task: "Locate the extent of a discoloration complaint.",
          example: "One house reports orange water after nearby hydrant use. What would distinguish a local plumbing issue from a main disturbance?",
          solution: "Check the timing and mapped flow path. Compare approved cold water samples at the affected service and nearby system points. Similar changes along the main support a shared disturbance. Document results and follow the complaint procedure.",
        },
      ],
    },
    {
      id: "s-3",
      label: "S-3",
      scope: "Intermediate distribution. Follow a main repair from planning through pressure checks and return to service.",
      source: distribution,
      steps: [
        {
          module: "Mains, pipe and installation",
          task: "Estimate the volume inside an isolated section.",
          example: "A crew replaces 600 ft of main with an inside diameter of 8 inches. Use 7.48 gallons per ft³. How much water does one full pipe volume hold?",
          solution: "Radius is 4 ÷ 12 ft. Volume is π × (4 ÷ 12)² × 600 × 7.48 ≈ 1,567 gallons. This estimate alone cannot establish the flushing or disinfection requirement.",
        },
        {
          module: "Valves and hydrants",
          task: "Explain unexpected flow after isolation.",
          example: "The planned boundary valves are recorded closed. Pressure in the repair section recovers after an initial drop. What should the crew consider before proceeding?",
          solution: "A passing valve or an unrecorded tie could recharge the section. Treat it as pressurized, pause the work and have the authorized crew verify all feeds and isolation under the safety procedure.",
        },
        {
          module: "Disinfection and water quality in distribution",
          task: "Separate a pressure check from a water quality release.",
          example: "After a repair the pressure test passes, but the required bacteriological result is pending. Can the section return to normal service on that test alone?",
          solution: "The pressure test addresses integrity. It cannot establish microbiological quality. Keep the section under the approved repair procedure and verify required disinfection, flushing, results and release authorization.",
        },
      ],
    },
    {
      id: "s-2",
      label: "S-2",
      scope: "Advanced distribution. Evaluate an uphill pressure zone during a summer demand peak.",
      source: distribution,
      steps: [
        {
          module: "Pumping and pressure",
          task: "Calculate required discharge head.",
          example: "A high point is 92 ft above the station. Peak losses are 24 ft and the site’s planning target there is 40 psi. Use 2.31 ft per psi. What discharge head is needed at the station?",
          solution: "The target pressure requires 40 × 2.31 = 92.4 ft. Add elevation and losses for 208.4 ft, about 90.2 psi at the station. To estimate pump head rise, also account for available suction head.",
        },
        {
          module: "Storage facilities",
          task: "Estimate how long usable storage will bridge a deficit.",
          example: "Demand is 1,250 gpm and the pump delivers 950 gpm. The tank has 54,000 gallons above the protected reserve. How long can the gap be covered at those rates?",
          solution: "Net withdrawal is 1,250 − 950 = 300 gpm. The margin lasts 54,000 ÷ 300 = 180 minutes, or 3 hours. Check pressure and level trends because usable head can become limiting sooner.",
        },
        {
          module: "Backflow and cross-connection control",
          task: "Identify the direction of a pressure hazard.",
          example: "An industrial loop stays at 65 psi as the public main drops to 48 psi. What hazard exists if a direct unprotected connection joins them?",
          solution: "The loop exceeds the main by 17 psi. That difference can force industrial water into the supply by backpressure even while main pressure is positive. Initiate the cross-connection response and verify protection with qualified personnel.",
        },
      ],
    },
    {
      id: "s-1",
      label: "S-1",
      scope: "Highest distribution level. Reconcile zone flows, investigate a suspected loss and protect service during an outage.",
      source: distribution,
      steps: [
        {
          module: "Distribution system components and hydraulics",
          task: "Account for storage before estimating zone losses.",
          example: "A zone receives 7.8 million gallons in a day, exports 0.7 million and adds 0.4 million to storage. Recorded customer use is 6.1 million. What remains unexplained?",
          solution: "Subtract exports, storage gain and recorded use. 7.8 − 0.7 − 0.4 − 6.1 = 0.6 million gallons. Align meter periods and check authorized unmetered use and meter accuracy before attributing it all to leakage.",
        },
        {
          module: "Mains, pipe and installation",
          task: "Rank two mains for further investigation.",
          example: "One corridor has rising minimum night flow and repeated breaks. A second has higher total demand but a stable night baseline. Where would you assign the first leak survey?",
          solution: "Prioritize the corridor with a changed baseline and break history. Account for overnight industrial use and meter error, then compare survey results with pressure data. High total demand alone gives little evidence of leakage.",
        },
        {
          module: "Storage facilities",
          task: "Plan for the loss of a large storage tank.",
          example: "A proposed tank inspection leaves adequate daily supply on paper. The hydraulic model predicts low pressure at a hospital during peak use. What decision belongs in the outage plan?",
          solution: "Defer the outage until the team verifies a contingency that maintains critical service and reserves. Assign pressure and level monitoring, a stop threshold, escalation contacts and a tested route to restore normal supply.",
        },
      ],
    },
  ],
  "mi-wastewater-treatment": [
    {
      id: "d",
      label: "Class D",
      scope: "Multiple choice. Follow wastewater through preliminary treatment, the lab and disinfection. Explain why the other choices fail.",
      source: municipalCD,
      steps: [
        {
          module: "Preliminary and primary treatment",
          task: "Use a water level difference to diagnose a screen.",
          example: "Flow is steady. The level rises upstream of a bar screen while the downstream level stays steady. Which is more likely, a blinded screen or a rising downstream water level?",
          solution: "A blinded screen creates greater head loss as solids restrict the openings. A downstream rise would also appear on the downstream gauge. Check screen status from a safe location and report the restriction.",
        },
        {
          module: "Laboratory",
          task: "Choose the correct sample dilution.",
          example: "A lab makes a 100 mL final volume from 20 mL of sample and clean dilution water. The diluted sample reads 6 mg/L within the method range. Is the original result 1.2, 24 or 30 mg/L?",
          solution: "The dilution factor is final volume divided by sample volume, or 100 ÷ 20 = 5. Multiply 6 × 5 = 30 mg/L. Using only the volume of water added would give the wrong factor.",
        },
        {
          module: "Disinfection and dechlorination",
          task: "Distinguish two low UV intensity alarms.",
          example: "A UV alarm occurs as suspended solids rise. Lamp power is steady. Which check better tests a water quality cause, UV transmittance or lamp runtime?",
          solution: "Check UV transmittance because the water may be absorbing more light. Solids can also shield organisms. Follow the alarm response and verify treatment performance. Lamp hours alone cannot describe the water passing through the unit.",
        },
      ],
    },
    {
      id: "c",
      label: "Class C",
      scope: "Multiple choice. Use solids data, biological treatment clues and permit calculations to choose a defensible answer.",
      source: municipalCD,
      steps: [
        {
          module: "Activated sludge",
          task: "Calculate the sludge volume index.",
          example: "The 30-minute settled volume is 360 mL/L and mixed liquor suspended solids are 3,000 mg/L. Is the index 120, 360 or 1,080 mL/g?",
          solution: "Convert 3,000 mg/L to 3 g/L, then divide 360 mL/L by 3 g/L to obtain 120 mL/g. Compare with this plant’s settling history before diagnosing a change.",
        },
        {
          module: "Fixed-film: trickling filters and RBCs",
          task: "Distinguish sloughing from a continuous solids leak.",
          example: "After a large flow increase, pieces of biofilm appear briefly downstream of a trickling filter. Influent solids remain steady. Which fits better, film detachment or a sustained influent solids increase?",
          solution: "A hydraulic change can dislodge attached growth. The brief pulse and stable incoming solids support sloughing. Check downstream clarification and effluent solids to see whether the pulse is being captured.",
        },
        {
          module: "Monitoring, process control and NPDES",
          task: "Compare a load with a daily permit limit.",
          example: "A practice permit caps daily suspended solids at 90 lb/day. Daily flow is 0.9 MGD and representative concentration is 13 mg/L. Using 8.34, is this day inside or above the limit?",
          solution: "Load is 0.9 × 13 × 8.34 = 97.58 lb/day, about 7.58 lb/day above the example limit. Preserve the result and follow the permit response procedure. A monthly average cannot erase a daily exceedance.",
        },
      ],
    },
    {
      id: "b",
      label: "Class B",
      scope: "Written. Practice Part 1 fill-ins, short answers and calculations, then write a Part 2 supervisory response before opening the solution.",
      source: municipalB,
      steps: [
        {
          module: "Laboratory",
          task: "Complete a laboratory record and explain the blank.",
          example: "A filter gains 18 mg of dry residue from a 150 mL sample. Complete “Total suspended solids = ___ mg/L” and show how you used the sample volume.",
          solution: "Total suspended solids = 120 mg/L. Convert 150 mL to 0.150 L, then divide 18 mg by 0.150 L. The filter gain already accounts for its initial mass.",
        },
        {
          module: "Activated sludge",
          task: "Show which solids leave the system.",
          example: "The system holds 24,000 lb of solids. Each day 1,800 lb leave in waste sludge, 200 lb in effluent and 8,000 lb return internally. Write a solids retention time calculation.",
          solution: "I count only solids crossing the system boundary. Daily loss is 1,800 + 200 = 2,000 lb/day. Solids retention time is 24,000 ÷ 2,000 = 12 days. The return line moves solids within the system.",
        },
        {
          module: "Nutrient removal",
          task: "Explain a winter ammonia increase in two sentences.",
          example: "As wastewater cools, effluent ammonia rises. The daily average dissolved oxygen is unchanged. Write a likely mechanism and a check that could distinguish it from oxygen limitation.",
          solution: "Cold water slows nitrifier growth, so the existing solids retention time may be too short. I would compare actual solids age and temperature with past winter performance and profile oxygen across the basin during peak loads because an average can mask local deficits.",
        },
        {
          module: "Solids thickening, digestion and dewatering",
          task: "Draft a shift instruction for a press outage.",
          example: "The only belt press is unavailable. Feed sludge accumulates at 900 gal/h and 5,400 gallons of safe storage remain. Repairs may take eight hours. Write a short handoff covering time, responsibility and escalation.",
          solution: "At the current rate we have 5,400 ÷ 900 = 6 hours, two hours less than the repair estimate. I will request approved alternate handling now. The shift lead will track levels and coordinate with maintenance, escalating any faster rise or backup delay before storage runs out.",
        },
      ],
    },
    {
      id: "a",
      label: "Class A",
      scope: "Written. Prepare short answers, calculations and a reasoned essay in each part. Defend a decision and assign follow-up work.",
      source: municipalA,
      steps: [
        {
          module: "Monitoring, process control and NPDES",
          task: "Write a management response to a sampler failure.",
          example: "A required 24-hour composite missed its final six hours during a storm. A supervisor proposes reporting the first 18 hours as representative. What goes in the incident record and who takes responsibility?",
          solution: "I would document the outage window, rainfall, flow and sample history, preserve the partial result and alert the permit lead immediately. The lead must check notification and replacement requirements. Maintenance will confirm sampler recovery. The partial sample cannot be labeled a full 24-hour composite.",
        },
        {
          module: "Nutrient removal",
          task: "Quantify an internal load before recommending a capital project.",
          example: "The headworks receives 6 MGD of external flow at 24 mg/L ammonia nitrogen. A 0.12 MGD sidestream adds 600 mg/L as N. Using 8.34, what share of combined ammonia load comes from the sidestream?",
          solution: "External load is 6 × 24 × 8.34 = 1,200.96 lb/day as N. Sidestream load is 0.12 × 600 × 8.34 = 600.48 lb/day. Its share is 600.48 ÷ 1,801.44 = one third. Verify actual return timing and peak loads before sizing treatment.",
        },
        {
          module: "Solids thickening, digestion and dewatering",
          task: "Compare the hauling cost of two dewatering proposals.",
          example: "Each proposal captures 12 dry tons per day. One produces 20% solids cake and the other 25%. Hauling costs $70 per wet ton. Show the daily savings and identify missing costs.",
          solution: "The first produces 12 ÷ 0.20 = 60 wet tons/day. The second produces 12 ÷ 0.25 = 48. Its daily hauling advantage is 12 × $70 = $840. Compare annual operating days, polymer, power, staffing and equipment costs before choosing.",
        },
        {
          module: "Safety",
          task: "Write an incident briefing with a clear decision point.",
          example: "A fixed gas alarm activates at a below-grade pump gallery during a storm. The standby pump reports a fault. Draft the first briefing to staff, including a condition for resuming work.",
          solution: "Keep personnel away from the gallery, account for staff and activate the emergency plan. I will coordinate trained responders and assign control room staff to track levels and approved backup options from safety. Entry requires authorized clearance and all applicable entry controls. Equipment urgency does not waive them.",
        },
      ],
    },
  ],
} satisfies CoursePaths;
