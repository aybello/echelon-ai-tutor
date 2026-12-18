import type { WastewaterGuide } from "./types";

export const treatmentGuides: WastewaterGuide[] = [
  {
    state: "CT",
    stream: "wastewater-treatment",
    credential: "Municipal wastewater operator · Classes I–IV",
    status: "state",
    scope: "Connecticut DEEP offers an operator-in-training path for Classes I–III. You can apply for the exam once you meet the education requirement, even if you still need operating experience.",
    nextStep: "Check the education and experience requirements for your class on the DEEP fact sheet. Follow the current exam notice for application dates.",
    source: {
      title: "Connecticut DEEP operator certification fact sheet",
      url: "https://portal.ct.gov/deep/municipal-wastewater/wastewater-treatment-plant-operator-certification-fact-sheet",
    },
    questions: [
      {
        prompt: "An applicant passes the Connecticut Class II exam through the operator-in-training path. What must the applicant document within five years of passing?",
        choices: [
          "A second passing score on the Class II exam",
          "Completion of the Class II operating experience requirement",
          "An upgrade of the facility to Class III",
          "A separate collection system certificate",
        ],
        correct: 1,
        explanation: "DEEP allows Class I–III trainees to take the exam early. To receive the certificate, the trainee must show that they completed the required experience within five years of passing.",
      },
      {
        prompt: "A primary clarifier treats 1.5 million gallons per day. Suspended solids drop from 220 to 80 mg/L. Assuming equal inlet and outlet flows, how many pounds of solids does it remove per day? Use 8.34 lb per million gallons per mg/L.",
        choices: ["1,001 lb/day", "2,752 lb/day", "1,168 lb/day", "1,751 lb/day"],
        correct: 3,
        explanation: "Subtract the outlet concentration from the inlet concentration. The drop is 220 − 80 = 140 mg/L. The removed load is 1.5 × 140 × 8.34 = 1,751.4 lb/day.",
      },
      {
        prompt: "After a storm, one of two identical primary clarifiers carries twice the flow of the other. Its effluent has more suspended solids. Which observation would best explain the uneven flow?",
        choices: [
          "The inlet splitter sends more water over one side at the same upstream level",
          "Both sludge collectors complete a rotation in the same time",
          "Both tanks receive wastewater at the same temperature",
          "The common influent sampler records a higher solids concentration",
        ],
        correct: 0,
        explanation: "A biased splitter directs more flow to one tank. With equal surface areas, the tank receiving twice the flow also has twice the surface overflow rate, making it harder for slower-settling particles to stay in the tank.",
      },
    ],
  },
  {
    state: "MA",
    stream: "wastewater-treatment",
    credential: "Municipal, industrial and combined certification",
    status: "state",
    scope: "Massachusetts separates municipal and industrial exams through Grade 4. Grades 5C and 6C cover both tracks. Experienced 6C operators can apply to the Board for Grade 7.",
    nextStep: "Match your facility’s treatment processes to the municipal or industrial track. Check NEIWPCC’s grade requirements before choosing an exam.",
    source: {
      title: "NEIWPCC Massachusetts certification guide (PDF)",
      url: "https://neiwpcc.org/wp-content/uploads/2026/11/Becoming-a-Certified-Wastewater-Operator-in-Massachusetts-2026.pdf",
    },
    questions: [
      {
        prompt: "An operator preparing for Grade 3 works at a metal finishing plant that adjusts pH and precipitates metals. Which Massachusetts exam fits these processes?",
        choices: ["Municipal 3M", "Combined 5C", "Industrial 3I", "Industrial 4I"],
        correct: 2,
        explanation: "Massachusetts places physical and chemical processes such as metals removal in the industrial track. At Grade 3, that is 3I. Combined certification begins at 5C.",
      },
      {
        prompt: "An equalization tank receives 180 gallons per minute for 45 minutes. Its discharge pump runs continuously at 120 gallons per minute. How much additional water accumulates?",
        choices: ["2,700 gallons", "5,400 gallons", "8,100 gallons", "13,500 gallons"],
        correct: 0,
        explanation: "Only the flow difference goes into storage. The tank gains 180 − 120 = 60 gallons each minute, or 60 × 45 = 2,700 gallons.",
      },
      {
        prompt: "The final pH monitor shows a sudden jump after maintenance. A calibrated portable meter on a fresh sample at the same point shows no change. Which check would best test the online reading?",
        choices: [
          "Average the two readings and compare the result with yesterday’s mean",
          "Measure the pH of the raw influent to estimate the final pH",
          "Wait for the daily composite sample and measure its pH",
          "Inspect the online probe and check its response in fresh standard buffers",
        ],
        correct: 3,
        explanation: "Standard buffers have known pH values. Checking probe condition and response against those values helps isolate a measurement problem. A composite sample can mask a brief change.",
      },
    ],
  },
  {
    state: "ME",
    stream: "wastewater-treatment",
    credential: "Biological, physical/chemical and spray irrigation",
    status: "state",
    scope: "Maine has Biological Grades 1–5, Physical/Chemical Grades 1–2 and Spray Irrigation Treatment System Grades 1–2. The Department of Environmental Protection assigns each plant a classification.",
    nextStep: "Confirm your plant’s assigned category and grade. Use sections 3 and 7 of Chapter 531 to check the plant classification and operator qualifications.",
    source: {
      title: "Maine DEP Chapter 531 certification rules (PDF)",
      url: "https://neiwpcc.org/wp-content/uploads/2024/09/Maine-DEP-2023-Ch531-Rules-Regs.pdf",
    },
    questions: [
      {
        prompt: "A municipal lagoon in Maine treats domestic wastewater and sprays treated effluent on land. Which classification does Chapter 531 assign to this type of lagoon?",
        choices: ["Spray Irrigation 1", "Spray Irrigation 2", "Physical/Chemical", "Biological"],
        correct: 3,
        explanation: "Section 3 assigns municipal and quasi-municipal ponds and lagoons treating domestic wastewater to the Biological category. The spray discharge method alone does not determine the certification track.",
      },
      {
        prompt: "A spray system applies 162,900 gallons uniformly over 12 acres. What depth of water does that represent? Use 27,150 gallons per acre-inch.",
        choices: ["0.25 inch", "0.50 inch", "2.00 inches", "6.00 inches"],
        correct: 1,
        explanation: "Divide 162,900 by 27,150 to get 6 acre-inches. Across 12 acres, the average depth is 6 ÷ 12 = 0.50 inch.",
      },
      {
        prompt: "Lagoon effluent looks green on sunny afternoons. Total suspended solids increase, but the filtered sample is clear. Which test would most directly show whether algae account for the increase?",
        choices: [
          "Compare dissolved chloride levels before and after the lagoon",
          "Measure the depth of settled sludge at the inlet",
          "Examine the suspended material under a microscope for algal cells",
          "Measure the conductivity of the filtered sample",
        ],
        correct: 2,
        explanation: "Microscopy can reveal whether algal cells dominate the particles leaving the lagoon. Clear filtrate suggests suspended material, but color and filtration alone cannot identify those particles.",
      },
    ],
  },
  {
    state: "NH",
    stream: "wastewater-treatment",
    credential: "Wastewater treatment operator · Grades I–IV",
    status: "state",
    scope: "New Hampshire offers operator-in-training status at every grade. You may take the written exam with less experience if you can meet the full experience requirement within three years and satisfy the other eligibility rules.",
    nextStep: "Find Env-Wq 304.05–304.08 in the state rules. Compare the experience needed to sit for the exam with the experience and education needed for full certification.",
    source: {
      title: "New Hampshire wastewater operator rules, Env-Wq 304",
      url: "https://gc.nh.gov/rules/state_agencies/env-wq300.html",
    },
    questions: [
      {
        prompt: "A New Hampshire applicant meets all Grade I education requirements but has no operating experience. What does Env-Wq 304 allow?",
        choices: [
          "Take the Grade I exam and work toward the experience required for full certification",
          "Receive full Grade I certification immediately after passing the exam",
          "Apply for Grade II certification on the strength of the Grade I exam",
          "Take the Grade I exam only after a full year of operating experience",
        ],
        correct: 0,
        explanation: "Grade I has no operating experience minimum to sit for the exam. Table 304.1 lists one year for full certification. An operator-in-training needs supervisor verification of completed experience.",
      },
      {
        prompt: "A basin has an effective volume of 300,000 gallons. Water passes through at a steady 1.8 million gallons per day with no recycle. What is the theoretical detention time?",
        choices: ["0.17 hour", "6 hours", "4 hours", "8 hours"],
        correct: 2,
        explanation: "Divide 300,000 gallons by 1,800,000 gallons per day to get 1/6 day. Multiply by 24 hours per day to get 4 hours.",
      },
      {
        prompt: "As an aeration basin cools in winter, effluent ammonia rises. Dissolved oxygen, pH and influent ammonia load remain steady. Which operating record would help assess whether the plant is retaining nitrifiers long enough?",
        choices: [
          "Daily head loss across the influent bar screen",
          "Aeration system solids inventory and daily solids losses in waste sludge and effluent",
          "Weekly grit volume and grit pump run time",
          "Daily UV intensity and lamp cleaning frequency",
        ],
        correct: 1,
        explanation: "Nitrifiers grow more slowly in colder water. Dividing the solids inventory by daily solids losses estimates solids retention time, which helps assess whether slow-growing organisms can remain in the process.",
      },
    ],
  },
  {
    state: "TN",
    stream: "wastewater-treatment",
    credential: "Grades I–IV and Biological/Natural systems",
    status: "state",
    scope: "Tennessee has a separate Biological/Natural System Operator credential for facilities that rely mainly on natural biological treatment. Other treatment plants fall under Grades I–IV.",
    nextStep: "Confirm your plant’s classification under Rule 0400-49-01-.08. Then check the operator qualifications in Rule .09 for that specific classification.",
    source: {
      title: "Tennessee operator certification rules, sections .08 and .09 (PDF)",
      url: "https://publications.tnsosfiles.com/rules/0400/0400-49/0400-49-01.20210711.pdf",
    },
    questions: [
      {
        prompt: "A Tennessee facility relies mainly on a constructed wetland for treatment. Which operator qualification should an applicant check first under the state’s classification rules?",
        choices: [
          "Grade I Collection System Operator",
          "Grade II Wastewater Treatment Plant Operator",
          "Biological/Natural System Operator",
          "Grade IV Wastewater Treatment Plant Operator",
        ],
        correct: 2,
        explanation: "Rule .08 lists constructed wetlands among systems that use natural biological treatment. Rule .09 sets separate qualifications for the Biological/Natural System Operator credential.",
      },
      {
        prompt: "A rectangular stabilization pond has a surface area of 4 acres and a uniform working depth of 5 feet. About how many gallons does it hold? Use 325,851 gallons per acre-foot.",
        choices: ["1.30 million", "1.63 million", "2.93 million", "6.52 million"],
        correct: 3,
        explanation: "The working volume is 4 acres × 5 feet = 20 acre-feet. Multiplying by 325,851 gives 6,517,020 gallons, about 6.52 million gallons.",
      },
      {
        prompt: "In a sunny, algae-rich facultative pond without mechanical aeration, when would a surface dissolved oxygen reading most likely capture the daily low?",
        choices: ["Just before sunrise", "At solar noon", "In late afternoon", "Just after sunset"],
        correct: 0,
        explanation: "Overnight, respiration consumes oxygen while photosynthesis stops. The daily low often occurs near dawn, before sunlight restores oxygen production.",
      },
    ],
  },
];
