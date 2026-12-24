import type { CoursePaths } from "./types";

const colorado = {
  title: "Colorado Regulation 100 · §§ 100.5, 100.10.5 and 100.14.5",
  url: "https://www.sos.state.co.us/CCR/GenerateRulePdf.do?ruleVersionId=11407&fileName=5%20CCR%201003-2",
};
const iowa = {
  title: "Iowa Administrative Code · 567, Chapter 81, rules 81.2 and 81.3",
  url: "https://www.legis.iowa.gov/DOCS/ACO/IAC/LINC/Chapter.567.81.pdf",
};
const missouri = {
  title: "Missouri DNR · Operator certification exams and 2027 changes",
  url: "https://dnr.mo.gov/water/business-industry-other-entities/professional-certifications-training/drinking-wastewater-operator/exams",
};

export default {
  "co-wastewater-treatment": [
    {
      id: "d",
      label: "Class D",
      scope: "Check a pond system after a wet week. Use the design capacity for the classification exercise and measured flow for daily operation.",
      source: colorado,
      steps: [
        {
          module: "Colorado operator certification rules",
          task: "Select the capacity column for a single process.",
          example: "A stabilization pond designed for 0.32 MGD received 0.54 MGD yesterday. Which class appears in the pond row of the state table?",
          solution: "Use the design value of 0.32 MGD. The below-0.5 MGD column gives D for this process. Flag the high actual flow for operations review. Check the Division’s classification for the entire facility before assigning an operator.",
        },
        {
          module: "Lagoons and ponds",
          task: "Estimate the effect of sustained high flow on detention.",
          example: "The pond holds 10.8 million gallons. Compare nominal detention at 0.32 and 0.54 MGD. Does one high-flow day establish a new residence time?",
          solution: "At steady flow, volume divided by flow gives 10.8 ÷ 0.32 = 33.75 days and 10.8 ÷ 0.54 = 20 days. The second result assumes the higher flow persists. Check the hydrograph, storage changes and any short-circuiting.",
        },
        {
          module: "Wastewater characteristics",
          task: "Distinguish added water from added organic load.",
          example: "Influent BOD₅ averaged 180 mg/L at 0.32 MGD. During the wet day it was 110 mg/L at 0.54 MGD. Did the daily load drop? Use 8.34 to convert MGD times mg/L to lb/day.",
          solution: "The loads are 0.32 × 180 × 8.34 ≈ 480 lb/day and 0.54 × 110 × 8.34 ≈ 495 lb/day. More water carried a slightly larger mass. Check flow and composite records before attributing the change to a source.",
        },
      ],
    },
    {
      id: "c",
      label: "Class C",
      scope: "Follow a trickling filter from the design table through an uneven spray pattern to a solids complaint.",
      source: colorado,
      steps: [
        {
          module: "Colorado operator certification rules",
          task: "Check how a proposed expansion affects one process row.",
          example: "A trickling filter plant proposes increasing design capacity from 0.80 to 1.40 MGD. Which entries apply to the trickling filter itself in Table 100.5.2?",
          solution: "The 0.5–1.00 MGD column gives C. The 1.01–2.00 MGD column gives B. Review all planned processes and request confirmation of the facility classification before assuming the same staffing plan will apply.",
        },
        {
          module: "Activated sludge and secondary treatment",
          task: "Include recycle in the liquid loading.",
          example: "The filter has 8,000 ft² of media surface in plan view. It receives 0.64 MGD of primary effluent plus 0.32 MGD of recycle. What hydraulic loading reaches the distributor?",
          solution: "The applied flow is 0.96 MGD or 960,000 gal/day. Dividing by 8,000 gives 120 gal/day per ft². Counting primary effluent alone would give 80 and understate distributor flow.",
        },
        {
          module: "Pumps, equipment and maintenance",
          task: "Investigate a dry sector without approaching moving equipment.",
          example: "A fixed camera shows a dry arc on the filter. Recycle flow is steady and the secondary clarifier is receiving more sloughed film. What should the operator check?",
          solution: "Compare distributor rotation, spray coverage and pressure with the normal pattern. A blocked nozzle or uneven distribution can leave media dry even at normal total flow. Arrange safe isolation for inspection and track the added clarifier solids.",
        },
      ],
    },
    {
      id: "b",
      label: "Class B",
      scope: "Investigate cloudy effluent at a conventional activated sludge facility. Compare two independent signs of settling stress.",
      source: colorado,
      steps: [
        {
          module: "Laboratory and process control",
          task: "Compare sludge volume index under the same test conditions.",
          example: "One-liter tests settle to 270 mL and 450 mL after 30 minutes on successive days. MLSS is 3,000 mg/L both days. How much did SVI change?",
          solution: "Convert 3,000 mg/L to 3 g/L. The indices are 270 ÷ 3 = 90 and 450 ÷ 3 = 150 mL/g. The rise of 60 mL/g signals poorer compaction. Repeat the test and examine the floc before identifying a cause.",
        },
        {
          module: "Activated sludge and secondary treatment",
          task: "Separate poor settling from a return pump problem.",
          example: "Two clarifiers share the same mixed liquor. The east blanket rose 3 ft while the west blanket rose 0.5 ft. The east return meter reads half its usual flow. Does the SVI result explain everything?",
          solution: "Poor compaction can affect both units. The much larger east rise calls for checking the flow split, east meter, pump and return line. Verify the trend before changing the wasting rate for the whole plant.",
        },
        {
          module: "Permits, regulations and reporting",
          task: "Check whether a recovery sample cancels a high result.",
          example: "The example permit sets a daily maximum of 40 mg/L TSS. Monday’s valid daily value was 44 mg/L. Tuesday’s was 20 mg/L. How should the operator handle Monday?",
          solution: "Monday exceeded the daily limit by 4 mg/L. Retain both results, follow the permit’s reporting schedule and document the cause and corrective action. Tuesday’s improvement cannot cancel a separate daily exceedance.",
        },
      ],
    },
    {
      id: "a",
      label: "Class A",
      scope: "Plan an outage at a membrane bioreactor plant and protect nitrification with one train unavailable.",
      source: colorado,
      steps: [
        {
          module: "Colorado operator certification rules",
          task: "Find the correct treatment row before checking staffing.",
          example: "A 1.6 MGD design uses a membrane bioreactor. A draft staffing memo uses the conventional activated sludge row in Table 100.5.2. What needs checking?",
          solution: "The table lists a separate membrane bioreactor row. At 1.01–2.00 MGD it gives A, while the conventional activated sludge row gives B. Verify the Division’s facility assignment and responsible operator credentials.",
        },
        {
          module: "Plant operations",
          task: "Calculate how long equalization can absorb a capacity deficit.",
          example: "Two available trains can each pass 0.55 MGD. Inflow is 1.46 MGD. Equalization has 60,000 gallons of usable space. How long would steady conditions allow before that space is full?",
          solution: "The shortfall is 1.46 − 1.10 = 0.36 MGD or 15,000 gal/hr. The available volume lasts 4 hours. Activate the approved contingency plan early and track level, flow and train limits as conditions change.",
        },
        {
          module: "Nutrient removal",
          task: "Estimate remaining alkalinity under a peak ammonia load.",
          example: "Influent alkalinity is 175 mg/L as CaCO₃. Oxidation of 20 mg/L ammonia nitrogen consumes 7.14 mg/L per mg/L oxidized. Ignore recovery. Does the estimate meet this plant’s 50 mg/L operating target?",
          solution: "The estimated residual is 175 − (20 × 7.14) = 32.2 mg/L, or 17.8 mg/L below target. Check measured alkalinity, pH and denitrification recovery before evaluating adjustments under the operating plan.",
        },
      ],
    },
    {
      id: "s",
      label: "Class S Wastewater",
      scope: "Check the small-system limits and practice treatment decisions at a combined operation. Review collection skills separately for the custom exam.",
      source: colorado,
      steps: [
        {
          module: "Colorado operator certification rules",
          task: "Check both classifications and the population boundary.",
          example: "Two systems each serve exactly 3,300 people and have Class D wastewater treatment. One has Class 1 collection and the other has Class 2. Which meets the Class S Wastewater conditions in § 100.10.5(e)?",
          solution: "Only the first. The rule includes exactly 3,300 people and requires both Class D treatment and Class 1 collection. The other system exceeds the collection class limit even though its population is the same.",
        },
        {
          module: "Wastewater characteristics",
          task: "Estimate extra flow sent from the network to the plant.",
          example: "An inlet totalizer normally advances 48,000 gallons in six hours. During rain it advances 75,000 gallons in the same interval. What average extra rate did the plant receive?",
          solution: "The increase is 27,000 gallons over 360 minutes or 75 gpm. Check the meter and storage changes. Compare rainfall timing and the recession of flow to decide where to investigate direct inflow and groundwater infiltration.",
        },
        {
          module: "Safety",
          task: "Respond to an alarm at a wet well.",
          example: "A high-level call brings the operator to a wet well. A fixed gas detector alarms before anyone enters. A coworker suggests checking the floats from the ladder. What takes priority?",
          solution: "Stay out, move to safety, warn the crew and activate the site response plan. Report the high level and gas alarm together. Coordinate authorized remote controls from a safe location. A pumping problem cannot justify unplanned entry.",
        },
      ],
    },
  ],
  "ia-wastewater-treatment": [
    {
      id: "w",
      label: "Grade W · Onsite",
      scope: "Recognize the onsite classification and work through discharge monitoring. Iowa’s approved training and eligibility process is separate.",
      source: iowa,
      steps: [
        {
          module: "Iowa operator certification rules",
          task: "Distinguish an onsite technology from a lagoon.",
          example: "A small plant uses Chapter 69 onsite wastewater treatment technology and discharges to a water of the state. A new employee assumes every small plant is Grade IL. Which rule applies?",
          solution: "Rule 81.3(4) identifies this situation as Grade W. Grade IL covers other designs such as waste stabilization lagoons. Verify the technology, discharge route and DNR assignment before choosing training.",
        },
        {
          module: "Permits, regulations and reporting",
          task: "Locate the permitted sampling point.",
          example: "An example permit calls for a grab at the final discharge after all treatment. A sampler takes a bottle upstream of the final treatment unit. Can the operator report it as the final discharge?",
          solution: "The location does not match the permit. Record the deviation, arrange a valid sample within the allowed period if possible and follow the permit instructions for any missed monitoring. Keep the original sample identity intact.",
        },
        {
          module: "Laboratory and process control",
          task: "Check the clock on a grab sample for BOD₅.",
          example: "A properly cooled grab was collected Monday at 09:30. Analysis is scheduled to start Wednesday at 11:00. The applicable method allows 48 hours. Is it in time?",
          solution: "Wednesday at 09:30 is the 48-hour deadline. The planned start is 90 minutes late. Contact the laboratory immediately to move the analysis forward. Report any missed requirement through the approved process.",
        },
      ],
    },
    {
      id: "il",
      label: "Grade IL · Stabilization lagoons",
      scope: "Track the daily oxygen cycle, use the available pond volume and check who can cover an IL assignment.",
      source: iowa,
      steps: [
        {
          module: "Lagoons and ponds",
          task: "Select a monitoring time that reveals overnight stress.",
          example: "A facultative pond reads 9.1 mg/L dissolved oxygen at 15:00 and 0.8 mg/L just before sunrise. Which reading needs attention, and why can the two differ so much?",
          solution: "Investigate the low pre-dawn value. Photosynthesis adds oxygen in daylight while respiration continues overnight. Repeat at consistent times, depths and locations. Check loading, weather and surface cover before interpreting a trend.",
        },
        {
          module: "Plant operations",
          task: "Estimate detention using the current liquid volume.",
          example: "A pond originally held 15 million gallons. A survey shows accumulated sludge displaces 3 million gallons. At 0.20 MGD, how much nominal detention has been lost?",
          solution: "The original detention was 15 ÷ 0.20 = 75 days. The remaining 12 million gallons provide 60 days at the same flow. That is a 15-day loss before any additional effect of short-circuiting.",
        },
        {
          module: "Iowa operator certification rules",
          task: "Verify a relief operator’s certificate.",
          example: "A Grade IL waste stabilization lagoon needs coverage. One candidate holds active Iowa wastewater Grade II. Another holds only drinking water Grade II. Which satisfies the wastewater grade requirement?",
          solution: "The wastewater Grade II certificate qualifies under 81.3(3), which accepts wastewater I through IV for IL. A matching grade number in drinking water does not transfer. Confirm the actual duty assignment and current credential.",
        },
      ],
    },
    {
      id: "i",
      label: "Grade I · Aerated lagoons",
      scope: "Classify an ordinary aerated lagoon and assess the effect of an aerator outage.",
      source: iowa,
      steps: [
        {
          module: "Iowa operator certification rules",
          task: "Use design load instead of today’s sample.",
          example: "An ordinary aerated lagoon has a design BOD₅ load of 920 lb/day. Yesterday it received only 720 lb/day. Which grade appears in the standard 81.3 table?",
          solution: "Use 920 lb/day, in the 836–2,505 column. The ordinary aerated lagoon row gives Grade I. A low day does not change the design value. Advanced aerated lagoons have their own row.",
        },
        {
          module: "Pumps, equipment and maintenance",
          task: "Estimate the loss of installed aeration capacity.",
          example: "Two 15 hp aerators and one 10 hp aerator normally run. A 15 hp unit trips. What share of the running nameplate horsepower is lost, and what does that tell you about oxygen transfer?",
          solution: "The original total was 40 hp, so 15 ÷ 40 = 37.5% is lost. Actual oxygen transfer also depends on equipment and mixing. Follow the outage procedure, verify standby capacity and arrange safe isolation for service.",
        },
        {
          module: "Lagoons and ponds",
          task: "Choose where to verify an apparent recovery.",
          example: "After the standby starts, a probe beside it rises from 0.7 to 3.2 mg/L DO. A distant station stays at 0.6 mg/L. Has the whole cell recovered?",
          solution: "The local improvement does not establish recovery across the cell. Check sensor response, compare several approved stations and depths, and inspect the mixing pattern from safe locations. Escalate persistent low readings under the site plan.",
        },
      ],
    },
    {
      id: "ii",
      label: "Grade II · Advanced lagoons and fixed film",
      scope: "Evaluate an aerated lagoon with attached growth and trace the effect on effluent solids.",
      source: iowa,
      steps: [
        {
          module: "Iowa operator certification rules",
          task: "Recognize a process change that affects classification.",
          example: "An aerated lagoon adds a fixed film process to enhance treatment. Its design BOD₅ load remains 700 lb/day. Why should the operator review the advanced lagoon row?",
          solution: "Iowa lists the addition of fixed film treatment as an example of an advanced aerated lagoon. That row gives Grade II even at this load. Obtain DNR confirmation for the upgraded system.",
        },
        {
          module: "Activated sludge and secondary treatment",
          task: "Trace intermittent solids leaving a biofilm unit.",
          example: "Operators see sheets of biomass separating from media just before suspended solids rise in the settling cell. Is a sudden increase in incoming grit the only explanation?",
          solution: "Attached biomass can detach as it grows. Check the timing of sloughing against flow, organic load and the condition of the settling cell. Compare upstream and downstream samples before assigning a source.",
        },
        {
          module: "Laboratory and process control",
          task: "Calculate TSS from a filter mass gain.",
          example: "A filter weighs 1.4120 g dry before filtration and 1.4170 g after filtering 200 mL, drying and cooling. What suspended solids concentration does that represent?",
          solution: "The filter gained 0.0050 g or 5.0 mg. The sample volume was 0.200 L, giving 5.0 ÷ 0.200 = 25 mg/L. Check method quality controls before using the result for reporting.",
        },
      ],
    },
    {
      id: "iii",
      label: "Grade III · Activated sludge",
      scope: "Compare plants at the same design load and trace how a solids loss changes sludge age.",
      source: iowa,
      steps: [
        {
          module: "Iowa operator certification rules",
          task: "Choose a process row before comparing grades.",
          example: "Two single-process plants each have a design BOD₅ load of 760 lb/day. One uses fixed film treatment and the other uses activated sludge. Are they in the same grade?",
          solution: "The load falls in the 334–835 column for both plants. Rule 81.3 gives Grade II for fixed film and Grade III for activated sludge. Confirm any additional processes or DNR adjustments before relying on the table.",
        },
        {
          module: "Activated sludge and secondary treatment",
          task: "Account for effluent loss when calculating solids retention time.",
          example: "The biological system contains 16,800 lb of solids. Wasting removes 1,200 lb/day. Effluent solids loss rises from 200 to 480 lb/day. Estimate the change in solids retention time at this inventory.",
          solution: "Initially 16,800 ÷ (1,200 + 200) = 12 days. With the larger loss, 16,800 ÷ (1,200 + 480) = 10 days. Check clarification and the inventory trend before changing wasting.",
        },
        {
          module: "Nutrient removal",
          task: "Explain a delayed ammonia rise.",
          example: "Three days after a solids washout, effluent ammonia rises despite an unchanged aeration DO reading. Which evidence helps test a biomass-loss explanation?",
          solution: "Review solids retention time, effluent TSS and biomass inventory over the event. Nitrifiers grow slowly and may need time to recover. Also check temperature, alkalinity, pH, incoming load and oxygen throughout the basin.",
        },
      ],
    },
    {
      id: "iv",
      label: "Grade IV · Process oversight",
      scope: "Review the classification of a larger plant and check downstream loading before scheduling return flows.",
      source: iowa,
      steps: [
        {
          module: "Iowa operator certification rules",
          task: "Resolve different grades on one site.",
          example: "A combined plant treats a design load of 4,200 lb/day BOD₅ using fixed film and activated sludge. Which standard classification governs the combination?",
          solution: "In the 2,506–8,350 column, fixed film is III and activated sludge is IV. Under 81.2(1), use the highest numerical classification in the combination, Grade IV. Verify the assigned classification with Iowa DNR.",
        },
        {
          module: "Solids handling and digestion",
          task: "Quantify the ammonia returned during a dewatering shift.",
          example: "Dewatering returns 40,000 gallons of centrate at 650 mg/L ammonia nitrogen in eight hours. Use 8.34 lb per million gallons per mg/L. What average hourly load reaches treatment during that period?",
          solution: "The mass is 0.040 × 650 × 8.34 = 216.84 lb. Over eight hours that is about 27.1 lb/hr. Averaging across 24 hours would hide the higher rate during dewatering.",
        },
        {
          module: "Plant operations",
          task: "Check whether a longer return period will fit the available storage.",
          example: "Centrate arrives uniformly over eight hours at 5,000 gal/hr. The proposed return is 2,500 gal/hr for 16 hours starting at the same time. There are 18,000 gallons of usable storage. Will it fit?",
          solution: "The tank gains 2,500 gal/hr for eight hours or 20,000 gallons. The plan exceeds usable storage by 2,000 gallons. Revise the schedule or secure more authorized storage before starting.",
        },
      ],
    },
  ],
  "mo-wastewater-treatment": [
    {
      id: "d",
      label: "Wastewater D",
      scope: "Practice basic treatment checks and choose the correct state exam materials for your appointment date.",
      source: missouri,
      steps: [
        {
          module: "Missouri operator certification rules",
          task: "Choose the right exam description across the transition.",
          example: "One operator sits Wastewater D on December 22, 2026. A coworker sits it on January 8, 2027. Should both prepare from the same exam outline?",
          solution: "The December appointment uses the earlier state exam description. Under the Missouri DNR schedule, the January appointment uses WPI Wastewater Treatment Class 1. Confirm the date and credential on each appointment notice.",
        },
        {
          module: "Preliminary and primary treatment",
          task: "Trace a rising water level at the headworks.",
          example: "Upstream of a screen, the water level rises 9 inches. Downstream it rises only 1 inch. Incoming flow appears steady. How has the difference changed?",
          solution: "The differential increased by 8 inches. Check the screen alarm, cleaning cycle and level instruments from a safe position. A blockage is plausible. Follow the site procedure for isolation before any physical intervention.",
        },
        {
          module: "Safety",
          task: "Respond to an atmospheric hazard before a cleanup.",
          example: "The hydrogen sulfide detector alarms near the screenings bin. Another worker reports that the odor has faded. Is it safe to return?",
          solution: "Remain clear, warn others and report the alarm from a safe location under the emergency plan. Hydrogen sulfide can impair the sense of smell. Trained responders must evaluate conditions before an authorized return.",
        },
      ],
    },
    {
      id: "c",
      label: "Wastewater C",
      scope: "Follow a solids breakthrough through clarification, UV treatment and reporting. The January 2027 DNR table pairs C with WPI Class 2.",
      source: missouri,
      steps: [
        {
          module: "Activated sludge and secondary treatment",
          task: "Compare hydraulic loading before and after an outage.",
          example: "Two clarifiers each have 2,000 ft² of surface area. The plant passes 2.4 MGD forward flow. One clarifier is isolated. What happens to the surface overflow rate on the other?",
          solution: "With both available, 2,400,000 ÷ 4,000 = 600 gpd/ft². With one, 2,400,000 ÷ 2,000 = 1,200 gpd/ft². Compare this rate with plant limits and check blanket level, settling and solids loading.",
        },
        {
          module: "Disinfection",
          task: "Interpret a UV problem when lamp power is steady.",
          example: "After the outage, effluent TSS doubles and UV transmittance falls. The lamps show normal power. Why might the disinfection barrier still be weaker?",
          solution: "Particles can shield organisms, and lower transmittance reduces the light reaching them. Check the validated operating range, flow, dose indication and sleeve condition while addressing solids carryover under the site response procedure.",
        },
        {
          module: "Permits, regulations and reporting",
          task: "Separate an operating alarm from a reported monitoring result.",
          example: "An operator has a low UV dose alarm and a pending bacteria sample. A supervisor asks whether to wait for the result before checking reporting duties.",
          solution: "Check the permit and response plan immediately. An operating condition may trigger notification independently of a bacteria result. Document the alarm time, affected flow, corrective action and required notifications. Retain the sample result when received.",
        },
      ],
    },
    {
      id: "b",
      label: "Wastewater B",
      scope: "Use flow and solids data to check a sludge processing change. From January 1, 2027, Missouri lists WPI Class 3 for B.",
      source: missouri,
      steps: [
        {
          module: "Pumps, equipment and maintenance",
          task: "Verify actual feed rate against a pump setting.",
          example: "A sludge transfer tank loses 1,800 gallons in 15 minutes with no other inflow or outflow. The pump display reads 150 gpm. What flow does the drawdown indicate?",
          solution: "The measured rate is 1,800 ÷ 15 = 120 gpm, 30 gpm below the display. Confirm the tank calibration, valve positions, timing and meter accuracy before concluding that the pump needs repair.",
        },
        {
          module: "Solids handling and digestion",
          task: "Check the dry solids mass entering the digester.",
          example: "At the verified 120 gpm, the pump runs four hours a day. Feed contains 3% dry solids by weight. Assume a wet sludge density of 8.34 lb/gal. How much dry mass enters daily?",
          solution: "Daily volume is 120 × 240 = 28,800 gallons. Dry solids are 28,800 × 8.34 × 0.03 ≈ 7,206 lb/day. A record based on the higher displayed rate would overstate the feed.",
        },
        {
          module: "Laboratory and process control",
          task: "Decide whether a missed feed should be made up at once.",
          example: "The digester’s volatile acid to alkalinity ratio rose from 0.12 to 0.29 over four days. Gas production is falling. The day crew proposes adding the entire missed feed in one hour.",
          solution: "Flag the rising ratio and declining gas output before adding a concentrated load. Verify sampling, loading, temperature, mixing and alkalinity trends. Work through the recovery procedure with the responsible operator before scheduling more feed.",
        },
      ],
    },
    {
      id: "a",
      label: "Wastewater A",
      scope: "Manage a short loading event and protect the discharge permit. The January 2027 table pairs A with WPI Class 4.",
      source: missouri,
      steps: [
        {
          module: "Wastewater characteristics",
          task: "Measure the impact of a short industrial release.",
          example: "A facility normally sends 50,000 gallons at 200 mg/L BOD₅ over two hours. Today the same volume averages 1,100 mg/L. How much extra BOD₅ arrives? Use 8.34 lb per million gallons per mg/L.",
          solution: "The additional concentration is 900 mg/L. The excess mass is 0.050 × 900 × 8.34 = 375.3 lb in two hours. The average additional input during that window is about 188 lb/hr.",
        },
        {
          module: "Plant operations",
          task: "Check the capacity of a proposed equalization response.",
          example: "The plant can accept 75 lb/hr of extra BOD₅ under its response plan. A tank already holds the entire, well-mixed 375.3 lb excess. Can it be released over four hours at a constant rate?",
          solution: "Four hours would add 375.3 ÷ 4 ≈ 93.8 lb/hr. The mass limit alone requires at least 375.3 ÷ 75 ≈ 5.004 hours, slightly over five. Allow a margin and check toxicity, hydraulics, oxygen capacity and authorization before release.",
        },
        {
          module: "Permits, regulations and reporting",
          task: "Check whether a passing average resolves a separate exceedance.",
          example: "A hypothetical permit sets a 30-day BOD₅ limit of 21 mg/L and a 7-day limit of 34 mg/L. The respective validated results are 19 and 36 mg/L. What should the shift report say?",
          solution: "The longer average is 2 mg/L below its limit. The shorter average exceeds its own limit by 2 mg/L. Preserve both calculations, follow the permit’s notification requirements and document the response to the industrial load.",
        },
      ],
    },
  ],
} satisfies CoursePaths;
