import type { WaterLesson } from "./types";

const lesson: WaterLesson = {
  title: "Virginia water distribution operations",
  summary: "Compare Waterworks Classes 5 and 6, document distribution experience and work through pressure and backflow calls.",
  boundary: "Virginia considers distribution operations and maintenance experience for Waterworks Classes 5 and 6. We could not verify a separate state distribution license or a WPI distribution exam equivalent. This independent practice gives no licensing or training credit.",
  authority: "Virginia Department of Professional and Occupational Regulation (DPOR)",
  nextStep: "Check the Virginia Department of Health (VDH) classification with the owner. Ask the DPOR licensing board which experience qualifies and which exam materials apply. Use the Virginia class on your approval when scheduling.",
  table: {
    title: "Class 5 and 6 field guide",
    headings: ["Check", "Virginia rule"],
    rows: [
      ["Class 5", "400 or more people served, within the allowed process scope"],
      ["Class 6", "Fewer than 400 people served, within the same process scope"],
      ["No treatment", "Operator attendance at least twice a month"],
      ["With treatment", "Operator attendance at least once a week"],
      ["Class 5 license", "Covers Class 5 and Class 6 waterworks"],
      ["Class 6 license", "Covers Class 6 waterworks only"],
    ],
    note: "12VAC5-590-461 and 18VAC160-30-370. Verify the VDH designation and any site-specific attendance requirements. The population cutoffs apply only after you check the treatment processes.",
  },
  units: [
    {
      title: "Read the waterworks classification",
      objective: "Use the process list and people served to check a facility class, then choose suitable operator coverage.",
      paragraphs: [
        "Start with the waterworks designation. Virginia’s usual protocol covers community and nontransient noncommunity systems, including those that buy finished water from another supplier. VDH can assign a different class. A transient noncommunity system usually remains unclassified unless VDH determines otherwise.",
        "Classes 5 and 6 can supply water without treatment. They also allow hypochlorination, corrosion control with calcite or magnesium oxide contactors or solution feed excluding caustic soda, and sequestration by solution feed. A different process, such as ion exchange, takes you outside this ordinary screening rule.",
        "Base the population check on the number of people served. Then check the license of the person on duty. A lower class number represents a higher license. Attendance must allow time for operations, monitoring and maintenance. Seek a VDH determination before reducing attendance.",
      ],
      example: {
        problem: "A community buys finished water and provides no treatment. It serves 360 residents. A new development adds 40 residents. Which class and staffing question should the owner raise?",
        steps: [
          "With no treatment, the usual Class 5 and 6 population test applies.",
          "360 + 40 = 400 people. The Class 5 range begins at exactly 400.",
          "Confirm the updated designation with VDH. If the waterworks becomes Class 5, an operator holding only a Class 6 license cannot cover it.",
        ],
        takeaway: "A small population change can affect license coverage even when the treatment and attendance schedule stay the same.",
      },
      questions: [
        {
          prompt: "A community waterworks serves 395 people through 158 connections and uses hypochlorination only. Which class fits the ordinary Virginia criteria, assuming no special designation?",
          choices: ["Class 6", "Class 5", "Class 4", "Class 3"],
          correct: 0,
          explanation: "Hypochlorination fits the allowed processes. The population is below 400, so the usual class is 6. The 158 connections are not the population count.",
        },
        {
          prompt: "A 240-person waterworks plans a process change. Which proposal falls outside the usual Class 5 and 6 process list?",
          choices: ["A calcite contactor", "Solution-fed sequestration", "Caustic soda feed", "Hypochlorination"],
          correct: 2,
          explanation: "The Class 5 and 6 corrosion control provision specifically excludes caustic soda. The owner should confirm the classification and staffing implications with VDH.",
        },
        {
          prompt: "A Class 5 waterworks starts hypochlorination. With no attendance alternative in force, what is the minimum operator attendance frequency?",
          choices: ["Once per month", "Twice per month", "Once every two weeks", "Once per week"],
          correct: 3,
          explanation: "Hypochlorination counts as treatment. Class 5 and 6 waterworks providing treatment require at least weekly attendance. Twice a month applies when there is no treatment.",
        },
        {
          prompt: "A relief operator holds a valid Virginia Class 5 waterworks license. Which pair of designated facilities is within that license’s operating scope?",
          choices: ["Classes 3 and 4", "Classes 5 and 6", "Classes 4 and 5", "Classes 4 and 6"],
          correct: 1,
          explanation: "Section 370 allows a Class 5 waterworks licensee to operate Class 5 and 6 facilities. A Class 4 facility requires a Class 4 or higher license.",
        },
      ],
    },
    {
      title: "Build an experience record",
      objective: "Separate qualifying work, examination approval and authority to operate.",
      paragraphs: [
        "Under 18VAC160-30-95, the Board considers experience operating and maintaining distribution systems only for Class 5 or 6 waterworks applicants. Work limited to nonoperating duties does not count. Document the facility, its class, the dates, hours, duties and the licensed operator who directly supervised the work.",
        "The supervisor must hold a waterworks license at least as high as the facility requires. That supervisor normally certifies the experience. If a licensed operator is unavailable to certify it, a facility owner’s representative with firsthand knowledge may certify it. The supervision requirement still applies.",
        "For either class, Table 1 in section 110 lists three months of experience with a high school diploma or equivalent and six months without one. The facility must be at the requested class or higher. Ask the Board about part-time credit. Once approved, an applicant has 24 months to pass before a new application is required. A provisional license alone does not authorize operation of a classified waterworks.",
      ],
      example: {
        problem: "A Class 5 applicant with a diploma records four full-time months at a Class 5 waterworks. Two months involved supervised distribution operations and two involved only billing. How much qualifying time appears in this record?",
        steps: [
          "Check the facility and supervisor licenses against the requested class.",
          "Exclude the two billing-only months. Four months minus two leaves two potentially qualifying months.",
          "The diploma route lists three months. This record appears one month short, subject to the Board’s review.",
        ],
        takeaway: "Keep dates and duties together. A job title or a payroll total alone does not show qualifying work.",
      },
      questions: [
        {
          prompt: "A trainee has documented only water distribution operations and maintenance. For which Virginia waterworks applications can the Board consider that experience?",
          choices: ["Classes 1 and 2", "Classes 3 and 4", "Classes 4 and 5", "Classes 5 and 6"],
          correct: 3,
          explanation: "Section 95(C) confines this experience route to Classes 5 and 6. The supervision, facility and duration requirements still apply.",
        },
        {
          prompt: "An applicant without a high school diploma or equivalent has four accepted full-time months at a Class 6 facility. How many additional qualifying months does the standard Class 6 route require?",
          choices: ["One month", "Two months", "Three months", "Six months"],
          correct: 1,
          explanation: "The route without a diploma or equivalent lists six months. Six required minus four accepted leaves two more.",
        },
        {
          prompt: "Which record best supports a Class 5 application based on distribution work?",
          choices: [
            "Payroll records showing twelve months in customer billing",
            "A list of pipe sizes maintained by an unrelated contractor",
            "Dated valve and pump duties certified by the qualified direct supervisor at a Class 5 facility",
            "A certificate for attending an introductory safety talk",
          ],
          correct: 2,
          explanation: "The certified record connects actual operating duties to a facility class, dates and qualified supervision. The Board determines whether the documented work meets its requirements.",
        },
        {
          prompt: "An applicant received Virginia examination approval 25 months ago and has yet to pass. What does section 70 require?",
          choices: [
            "Submit a new application under the current entry requirements",
            "Book another sitting under the original approval",
            "Renew the approval through the exam vendor",
            "Use the ten-year passing-score period to extend the original approval",
          ],
          correct: 0,
          explanation: "The Board requires a new application after 24 months without a passing score. Ten years is the validity period for an examination score already earned by passing.",
        },
      ],
    },
    {
      title: "Investigate a pressure drop",
      objective: "Estimate pressure at a high service connection and distinguish the reporting deadlines for different incidents.",
      paragraphs: [
        "Virginia requires at least 20 pounds per square inch gauge (psig) working pressure at every service connection. A good reading at a low pump station can hide a problem on a hill. Record where and when each reading was taken, the demand, tank level, pump status and any alarms.",
        "For water, a rise of 2.31 feet uses about 1 psi of pressure. For an uphill connection on a single supply path, subtract the elevation rise divided by 2.31 and any separate pressure losses from the upstream gauge reading. Check the result against actual measurements. An estimate cannot establish compliance.",
        "Follow the site emergency plan immediately. Under 12VAC5-590-570(B), the owner must report any critical equipment failure, critical equipment malfunction or contaminant release to the VDH office as soon as practicable and within two hours of discovery. A pressure drop below 20 psi unrelated to a critical equipment failure or malfunction must be reported within 24 hours. Escalate uncertain causes promptly. Reporting deadlines never justify delaying protective action.",
      ],
      example: {
        problem: "A gauge reads 46 psig. The service connection is 46.2 ft uphill. The estimated friction loss is 8 psi at the current flow. There is no booster between the points. Is the estimated pressure adequate?",
        steps: [
          "Convert the elevation rise to pressure loss. 46.2 ft ÷ 2.31 ft per psi = 20 psi.",
          "Subtract both losses. 46 − 20 − 8 = 18 psig at the connection.",
          "The estimate is 2 psi below the required minimum. Alert the responsible operator, check the connection promptly and follow the response plan.",
        ],
        takeaway: "Compare pressures at the same operating condition. A change in demand can change friction loss while the elevation stays fixed.",
      },
      questions: [
        {
          prompt: "A service connection sits 69.3 ft above the gauge. At 2.31 ft of water per psi, how much pressure does elevation alone consume?",
          choices: ["15 psi", "23.1 psi", "30 psi", "160 psi"],
          correct: 2,
          explanation: "Divide the rise by the head per psi. 69.3 ÷ 2.31 = 30 psi. This excludes friction losses.",
        },
        {
          prompt: "At peak demand an upstream gauge reads 42 psig. The service is 23.1 ft higher and friction accounts for 7 psi. Using 2.31 ft per psi and no added head, what is the estimated service pressure?",
          choices: ["25 psig", "32 psig", "35 psig", "45 psig"],
          correct: 0,
          explanation: "The rise costs 23.1 ÷ 2.31 = 10 psi. Subtract elevation and friction from the gauge reading to get 42 − 10 − 7 = 25 psig.",
        },
        {
          prompt: "A confirmed critical equipment failure is discovered at 8 a.m. The emergency response is underway. What is the latest reporting time under Virginia’s critical equipment rule?",
          choices: ["9 a.m. the same day", "10 a.m. the same day", "Noon the same day", "8 a.m. the next day"],
          correct: 1,
          explanation: "The owner must report as soon as practicable, with an outer limit of two hours after discovery. Two hours after 8 a.m. is 10 a.m.",
        },
        {
          prompt: "A service connection measures 18 psig. The owner confirms that no critical equipment failure, malfunction or contaminant release occurred. Which Virginia reporting rule applies to this pressure incident?",
          choices: [
            "Record it only in the annual summary",
            "Report only if the pressure reaches zero",
            "Report only if the drop lasts a full day",
            "Report the pressure incident to VDH within 24 hours",
          ],
          correct: 3,
          explanation: "The measured 18 psig is below the 20 psig minimum. Section 570(B)(2) includes low positive pressures. Follow the response plan immediately even if pressure recovers.",
        },
      ],
    },
    {
      title: "Recognize backflow risks",
      objective: "Identify the pressure mechanism, check containment records and distinguish assembly testing from plan review.",
      paragraphs: [
        "A cross-connection is an actual or potential pathway through which contamination can enter the water supply. Backpressure can drive flow toward the supply when downstream pressure exceeds supply pressure. Backsiphonage can occur when a pressure reduction creates a partial vacuum and a siphon effect.",
        "An elevated downstream pressure establishes a potential driving force. The flow path and the condition of the safeguards matter too. Record the location, equipment and pressure readings. Refer suspected contamination immediately through the utility’s response procedure. Follow the approved cross-connection control plan and use qualified personnel for testing and repairs.",
        "Under 12VAC5-590-600, the owner reviews the cross-connection control program and written plan at least every five years. Reduced pressure zone (RPZ), double check valve, double check detector and pressure vacuum breaker assemblies require testing after initial installation, immediately after repair or relocation and annually thereafter.",
      ],
      example: {
        problem: "At a customer connection, the utility side reads 48 psig and the customer’s process line reads 63 psig at the same elevation. A maintenance report says the RPZ assembly was moved yesterday. What should the operator check?",
        steps: [
          "Compare the two readings. 63 − 48 = 15 psi more pressure on the customer side.",
          "If the lines communicate, the pressure difference could drive backflow toward the supply. Check the approved safeguards and escalate any suspected incident.",
          "Look for a qualified test immediately after relocation. A passing test from before the move does not cover the relocated assembly.",
        ],
        takeaway: "A pressure difference indicates risk. Establish whether a pathway exists and whether protection is effective before drawing conclusions about actual flow.",
      },
      questions: [
        {
          prompt: "At the same elevation, a customer line reads 58 psig and the supply reads 43 psig. If an unprotected pathway connects them, what force favors flow toward the supply?",
          choices: ["A 15 psi supply advantage", "A 15 psi downstream advantage", "A 43 psi downstream advantage", "A 101 psi supply advantage"],
          correct: 1,
          explanation: "Subtract supply pressure from downstream pressure. The 58 − 43 = 15 psi difference favors backpressure backflow if a pathway exists.",
        },
        {
          prompt: "During a pressure loss, a partial vacuum develops in a service line connected to a submerged hose. Which mechanism could draw liquid back into the line?",
          choices: ["Water hammer", "Thermal expansion", "Backpressure from a booster", "Backsiphonage"],
          correct: 3,
          explanation: "A supply pressure reduction that creates a partial vacuum and siphon effect is the defining condition for backsiphonage.",
        },
        {
          prompt: "An RPZ assembly passed its annual test last month. A qualified crew repaired the assembly today. When does the repair trigger a new test?",
          choices: ["Immediately after the repair", "At the next monthly inspection", "At the next annual test date", "When the written plan is reviewed"],
          correct: 0,
          explanation: "Virginia requires an immediate test after a repair or relocation of the listed assemblies. The earlier annual result predates the repair.",
        },
        {
          prompt: "A Virginia owner reviewed the cross-connection control program and written plan in March 2024. Assuming no earlier review is needed, when is the next review due at the latest?",
          choices: ["March 2025", "March 2027", "March 2029", "March 2034"],
          correct: 2,
          explanation: "The maximum review interval is five years. March 2024 plus five years is March 2029. The annual assembly testing schedule is a separate obligation.",
        },
      ],
    },
  ],
  sources: [
    { title: "Virginia DPOR · Waterworks applications and exams", url: "https://www.dpor.virginia.gov/Boards/WWWOOSSP" },
    { title: "VDH · Waterworks training and licensure", url: "https://www.vdh.virginia.gov/drinking-water/training-opportunities-landing-page/" },
    { title: "18VAC160-30 · Examination, qualifying experience and license scope", url: "https://law.lis.virginia.gov/admincodefull/title18/agency160/chapter30/" },
    { title: "12VAC5-590-461 · Classification and attendance", url: "https://law.lis.virginia.gov/admincode/title12/agency5/chapter590/section461/" },
    { title: "12VAC5-590-510 · Working pressure", url: "https://law.lis.virginia.gov/admincode/title12/agency5/chapter590/section510/" },
    { title: "12VAC5-590-570 · Incident reporting", url: "https://law.lis.virginia.gov/admincode/title12/agency5/chapter590/section570/" },
    { title: "12VAC5-590-10 · Definitions", url: "https://law.lis.virginia.gov/admincode/title12/agency5/chapter590/section10/" },
    { title: "12VAC5-590-600 · Cross-connection program", url: "https://law.lis.virginia.gov/admincode/title12/agency5/chapter590/section600/" },
    { title: "WPI · Water treatment formula and conversion table (PDF)", url: "https://www.vdh.virginia.gov/content/uploads/sites/14/WPI-FCT-2024-WT.pdf" },
  ],
};

export default lesson;
