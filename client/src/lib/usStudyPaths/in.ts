import type { CoursePaths } from "./types";

const surface = {
  title: "IDEM · WT4 and WT5 surface water study guide",
  url: "https://www.in.gov/idem/cleanwater/files/dw_ops_wt4-5_study_guide.pdf",
};
const distribution = {
  title: "IDEM · Transmission and Distribution Manual",
  url: "https://www.in.gov/idem/cleanwater/files/dw_ops_idwot_dist_manual.pdf",
};
const advancedMunicipal = {
  title: "IDEM · Municipal Class 3 and Class 4 study guide",
  url: "https://www.in.gov/dA/873682cd2f/wastewater_cert_study_guide_3.pdf?language_id=1",
};

export default {
  "in-water-treatment": [
    {
      id: "wt1",
      label: "WT1",
      scope: "Trace a small community well supply through inline filtration and ion exchange without chemical treatment.",
      source: {
        title: "IDEM · WT1 groundwater study guide",
        url: "https://www.in.gov/idem/cleanwater/files/dw_ops_wt1_study_guide.pdf",
      },
      steps: [
        {
          module: "Source water and water quality",
          task: "Separate a well change from a treatment problem.",
          example: "Customers report more scale after a well change. Raw hardness rose from 170 to 240 mg/L as CaCO₃. Why might the softener run out earlier at the same daily flow?",
          solution: "The incoming hardness load rose by (240 − 170) ÷ 170 × 100 ≈ 41%. The same resin capacity now treats less water between regenerations. Compare the meter totals and outlet tests for each run.",
        },
        {
          module: "Filtration",
          task: "Compare the pressure drop across an inline filter.",
          example: "At 12 gpm, the gauges used to read 54 and 51 psi. At that same flow they now read 52 and 42 psi. How much more pressure is lost across the filter?",
          solution: "The drop grew from 3 to 10 psi, an increase of 7 psi. Confirm both gauges and compare the current drop with the filter’s service instructions before arranging maintenance.",
        },
        {
          module: "Corrosion control, fluoridation and softening",
          task: "Check where hardness first returns.",
          example: "The softener outlet still tests at 6 mg/L as CaCO₃. The blended supply reads 84 mg/L and raw water reads 240 mg/L. What untreated fraction would explain the blend?",
          solution: "For these two streams the raw fraction is (84 − 6) ÷ (240 − 6) = 1/3. Check the actual blend flows and sample locations before attributing the reading to resin exhaustion.",
        },
      ],
    },
    {
      id: "wt2",
      label: "WT2",
      scope: "Reconcile chemical feed records, finished fluoride and disinfectant residual at a groundwater system.",
      source: {
        title: "IDEM · WT2 groundwater study guide",
        url: "https://www.in.gov/idem/cleanwater/files/dw_ops_wt2_study_guide.pdf",
      },
      steps: [
        {
          module: "Corrosion control, fluoridation and softening",
          task: "Account for the fluoride already present.",
          example: "The well contains 0.22 mg/L fluoride. The plant’s approved target is 0.70 mg/L. What increase should the feed calculation use if there are no other sources or losses?",
          solution: "Subtract background fluoride first. The required increase is 0.70 − 0.22 = 0.48 mg/L as fluoride. Recheck the background when the active well changes.",
        },
        {
          module: "Chemical feed and process control",
          task: "Reconcile the daily mass with the well meter.",
          example: "The meter records 0.35 million gallons in a day. For a fluoride increase of 0.48 mg/L, what mass of fluoride ion should the feed records account for?",
          solution: "Multiply 0.35 × 0.48 × 8.34 ≈ 1.40 lb of fluoride ion for the day. Convert the logged product use to that same active basis using its verified composition before comparing.",
        },
        {
          module: "Disinfection and CT",
          task: "Explain a falling free chlorine residual.",
          example: "A matched test starts with no chlorine. Adding 1.8 mg/L leaves 0.7 mg/L free chlorine at 30 minutes. Yesterday the same test left 1.0 mg/L. How did the loss of free chlorine change?",
          solution: "Today’s loss is 1.8 − 0.7 = 1.1 mg/L, up 0.3 mg/L from yesterday. Verify the test conditions, check for a source change and follow the plant’s residual response procedure.",
        },
      ],
    },
    {
      id: "wt3",
      label: "WT3",
      scope: "Follow chemically treated groundwater through iron removal, pressure filtration and backwash accounting.",
      source: {
        title: "IDEM · WT3 groundwater study guide",
        url: "https://www.in.gov/idem/cleanwater/files/dw_ops_wt3_study_guide.pdf",
      },
      steps: [
        {
          module: "Iron, manganese and specialized treatment",
          task: "Distinguish dissolved iron from escaped particles.",
          example: "After a pressure filter, total iron rises to 0.62 mg/L while dissolved iron remains at 0.05 mg/L. Which part of the process deserves attention?",
          solution: "About 0.57 mg/L is particulate by difference. Verify the paired samples, then review filter loading, breakthrough and the last wash. More oxidant alone would not capture particles.",
        },
        {
          module: "Filtration",
          task: "Check the loading on each remaining unit.",
          example: "Three equal 80 ft² filters normally share 720 gpm. During a wash the other two carry the entire flow. How does their filtration rate change?",
          solution: "Normal loading is 720 ÷ 240 = 3 gpm/ft². With only 160 ft² online the rate reaches 4.5 gpm/ft², a 50% increase. Compare this with the approved operating range and the timing of iron peaks.",
        },
        {
          module: "Monitoring, regulations and reporting",
          task: "Reconcile gross production and water delivered.",
          example: "A meter upstream of the backwash takeoff shows 580,000 gallons. Two washes each use 9,000 gallons. With no storage change or other use, what should the delivery meter show?",
          solution: "Deduct 18,000 gallons once to get 562,000 gallons delivered. Keep both readings with their meter locations and use the quantity specified for each reporting field.",
        },
      ],
    },
    {
      id: "wt4",
      label: "WT4",
      scope: "Review a smaller surface water plant’s settling, filter recovery and contact time. WT4 also covers groundwater under direct surface water influence.",
      source: surface,
      steps: [
        {
          module: "Coagulation, flocculation and sedimentation",
          task: "Estimate the effect of taking one settling basin offline.",
          example: "Two 900 ft² settling basins share 720,000 gallons per day. One is scheduled for service. What flow would keep surface overflow at the original rate?",
          solution: "The original rate is 720,000 ÷ 1,800 = 400 gal/day per ft². The remaining 900 ft² would handle 360,000 gal/day at that rate. Check demand, storage and the outage plan with the operator in charge.",
        },
        {
          module: "Filtration",
          task: "Evaluate filter recovery before return to service.",
          example: "A filter must meet a site procedure of three consecutive readings below 0.15 NTU while filtering to waste. Its last four readings are 0.19, 0.13, 0.16 and 0.11. Has it passed?",
          solution: "Only the last reading counts toward the current streak because 0.16 broke the sequence. Keep following the site’s recovery procedure and check the wash record if recovery is slow.",
        },
        {
          module: "Disinfection and CT",
          task: "Use effective contact time at peak flow.",
          example: "A tracer study gives a peak-flow T10 of 24 minutes. Nominal detention is 40 minutes and the free chlorine residual at the segment outlet is 0.85 mg/L. What CT can you evaluate?",
          solution: "Use the validated T10. The segment CT is 0.85 × 24 = 20.4 mg·min/L. Using 40 minutes would overstate contact. Compare with the required value for the actual conditions and treatment objective.",
        },
      ],
    },
    {
      id: "wt5",
      label: "WT5",
      scope: "Coordinate parallel treatment trains, laboratory checks and reporting at a large surface water or surface-influenced groundwater plant.",
      source: surface,
      steps: [
        {
          module: "Chemical feed and process control",
          task: "Identify a feed split that no longer tracks flow.",
          example: "Parallel trains receive 6 and 4 MGD. Each gets 500 lb/day of the same dry coagulant. Which train receives the higher dose per gallon?",
          solution: "The smaller train receives 500 ÷ (4 × 8.34) ≈ 15 mg/L. The larger train receives about 10 mg/L. Check each flow signal, feed calibration and treatment results before reviewing the split.",
        },
        {
          module: "Laboratory",
          task: "Interpret a controlled comparison of the two trains.",
          example: "Replicate jars using the same raw water and dose settle well at one train’s pH but poorly at the other’s. What evidence would support pH as a factor at full scale?",
          solution: "Verify the pH meters against standards. Compare actual post-mix pH, raw alkalinity and settled turbidity in each train at matched travel times. Confirm mixing and dosing differences before assigning a cause.",
        },
        {
          module: "Monitoring, regulations and reporting",
          task: "Handle an interruption in continuous monitoring.",
          example: "A historian shows the same filtered-water turbidity for 45 minutes. The local instrument log records a lost sample-flow alarm for that interval. How should the shift document it?",
          solution: "Preserve the alarm and original readings, flag the suspect interval and notify the responsible operator promptly. Follow the required backup monitoring and reporting procedures. Never fill the gap with the last good value.",
        },
      ],
    },
  ],
  "in-water-distribution": [
    {
      id: "dss",
      label: "DSS",
      scope: "Walk a small gravity-fed system from the storage tank to a customer connection and a low-use branch.",
      source: distribution,
      steps: [
        {
          module: "Distribution system components and hydraulics",
          task: "Estimate static pressure from the water surface.",
          example: "The tank water surface is at elevation 826 ft. A gauge on a directly connected main is at 714 ft. What should the gauge read at zero flow?",
          solution: "The head is 826 − 714 = 112 ft. At about 0.433 psi per foot, expect 48.5 psi. Confirm the elevations and whether a closed valve or regulator separates the gauge from the tank.",
        },
        {
          module: "Backflow and cross-connection control",
          task: "Recognize a hazard during a loss of pressure.",
          example: "A customer leaves a hose submerged in a stock trough while the main loses pressure. Which way could water move, and who needs to know?",
          solution: "If supply pressure drops enough, backsiphonage can draw trough water into the potable line. Immediately report the potential contamination, its location and timing under the system’s response plan. Restoration of pressure alone does not establish safety.",
        },
        {
          module: "Disinfection and water quality in distribution",
          task: "Locate a recurring residual decline.",
          example: "On routine rounds, free chlorine measures 0.76 mg/L at the tank outlet, 0.72 at a branch entrance and 0.18 at the dead end. Where is the largest change?",
          solution: "The branch accounts for a drop of 0.72 − 0.18 = 0.54 mg/L. Verify the readings, follow the system’s residual response plan and compare branch use, water age and earlier results.",
        },
      ],
    },
    {
      id: "dsm",
      label: "DSM",
      scope: "Check how a booster feeding storage, customer demand and tank level interact on a medium distribution system.",
      source: distribution,
      steps: [
        {
          module: "Pumping and pressure",
          task: "Predict the net rate of tank refill.",
          example: "A booster supplies 450 gpm to a tank while the system draws 290 gpm. Both rates hold steady. How long should a 24,000-gallon refill take?",
          solution: "The net gain is 450 − 290 = 160 gpm. Divide 24,000 by 160 to get 150 minutes. Compare the prediction with actual pump run time and the tank’s volume chart.",
        },
        {
          module: "Storage facilities",
          task: "Test the level signal against a volume balance.",
          example: "The tank chart shows 8,000 gallons per foot over the operating range. At a verified net fill of 160 gpm for 50 minutes, the level signal rises only 0.3 ft. What is missing?",
          solution: "The balance predicts 8,000 gallons, or 1 ft. The signal accounts for only 2,400 gallons. Check the 5,600-gallon difference against independent level data, aligned timestamps and other flow paths.",
        },
        {
          module: "Valves and hydrants",
          task: "Investigate a reversal at pump shutdown.",
          example: "A bidirectional meter on the pump discharge shows reverse flow for several minutes after each stop. Tank level falls faster at the same time. What device should the maintenance team check?",
          solution: "A discharge check valve that fails to seat could let stored water flow backward. Confirm meter direction and the piping layout, then request an authorized inspection under the station isolation procedure.",
        },
      ],
    },
    {
      id: "dsl",
      label: "DSL",
      scope: "Investigate a large network with pumping beyond storage, separate pressure zones and a high-demand corridor.",
      source: distribution,
      steps: [
        {
          module: "Pumping and pressure",
          task: "Separate a suction problem from a change in pump boost.",
          example: "At comparable flow a booster’s suction and discharge pressures fall from 39 and 79 psi to 29 and 69 psi. Has the pressure added by the booster changed?",
          solution: "Both pressure differences are 40 psi. The discharge loss tracks the lower inlet pressure. Follow the low-pressure response procedure and review upstream storage and supply conditions before requesting a setpoint change.",
        },
        {
          module: "Mains, pipe and installation",
          task: "Localize increased loss along a main.",
          example: "At the same flow and equal gauge elevations, pressures at three successive points were 68, 65 and 61 psi. They are now 68, 64 and 49 psi. Which section changed most?",
          solution: "The second section’s drop rose from 4 to 15 psi. Verify the gauges and check recent repairs, valve status and possible obstructions along that section with the field crew.",
        },
        {
          module: "Sampling, corrosion and regulations",
          task: "Plan a water quality check across a zone boundary.",
          example: "Discolored water complaints begin after a temporary interconnection supplied a second zone. All callers live downstream of the tie. Which samples would help locate the change?",
          solution: "Follow the complaint response plan. Compare the supplying zone, an affected downstream site and an unaffected site in the receiving zone. Record times, flow direction, turbidity and disinfectant residual for each so the team can trace the affected water.",
        },
      ],
    },
  ],
  "in-wastewater-treatment": [
    {
      id: "i-sp",
      label: "I-SP",
      scope: "Assess a municipal stabilization pond through a wet spell, a daily oxygen swing and a proposed discharge.",
      source: {
        title: "IDEM · Municipal Class 1-SP study guide",
        url: "https://www.in.gov/dA/3b4ed79861/wastewater_cert_study_guide_isp.pdf?language_id=1",
      },
      steps: [
        {
          module: "Lagoons and ponds",
          task: "Calculate how wet weather shortens pond detention.",
          example: "A continuous-flow pond has 3 million gallons of usable volume. Average inflow rises from 0.10 to 0.15 MGD. How much nominal detention is lost if the volume stays constant?",
          solution: "Volume divided by flow falls from 30 to 20 days, a loss of 10 days. Short-circuiting can reduce actual contact further. Review inlet and outlet flow patterns and signs of uneven circulation.",
        },
        {
          module: "Laboratory",
          task: "Interpret a pair of pond oxygen readings.",
          example: "The same location and depth show dissolved oxygen of 1.2 mg/L before sunrise and 8.7 mg/L late in the afternoon. Why might afternoon-only sampling miss a problem?",
          solution: "Oxygen rose 7.5 mg/L during daylight as algae produced oxygen. Respiration continues overnight when photosynthesis stops. Verify the meter and compare repeated predawn readings with the pond operating plan.",
        },
        {
          module: "Monitoring, process control and NPDES",
          task: "Check discharge conditions before a controlled release.",
          example: "A separate controlled-discharge pond is inside its permitted release window. Its permit also requires a qualifying pre-release sample, but the laboratory result is pending. Can the calendar alone authorize release?",
          solution: "No. Hold the planned release and alert the responsible operator. Verify the result and all other permit conditions, including any required notice, before authorizing discharge. Document the decision.",
        },
      ],
    },
    {
      id: "i",
      label: "I",
      scope: "Follow a municipal shift from preliminary treatment to the aeration basin and final disinfection.",
      source: {
        title: "IDEM · Class 1 and Class A study guide, municipal topics",
        url: "https://www.in.gov/dA/58c60360d2/wastewater_cert_study_guide_1.pdf?language_id=1",
      },
      steps: [
        {
          module: "Preliminary and primary treatment",
          task: "Read the water levels across a bar screen.",
          example: "At steady flow the upstream level rises from 3.2 to 3.9 ft. The downstream level stays at 3.0 ft on the same datum. What does the change suggest?",
          solution: "Head loss rose from 0.2 to 0.9 ft. A blocked screen or failed rake is possible. Check the alarms and cleaning cycle from a safe location and follow the site response procedure.",
        },
        {
          module: "Activated sludge",
          task: "Interpret a low oxygen alarm in one basin.",
          example: "Two basins split the flow evenly. Basin A reads 2.1 mg/L dissolved oxygen and B reads 0.4 mg/L. A verified portable meter confirms both readings. Where should the investigation start?",
          solution: "The independent readings support a real difference. Follow the low-oxygen procedure and compare air delivery, mixing and organic loading between basins. Equal flow alone does not establish equal oxygen demand.",
        },
        {
          module: "Disinfection and dechlorination",
          task: "Compare chlorine residuals at the correct locations.",
          example: "At a chlorinating plant a trainee logs final outfall residual as the contact basin outlet residual. A dechlorination step separates these points. Why does the distinction matter?",
          solution: "Dechlorination removes residual after disinfection. The outfall value cannot establish the prior contact condition. Identify both sample points, flag the mistaken entry and follow the approved correction and monitoring procedure.",
        },
      ],
    },
    {
      id: "ii",
      label: "II",
      scope: "Use laboratory and process measurements to follow solids through a municipal activated sludge plant.",
      source: {
        title: "IDEM · Municipal Class 2 study guide",
        url: "https://www.in.gov/dA/8baa3d7f2e/wastewater_cert_study_guide_2.pdf?language_id=1",
      },
      steps: [
        {
          module: "Laboratory",
          task: "Calculate mixed liquor suspended solids from a filter weighing.",
          example: "A 20 mL mixed liquor sample leaves a dried filter weighing 1.476 g. The prepared filter weighed 1.412 g before filtration. What concentration should the operator record?",
          solution: "The retained dry mass is 0.064 g, or 64 mg. Divide 64 mg by 0.020 L to obtain 3,200 mg/L. Confirm the sample volume and laboratory quality checks before using the result.",
        },
        {
          module: "Activated sludge",
          task: "Distinguish returned solids from solids leaving the process.",
          example: "The waste line takes 0.025 MGD at 8,000 mg/L from the return sludge stream. How much dry mass leaves the biological process by this route each day?",
          solution: "Waste solids equal 0.025 × 8,000 × 8.34 = 1,668 lb/day. Count only the waste branch here. The rest of the return sludge carries solids back to aeration.",
        },
        {
          module: "Solids thickening, digestion and dewatering",
          task: "Estimate the liquid volume after thickening.",
          example: "A thickener takes 25,000 gal/day at 0.8% solids by weight and produces 4% underflow. Assuming equal densities and full capture, what daily underflow volume is expected?",
          solution: "Conserving dry mass gives 25,000 × 0.8 ÷ 4 = 5,000 gal/day. Compare the actual volume with underflow concentration and solids lost in the overflow before judging performance.",
        },
      ],
    },
    {
      id: "iii",
      label: "III",
      scope: "Diagnose a municipal nitrogen-removal upset using solids age, nitrogen profiles and final effluent tests.",
      source: advancedMunicipal,
      steps: [
        {
          module: "Activated sludge",
          task: "Recalculate solids retention time after an effluent solids increase.",
          example: "The biological system holds 36,000 lb of solids on a consistent basis. Wasting removes 2,000 lb/day and the final effluent carries another 400 lb/day. What solids age should the operator use?",
          solution: "Include both losses. Solids age is 36,000 ÷ (2,000 + 400) = 15 days. Omitting the effluent would give 18 days and overstate the time available to retain slow-growing organisms.",
        },
        {
          module: "Nutrient removal",
          task: "Distinguish incomplete nitrification from weak denitrification.",
          example: "Final ammonia stays low but nitrate rises. Across the anoxic zone nitrate now falls from 12 to only 11 mg/L as N. The inlet used to be 12 and the outlet 5. What should the team check?",
          solution: "The nitrate drop shrank from 7 to 1 mg/L as N. Check for oxygen carried into the anoxic zone, carbon availability and changes in recycle flows. Compare nitrogen loads before concluding that removal has fallen by the same proportion.",
        },
        {
          module: "Laboratory",
          task: "Reconcile nitrogen results before reporting.",
          example: "One sample has total Kjeldahl nitrogen of 3.2 mg/L, ammonia of 1.1 mg/L and combined nitrate plus nitrite of 7.8 mg/L, all as N. A worksheet totals 12.1 mg/L. What went wrong?",
          solution: "Total Kjeldahl nitrogen already includes ammonia. Adding it again double counts 1.1 mg/L. The calculated total is 3.2 + 7.8 = 11.0 mg/L as N. Verify the permit’s required method and calculation.",
        },
      ],
    },
    {
      id: "iv",
      label: "IV",
      scope: "Coordinate a municipal plant response when a possible industrial discharge changes loading, treatment performance and permit risk.",
      source: advancedMunicipal,
      steps: [
        {
          module: "Preliminary and primary treatment",
          task: "Quantify an unusual load reaching the headworks.",
          example: "A two-hour event delivers 0.20 million gallons with a flow-weighted BOD of 480 mg/L. A normal two-hour period brings 0.15 million gallons at 200 mg/L. How much extra BOD arrived?",
          solution: "Compare loads over the same two hours. The excess is (0.20 × 480 − 0.15 × 200) × 8.34 ≈ 550 lb of BOD. Use the event volume directly, without scaling it to a day.",
        },
        {
          module: "Activated sludge",
          task: "Test whether one train received most of an upset.",
          example: "After the event, train A shows a sharp decline in oxygen uptake while train B is stable. Both have similar solids concentrations. How can the team investigate possible inhibition?",
          solution: "Escalate the suspected upset under the plant response plan. Check the actual influent split, travel times, instrument checks and authorized laboratory results for each train. Low uptake alone cannot identify a toxic substance or its source.",
        },
        {
          module: "Monitoring, process control and NPDES",
          task: "Coordinate pretreatment and permit follow-up.",
          example: "An industrial user reports a spill upstream. A final effluent result is still pending. What should the shift lead do now to preserve evidence and meet time-sensitive obligations?",
          solution: "Activate the incident plan immediately, alert the responsible operator and pretreatment contact, and follow all required notification timelines. Preserve the call time, flow and alarm records and sample custody details. Do not wait for the final result to begin the response.",
        },
      ],
    },
  ],
} satisfies CoursePaths;
