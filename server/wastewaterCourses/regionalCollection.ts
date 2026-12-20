import type { StudyFormula } from "../../shared/courseSuite";
import type { Module } from "./module";

// The four state paths share a voluntary regional credential. Keep the same
// regional questions in the same pool, even across different state editions.
type Case = {
  state: string;
  distinction: string;
  scenario: string;
  formula: StudyFormula;
  workedExample: string;
  sources: Module["sources"];
  cards: Module["cards"];
  practice: Module["practice"];
  mock: Module["mock"];
};

function regional(local: Case): Module {
  return {
    lesson: {
      area: "local",
      title: local.state + " collection work and the New England program",
      objectives: ["Separate an employer requirement from a state license.", "Read a regional grade outline.", "Use local operating evidence to support a decision."],
      summary: local.distinction,
      lesson: [
        local.distinction,
        "Start with the duties in the job description. Maintaining a public sewer and running a treatment process involve different decisions, even when the same utility owns both assets. Ask which certification the employer accepts. Document your own work, its dates and the responsibility you held. A training attendance record cannot establish the duties you performed.",
        "The New England Water Environment Association (NEWEA) offers voluntary Collection Systems Grades I through IV. NEWEA assigns points to classify the collection system. Use that system grade when documenting where you worked. Your own eligibility depends on the duties you performed, your experience and the criteria for the grade you seek. Operator-in-Training (OIT) status applies at all four grades when you meet the grade’s exam and education requirements but lack sufficient operating experience. Under NEWEA’s June 2026 rules, applicants with less than one year of qualifying work experience can take only the Grade I-OIT exam.",
        "For full certification, Grade I starts with one year of relevant experience. For Grade II, NEWEA lists two years at Grade I or one year at Grade II or higher. Grade III lists six years at Grade II or four at Grade III or higher. Grade IV lists seven years at Grade III or six at Grade IV. These are experience routes before any approved education substitutions. For Grades II through IV, also document mechanical aptitude. Ask NEWEA to assess substitutions and any mixed-grade history.",
        "Use the current NEWEA formula sheet and a basic non-programmable calculator in practice. Weight your time toward the larger topics for your grade, then revisit weak areas. For example, in a ten-hour Grade IV plan, the 26% math, safety and administration share works out to about two hours and 36 minutes.",
        local.scenario,
      ],
      topics: [
        { heading: "Check voluntary NEWEA eligibility", points: [
          "The New England Water Environment Association rates the system by points. Separately document the grade of each system where you worked, dates of service and your own duties.",
          "With less than a year of qualifying work, the only exam option is Grade I Operator-in-Training (OIT). OIT status is available at each grade for eligible candidates who still need experience.",
          "Use the grade weights to plan study time. Practice with the NEWEA formula sheet, blank scratch paper and a basic non-programmable calculator.",
        ] },
        { heading: "Evidence from the field", points: [local.scenario] },
      ],
      formulas: [local.formula],
      keyFacts: [
        { label: "Exam owner", value: "NEWEA prepares and grades the regional exams." },
        { label: "Exam format", value: "The June 2026 brochure describes 100 multiple-choice items and a 70% minimum. The Echelon mock is independent." },
      ],
      table: { title: "NEWEA study weights by grade, June 2026", columns: ["Topic", "I", "II", "III", "IV"],
        rows: [["Equipment", "28%", "21%", "23%", "19%"], ["Sewer operation and restoration", "20%", "22%", "18%", "21%"],
          ["Lift stations", "14%", "15%", "15%", "18%"], ["Monitoring and evaluation", "19%", "26%", "23%", "16%"],
          ["Math, safety and administration", "19%", "16%", "20%", "26%"]] },
      mistakes: ["The Grade III percentages total 99% as published. Treat them as study guidance and ask NEWEA about exact counts.", "A regional Roman numeral does not establish a WPI class or a treatment license."],
      takeaway: "Verify the credential with the issuer and the job requirement with the employer. Use measured evidence when evaluating a collection problem.",
      workedExample: local.workedExample,
    },
    sources: [
      { title: "NEWEA · Collection Systems Certification Program, June 2026", url: "https://www.newea.org/wp-content/uploads/2026/06/CS-BROCHURE-Rev-06_2026-1.pdf" },
      ...local.sources,
    ],
    cards: [
      ["Who grades a NEWEA collection exam?", "The regional association, under its own certification program."],
      ["What can the employer confirm?", "Which credential and grade the position requires."],
      ["What does NEWEA’s OIT status mean?", "The applicant meets the grade’s exam and education requirements but still needs qualifying operating experience."],
      ["How should the published study weights be used?", "To plan revision time without predicting exact question counts."],
      ...local.cards,
    ],
    practice: [
      ["A posting asks for a regional collection certificate and separately lists treatment duties. Which check resolves the applicant’s licensing question?", "Verify the treatment duties with the state program", "Convert the regional grade to a treatment grade", "Use a regional exam score for both job functions", "Apply the collection course hours to both grades", "The regional program assesses collection work. State treatment requirements must be checked independently.", "m"],
      ["A technician meets the exam and education requirements for a NEWEA grade but lacks some required operating experience. Which status addresses this gap?", "Operator-in-Training for that grade", "Full certification at the system’s grade", "Reciprocity at the requested grade", "Automatic certification one grade lower", "NEWEA provides Operator-in-Training status at each grade. A system’s rating and an exam score alone do not establish the applicant’s experience.", "e"],
      ["A Grade II candidate has 20 hours and allocates 26% to monitoring and evaluation. How many hours is that, to one decimal place?", "5.2 hours", "2.6 hours", "7.8 hours", "14.8 hours", "Multiply 20 hours by 0.26. The 14.8 hours left over cover the other topics.", "m", "20*0.26"],
      ...local.practice,
    ],
    mock: [
      ["A utility accepts NEWEA Grade III. A worker holds a WPI Class III result and asks for the association credential. Which evidence would settle acceptance?", "A decision under the association’s credential rules", "The matching numeral on the two exam reports", "A comparison of the two testing appointment dates", "The shared use of multiple-choice exam questions", "Similar numbering and format do not establish equivalence. The credential issuer determines which evidence it accepts.", "m"],
      ["One exam candidate gets 68 of 100 equally weighted questions right. With a 70% target, how many additional correct answers would meet the target?", "2 answers", "3 answers", "30 answers", "32 answers", "A 70% target requires 70 correct responses. The shortfall is 70 minus 68.", "e", "100*0.70-68"],
      ...local.mock,
    ],
  };
}

export const regionalCollection: Record<string, Module> = {
  CT: regional({
    state: "Connecticut",
    distinction: "Connecticut DEEP treatment certification and voluntary collection credentials serve different purposes. Check the duties of a mixed assignment with DEEP before counting regional training toward treatment work.",
    formula: { name: "Pumped volume", formula: "Gallons = average gpm during the run × minutes running", note: "Use a combined rate for simultaneous pumps. A single-pump test may overstate delivery when pumps share a discharge line." },
    scenario: "An upstream pump has just returned to service. At a downstream interceptor, a level rise coincides with the upstream start. Align both clocks before attributing the rise to rainfall. Record whether a flow estimate came from pump hours or a calibrated meter.",
    workedExample: "A station records a 9-minute run at an assumed constant 420 gpm. Step 1: Check that the run tag refers to one pump. Step 2: Multiply 9 by 420 to estimate 3,780 gallons. Step 3: Flag the assumption if a second pump changed the discharge head.",
    sources: [{ title: "Connecticut DEEP · Operator guidance", url: "https://portal.ct.gov/-/media/deep/water/municipal_wastewater/wastewateroperatorguidelinepdf.pdf" }],
    cards: [["What should a Connecticut employee with dual duties check?", "Whether treatment responsibility triggers separate DEEP requirements."], ["How can two station logs be compared?", "Align clocks and intervals before interpreting upstream and downstream events."]],
    practice: [
      ["A Connecticut employee works on a Grade III collection system and has eight months of qualifying experience in total. Under NEWEA’s June 2026 rules, which exam can this employee pursue?", "Grade I-OIT", "Grade II-OIT", "Grade III-OIT", "Grade III for full certification", "An applicant with less than one year of qualifying experience is limited to the Grade I-OIT exam. The system’s grade identifies the workplace classification.", "m"],
      ["A reference clock records a downstream rise at 10:20. The upstream logger runs eight minutes fast and records a pump start at 10:14 on the same morning. How many minutes before the rise did the pump start?", "14 min", "6 min", "8 min", "2 min", "Subtract eight minutes from the upstream reading to get 10:06. The rise at 10:20 followed 14 minutes later. Keep the raw timestamp and correction with the comparison.", "m", "20-(14-8)"],
      ["A downstream meter records a surge after an upstream pump restarts in dry weather. Which record most directly tests whether the station released stored wastewater?", "Wet-well level and pump run history", "Rainfall and groundwater trends", "Industrial shift and discharge schedules", "Peak-hour flow at the treatment plant", "A high wet-well level followed by drawdown during the run supports a release of stored water. Industrial discharges or wet-weather data help test competing explanations.", "m"],
    ],
    mock: [
      ["A district estimates pumped volume from run time. It replaces a force main with a larger pipe and keeps the same pump and controls. Which input to the estimate is most likely to change?", "Gallons delivered per minute of operation", "Wet-well volume per foot of level change", "Rated horsepower on the pump motor", "Level difference between start and stop commands", "A larger force main can reduce friction and shift the pump’s operating point. Verify the delivery rate before applying it to the recorded run time.", "m"],
      ["A logger captures 14 minutes at 325 gpm followed by 6 minutes at 280 gpm. Assuming constant rates in both intervals, what is the average flow over all 20 minutes to the nearest tenth of a gpm?", "311.5 gpm", "302.5 gpm", "293.5 gpm", "227.5 gpm", "The intervals contribute 4,550 and 1,680 gallons. Divide their sum of 6,230 gallons by 20 minutes. An equal weighting of the two rates would understate the time at 325 gpm.", "h", "(14*325+6*280)/(14+6)"],
    ],
  }),
  ME: regional({
    state: "Maine",
    distinction: "Maine DEP has described training for the NEWEA collection program. A state training notice does not establish a separate Maine collection license. Check the voluntary program criteria with NEWEA.",
    formula: { name: "Volume above baseline", formula: "(Measured gpm − baseline gpm) × elapsed minutes", note: "Calculate separately for each interval as the rate changes. Keep the same observation hours on the comparison days." },
    scenario: "During spring thaw, compare the same hours on dry baseline days and melt days. Separate a brief daytime rise tied to surface drainage from a sustained rise in minimum overnight flow as groundwater rises. These patterns guide inspection. They do not identify a particular defect by themselves.",
    workedExample: "Minimum overnight flow rises from 80 to 115 gpm after thaw. Step 1: Compare like weekdays with similar industrial schedules. Step 2: Subtract the baseline to obtain 35 gpm. Step 3: Review groundwater and inspection data before attributing the excess to infiltration.",
    sources: [{ title: "Maine DEP · Collection operator training", url: "https://content.govdelivery.com/accounts/MEDEP/bulletins/36cc6a1" }],
    cards: [["What does a Maine training announcement establish?", "A training opportunity, subject to the issuer’s separate credential requirements."], ["What can a sustained thaw-related overnight rise suggest?", "Groundwater entry that warrants comparison with levels and inspection data."]],
    practice: [
      ["A Maine employee completes a DEP-advertised collection workshop. What document best shows that a regional grade was actually awarded?", "The issuer’s credential record", "The course registration invoice", "The training bulletin entry", "The workshop attendance list", "Course participation and an awarded credential are separate records. NEWEA administers the regional award.", "e"],
      ["Which comparison best isolates the effect of snowmelt on a resort district’s flow?", "Days with similar occupancy and different melt rates", "A full holiday weekend and a vacant weekday", "Two months with different sewer service areas", "Separate districts with unrelated meter ranges", "Matching occupancy reduces a major source of sanitary flow variation.", "m"],
      ["After several dry days the night minimum remains high while groundwater is elevated. What is a defensible interpretation?", "Investigate possible groundwater infiltration", "Assign the increase to one specific roof drain", "Assume the dry baseline has permanently doubled", "Classify the increase as confirmed storm inflow", "Persistent excess flow can reflect infiltration. Establish source location separately.", "m"],
    ],
    mock: [
      ["A Maine district sees a daily flow peak during thaw but little overnight change. Which record would most directly test whether the peak coincides with surface runoff?", "Hourly melt conditions and local runoff timing", "Weekly averages of nearby groundwater levels", "Monthly precipitation totals at the plant", "Overnight flow minima from the previous spring", "To test a short-lived peak, line up the flow record with runoff observations at a similar time scale. Weekly or monthly totals can hide a brief response.", "m"],
      ["For 5 hours a meter averages 180 gpm against a baseline of 135 gpm. Use 60 minutes per hour. What is the excess volume?", "13500 gal", "225 gal", "40500 gal", "54000 gal", "The difference is 45 gpm over 300 minutes. Total metered volume includes ordinary sanitary flow.", "m", "(180-135)*5*60"],
    ],
  }),
  MA: regional({
    state: "Massachusetts",
    distinction: "Massachusetts treatment grades describe treatment credentials. NEWEA’s voluntary collection grades follow their own criteria. Confirm the employer’s requested grade before studying a similarly numbered treatment outline.",
    formula: { name: "Reverse inspection distance", formula: "Distance from upstream end = reach length − distance from downstream end", note: "Verify a common segment, endpoints, units and camera offsets before comparing defects." },
    scenario: "A collection crew reviewing rehabilitation work needs more than a count of repairs. Connect each defect to a pipe segment and direction of travel, record the distance from the reference structure, and compare pre- and post-work footage with the same orientation. A repaired joint does not establish that an entire reach is watertight.",
    workedExample: "An inspection travels 75 ft upstream from the downstream end of a 300 ft reach. Step 1: Use the upstream end as the common zero. Step 2: Subtract 75 ft from the measured reach length. Step 3: Record the observation at 225 ft from the upstream reference and preserve the inspection direction.",
    sources: [{ title: "NEWEA · Regional credential overview", url: "https://www.newea.org/careers/certification/collection-systems-certification-program/" }],
    cards: [["Which Massachusetts study outline fits a regional collection job?", "The requested NEWEA collection grade after confirming duties."], ["What makes repeat CCTV observations comparable?", "Matching the asset, reference end, distance and direction."]],
    practice: [
      ["A Massachusetts posting names NEWEA Grade II. Which document should guide the candidate’s study priorities?", "The association’s Grade II collection criteria", "The municipal treatment Grade 2 outline", "An industrial treatment qualification guide", "The drinking water distribution exam schedule", "The named credential determines the study outline. The number by itself is insufficient.", "e"],
      ["Two inspections show the same joint at different distances from the upstream structure. Which records would help reconcile the positions before the crew marks a repair location?", "Counter calibration and exact starting offsets", "Inspection dates and assigned defect grades", "Lateral materials and service installation dates", "Observed water depths and lighting settings", "Counter drift or an unrecorded distance between the starting position and the reference structure can shift a visible feature’s reported location.", "m"],
      ["An inspection covers 360 ft of a 450 ft segment before a blockage stops the camera. What percentage was viewed?", "80%", "20%", "125%", "90%", "The footage covers 360 divided by 450, or four fifths of the full length.", "e", "360/450*100"],
    ],
    mock: [
      ["A contractor supplies video of an intact liner but omits several lateral locations from the report. What comparison addresses the gap?", "Match prework service locations to footage of reopened connections", "Match installed liner lengths to lengths on the approved plans", "Compare postwork leakage rates with the acceptance limit", "Compare before and after views of the repaired mainline joints", "Service connections need separate verification. Footage of the liner and a passing leakage test do not establish that each active lateral was reopened.", "h"],
      ["A work order lists 24 active laterals. Video verifies 18 reopened connections. A separate test verifies 7, including 3 already verified on video. How many listed connections still need verification?", "2 connections", "3 connections", "6 connections", "4 connections", "The separate test confirms 7 − 3 = 4 additional connections. That gives 22 distinct confirmations against 24 required, leaving 2 outstanding.", "h", "24-(18+7-3)"],
    ],
  }),
  RI: regional({
    state: "Rhode Island",
    distinction: "The NEWEA collection credential is voluntary. For a Rhode Island assignment that includes treatment work, verify the actual operator duties with DEM before relying on a maintenance job title.",
    formula: { name: "Tidal lag", formula: "Sewer peak time − tide peak time", note: "Use complete dates and synchronized clocks. Compare repeated lags against regular customer discharge times." },
    scenario: "A coastal district suspects tidal entry through a low-lying collection reach. Compare synchronized flow and tide records across several dry cycles. Track the time lag, inspect for possible entry paths and record changes in pumping. Elevated conductivity can support an investigation but can also reflect another discharge.",
    workedExample: "Tide peaks at 14:10 and sewer flow at 14:45. Step 1: Confirm both clocks use local time. Step 2: Calculate a 35-minute lag. Step 3: Test whether the same lag recurs on dry days before assigning a cause.",
    sources: [
      { title: "Rhode Island DEM · Operator certification FAQ", url: "https://dem.ri.gov/programs/water/wwtf/certification/faq.php" },
      { title: "Rhode Island · Treatment operator rules, 250-RICR-150-10-5", url: "https://rules.sos.ri.gov/regulations/part/250-150-10-5" },
    ],
    cards: [["Which Rhode Island job change merits a licensing check?", "Moving from collection maintenance to treatment operation."], ["Why compare tides across multiple dry cycles?", "To separate a recurring coastal response from rainfall and isolated events."]],
    practice: [
      ["An employee maintains Rhode Island gravity mains full time. Which document best establishes whether those duties fall under the state’s treatment operator licensing rules?", "DEM’s guidance on operator certification coverage", "NEWEA’s criteria for grading a collection system", "A municipal pay schedule for certified sewer crews", "A treatment plant’s staffing plan for holiday shifts", "DEM and the state board define treatment operator coverage. Supply a description of the maintenance duties and check for additional responsibilities at the treatment facility.", "e"],
      ["A coastal meter shows both higher flow and higher conductivity during high tide. What should the team conclude at this point?", "The pattern supports checking potential saline entry", "The data locate the defect at the nearest manhole", "The readings establish a specific industrial violation", "The measured increase proves a meter malfunction", "A recurring pattern suggests a hypothesis. Other salt sources and meter performance still need consideration.", "m"],
      ["Two coastal districts report peak times using UTC and local daylight time respectively. What is needed for a valid comparison?", "Convert the records to a common time basis", "Subtract each district’s minimum daily flow", "Normalize both records by the pipe length", "Sort the readings by descending water level", "Apparent lead or lag can be a clock artifact. Preserve the original time zone and the conversion.", "m"],
    ],
    mock: [
      ["On dry days a Rhode Island district sees flow peaks at the same clock time as a scheduled industrial discharge. High tide has also occurred near that time. Which comparison would best separate the two possible causes?", "Track peak timing as high tide shifts and the discharge schedule stays fixed", "Compare peak heights on days when the two events occur together", "Average all flows by weekday without recording tide times", "Compare total monthly discharge with the district’s average flow", "If peaks follow a moving high tide while the discharge schedule stays fixed, tidal entry warrants investigation. Repeated overlap alone leaves the two explanations confounded.", "h"],
      ["At the same coastal station, excess flow averages 40 gpm for 90 minutes during each of two events. What combined volume is attributable to the two excess periods?", "7200 gal", "3600 gal", "1800 gal", "14400 gal", "Multiply the excess rate by 180 total minutes. The rate excludes base flow already.", "m", "40*90*2"],
    ],
  }),
  MD: {
    lesson: {
      area: "local", title: "Maryland collection classification and operating responsibility",
      objectives: ["Check whether separate classification applies.", "Classify conveyance by how the system moves wastewater.", "Separate an exam application from a system classification."],
      summary: "In Maryland, check who operates and supervises the system before using pipe or pump details to determine its classification.",
      lesson: [
        "A collection network can serve a treatment facility without sharing its operating supervision. Start with the operating agreement. Maryland’s classification rule makes a specific distinction when certified wastewater treatment personnel both operate and supervise the collection system. In that case the system is not classified as a separate entity. Ownership by the same town is insufficient evidence.",
        "For a separately classified network, follow the wastewater from the service area to the receiving facility. A gravity system falls under Class 1. Gravity combined with pumped flow or with vacuum flow falls under Class 2. Inspect the current asset map and operating records. A proposed station on a capital plan is different from an operating station.",
        "The state application lists a C2 examination. A class appearing in the regulation does not guarantee a separate exam is offered for that class. Ask the Board to confirm the route for the actual job before paying an exam fee. Keep the Board’s response with the system classification and job description.",
      ],
      topics: [
        { heading: "Trace the decision", points: [
          "Check whether certified wastewater treatment personnel both operate and supervise the network. If they do, Maryland treats it as part of that operation for classification.",
          "For a separately classified network, inspect the current flow path. Use operating logs to confirm whether proposed or installed pumps are in service.",
        ] },
        { heading: "Check the operator’s duties", points: [
          "COMAR identifies decisions about emergency remedial action as an operator responsibility requiring certification. Give the Board the job description and who has decision authority.",
          "The state application lists C2 for collection. Confirm the route with the Maryland Board before paying a fee, especially for a Class 1 system.",
        ] },
      ],
      table: {
        title: "Maryland collection operator experience before approved substitutions",
        columns: ["System class", "Conveyance", "Table 6 minimum, whichever is longer"],
        rows: [
          ["1", "Gravity flow", "1,800 hours or 1 year"],
          ["2", "Gravity plus pumped or vacuum flow", "3,600 hours or 2 years"],
        ],
      },
      formulas: [{ name: "Force main share", formula: "Force main length ÷ total network length × 100%", note: "Use matching units. The length share describes the network but does not determine the class." }],
      keyFacts: [{ label: "Class 1", value: "Gravity flow in a separately classified system." }, { label: "Class 2", value: "Gravity with pumped or vacuum flow." }],
      workedExample: "A town buys a gravity network and assigns a separate collection crew. Step 1: Establish who operates and supervises it. Step 2: Confirm whether a remote pump is in service. Step 3: If separate classification applies and pumping is active alongside gravity flow, document the Class 2 basis for the Board.",
      mistakes: ["Confusing town ownership with operating supervision.", "Reading a certificate class directly from the number of exam choices."],
      takeaway: "Verify operating responsibility, then conveyance, then the application path.",
    },
    sources: [
      { title: "Maryland · COMAR 26.06.01, classification, duties and Table 6", url: "https://mde.maryland.gov/programs/permits/EnvironmentalBoards/Documents/COMAR%2026.06.01_WWSO_Board_Regulations.pdf" },
      { title: "Maryland Board · Examination application", url: "https://mde.maryland.gov/programs/permits/EnvironmentalBoards/Documents/WWSO-Operator-Exam-Application.pdf" },
    ],
    cards: [
      ["What is Maryland’s first classification question?", "Who operates and supervises the collection system?"],
      ["What defines a separately classified Class 1 network?", "Gravity conveyance."],
      ["What puts a gravity network into Class 2?", "A pumped or vacuum component in service."],
      ["What does C2 on the exam form establish?", "A listed collection examination option."],
      ["How should a candidate resolve an unlisted exam?", "Confirm the current route with the Maryland Board."],
      ["Why compare an asset map with operating logs?", "To distinguish installed equipment from the current flow path."],
    ],
    practice: [
      ["A county owns both a plant and its sewers but hires an independent crew for the sewers. Which document best resolves the first classification question?", "The operations and supervision agreement", "The deed transferring ownership of the sewers", "The latest treatment capacity assessment", "The collection system’s hydraulic profile", "The agreement identifies who has operating and supervisory responsibility. A deed establishes ownership, and a profile helps classify the conveyance method once separate classification is established.", "e"],
      ["A separately classified sewer district conveys wastewater by gravity from every service point to its outlet. Which Maryland classification fits?", "Collection Class 1", "Collection Class 2", "Water Distribution Class 1", "Treatment Class W1", "Maryland identifies gravity collection as Class 1 where a separate classification applies.", "e"],
      ["A separately classified Maryland gravity district begins pumping over a ridge while its upstream branches still drain by gravity. How should the district assess the change?", "Review Class 2 because the network combines gravity and pumping", "Retain Class 1 if gravity accounts for most of the pipe length", "Retain Class 1 until the receiving facility changes classification", "Review Class 2 only if the pumped portion also uses vacuum flow", "Gravity combined with pumped flow meets the Class 2 description. No minimum pumped length or additional vacuum component is required by that description.", "m"],
      ["A worker sees C2 on an examination form and finds Class 1 in the regulations. Which inference is supported?", "The Board should confirm the application path for Class 1", "The state has withdrawn its gravity system classification", "The printed C2 option is the same as a Class 1 certificate", "The form automatically grants both collection classifications", "The form documents available exam choices. It does not rewrite the system classification rule.", "m"],
      ["An operator must distinguish a gravity reach from a force main on an old sketch. What record offers the strongest evidence of pumped flow?", "A discharge profile tied to a running pump", "A pipe schedule showing pressure-rated material", "An elevation profile showing a downhill alignment", "A plan showing that the pipe crosses a stream", "The operating pump and its discharge path establish active pressure conveyance. Material rating, slope or a stream crossing alone cannot establish how the line operates.", "m"],
      ["A recently annexed branch is shown as a future vacuum connection. What best establishes whether it affects the present classification?", "Commissioning status and current flow routing", "The engineering design horizon of the new branch", "The date the future project was first budgeted", "The proposed maximum number of laterals", "A proposed asset and an active conveyance method are different facts. The current physical arrangement matters.", "m"],
    ],
    mock: [
      ["Maryland certified treatment personnel both operate and supervise the associated sewers. How does the collection classification rule treat that arrangement?", "The network is not separately classified", "Each gravity reach receives a separate certificate", "A Class 2 rating applies by shared ownership", "The plant grade becomes a collection grade", "The rule addresses operation and supervision by the certified treatment personnel, not merely ownership or proximity.", "h"],
      ["Two independently classified systems have equal design flows. One combines pumped flow with gravity, the other is gravity-fed throughout. What distinguishes their Maryland classes?", "The means of conveyance", "The rated daily volume", "The receiving water body", "The number of service connections", "Gravity and combined pumped conveyance fall into different classes even at the same flow.", "m"],
      ["A Maryland utility transfers sewer supervision to a separate contractor. The pipes, pumps and receiving facility are unchanged. Which question should the utility revisit first?", "Does the sewer system now require separate classification?", "Does the treatment facility need a different process rating?", "Does the station now have a different design capacity?", "Should the utility calculate a new gravity-to-pressure length ratio?", "Supervision by a separate contractor may change whether the collection network qualifies for the treatment personnel exception, even with no change in the physical assets.", "h"],
      ["A collection map lists 4200 ft of gravity sewer and 800 ft of force main. What percentage of the total length is force main?", "16%", "19%", "20%", "84%", "The combined length is 5,000 ft. Divide 800 by 5,000 and multiply by 100. Length percentage alone does not establish the system classification.", "m", "800/(4200+800)*100"],
    ],
  },
};
