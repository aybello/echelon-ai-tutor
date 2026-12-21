import type { WaterLesson } from "./types";

const lesson: WaterLesson = {
  title: "Maryland water treatment",
  summary: "Identify the treatment class on a Maryland plant record, check the exam application, and use filter data to investigate a change in water quality.",
  boundary: "Independent practice for Maryland operators. The Board sets the exam criteria for each class. These examples carry no training credit and do not establish a match to a standardized WPI exam.",
  authority: "Maryland Board of Waterworks and Waste Systems Operators",
  nextStep: "Check the class on your plant’s Maryland Department of the Environment (MDE) record. Confirm the exam option, current study criteria and registration cutoff with the Board.",
  table: {
    title: "Maryland water treatment plant classes",
    headings: ["MDE code", "Process clues"],
    rows: [
      ["T1", "Disinfection by chlorination"],
      ["T2", "Chemical treatment including pH control and fluoridation"],
      ["T3", "Simple iron removal by ion exchange or contact oxidation"],
      ["T4", "Complete treatment including coagulation, settling and filtration"],
      ["T5AS", "Arsenic removal · supplemental"],
      ["T5DE", "Diatomaceous earth filtration · supplemental"],
      ["T5GW", "Groundwater under the direct influence of surface water · stand-alone"],
      ["T5RO", "Reverse osmosis · supplemental"],
      ["TG", "No chemical treatment. A system may use ultraviolet disinfection."],
    ],
    note: "Based on MDE’s plant classification sheet and COMAR 26.06.01.16, Table 3. The processes are examples. The assigned class on the plant record controls.",
  },
  units: [
    {
      title: "Read the plant classification",
      objective: "Use the process train to distinguish treatment classes and check the scope of an operator certificate.",
      paragraphs: [
        "A chlorine feed appears in several Maryland plant classes. Look at what the rest of the plant does. A facility that controls pH and adds fluoride has more in common with T2 than with a chlorination-only T1 plant. Contact oxidation followed by filtration for simple iron removal points toward T3. A conventional plant that forms floc, settles it and filters the water fits the T4 description.",
        "Class 5 identifies site-specific treatment. Ask which technology appears on the record. MDE lists three supplemental options and a stand-alone option for groundwater under the direct influence of surface water (GWUDI). A Class 5 designation alone tells you too little to select an exam.",
        "For staffing questions, use Table 7 in COMAR 26.06.01.16. The authority column lists the plant classes each certificate covers. For example, a Class 3 operator may cover D, G and treatment Classes 1 through 3. A Class 4 certificate adds Class 4 to that list. Check Class 5 separately. The Board sets its requirements.",
      ],
      example: {
        problem: "A T4 plant adds an arsenic removal system. An operator holds a current T4 certificate. What should the supervisor verify?",
        steps: [
          "Identify arsenic removal as the process listed under T5AS.",
          "Check Table 7. Class 4 authority lists D, G and Classes 1 through 4.",
          "Compare the revised MDE plant record with the operator’s certificates and ask the Board what supplemental authority is required.",
        ],
        takeaway: "Keep the plant’s assigned classification and the individual’s operating authority separate.",
      },
      questions: [
        {
          prompt: "A well plant uses chlorination, pH control and fluoridation. No filtration or iron removal appears on the process sheet. Which description fits best?",
          choices: ["T1 disinfection", "T3 simple iron removal", "T2 chemical treatment", "TG no chemical treatment"],
          correct: 2,
          explanation: "The added pH control and fluoridation match the typical T2 processes. Chlorination alone would be a weak clue because several classes include it.",
        },
        {
          prompt: "A plant removes iron by contact oxidation followed by filtration. Which class description specifically identifies this simple iron removal process?",
          choices: ["T3", "T2", "T4", "T5DE"],
          correct: 0,
          explanation: "Table 3 places simple iron removal by contact oxidation or ion exchange in Class 3. It associates complex iron removal with Class 4.",
        },
        {
          prompt: "Which Maryland Class 5 option does MDE identify as a stand-alone classification?",
          choices: ["Arsenic removal", "Reverse osmosis", "Diatomaceous earth", "GWUDI treatment"],
          correct: 3,
          explanation: "MDE lists T5GW as stand-alone treatment for groundwater under the direct influence of surface water. Its sheet labels the other three options supplemental.",
        },
        {
          prompt: "Which proposed assignment falls outside the classes listed in Table 7 for a Maryland operator who holds only a current water treatment Class 3 certificate?",
          choices: ["A Class 2 plant", "A Class 4 plant", "A Class G plant", "A distribution system in Class D"],
          correct: 1,
          explanation: "Table 7 lists D, G, 1, 2 and 3 under Class 3 authority. The supervisor must verify separate coverage for a Class 4 assignment.",
        },
      ],
    },
    {
      title: "From trainee to certified operator",
      objective: "Distinguish eligibility to sit the exam, a confirmed seat and full operator certification.",
      paragraphs: [
        "A Maryland temporary certificate identifies its holder as an operator-in-training (OIT). The trainee works under the direction of a certified operator or superintendent. For exam admission, COMAR 26.06.01.10 requires the Board to verify a valid certification under section .06 or an application filed late to renew a temporary certificate. Ask the Board to resolve any status question before planning around a test date.",
        "On the exam form, T means water treatment and D means distribution. A Water 5 applicant must also name the option. The Board’s 2027 schedule warns that sessions can fill before the published cutoff. Check the latest schedule and keep the acceptance email. A processed payment alone cannot confirm your seat.",
        "Maryland sets a minimum exam score of 69.5%. For full certification the Board also checks employment or specific pending employment, education, class-specific experience and payment of the certification fee. If you seek credit for out-of-state work, document the unit processes, your actual duties and employer verification. The Board decides how much experience to accept.",
      ],
      example: {
        problem: "An OIT’s payment cleared for a requested sitting. The operator has a receipt and a supervisor’s schedule showing a day off but no acceptance email.",
        steps: [
          "Check that the selected category and class on the submitted form agree with the plant record.",
          "Look for the Board’s acceptance message, including in the spam folder. Contact the Board if it is missing.",
          "Confirm the assigned date and location and bring positive identification. Retain the exam result for the separate certification process.",
        ],
        takeaway: "The Board confirms admission. Passing the exam is one step toward a full operator certificate.",
      },
      questions: [
        {
          prompt: "An employee has just received a temporary Maryland operator certificate. Under whose direction may the trainee work?",
          choices: ["Any senior maintenance employee", "Another trainee with more logged hours", "Any employee designated as shift scheduler", "A certified operator or superintendent"],
          correct: 3,
          explanation: "COMAR 26.06.01.06 requires direction by a holder of an operator or superintendent certificate. Seniority or shift assignment alone does not establish certification.",
        },
        {
          prompt: "The plant record shows the supplemental reverse osmosis classification. What should appear in the examination category and option fields?",
          choices: ["Water treatment 5 with RO", "Water treatment 5 with DE", "Water treatment 4 with RO", "Water treatment 5 with GWUDI"],
          correct: 0,
          explanation: "The Board’s form asks Water 5 applicants to specify the technology. RO identifies reverse osmosis. DE identifies diatomaceous earth.",
        },
        {
          prompt: "Under the Board’s 2027 exam schedule, which record confirms the requested sitting was accepted?",
          choices: ["The bank record of the cleared fee", "The Board’s exam acceptance email", "A copy of the submitted application", "The published list of available dates"],
          correct: 1,
          explanation: "The schedule separates fee processing from acceptance. Seats can fill before the cutoff, so retain the Board’s confirmation for the assigned sitting.",
        },
        {
          prompt: "An operator passed the appropriate exam and requests credit for previous work in another state. Which submission best supports the experience review?",
          choices: [
            "The exam score and the current plant classification",
            "A list of job titles with the dates of employment",
            "Descriptions of unit processes and duties verified by an employer",
            "A personal record of hours and a copy of the exam receipt",
          ],
          correct: 2,
          explanation: "Section .06C calls for written process and duty descriptions with employer verification for this credit request. The Board evaluates the evidence before granting credit.",
        },
      ],
    },
    {
      title: "Trace a change in filter performance",
      objective: "Use sample location and timing to separate an upstream change from a filter-specific event.",
      paragraphs: [
        "At a conventional treatment plant, coagulation destabilizes fine particles. Gentle mixing during flocculation helps them form larger clusters. Sedimentation removes much of this floc before filtration. A rise in settled-water turbidity can put more particles onto several filters at once.",
        "Turbidity is an optical measurement reported here in nephelometric turbidity units (NTU). An individual filter effluent reading describes water leaving one filter. A combined reading describes the mixed stream and can mask a change at one filter. Line up readings with flow, backwash and return-to-service times. Allow for water travel time between sampling points.",
        "An unexpected reading warrants attention even when a sensor problem is possible. Bubbles, a dirty sample cell or a poorly located tap can affect the measurement. Preserve the original reading and follow the plant’s verification, escalation and reporting procedures. A short rise after backwash may reflect filter ripening, but the shape of the trend alone cannot establish the cause or authorize release.",
      ],
      example: {
        problem: "Three filters receive the same settled water. After Filter 2 returns from backwash, its reading rises from 0.07 to 0.21 NTU. Filters 1 and 3 remain near 0.07 NTU.",
        steps: [
          "Compare upstream readings for the relevant travel interval. The settled-water trend is steady in this example.",
          "Review Filter 2’s return time and rate history alongside its individual turbidity trace.",
          "Check the sample system and independent verification results under the plant procedure. Record the event and actions taken.",
        ],
        takeaway: "A change at one filter narrows the investigation. These readings are fictional. Check the facility’s approved limits and response procedures.",
      },
      questions: [
        {
          prompt: "Where should a conventional plant operator expect small destabilized particles to collide under gentle mixing and form larger clusters?",
          choices: ["Rapid mix", "Flocculation", "Sedimentation", "Finished-water storage"],
          correct: 1,
          explanation: "Flocculation provides gentle mixing for particle growth. Rapid mix disperses the coagulant, while sedimentation gives formed floc a chance to settle.",
        },
        {
          prompt: "After allowing for travel time, settled-water turbidity rises before individual readings increase across all four filters. Which record best tests a common upstream explanation?",
          choices: [
            "Filter 1’s last media inspection",
            "The calibration log for Filter 2’s meter",
            "The valve position history for Filter 4",
            "The shared clarification and settling trends",
          ],
          correct: 3,
          explanation: "The settled-water change came first and affected the feed to every filter. Review the shared upstream processes before attributing the event to a single unit.",
        },
        {
          prompt: "A combined effluent trace looks steady while one individual filter’s trace rises. What could explain the difference?",
          choices: [
            "Mixing with flow from the other filters can dilute the change",
            "The combined meter reports the highest individual reading",
            "All filters must have identical turbidity when flows are equal",
            "The combined meter measures raw water before treatment",
          ],
          correct: 0,
          explanation: "The combined sample represents a blend. The individual reading still requires investigation, particularly if the affected filter contributes little flow.",
        },
        {
          prompt: "A grab sample contains visible air bubbles and the bench reading differs from the online meter. What is the most defensible response?",
          choices: [
            "Average both readings to estimate the actual turbidity",
            "Remove the higher value from the operating record",
            "Record the discrepancy and verify sample quality under the plant procedure",
            "Report the lower value because the sample contained air",
          ],
          correct: 2,
          explanation: "Air can interfere with optical measurements. Keep the original observations and follow the approved verification and response process. Neither result can be dismissed on that evidence alone.",
        },
      ],
    },
    {
      title: "Calculate filter loading",
      objective: "Convert plant flow to gallons per minute and divide by the surface area actually filtering water.",
      paragraphs: [
        "Hydraulic loading measures flow per square foot of filter surface. Divide gallons per minute (gpm) by active area in square feet (ft²). For a rectangular bed, multiply length by width. Media depth matters for other calculations but does not enter surface area.",
        "One million gallons per day (MGD) means 1,000,000 gallons divided by 1,440 minutes. Keep the unrounded value until the end. If equal filters split the flow evenly, total flow divided by total active area gives the rate on each bed. With uneven flow, use each filter’s own flow and area.",
        "A daily total gives an average. Check short-interval data when investigating a peak, especially during backwash or an outage. Compare your results with the facility’s approved design and operating criteria. Follow the plant’s procedures for any operational decision.",
      ],
      example: {
        problem: "A plant treats 2.16 MGD at a steady rate. Three equal filters each measure 10 ft by 20 ft. What happens to average loading when one goes offline and total flow stays constant?",
        steps: [
          "Convert the flow. 2,160,000 ÷ 1,440 = 1,500 gpm.",
          "With three beds online, active area is 3 × 10 × 20 = 600 ft². Loading is 1,500 ÷ 600 = 2.5 gpm/ft².",
          "With two beds online, area drops to 400 ft². Loading becomes 1,500 ÷ 400 = 3.75 gpm/ft².",
          "The increase is (3.75 − 2.5) ÷ 2.5 × 100 = 50%.",
        ],
        takeaway: "Losing one-third of the area increases the rate on the remaining beds by one-half when the total flow stays the same.",
      },
      questions: [
        {
          prompt: "A flow report shows a steady 1.08 MGD. What is the equivalent flow in gallons per minute?",
          choices: ["450 gpm", "720 gpm", "750 gpm", "1,080 gpm"],
          correct: 2,
          explanation: "Convert 1.08 million gallons to 1,080,000 gallons. Divide by 24 × 60 = 1,440 minutes to obtain 750 gpm.",
        },
        {
          prompt: "Two active filters each measure 12 ft by 15 ft. They split 900 gpm equally. What is the loading on each bed?",
          choices: ["1.25 gpm/ft²", "2.50 gpm/ft²", "5.00 gpm/ft²", "6.25 gpm/ft²"],
          correct: 1,
          explanation: "Each bed has 180 ft² and receives 450 gpm. Dividing 450 by 180 gives 2.50 gpm/ft². Using the entire plant flow on one bed doubles the answer.",
        },
        {
          prompt: "Two 150 ft² filters handle 900 gpm in total. Filter A receives 540 gpm. What is Filter A’s actual loading?",
          choices: ["3.6 gpm/ft²", "2.4 gpm/ft²", "3.0 gpm/ft²", "6.0 gpm/ft²"],
          correct: 0,
          explanation: "Use Filter A’s own flow. 540 ÷ 150 = 3.6 gpm/ft². The combined average of 3.0 gpm/ft² conceals the unequal split.",
        },
        {
          prompt: "A 200 ft² filter averages 400 gpm for the day. Its highest recorded one-minute flow is 700 gpm. Which rate describes that peak minute?",
          choices: ["1.50 gpm/ft²", "2.00 gpm/ft²", "2.75 gpm/ft²", "3.50 gpm/ft²"],
          correct: 3,
          explanation: "The peak minute used 700 gpm, so 700 ÷ 200 = 3.50 gpm/ft². The daily average would give only 2.00 gpm/ft².",
        },
      ],
    },
  ],
  sources: [
    { title: "MDE · Board forms and current exam schedule", url: "https://mde.maryland.gov/programs/permits/environmentalboards/pages/bww.aspx" },
    { title: "MDE · Water treatment plant classes", url: "https://mde.maryland.gov/programs/permits/EnvironmentalBoards/Documents/BWW-Classification_ofWaterTreatementPlants.pdf" },
    { title: "Maryland · Classification and authority, Tables 3 and 7", url: "https://regs.maryland.gov/us/md/exec/comar/26.06.01.16" },
    { title: "Maryland · Operator certificates and experience", url: "https://regs.maryland.gov/us/md/exec/comar/26.06.01.06" },
    { title: "Maryland · Exam eligibility and scope", url: "https://regs.maryland.gov/us/md/exec/comar/26.06.01.10" },
    { title: "MDE · Operator exam application", url: "https://mde.maryland.gov/programs/permits/EnvironmentalBoards/Documents/WWSO-Operator-Exam-Application.pdf" },
    { title: "MDE · Exam registration and acceptance", url: "https://mde.maryland.gov/programs/permits/EnvironmentalBoards/Documents/WWSO-ExamSchedule.pdf" },
    { title: "EPA · Turbidity and filter assessment, Chapters 3–5", url: "https://www.epa.gov/sites/default/files/2020-06/documents/swtr_turbidity_gm_final_508.pdf" },
  ],
};

export default lesson;
