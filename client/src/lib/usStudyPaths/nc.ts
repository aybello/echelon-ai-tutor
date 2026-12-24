import type { CoursePaths } from "./types";

const treatment = (page: number) => ({
  title: `NC DEQ · Well and Surface Needs to Know, page ${page}`,
  url: "https://www.deq.nc.gov/water-quality/operator-certification-files/dw-files/needs-knows-2021-well-and-surfacepdf/download?attachment#page=" + page,
});
const distribution = {
  title: "NC DEQ · A, B and C Distribution Needs to Know",
  url: "https://files.nc.gov/ncdeq/Water%20Quality/Operator_Certification_Files/DW_Files/DW_Downloads/Distribution-NTK-52119.pdf",
};
const biological34 = (page: number) => ({
  title: `NC DEQ · Biological wastewater Grades 3 and 4, PDF page ${page}`,
  url: "https://www.deq.nc.gov/needs-know-biological-grade-iii-iv-2019pdf/download?attachment#page=" + page,
});
const collection = {
  title: "NC DEQ · Collection systems Grades 1 through 4",
  url: "https://www.deq.nc.gov/needs-know-collection-systems-2004pdf/download?attachment",
};

export default {
  "nc-water-treatment": [
    {
      id: "c-surface",
      label: "C-Surface",
      scope: "Follow a storm through a conventional surface plant, from intake observations to individual filter performance.",
      source: treatment(3),
      steps: [
        {
          module: "Source water and water quality",
          task: "Identify the first change at the intake.",
          example: "After rain, river turbidity climbs from 8 to 44 NTU. Settled water still reads 1 NTU. Has the plant already handled the peak?",
          solution: "The raw reading rose by 36 NTU. Water at the settling basin outlet may have entered before the storm. Compare the readings again after accounting for travel time through the plant.",
        },
        {
          module: "Coagulation, flocculation and sedimentation",
          task: "Compare jar tests run under matching conditions.",
          example: "Doses of 15, 20 and 25 mg/L give settled turbidities of 3.1, 1.0 and 1.1 NTU. Which result merits a closer look?",
          solution: "The 20 mg/L jar has the lowest reading. The higher dose shows no improvement in this run. Repeat around 20 mg/L and check pH and floc settling before recommending a plant trial.",
        },
        {
          module: "Filtration",
          task: "Spot a filter problem hidden by blending.",
          example: "Four filters with equal flows read 0.08, 0.08, 0.08 and 0.40 NTU. What would a simple average hide?",
          solution: "The average is 0.64 ÷ 4 = 0.16 NTU. Filter 4 reads five times as high as its peers. Check its instrument, sample line and run history promptly under the plant’s response procedure.",
        },
      ],
    },
    {
      id: "b-surface",
      label: "B-Surface",
      scope: "Trace a flow increase through chemical feed, filter loading and disinfection contact time.",
      source: treatment(2),
      steps: [
        {
          module: "Chemical feed and process control",
          task: "Convert a target dose to daily chemical mass.",
          example: "A plant increases flow to 2.4 million gallons per day (MGD). At 15 mg/L of active coagulant, how much active ingredient is needed daily?",
          solution: "Use 8.34 lb/day per mg/L per MGD. The mass is 2.4 × 15 × 8.34 = 300.24 lb/day. Converting this to a liquid pump setting also requires product strength and density.",
        },
        {
          module: "Filtration",
          task: "Recalculate loading during a backwash.",
          example: "Three 200 ft² filters share 1,200 gpm equally. One goes offline and total flow stays constant. How does loading change?",
          solution: "Before backwash, 1,200 ÷ 600 = 2 gpm/ft². With two filters, 1,200 ÷ 400 = 3 gpm/ft². Compare that 50% increase with the approved rate and individual effluent trends.",
        },
        {
          module: "Disinfection and CT",
          task: "Distinguish effective contact time from nominal time.",
          example: "A contact basin holds 90,000 gal at 1,500 gpm. The approved baffling factor is 0.5. What CT does a 0.8 mg/L outlet residual provide?",
          solution: "Nominal time is 90,000 ÷ 1,500 = 60 minutes. Effective time is 60 × 0.5 = 30 minutes. CT is 0.8 × 30 = 24 mg·min/L. Compare it with the applicable target at the measured pH and temperature.",
        },
      ],
    },
    {
      id: "a-surface",
      label: "A-Surface",
      scope: "Evaluate a source change against process performance, disinfection byproducts and reporting evidence.",
      source: treatment(1),
      steps: [
        {
          module: "Source water and water quality",
          task: "Assess an intake change during reservoir stratification.",
          example: "A deeper intake has less algae but markedly lower dissolved oxygen and more dissolved manganese. What trade-off should the shift team evaluate?",
          solution: "Lower algal loading may ease filter fouling. Low-oxygen water can carry soluble manganese through clarification. Compare depth profiles, downstream manganese removal and available treatment capacity before selecting an intake.",
        },
        {
          module: "Coagulation, flocculation and sedimentation",
          task: "Compare organic removal alongside clarity.",
          example: "Two trials give similar settled turbidity. Total organic carbon starts at 6 mg/L and ends at 4.2 mg/L in one trial and 3.6 mg/L in the other. Which removes more?",
          solution: "Removal is (6 − 4.2) ÷ 6 = 30% versus (6 − 3.6) ÷ 6 = 40%. The second trial removes more potential byproduct precursors. Compare alkalinity, residuals and solids production as well.",
        },
        {
          module: "Monitoring, regulations and reporting",
          task: "Keep disinfection byproduct trends specific to each site.",
          example: "A site has four quarterly total trihalomethane results of 48, 60, 76 and 88 µg/L. Another site averages 42 µg/L. Which trend needs attention?",
          solution: "The first site’s four-quarter mean is 272 ÷ 4 = 68 µg/L and the readings are rising. Keep sites separate. Review water age, seasonal conditions and required follow-up under the monitoring plan.",
        },
      ],
    },
    {
      id: "d-well",
      label: "D-Well",
      scope: "Start with a small groundwater system. Check well performance, sampling integrity and basic disinfection math.",
      source: treatment(7),
      steps: [
        {
          module: "Source water and water quality",
          task: "Calculate well drawdown from one reference point.",
          example: "Water is 32 ft below the measuring point before pumping and 47 ft below it during steady pumping. What is the drawdown?",
          solution: "Subtract the static depth from the pumping depth. The water level fell 47 − 32 = 15 ft. Record the pumping rate and elapsed time so the next shift can compare similar conditions.",
        },
        {
          module: "Laboratory",
          task: "Recognize a compromised bacteriological sample.",
          example: "An operator rinses a sterile bottle containing a disinfectant neutralizer before collecting chlorinated water. What can go wrong?",
          solution: "Rinsing can remove the neutralizer and compromise sterility. Residual disinfectant may continue acting in the sample. Document the problem and use a fresh prepared bottle under the approved sampling procedure.",
        },
        {
          module: "Disinfection and CT",
          task: "Separate applied dose from measured residual.",
          example: "A treated water sample received 1.6 mg/L of chlorine. After the specified contact period, total residual is 0.5 mg/L. What was the demand?",
          solution: "Demand over that period is 1.6 − 0.5 = 1.1 mg/L, assuming no initial residual. Record the contact time because demand can change as reactions continue.",
        },
      ],
    },
    {
      id: "c-well",
      label: "C-Well",
      scope: "Use groundwater chemistry and flow measurements to check blending, softening and feed calculations.",
      source: treatment(6),
      steps: [
        {
          module: "Source water and water quality",
          task: "Calculate a flow-weighted blend.",
          example: "Two wells contribute 300 and 100 gpm with hardness of 200 and 80 mg/L as CaCO₃ respectively. What reaches the softener?",
          solution: "Divide the combined hardness load by total flow. (300 × 200 + 100 × 80) ÷ 400 = 170 mg/L as CaCO₃. The larger well supplies three quarters of the blend.",
        },
        {
          module: "Corrosion control, fluoridation and softening",
          task: "Check hardness removal across a softener.",
          example: "Inlet hardness is 170 mg/L as CaCO₃ and outlet hardness is 68 mg/L on the same basis. What fraction was removed?",
          solution: "The drop is 102 mg/L. Divide by the inlet value to get 102 ÷ 170 = 60% removal. Check whether a bypass joined the stream before the outlet sample was taken.",
        },
        {
          module: "Chemical feed and process control",
          task: "Convert intermittent well operation into a daily feed estimate.",
          example: "A well runs 10 hours at 400 gpm. For a target active dose of 2 mg/L, how much active chemical corresponds to that day’s flow?",
          solution: "The well delivers 400 × 60 × 10 = 240,000 gal, or 0.24 million gallons. At 8.34 lb per mg/L per million gallons, 0.24 × 2 × 8.34 ≈ 4.00 lb. Using 24 hours would overstate demand.",
        },
      ],
    },
    {
      id: "b-well",
      label: "B-Well",
      scope: "Diagnose an iron-removal problem by checking oxidation, filter performance and laboratory results.",
      source: treatment(5),
      steps: [
        {
          module: "Iron, manganese and specialized treatment",
          task: "Locate the change in iron form.",
          example: "Clear raw well water turns orange after aeration. Dissolved iron falls while total iron barely changes. What has the aerator accomplished?",
          solution: "Oxygen can convert dissolved ferrous iron into iron particles. The dissolved fraction drops while the particles still contribute to total iron. Compare total iron before and after the filter to measure actual removal.",
        },
        {
          module: "Filtration",
          task: "Compare filter runs on a volume basis.",
          example: "A filter once ran 12 hours at 250 gpm and now runs 8 hours at 375 gpm to the same terminal head loss. Has throughput per run fallen?",
          solution: "Both runs treat 180,000 gallons. The higher flow accounts for the shorter run time. Also compare incoming solids, filtered water quality and the head-loss trend before diagnosing fouling.",
        },
        {
          module: "Laboratory",
          task: "Check a diluted result against the instrument range.",
          example: "A lab dilutes a 20 mL aliquot to a final volume of 100 mL. The diluted sample reads 0.46 mg/L iron. The meter applies no correction. What was the original result?",
          solution: "The dilution factor is 100 ÷ 20 = 5. Multiply 0.46 × 5 = 2.30 mg/L. Confirm the diluted reading is within the method range and record the factor once.",
        },
      ],
    },
    {
      id: "a-well",
      label: "A-Well",
      scope: "Balance membrane production, finished-water stability and chemical use across a well field.",
      source: treatment(4),
      steps: [
        {
          module: "Iron, manganese and specialized treatment",
          task: "Balance membrane product and concentrate flows.",
          example: "A membrane skid receives 640 gpm and produces 480 gpm of permeate. Assume no recycle or other losses. What recovery and concentrate flow should the log show?",
          solution: "Recovery is 480 ÷ 640 = 75%. The remaining 640 − 480 = 160 gpm leaves as concentrate. Reconcile the three meters over the same interval before using recovery to assess performance.",
        },
        {
          module: "Corrosion control, fluoridation and softening",
          task: "Evaluate stability after a blend change.",
          example: "At the same finished pH, the new blend has 28 mg/L alkalinity as CaCO₃ compared with 70 mg/L before. What changed?",
          solution: "Alkalinity fell by 42 mg/L, or 60%. The water has less capacity to buffer acid additions. Review the approved corrosion control parameters and distribution monitoring data before judging stability from pH.",
        },
        {
          module: "Chemical feed and process control",
          task: "Reconcile inventory with metered chemical use.",
          example: "A tank starts at 850 gal, receives 300 gal and ends at 910 gal. Feed records show 210 gal delivered. What discrepancy should be investigated?",
          solution: "Inventory implies 850 + 300 − 910 = 240 gal used. The 30 gal gap warrants checking delivery timing, tank calibration, transfers and feed records. Escalate signs of a release under the site response plan.",
        },
      ],
    },
  ],
  "nc-water-distribution": [
    {
      id: "d-distribution",
      label: "D-Distribution",
      scope: "Foundational practice in pressure, storage and residual checks. DEQ lists D-Distribution, but the published distribution outline covers A, B and C.",
      source: {
        title: "NC DEQ · Drinking water exams and study materials",
        url: "https://www.deq.nc.gov/about/divisions/water-resources/operator-certification/drinking-water-operator-certification/dw-operator-certification-exams",
      },
      steps: [
        {
          module: "Distribution system components and hydraulics",
          task: "Relate elevation to static water pressure.",
          example: "Two services share the same pressure zone. With no flow, the lower gauge reads 56 psi. The second gauge is 23.1 ft higher. What should it read?",
          solution: "Use 2.31 ft of water per psi. The rise costs 23.1 ÷ 2.31 = 10 psi, which leaves 46 psi. Under flowing conditions the piping can introduce further losses.",
        },
        {
          module: "Storage facilities",
          task: "Read tank level as a balance between supply and demand.",
          example: "A tank receives 180 gpm while the neighborhood draws 240 gpm for 30 minutes. How much stored water is used?",
          solution: "Demand exceeds supply by 240 − 180 = 60 gpm. Over 30 minutes, 60 × 30 = 1,800 gallons leave storage. A falling level is consistent with both meters working.",
        },
        {
          module: "Disinfection and water quality in distribution",
          task: "Recognize where a low residual needs follow-up.",
          example: "The source reads 1.1 mg/L free chlorine, a busy service reads 0.9 and an infrequently used branch reads 0.2. Where should the operator focus?",
          solution: "The isolated low result is at the branch. Verify the test and sample location promptly, follow the utility’s response plan and compare nearby points. Low turnover is one possible cause.",
        },
      ],
    },
    {
      id: "c-distribution",
      label: "C-Distribution",
      scope: "Work through a main repair with attention to isolation, contamination risks and pipe volume. Cross-connection certification is separate.",
      source: distribution,
      steps: [
        {
          module: "Valves and hydrants",
          task: "Verify the isolation boundary on the system map.",
          example: "A main repair is planned between two closed valves. The map shows a normally open side connection to a parallel main. Is the segment isolated?",
          solution: "The side connection can still supply pressure. Identify each feed and affected service, reconcile field valve records and require the authorized crew to verify isolation before work.",
        },
        {
          module: "Backflow and cross-connection control",
          task: "Identify the hazard created by a pressure drop.",
          example: "During a main break, pressure at a service falls below atmospheric pressure. A connected hose is submerged in a wash tank. Which backflow mechanism is possible?",
          solution: "The pressure drop can draw tank contents through the hose by backsiphonage. Report the potential contamination promptly under the utility plan. A pressurized tank is unnecessary for this mechanism.",
        },
        {
          module: "Mains, pipe and installation",
          task: "Estimate the volume of the isolated main.",
          example: "The repaired segment is 400 ft long with a 6-inch inside diameter. How many gallons fill the pipe if it is empty?",
          solution: "The radius is 3 ÷ 12 = 0.25 ft. Volume is π × 0.25² × 400 ≈ 78.54 ft³. At 7.48 gal/ft³ that is about 587 gal. Follow the required flushing, disinfection and clearance procedure before return to service.",
        },
      ],
    },
    {
      id: "b-distribution",
      label: "B-Distribution",
      scope: "Investigate recurring low pressure by comparing pump readings, valve losses and storage levels during peak demand.",
      source: distribution,
      steps: [
        {
          module: "Pumping systems and pressure",
          task: "Calculate the head added by a booster.",
          example: "Gauges at the same elevation read 22 psi on suction and 62 psi on discharge. Assume equal pipe velocities. How much head is added?",
          solution: "The pressure increase is 62 − 22 = 40 psi. Multiply by 2.31 ft/psi to get 92.4 ft of head. Compare that result with the pump curve at the measured flow and speed.",
        },
        {
          module: "Valves and hydrants",
          task: "Locate a possible flow restriction.",
          example: "The drop across a section containing an isolation valve is 1 psi overnight and 15 psi at peak flow. The upstream pressure holds steady. What does that pattern suggest?",
          solution: "Loss increases with flow. Compare the drop with an earlier test at similar demand, verify the gauges and have authorized staff confirm valve position. A partially closed valve is one possible restriction.",
        },
        {
          module: "Storage facilities",
          task: "Estimate the contribution of tank drawdown.",
          example: "During the same peak, an elevated tank’s water surface falls 11.55 ft. At a fixed service elevation, what portion of the pressure change can gravity explain?",
          solution: "The reduced head accounts for 11.55 ÷ 2.31 = 5 psi in a gravity-fed zone. A much larger measured drop calls for a review of friction losses, controls and changing flow paths.",
        },
      ],
    },
    {
      id: "a-distribution",
      label: "A-Distribution",
      scope: "Compare operating strategies across a pressure zone using energy per volume, storage turnover and field evidence.",
      source: distribution,
      steps: [
        {
          module: "Pumping systems and pressure",
          task: "Compare pumping energy for the same service conditions.",
          example: "A station used 420 kWh to move 600,000 gal on Monday and 480 kWh for 800,000 gal on Tuesday. Which day used less energy per unit of water?",
          solution: "Per 1,000 gallons, Monday used 420 ÷ 600 = 0.70 kWh and Tuesday used 480 ÷ 800 = 0.60 kWh. Check discharge head, tank levels and minimum service pressures before attributing the difference to efficiency.",
        },
        {
          module: "Storage facilities",
          task: "Compare daily exchange against stored volume.",
          example: "An operating change reduces the daily volume drawn and replaced in a 1.2-million-gallon tank from 360,000 to 120,000 gal. How much exchange is lost?",
          solution: "Daily exchange drops from 360,000 ÷ 1,200,000 = 30% to 10%. The smaller exchange may increase water age. Mixing and flow paths determine how long water actually stays.",
        },
        {
          module: "Sampling, corrosion and regulations",
          task: "Design a field comparison for a change in water quality.",
          example: "Customers downstream of storage report a taste change after the new pumping schedule begins. Source samples look unchanged. Which readings would help test a storage effect?",
          solution: "Compare matched inlet, outlet and downstream residual and temperature readings over several tank cycles. Include an unaffected branch and the level record. A recurrent outlet change after long holds would support investigating storage further.",
        },
      ],
    },
  ],
  "nc-wastewater-treatment": [
    {
      id: "ww1",
      label: "Biological WW1",
      scope: "Follow flow through screening, ponds and effluent sampling. Physical/chemical treatment, land application, surface irrigation and subsurface systems are separate tracks.",
      source: {
        title: "NC DEQ · Biological wastewater Grade 1",
        url: "https://www.deq.nc.gov/water-resources/pws/ww-operator-certification/ntk-ww1-2019pdf/download?attachment",
      },
      steps: [
        {
          module: "Preliminary and primary treatment",
          task: "Interpret a rising water level at the screen.",
          example: "At steady flow the upstream level rises 7 inches while the downstream level stays steady. What does the difference suggest?",
          solution: "The screen has gained 7 inches of head loss. Accumulated debris may be restricting the flow. Check the level signals and cleaning cycle from a safe location and follow the site procedure for a blocked screen.",
        },
        {
          module: "Lagoons and ponds",
          task: "Compare nominal detention before and after rain.",
          example: "A lagoon has 3.6 million gallons of usable volume. Daily flow increases from 0.18 to 0.30 million gallons. How does the nominal detention time change?",
          solution: "Volume divided by daily flow gives 3.6 ÷ 0.18 = 20 days before rain and 3.6 ÷ 0.30 = 12 days afterward. Short-circuiting can reduce actual contact further.",
        },
        {
          module: "Laboratory",
          task: "Match sample type to the question being investigated.",
          example: "An afternoon grab shows high dissolved oxygen in a pond. Can it explain fish stress reported just before sunrise?",
          solution: "The grab describes the afternoon. Algae produce oxygen during daylight while respiration continues overnight. Compare properly measured dawn and afternoon readings at the same location and depth, keeping permit sampling on its required schedule.",
        },
      ],
    },
    {
      id: "ww2",
      label: "Biological WW2",
      scope: "Compare attached and suspended growth processes, then check a disinfection result against actual flow.",
      source: {
        title: "NC DEQ · Biological wastewater Grade 2",
        url: "https://www.deq.nc.gov/water-resources/pws/ww-operator-certification/ntk-ww2-2019pdf/download?attachment",
      },
      steps: [
        {
          module: "Fixed-film: trickling filters and RBCs",
          task: "Include recirculation in trickling filter hydraulic load.",
          example: "A 5,000 ft² filter receives 400,000 gal/day of fresh flow and 200,000 gal/day of recycle. What hydraulic load reaches the media?",
          solution: "Total application is 400,000 + 200,000 = 600,000 gal/day. Divide by 5,000 to get 120 gal/ft²/day. Using fresh flow alone would give 80 and understate wetting.",
        },
        {
          module: "Activated sludge",
          task: "Distinguish a larger sludge volume from poor settling.",
          example: "In a 1 L test, settled sludge after 30 minutes rises from 240 to 360 mL. Mixed liquor suspended solids rise from 2 to 3 g/L. What changed per gram?",
          solution: "The sludge volume index stays at 240 ÷ 2 = 360 ÷ 3 = 120 mL/g. More solids explain the larger settled volume. Compare blanket depth and supernatant clarity before concluding that settling deteriorated.",
        },
        {
          module: "Disinfection and dechlorination",
          task: "Check whether a fixed feed kept pace with flow.",
          example: "An active chlorine feed of 16.68 lb/day is unchanged as flow rises from 0.5 to 1.0 MGD. How does the applied dose change?",
          solution: "Divide lb/day by (8.34 × flow in MGD). The dose falls from 16.68 ÷ 4.17 = 4 mg/L to 16.68 ÷ 8.34 = 2 mg/L. Check measured residual, contact conditions and downstream dechlorination against operating requirements.",
        },
      ],
    },
    {
      id: "ww3",
      label: "Biological WW3",
      scope: "Use organic load, biomass inventory and dry solids measurements to explain a process change.",
      source: biological34(11),
      steps: [
        {
          module: "Laboratory",
          task: "Recover a BOD result from a dilution.",
          example: "A valid unseeded 300 mL bottle contains 15 mL of sample. Dissolved oxygen falls from 8 to 3 mg/L over five days. Assume acceptable quality controls and no seed correction. What is the BOD₅?",
          solution: "Oxygen depletion is 5 mg/L. The fraction of sample is 15 ÷ 300 = 0.05. Divide 5 by 0.05 to get 100 mg/L BOD₅ in the original sample.",
        },
        {
          module: "Activated sludge",
          task: "Calculate the food-to-microorganism ratio.",
          example: "The aeration basin receives 1.2 MGD at 100 mg/L BOD₅. It holds 5,000 lb of mixed liquor volatile suspended solids. What is the daily F/M ratio?",
          solution: "The applied load is 1.2 × 100 × 8.34 = 1,000.8 lb/day BOD₅. Divide by 5,000 lb of volatile solids for about 0.20 lb BOD₅ per lb of volatile solids per day.",
        },
        {
          module: "Solids thickening, digestion and dewatering",
          task: "Follow dry solids through a thickener.",
          example: "A thickener receives 12,000 gal/day at 1.5% solids and discharges sludge at 4.5%. Assume equal densities and complete solids capture. What thickened volume is expected?",
          solution: "Conserve dry solids. The outlet flow is 12,000 × 1.5 ÷ 4.5 = 4,000 gal/day. A field balance should also include solids lost in the overflow.",
        },
      ],
    },
    {
      id: "ww4",
      label: "Biological WW4",
      scope: "Connect a cold-weather ammonia increase to biomass retention, nutrient removal and permit monitoring.",
      source: biological34(41),
      steps: [
        {
          module: "Activated sludge",
          task: "Recalculate solids retention after a change in wasting.",
          example: "A process holds 18,000 lb of solids. Effluent carries 100 lb/day. Wasting increases from 800 to 1,100 lb/day. At unchanged inventory, what happens to solids retention time?",
          solution: "Before the change, 18,000 ÷ (800 + 100) = 20 days. Afterward, 18,000 ÷ (1,100 + 100) = 15 days. Internal return flows stay inside the balance. Lower retention may make cold-weather nitrification harder to sustain.",
        },
        {
          module: "Nutrient removal",
          task: "Locate a nitrogen conversion problem.",
          example: "Effluent ammonia rises while nitrate production through the aerobic zone falls. Influent nitrogen is steady and the water has cooled. Which process should be investigated first?",
          solution: "The pattern points to reduced nitrification. Verify samples, temperature, aerobic oxygen, alkalinity, pH and retained biomass. A denitrification problem would more typically leave excess nitrate after the anoxic stage.",
        },
        {
          module: "Monitoring, process control and NPDES",
          task: "Compare concentration with discharged mass.",
          example: "Representative daily effluent ammonia is 2 mg/L as N at 1.5 MGD and then 3 mg/L as N at 1.0 MGD. How do the daily loads compare?",
          solution: "Both equal 3 × 8.34 = 25.02 lb/day as N because the flow and concentration products match. Check each applicable permit limit and averaging period separately. Equal loads can accompany different concentrations.",
        },
      ],
    },
  ],
  "nc-wastewater-collection": [
    {
      id: "cs1",
      label: "Collection CS1",
      scope: "Prepare for a crew assignment by identifying access points, checking entry hazards and planning debris removal.",
      source: collection,
      steps: [
        {
          module: "Manholes and appurtenances",
          task: "Locate the correct reach before dispatch.",
          example: "A resident reports a backup near a street corner. The map shows a bend at manhole 17 and a smaller lateral joining between 17 and 18. Why record both manhole IDs?",
          solution: "The two IDs identify the exact main segment, including its direction and connecting services. Confirm the flow arrows and affected addresses before attributing the backup to the main or the lateral.",
        },
        {
          module: "Safety and confined space",
          task: "Distinguish observation from authorized entry.",
          example: "A permit-required manhole looks clear and a reading at the opening appears normal. The crew has no entry authorization. Can someone lean through the opening for a better look?",
          solution: "No. Crossing the opening with any part of the body counts as entry. Keep the crew outside, secure the area under the site plan and use the designated permit-space team if entry is necessary. Conditions can differ below the opening.",
        },
        {
          module: "Cleaning and maintenance",
          task: "Account for material dislodged by cleaning.",
          example: "A cleaning crew restores flow through a reach containing sand. The downstream reach has little slope. Why does the work order include debris recovery?",
          solution: "Restoring flow may simply move the deposit downstream. Recovery removes the material from the system. Document what was recovered and check the receiving reach for remaining deposits under the crew’s procedure.",
        },
      ],
    },
    {
      id: "cs2",
      label: "Collection CS2",
      scope: "Use wet-weather patterns, odor reports and repeat work orders to plan preventive maintenance.",
      source: collection,
      steps: [
        {
          module: "Infiltration and inflow",
          task: "Separate a fast storm response from lingering groundwater.",
          example: "A basin normally carries 120 gpm. It reaches 450 gpm minutes after rain begins and still carries 200 gpm two dry days later. What do the patterns suggest?",
          solution: "The immediate rise of 330 gpm suggests direct inflow. The lingering 80 gpm above baseline may reflect infiltration. Compare matching times of day, rainfall and groundwater records before assigning sources.",
        },
        {
          module: "Odor, corrosion and hydrogen sulfide control",
          task: "Identify a plausible cause of recurring odor.",
          example: "A force main serves a seasonal neighborhood. Odor complaints near its outlet increase when flow falls in summer. How could lower use make the problem worse?",
          solution: "Longer residence in warm wastewater can deplete oxygen and favor sulfide formation. Turbulence at discharge can release gas. Treat the location as a potential exposure hazard and rely on the site monitoring plan, never odor, to assess safety.",
        },
        {
          module: "Administration, records and regulations",
          task: "Turn recurring work orders into a maintenance review.",
          example: "A reach was cleared for grease on days 4, 32 and 60. It is on a 60-day preventive schedule. What should a supervisor learn from the dates?",
          solution: "The two observed intervals were 28 days each. Review the reach before the expected recurrence, check the source and compare future blockage rates. Three records justify investigation but do not establish a permanent cleaning interval.",
        },
      ],
    },
    {
      id: "cs3",
      label: "Collection CS3",
      scope: "Check gravity grade, wet-well pump output and the head needed to move flow through a force main.",
      source: collection,
      steps: [
        {
          module: "Gravity sewers, slope and flow",
          task: "Calculate slope from surveyed invert elevations.",
          example: "An upstream invert is at 346.8 ft and the downstream invert is at 345.0 ft over 450 horizontal feet. What slope belongs in the asset record?",
          solution: "The fall is 346.8 − 345.0 = 1.8 ft. Percent slope is 1.8 ÷ 450 × 100 = 0.40%. Use pipe inverts on a common datum. Ground elevations can give a different slope.",
        },
        {
          module: "Lift stations and pumps",
          task: "Account for continuing inflow during a drawdown test.",
          example: "One pump reduces the volume in a wet well by 1,200 gal in four minutes while 80 gpm continues to enter. No other pumps run. What is the estimated discharge?",
          solution: "Net drawdown is 1,200 ÷ 4 = 300 gpm. Add the incoming 80 gpm to get 380 gpm discharged. Check that inflow was steady and that wet-well geometry supports the volume estimate.",
        },
        {
          module: "Force mains",
          task: "Build total head from static lift and flow losses.",
          example: "A force main discharges between open surfaces 34 ft apart vertically. At the measured flow, pipe friction is 11 ft and fittings add 3 ft. Neglect changes in surface velocity. What head is required?",
          solution: "Add 34 + 11 + 3 = 48 ft of head. If the water levels stay fixed, static lift remains 34 ft. Pipe and fitting losses change with flow, so use values at the actual operating point.",
        },
      ],
    },
    {
      id: "cs4",
      label: "Collection CS4",
      scope: "Evaluate inspection limits, station telemetry and documented evidence before recommending capital work.",
      source: collection,
      steps: [
        {
          module: "Inspection, CCTV and condition assessment",
          task: "Quantify the gap in a camera survey.",
          example: "A 600 ft segment is surveyed 360 ft from one end and 150 ft from the other before the camera stops. The recorded portions look sound. How much is unverified?",
          solution: "The two surveys cover 510 ft, leaving 90 ft, or 15%, unobserved. Locate both stopping points on the map and plan follow-up. Visible pipe condition cannot establish the condition of the missing reach or the surrounding soil.",
        },
        {
          module: "Lift stations and pumps",
          task: "Check an apparent capacity loss in station telemetry.",
          example: "Two pumps each delivered 500 gpm in separate tests. Together they deliver 780 gpm through a common force main. Does the shortfall from 1,000 gpm prove pump damage?",
          solution: "No. Combined operation raises friction losses and shifts the operating point. Compare the combined pump curve with the system curve, verify levels and meter accuracy and compare the result with earlier parallel tests.",
        },
        {
          module: "Administration, records and regulations",
          task: "Normalize incident records before ranking rehabilitation needs.",
          example: "District East reports 12 blockages over 60 miles in a year. West reports 8 over 20 miles. Which has the higher frequency per mile?",
          solution: "East has 12 ÷ 60 = 0.20 blockages per mile per year. West has 8 ÷ 20 = 0.40, twice the frequency. Review repeat locations, consequences, inspection gaps and repair histories before setting priorities.",
        },
      ],
    },
  ],
} satisfies CoursePaths;
