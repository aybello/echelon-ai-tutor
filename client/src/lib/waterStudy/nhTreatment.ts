import type { WaterLesson } from "./types";

const lesson: WaterLesson = {
  title: "New Hampshire water treatment",
  summary: "Choose a certification route, classify treatment facilities and use flow, filter and inspection records to explain what happened on a shift.",
  boundary: "Independent practice for treatment Grades I–IV. Grade I-A combines treatment and distribution for qualifying small systems. This study material carries no certification or renewal credit and makes no claim of an official exam match.",
  authority: "New Hampshire Department of Environmental Services (NHDES)",
  nextStep: "Bring the plant classification, your operating history and education records to NHDES. Confirm the grade, application deadline and current study outline before scheduling.",
  table: {
    title: "Initial treatment classification",
    headings: ["Grade", "Treatment points"],
    rows: [
      ["I-A", "Below 16 with qualifying system conditions"],
      ["I", "0–30, excluding I-A"],
      ["II", "31–55"],
      ["III", "56–75"],
      ["IV", "76 or more"],
    ],
    note: "Env-Dw 502.14, Table 502-3. Check the source, fire protection and small-system criteria first. NHDES can adjust the grade under 502.15.",
  },
  units: [
    {
      title: "Match your application to the job",
      objective: "Tell an operator-in-training exam application apart from a request for full certification.",
      paragraphs: [
        "A new hire at a Grade I treatment plant has a high school diploma and no operating time. Under Env-Dw 502.23, the hire may apply for the Grade I operator-in-training (OIT) exam without proof of prior experience. Passing gives OIT status. NHDES issues the full certificate after receiving evidence that the experience requirement is met.",
        "For full certification, Table 502-5 starts with a high school diploma or equivalency. The ordinary operating experience requirements for Grades I through IV are 1, 3, 4 and 6 years respectively. Grades III and IV also require 2 and 4 years of qualifying post-secondary education respectively. Check 502.21–22 for education and substitution rules. At least half the required experience must be actual operation at a facility no more than one grade below the target grade.",
        "Grade I-A uses a separate combined application. Its baseline experience route is six months of operation or completion of the department’s Small System Operation course, along with the education requirement. For other grades, document duties and dates with your employer. File at least one month before the exam under RSA 332-E:4. Check the current filing instructions with NHDES.",
      ],
      example: {
        problem: "A Grade III applicant has 30 months at a Grade I plant and 18 months at a Grade II plant. Assume full-time qualifying duties, no substitutions and all education requirements met. What is missing?",
        steps: [
          "Convert four years to 48 months. The record totals 30 + 18 = 48 months.",
          "At least 48 × 0.50 = 24 months must be at Grade II or higher.",
          "Only 18 months meet the grade condition. The shortfall is 24 − 18 = 6 months at the qualifying level.",
        ],
        takeaway: "Keep a separate subtotal for experience at the required complexity. A sufficient overall total can hide a grade shortfall.",
      },
      questions: [
        {
          prompt: "A trainee meets the education requirements for treatment Grade I but has never operated a plant. Which application fits the experience rule?",
          choices: ["Grade I full certification", "Grade II full certification", "Grade I OIT examination", "Grade I-A by reciprocity"],
          correct: 2,
          explanation: "Env-Dw 502.23(b) allows the Grade I OIT examination without proof of prior experience. Passing and documenting experience are separate milestones.",
        },
        {
          prompt: "Without substitutions, how much of the six years required for Grade IV must involve actual operation at a Grade III or higher facility?",
          choices: ["36 months", "18 months", "24 months", "48 months"],
          correct: 0,
          explanation: "Grade III is one grade below IV. Half of 6 × 12 months is 36 months at that level or higher under 502.20(b).",
        },
        {
          prompt: "A combined Grade I-A applicant meets the education requirement. What can satisfy the experience alternative in Table 502-5?",
          choices: ["A passed Grade I practice examination", "An employer’s distribution safety course", "A municipal operator appointment", "The state Small System Operation course"],
          correct: 3,
          explanation: "The table names the department’s course as an alternative to six months of operator experience. A commercial practice score has no such effect.",
        },
        {
          prompt: "An operator has an exam date and a signed employer statement. What filing interval does RSA 332-E:4 set for submitting the application?",
          choices: ["At least two weeks before the exam", "At least one month before the exam", "Within one week of the exam date", "Within ten days after registration"],
          correct: 1,
          explanation: "The statutory deadline is one month before the examination. Check the current instructions early enough to resolve missing documentation.",
        },
      ],
    },
    {
      title: "Score a plant with several sources",
      objective: "Calculate a treatment score and combine classifications across separate facilities.",
      paragraphs: [
        "Start a separate worksheet for each location. Under Env-Dw 502.12, Table 502-2, compare the design average-day flow with the peak month’s average daily flow. Use the larger figure for the size factor. Count one point per 0.5 million gallons per day (MGD), up to 20 points.",
        "The supply source contributes 10 points for surface water, 8 for groundwater under the direct influence of surface water and zero for ordinary groundwater. Untreated groundwater alone is considered distribution for certification purposes. For a treated source, include all applicable process and water quality factors. If the same process fits two categories, use its higher value once.",
        "Screen for Grade I-A before using Grade I. Below 16 points, a community system without fire protection can qualify if it serves fewer than 500 people or has fewer than 200 connections. A non-transient non-community system without fire protection can qualify below 16 points regardless of size. For separate treatment locations the highest facility grade determines the system grade, subject to an NHDES adjustment.",
      ],
      example: {
        problem: "A surface water plant has design flow of 2.0 MGD, peak-month average flow of 3.0 MGD and 40 points from factors other than size and source. A second treated site scores 29 points and does not qualify for I-A. What is the initial system grade?",
        steps: [
          "Use 3.0 MGD for the size calculation. Divide by 0.5 MGD per point to get 6 points.",
          "Add 6 for size, 10 for the surface source and 40 for the other factors. The first plant scores 56, at the start of Grade III.",
          "The other site is Grade I. Use the higher grade, III, for the system.",
        ],
        takeaway: "A single point at the 55–56 boundary changes the result. Check the flow period before carrying the score forward.",
      },
      questions: [
        {
          prompt: "A plant’s design average is 9 MGD and its peak month averages 11 MGD. How many points go in the size row?",
          choices: ["18", "20", "22", "40"],
          correct: 1,
          explanation: "The larger flow gives 11 ÷ 0.5 = 22. Table 502-2 caps the size row at 20 points.",
        },
        {
          prompt: "A well supplies groundwater with no treatment at all. How should this source be treated for operator classification under 502.14(c)?",
          choices: ["Grade I-A treatment", "Grade I treatment", "A treatment site with zero points", "A distribution system"],
          correct: 3,
          explanation: "The untreated groundwater provision applies before a treatment score is calculated. A separate treated supply would need its own review.",
        },
        {
          prompt: "A worksheet has 49 points before one process that fits both a 4-point and a 6-point category. What total and initial grade apply?",
          choices: ["53 points, Grade II", "59 points, Grade III", "55 points, Grade II", "56 points, Grade III"],
          correct: 2,
          explanation: "Use the higher value once under 502.14(e). Adding 6 to 49 gives 55, the last point in Grade II.",
        },
        {
          prompt: "A town’s two separate treatment facilities score 43 and 36 points. Neither has an adjustment. How does the town classify the overall system?",
          choices: ["Grade II from the higher site grade", "Grade IV from the combined points", "Grade I from the difference in scores", "Grade III from one upgrade for two sites"],
          correct: 0,
          explanation: "Each site falls within 31–55 points. The higher of the two facility grades is II, even though the point totals would add to 79.",
        },
      ],
    },
    {
      title: "Read a filter run before a backwash",
      objective: "Relate flow per unit area to differential pressure and the plant’s approved backwash controls.",
      paragraphs: [
        "A small community groundwater system without street hydrant fire protection has two parallel filters. The operator sees rising inlet pressure while outlet pressure stays steady. The difference between those gauges is the pressure drop across the filter. Compare readings at similar flows and valve positions, and check the instruments before attributing a change to the media.",
        "Hydraulic loading is the flow in gallons per minute (gpm) divided by active filter area in square feet. Use the area of units actually filtering. When one unit is out, check whether the remaining unit can handle the proposed flow within the approved design. Confirm any change against the approved operating procedure.",
        "For small community systems subject to Env-Dw 405.23(c), required backwash controls use treated volume, differential pressure or contaminant breakthrough as the trigger. The rule excludes filter run time as a trigger and requires controls that minimize backwash waste. Check the approved operating manual for the site’s criteria and response to a water quality change.",
      ],
      example: {
        problem: "Two 30 ft² filters split 120 gpm equally. One will be offline. At the same total flow, how would the remaining filter’s loading compare with a hypothetical approved limit of 3 gpm/ft²?",
        steps: [
          "With both filters, 120 ÷ (30 + 30) = 2 gpm/ft².",
          "With one filter, 120 ÷ 30 = 4 gpm/ft². That exceeds the example limit.",
          "At 3 gpm/ft² the single filter could carry 3 × 30 = 90 gpm. The proposed flow is 30 gpm above that amount.",
        ],
        takeaway: "Raise the capacity conflict before the outage. Check the actual plant limits and approved contingency plan.",
      },
      questions: [
        {
          prompt: "The inlet and outlet gauges at the same elevation read 48 and 39 psi. What pressure drop should the operator compare with the previous run?",
          choices: ["87 psi", "39 psi", "48 psi", "9 psi"],
          correct: 3,
          explanation: "Subtract outlet pressure from inlet pressure. The drop is 48 − 39 = 9 psi. Compare it with a reading at a similar flow.",
        },
        {
          prompt: "Three 25 ft² units are installed. One is isolated and the other two share 150 gpm equally. What is the average loading on the active filters?",
          choices: ["2 gpm/ft²", "3 gpm/ft²", "6 gpm/ft²", "1.5 gpm/ft²"],
          correct: 1,
          explanation: "The two online units have 50 ft² of active area. Dividing 150 gpm by 50 ft² gives 3 gpm/ft².",
        },
        {
          prompt: "Which proposed control signal fits the backwash design rule for a small community plant under Env-Dw 405.23(c)?",
          choices: ["Measured volume through the filter", "Elapsed hours in the current run", "Number of scheduled operator shifts", "Days since the previous backwash"],
          correct: 0,
          explanation: "Treated volume is an accepted trigger. Other accepted triggers include differential pressure and contaminant breakthrough. The other choices measure elapsed time.",
        },
        {
          prompt: "The pressure drop rose as flow increased from 75 to 110 gpm. Which record best tests whether resistance has changed over successive runs?",
          choices: ["Daily totals for finished water", "Run lengths on the other filter", "Gauge pairs at comparable flows", "Pump starts on each calendar day"],
          correct: 2,
          explanation: "Higher flow can increase the drop across the same media. Matching flows and verified gauge readings make the resistance comparison more useful.",
        },
      ],
    },
    {
      title: "Reconstruct a day’s production",
      objective: "Check inspection coverage and reconcile a meter total with the shift record.",
      paragraphs: [
        "A supervisor is covering two sites during a winter storm. Under the usual Env-Dw 503.11 schedule, a surface water filtration facility needs inspection each day by a certified operator. A separate groundwater treatment process with mechanical chemical addition needs inspection at least every seven days. A remote alarm alone does not change the schedule. The department can approve a reduction with conditions.",
        "At a community system where a knowledgeable, noncertified employee performs the permitted mechanical-feed inspections, a certified operator must also inspect the system and review those records at least every 30 days under 503.12. Keep the daily certified inspection requirement for the surface water facility separate.",
        "Each inspection record must identify who attended, when and what they found. Include available meter readings, pump hours, treatment parameters, chemical quantities and analytical results under 503.13. Log maintenance affecting quality or supply. Compare readings over the same time window and preserve the original entries when investigating a disagreement.",
      ],
      example: {
        problem: "At 07:00 on successive days a totalizer reads 614,200 and 746,200 gallons. A pump ran 11 hours at a logged average of 200 gpm. Do the two estimates agree?",
        steps: [
          "Subtract the first totalizer reading from the second. The meter recorded 132,000 gallons.",
          "Convert the pump run time to 11 × 60 = 660 minutes.",
          "Multiply 660 minutes by 200 gpm to obtain 132,000 gallons. The two figures agree for that interval.",
        ],
        takeaway: "Matching totals support the production record. They do not verify the treatment test results or replace the inspection.",
      },
      questions: [
        {
          prompt: "A surface water filtration facility has no approved inspection reduction. Which staffing plan meets the routine inspection requirement?",
          choices: ["A certified operator visits daily", "A supervisor visits every seven days", "A trainee visits and files a daily log", "A technician checks alarms each day"],
          correct: 0,
          explanation: "Env-Dw 503.11(a)(6) requires daily inspection, and 503.12(a)(2) requires a certified operator for this facility.",
        },
        {
          prompt: "A qualified noncertified employee performs the permitted weekly inspection of a community well’s mechanical feed process. When must the certified operator also inspect and review the records under the standard schedule?",
          choices: ["At least every 90 days", "At least every six months", "At least every 30 days", "At least every 12 months"],
          correct: 2,
          explanation: "Env-Dw 503.12(c)(1) sets a 30-day maximum interval for this certified inspection and review. The seven-day process checks still apply.",
        },
        {
          prompt: "A flowmeter records 54,000 gallons over a pump run of 4 hours 30 minutes. What average pumping rate is consistent with the meter?",
          choices: ["225 gpm", "200 gpm", "120 gpm", "300 gpm"],
          correct: 1,
          explanation: "The pump ran for 270 minutes. Divide 54,000 gallons by 270 minutes to obtain 200 gpm.",
        },
        {
          prompt: "The relief operator records a test method and writes “within range” even though numerical readings are available. Which addition completes the analytical portion of the record?",
          choices: ["The annual production estimate", "The next inspection deadline", "The instrument purchase date", "The measured results of each test"],
          correct: 3,
          explanation: "Env-Dw 503.13(a)(4) calls for a description of the analytical tests and all results. The measured values let the next operator examine trends.",
        },
      ],
    },
  ],
  sources: [
    { title: "New Hampshire Env-Dw 502 and 503 · Certification, classification and inspections", url: "https://www.gc.nh.gov/rules/state_agencies/env-dw500.html" },
    { title: "New Hampshire Env-Dw 405.01 and 405.23 · Small community system design", url: "https://www.gc.nh.gov/rules/state_agencies/env-dw400.html" },
    { title: "New Hampshire RSA 332-E · Applications and examinations", url: "https://gc.nh.gov/rsa/html/XXX/332-E/332-E-mrg.htm" },
  ],
};

export default lesson;
