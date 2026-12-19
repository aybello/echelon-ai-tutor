import type { LocalWastewaterStudy } from "./usLocalWastewater";

const sources = [
  {
    title: "Oregon DEQ · Exam and application steps",
    url: "https://www.oregon.gov/deq/wq/wqpermits/pages/wastewater-operator-certification.aspx",
  },
  {
    title: "DEQ qualification tables · Collection and treatment (PDF)",
    url: "https://www.oregon.gov/deq/wq/Documents/Opcert-PathwayQualsForCollectionTreatment.pdf",
  },
  {
    title: "Oregon rules · OAR 340-049-0030",
    url: "https://secure.sos.state.or.us/oard/displayDivisionRules.action?selectedDivision=1466",
  },
  {
    title: "DEQ · 2025 exam format and scaled scoring (PDF)",
    url: "https://www.oregon.gov/deq/FilterDocs/fsORwwopcertEXup.pdf",
  },
] as const;

// The same grade number identifies two different exams. DEQ's qualification
// tables use Table 1 for collection and Table 2 for treatment.
export const oregonWastewater: Readonly<Record<string, LocalWastewaterStudy>> = {
  "wpi-class1-wastewater": {
    scope: "Oregon Treatment Grade I covers work at a wastewater plant. Check your exam notice. A permit that designates a Small Wastewater System can lead to a separate exam.",
    advice: "Start with Oregon DEQ Table 2. The standard high school route calls for 12 months of qualifying treatment experience. Ask DEQ about the six-month degree option or operator-in-training requirements before applying early.",
    sources,
    notes: [
      { title: "Read both sides of the screen", body: "Leaves and rags can obstruct a bar screen after the first fall storm. Compare upstream and downstream water elevations at the same flow. A widening difference points to a restriction across the screen." },
      { title: "Read the exam score", body: "Oregon DEQ describes 100 scored questions and 10 unscored pretest questions. A scaled score of 70 passes. The raw number of correct answers needed can vary between exam forms." },
    ],
    questions: [
      {
        topic: "Headworks inspection",
        prompt: "Plant flow is steady. Water upstream of a bar screen rises 7 inches, while the downstream level rises 1 inch. What happened to the head loss across the screen?",
        choices: ["It fell 6 inches.", "It rose 6 inches.", "It rose 7 inches.", "It rose 8 inches."],
        correct: 1,
        explanation: "The difference grew by 7 − 1 = 6 inches. At the same flow, this increase warrants a check of the screen and its cleaning cycle.",
      },
      {
        topic: "Exam results",
        prompt: "An Oregon candidate receives an official scaled score of 70 on the 2025 WPI exam. What does that establish?",
        choices: ["Exactly 70 questions were correct.", "Seven pretest items earned credit.", "The full certificate is active.", "The candidate met the passing score."],
        correct: 3,
        explanation: "DEQ uses 70 as the scaled passing score. It does not tell you the raw number correct. DEQ also checks education and experience before issuing the standard certificate.",
      },
      {
        topic: "Sample identity",
        prompt: "A bottle label identifies the primary effluent, but the field sheet identifies final effluent. What should the operator do before using the result?",
        choices: ["Flag the discrepancy and verify the sample record.", "Select the location with the closest usual result.", "Report the value for both sample locations.", "Use the final effluent location by default."],
        correct: 0,
        explanation: "The two points represent different stages of treatment. Preserve the original records, follow the sample discrepancy procedure and arrange resampling if the location cannot be established.",
      },
    ],
  },
  "wpi-class2-wastewater": {
    scope: "For Oregon Treatment Grade II, practice troubleshooting a process change using plant readings and independent checks. This exam is separate from Collection Grade II.",
    advice: "Compare Paths A, B and E in Oregon DEQ Table 2. For example, Path B combines one year of qualifying education beyond high school with two years of accepted treatment experience at a Class I or higher system.",
    sources,
    notes: [
      { title: "Account for the water in a sample", body: "For a total suspended solids result, subtract the dry filter weight from the dried filter plus residue weight. Divide the residue in milligrams by the sample volume in liters." },
      { title: "Investigate a low UV reading", body: "Compare ultraviolet transmittance of the water with intensity readings from each bank. Where lamps share the same water quality, a change on just one bank helps narrow the checks to that bank." },
    ],
    questions: [
      {
        topic: "Suspended solids",
        prompt: "A dried filter weighs 143 mg before use and 155 mg after filtering and drying a 200 mL sample. What is the total suspended solids concentration?",
        choices: ["12 mg/L", "24 mg/L", "60 mg/L", "775 mg/L"],
        correct: 2,
        explanation: "The retained residue weighs 155 − 143 = 12 mg. Convert 200 mL to 0.200 L, then divide 12 by 0.200 to get 60 mg/L.",
      },
      {
        topic: "UV monitoring",
        prompt: "Two identical UV banks receive the same effluent at equal flow. Transmittance is stable, but one bank reports low intensity. Which check best targets the difference?",
        choices: ["Compare that bank’s sensor, sleeve condition and lamp status.", "Recalculate the plant’s monthly average flow.", "Look for a change in the plant’s influent temperature.", "Assume the water reaching both banks became more turbid."],
        correct: 0,
        explanation: "The other bank provides a comparison under the same water conditions. Follow the low-intensity response procedure and verify the affected bank’s performance before relying on it for disinfection.",
      },
      {
        topic: "Treatment Path B",
        prompt: "An applicant has one year of DEQ-accepted post-high school education and 19 months of eligible treatment experience. How much more experience meets Oregon Treatment Grade II Path B?",
        choices: ["One month", "Five months", "Seven months", "Seventeen months"],
        correct: 1,
        explanation: "DEQ Table 2 lists two years of experience for this path. The difference is 24 − 19 = 5 months. DEQ must verify the supporting records.",
      },
    ],
  },
  "wpi-class3-wastewater": {
    scope: "Oregon Treatment Grade III requires experience at a Class II or higher treatment system. Practice reading trends across the plant when winter flow changes quickly.",
    advice: "Use Oregon DEQ Table 2 to match your education to the required operating time. On Path C, document two years of qualifying post-high school education and four years of treatment experience, including two years at Class II or higher.",
    sources,
    notes: [
      { title: "Compare nutrient mass on wet days", body: "Rain can reduce an effluent concentration while the mass discharged increases. For each day, multiply its flow in MGD by its representative concentration in mg/L and by 8.34 to get lb/day." },
      { title: "Read a settling curve", body: "Compare a settleometer reading with the clarifier blanket depth and flow split. If only one of two identical clarifiers loses solids, check the flow and solids withdrawal at each unit before changing the whole plant." },
    ],
    questions: [
      {
        topic: "Phosphorus trend",
        prompt: "A plant discharges 2 MGD at 1.5 mg/L total phosphorus on Monday and 4 MGD at 1.0 mg/L on Tuesday. Using 8.34, how does Tuesday’s daily phosphorus load compare?",
        choices: ["8.34 lb/day lower", "16.68 lb/day lower", "The same load", "8.34 lb/day higher"],
        correct: 3,
        explanation: "Monday’s load is 2 × 1.5 × 8.34 = 25.02 lb/day. Tuesday’s is 4 × 1.0 × 8.34 = 33.36 lb/day. The increase is 8.34 lb/day despite the lower concentration.",
      },
      {
        topic: "Parallel clarifiers",
        prompt: "Two identical clarifiers receive the same mixed liquor. Only the east unit has cloudy overflow, and its share of total flow just rose from 50% to 70%. What should the operator verify first?",
        choices: ["The age of the incoming wastewater", "The flow split and distribution gates", "The plant-wide wasting target", "The calibration date of the influent pH probe"],
        correct: 1,
        explanation: "More flow through the same surface area increases the east clarifier’s overflow rate. Verify the readings and flow distribution before making a change that affects both units.",
      },
      {
        topic: "Class II experience",
        prompt: "An Oregon Treatment Grade III Path C applicant has four years of eligible experience. Only 18 months were at Class II or higher. How many more months at that level meet the minimum?",
        choices: ["Two months", "Four months", "Six months", "Twelve months"],
        correct: 2,
        explanation: "This path calls for two years at a Class II or higher treatment plant. The applicant needs 24 − 18 = 6 more months at that level even though the total time requirement is met.",
      },
    ],
  },
  "wpi-class4-wastewater": {
    scope: "Oregon Treatment Grade IV includes a post-high school education requirement even on Path A. Use the treatment table when reviewing senior operating experience and planning for peak loads.",
    advice: "On Oregon DEQ Table 2, Path A requires at least one year of qualifying education beyond high school plus eight years of accepted experience, including four at Class III or higher. Check the alternative paths if you have further education.",
    sources,
    notes: [
      { title: "Check the permit averaging period", body: "For a permit that specifies a seven-day arithmetic mean of daily concentrations, use the seven daily values with equal weights. A daily maximum and a flow-weighted composite answer different questions." },
      { title: "Compare membrane performance fairly", body: "Water temperature can change membrane flow even at constant pressure. Trend temperature-corrected permeability against the clean baseline and compare similar trains before scheduling a maintenance outage." },
    ],
    questions: [
      {
        topic: "Permit average",
        prompt: "An example permit limits the seven-day arithmetic mean to 10 mg/L. Six daily results sum to 56 mg/L. What is the highest seventh result that keeps the unrounded mean within this limit?",
        choices: ["14 mg/L", "10 mg/L", "9.33 mg/L", "4 mg/L"],
        correct: 0,
        explanation: "The seven results can sum to at most 7 × 10 = 70 mg/L. Subtract 56 to get 14 mg/L. Any separate daily limit still applies.",
      },
      {
        topic: "Membrane capacity",
        prompt: "All membrane trains lose some flow as winter water temperatures fall. Only Train 2 shows a sustained decline in temperature-corrected permeability. Which finding deserves focused investigation?",
        choices: ["A seasonal demand decrease across the service area", "An identical temperature effect on every train", "A local restriction or measurement error on Train 2", "A uniform drop in filtration pressure on every train"],
        correct: 2,
        explanation: "Temperature correction accounts for the common seasonal effect. Check Train 2 pressure and flow instruments and its fouling history before taking it out of service.",
      },
      {
        topic: "Treatment education",
        prompt: "An Oregon applicant has a high school diploma and eight years of accepted treatment experience, including four at Class III. What additional education does Treatment Grade IV Path A require?",
        choices: ["No additional education", "One qualifying year beyond high school", "A two-year technical degree", "A graduate degree"],
        correct: 1,
        explanation: "Treatment Table 2, Path A requires a qualifying year beyond high school even with eight years of experience. The collection table has a different education requirement at Grade IV.",
      },
    ],
  },
  "wpi-class1-water-coll": {
    scope: "Oregon Collection Grade I focuses on the sewer network and lift stations. Follow the collection exam route even when the utility also operates a treatment plant.",
    advice: "For the standard high school path, Oregon DEQ Table 1 lists 12 months of accepted experience. Ask DEQ about degree alternatives or early testing. Provisional Grade I is temporary and requires supervised work and approved training.",
    sources,
    notes: [
      { title: "Follow the flow arrows", body: "On a gravity line, identify the last backed-up manhole and the first one downstream with normal flow. The reach between them is the first place to investigate under the crew’s safety procedure." },
      { title: "Keep one distance reference", body: "Camera footage usually shows distance from the launch point. When the crew runs the camera upstream, convert that reading before recording the location on a map measured from the upstream end." },
    ],
    questions: [
      {
        topic: "Locating a blockage",
        prompt: "Flow runs from manhole A to B to C to D with no branches. A and B are backed up. C and D have normal levels. Which reach should the crew investigate first?",
        choices: ["Upstream of A", "A to B", "B to C", "C to D"],
        correct: 2,
        explanation: "B is the last high location and C is the first normal one. A restriction between B and C could raise both upstream levels while limiting downstream flow.",
      },
      {
        topic: "Camera chainage",
        prompt: "A camera starts at the downstream end of a straight 360 ft reach and travels 95 ft upstream to a damaged joint. How far is that joint from the upstream end?",
        choices: ["265 ft", "95 ft", "180 ft", "455 ft"],
        correct: 0,
        explanation: "The two distances add to the full reach length. Subtract 95 from 360 to get 265 ft. Record which end provided the distance reference.",
      },
      {
        topic: "Provisional certificate",
        prompt: "An Oregon operator is approved for a Provisional Grade I collection certificate. Which detail belongs on the supervisor’s tracking sheet?",
        choices: ["Renewal every six months", "Automatic conversion on the exam date", "Renewal after two years", "A 12-month term with no renewal"],
        correct: 3,
        explanation: "The provisional certificate lasts one year. Track the exam, qualifying experience and post-exam application separately to complete the standard Grade I process.",
      },
    ],
  },
  "wpi-class2-water-coll": {
    scope: "For Oregon Collection Grade II, connect pump records to changing sewer conditions. Learn to tell a sudden inflow response from a sustained increase in groundwater infiltration.",
    advice: "Under Oregon DEQ Table 1, Path A combines high school or equivalent with three years of qualifying experience at Class I or higher. Paths B and E allow different combinations of education and experience.",
    sources,
    notes: [
      { title: "Compare rainfall and sewer flow", body: "A sharp response during a shower can indicate a direct rainwater connection. Flow that stays elevated for days can indicate groundwater entering through joints or cracks. Confirm the pattern in the field." },
      { title: "Check duty sharing", body: "For identical pumps alternating under similar conditions, subtract the starting hour meter reading from the ending reading for each pump. A large difference calls for a check of lead selection, alarms and maintenance records." },
    ],
    questions: [
      {
        topic: "Winter infiltration",
        prompt: "A Willamette Valley sewer’s overnight flow stays high for days after rain ends and falls as the groundwater level recedes. What should the crew investigate first?",
        choices: ["Direct flow from roof drains during rainfall", "Groundwater entering through defective joints", "A single timed discharge at midday", "One brief pump test during the storm"],
        correct: 1,
        explanation: "The elevated flow follows groundwater after rain has stopped. Review dry-weather baselines and target wet-weather inspection at likely leak points to check this hypothesis.",
      },
      {
        topic: "Duty sharing",
        prompt: "A lift station’s Pump A meter advances from 1,204 to 1,240 hours. Pump B advances from 908 to 920 hours. What share of the combined running hours belongs to A?",
        choices: ["25%", "50%", "60%", "75%"],
        correct: 3,
        explanation: "A ran 36 hours and B ran 12. Divide 36 by the combined 48 hours to get 75%. This describes run time. Actual pumped volumes also depend on output.",
      },
      {
        topic: "Collection Path A",
        prompt: "An applicant with a high school diploma is using Oregon Collection Grade II Path A. The applicant has 32 months of accepted Class I collection experience. How much more time is required?",
        choices: ["None", "Two months", "Four months", "Sixteen months"],
        correct: 2,
        explanation: "The standard Path A requirement is three years at Class I or higher. Three years is 36 months, leaving 36 − 32 = 4 months.",
      },
    ],
  },
  "wpi-class3-water-coll": {
    scope: "Oregon Collection Grade III includes experience in Class II or higher systems. Practice interpreting inspection evidence and planning rehabilitation around live services.",
    advice: "On Path A, Oregon DEQ Table 1 lists six years of accepted operating experience, including three at Class II or higher. Document the classification where you earned each period of experience and check the other paths if you have qualifying education.",
    sources,
    notes: [
      { title: "Separate pipe shape from pipe grade", body: "A liner follows the host pipe’s profile. If standing water returns to the same section after cleaning, verify invert elevations and downstream controls before specifying a repair for a suspected sag." },
      { title: "Count service connections", body: "Match the camera log to service maps before planning a lining job. Distinguish live services from abandoned connections. Budget time for reinstatement and verification of each active lateral." },
    ],
    questions: [
      {
        topic: "Pipe profile",
        prompt: "A cleaned sewer retains a deep pool in mid-reach. Both ends drain freely and repeated camera runs show no obstruction. Which evidence best tests whether a sag is responsible?",
        choices: ["Surveyed invert elevations along the reach", "The pipe manufacturer’s material certificate", "Last year’s cleaning labor hours", "A count of surface manholes in the district"],
        correct: 0,
        explanation: "A profile survey can show a low point followed by a rise. Confirm the grade defect before considering a liner that would follow the existing shape.",
      },
      {
        topic: "Service reinstatement",
        prompt: "A lining project has 34 recorded laterals. Six are confirmed abandoned. A single crew can reinstate and verify four active services per hour. How much crew time should be allowed for this step alone?",
        choices: ["5.5 hours", "6 hours", "7 hours", "8.5 hours"],
        correct: 2,
        explanation: "There are 34 − 6 = 28 active laterals. At four per hour that is seven hours. Allow separate time for setup, flow management and final inspection.",
      },
      {
        topic: "Collection system class",
        prompt: "A Grade III Path A applicant has six years of accepted collection experience. Which split meets Oregon’s system class minimum?",
        choices: ["Six years at Class I", "Five at Class I and one at Class III", "Four at Class I and two at Class IV", "Three at Class I and three at Class II"],
        correct: 3,
        explanation: "Table 1 requires at least three years at Class II or higher on this path. Two years at a Class IV system still count as two years toward that minimum.",
      },
    ],
  },
  "wpi-class4-water-coll": {
    scope: "Oregon Collection Grade IV covers senior decisions about system capacity, maintenance programs and service continuity. Use the collection qualifications even if you also hold a treatment certificate.",
    advice: "For Path A, Oregon DEQ Table 1 lists high school or equivalent and eight years of qualifying experience, including four at Class III or higher. Check Table 1 for the experience requirements with additional education.",
    sources,
    notes: [
      { title: "Test a proposed outage against actual flow", body: "Compare the planned pumping arrangement at operating head with the forecast peak and the utility’s standby requirement. Pumps on a common discharge line can deliver less together than the sum of their individual ratings." },
      { title: "Review a maintenance change", body: "Compare annual program costs and documented incident costs on the same time basis. Include access, traffic control and disposal. Track service interruptions and spill risks separately from the cost comparison." },
    ],
    questions: [
      {
        topic: "Outage planning",
        prompt: "A coastal utility expects 850 gpm during a planned outage. Its procedure requires that flow with one temporary pump unavailable. Three pumps each deliver 500 gpm alone, but any pair delivers 800 gpm together at site conditions. What should the supervisor conclude?",
        choices: ["Two pumps provide 150 gpm of spare capacity.", "Three installed pumps guarantee 1,500 gpm.", "The system meets the requirement at exactly 850 gpm.", "The arrangement falls 50 gpm short with one pump unavailable."],
        correct: 3,
        explanation: "A pair delivers 800 gpm at the actual operating point. The 850 − 800 = 50 gpm shortfall must be addressed before proceeding. Adding individual pump ratings overstates available flow.",
      },
      {
        topic: "Maintenance economics",
        prompt: "A proposed cleaning program adds $18,000 annually. It is expected to prevent five emergency callouts a year at $4,600 each. Assuming other costs are unchanged, what is the estimated annual net effect?",
        choices: ["$5,000 more cost", "$5,000 savings", "$23,000 savings", "$41,000 more cost"],
        correct: 1,
        explanation: "Five avoided calls save 5 × $4,600 = $23,000. Subtract the additional $18,000 to get $5,000 in expected savings. Compare future incident records with this estimate.",
      },
      {
        topic: "Senior collection experience",
        prompt: "An Oregon Collection Grade IV Path A applicant has eight years of qualifying experience, including 41 months at Class III and the balance at Class II. What is still needed for the system class minimum?",
        choices: ["Seven months at Class III or higher", "Seven months at Class II", "One year at Class IV only", "No more operating time"],
        correct: 0,
        explanation: "Path A requires four years at Class III or higher, equivalent to 48 months. The remaining requirement is 48 − 41 = 7 months at that level.",
      },
    ],
  },
};
