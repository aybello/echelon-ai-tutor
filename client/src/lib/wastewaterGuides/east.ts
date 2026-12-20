import type { WastewaterGuide } from "./types";

export const eastGuides: WastewaterGuide[] = [
  {
    state: "NJ",
    stream: "wastewater-treatment",
    credential: "Public treatment S-1 to S-4 and industrial treatment N-1 to N-4",
    status: "state",
    scope: "New Jersey uses S for public wastewater treatment and N for industrial wastewater treatment. The two series have different point scales and exam admission requirements.",
    nextStep: "Confirm your plant’s class with NJDEP. Check Table IIIA for S or Table IIIB for N. Verify advanced training for S-2 through S-4 and industrial waste training for every N level. Ask NJDEP to review any equivalent coursework.",
    source: {
      title: "New Jersey treatment exam requirements, N.J.A.C. 7:10A-1.15 (Cornell LII copy)",
      url: "https://www.law.cornell.edu/regulations/new-jersey/N-J-A-C-7-10A-1-15",
    },
    questions: [
      {
        prompt: "A factory sends pretreated wastewater to a municipal plant. You operate the receiving plant, which NJDEP classifies as a public wastewater treatment system. Which license series applies to your plant?",
        choices: ["N, industrial treatment", "S, public treatment", "C, public collection", "T, public water treatment"],
        correct: 1,
        explanation: "The receiving plant’s public treatment classification calls for the S series. Receiving an industrial discharge does not change that classification.",
      },
      {
        prompt: "A clarifier receives 1.2 million gallons per day. Suspended solids drop from 150 to 50 mg/L at the same flow. Using 8.34 × MGD × mg/L, how many pounds of solids does it remove per day?",
        choices: ["500 lb/day", "834 lb/day", "1,501 lb/day", "1,001 lb/day"],
        correct: 3,
        explanation: "Use the concentration removed, 150 − 50 = 100 mg/L. The mass removed is 8.34 × 1.2 × 100 = 1,000.8 lb/day, or about 1,001 lb/day.",
      },
      {
        prompt: "Flow through a gravity filter is steady. The upstream water level rises while the downstream level holds steady. What does that combination indicate?",
        choices: ["Head loss through the filter increased.", "Head loss through the filter decreased.", "Filter loading in gallons per minute per square foot increased.", "The filter’s surface area decreased."],
        correct: 0,
        explanation: "The difference in water levels measures head loss across the filter. A larger difference at the same flow suggests more resistance, as can occur when solids accumulate.",
      },
    ],
  },
  {
    state: "NJ",
    stream: "wastewater-collection",
    credential: "Public wastewater collection C-1 to C-4",
    status: "state",
    scope: "New Jersey uses C for public wastewater collection and S for public treatment. NJDEP assigns the collection system class by population served or population equivalent.",
    nextStep: "Confirm the system class with your utility. Use Table IIIA to check qualifying experience. A C-1 applicant with only a high school diploma needs introductory training. C-2 through C-4 also require advanced collection training. Confirm any waiver with NJDEP.",
    source: {
      title: "New Jersey collection exam requirements, N.J.A.C. 7:10A-1.15 (Cornell LII copy)",
      url: "https://www.law.cornell.edu/regulations/new-jersey/N-J-A-C-7-10A-1-15",
    },
    questions: [
      {
        prompt: "You want to sit for C-2 and completed a similar advanced course elsewhere. Which records best support a request for NJDEP to waive its course requirement?",
        choices: ["A work schedule and a list of pump stations", "A copy of the C-1 license alone", "Transcripts and relevant course descriptions identifying the textbooks", "The completion date and total hours alone"],
        correct: 2,
        explanation: "Under N.J.A.C. 7:10A-1.15, NJDEP can evaluate transcripts and course descriptions, including textbooks, as proof of equivalent training. The department decides whether to grant a waiver.",
      },
      {
        prompt: "A sewer invert drops from elevation 106.5 ft to 102.9 ft over a horizontal distance of 600 ft. What is the downhill slope as a percentage?",
        choices: ["0.60%", "0.006%", "1.67%", "6.00%"],
        correct: 0,
        explanation: "The drop is 106.5 − 102.9 = 3.6 ft. Divide by 600 ft and multiply by 100 to get 0.60%.",
      },
      {
        prompt: "During dry weather, levels at structures A and B rise. Level at C stays unusually low. Flow normally travels A to B to C with no branches. Which reach should the crew investigate first for a partial blockage?",
        choices: ["Above A", "Between A and B", "Below C", "Between B and C"],
        correct: 3,
        explanation: "A restriction downstream of B can back water up at both A and B while reducing flow into C. The level change narrows the search to B–C.",
      },
    ],
  },
  {
    state: "MD",
    stream: "wastewater-treatment",
    credential: "Wastewater treatment W1–W6, WS and WA",
    status: "state",
    scope: "Maryland classifies plants by treatment process. WS covers works limited to solids handling. WA adds advanced treatment to another class.",
    nextStep: "Find your plant’s process on the Maryland classification chart. If your plant uses advanced treatment, confirm the combination with the Board before choosing an exam.",
    source: {
      title: "Maryland wastewater plant classification chart (PDF)",
      url: "https://mde.maryland.gov/programs/permits/EnvironmentalBoards/Documents/BWW-Classification_ofWastewaterTreatmentPlants.pdf",
    },
    questions: [
      {
        prompt: "A plant is classified W5 for activated sludge. The Board also designates it for advanced treatment. Which pairing reflects how Maryland uses that designation?",
        choices: ["WA alone", "W6 alone", "W5 and WS", "W5 and WA"],
        correct: 3,
        explanation: "Maryland uses WA with another treatment class. W5 identifies the base process, and WA identifies the advanced treatment designation.",
      },
      {
        prompt: "Two identical 180,000-gallon settling tanks normally split 2.16 million gallons per day equally. One tank goes offline. What is the theoretical detention time in the remaining tank at the same total flow?",
        choices: ["1 hour", "2 hours", "4 hours", "12 hours"],
        correct: 1,
        explanation: "The remaining tank receives 2,160,000 ÷ 24 = 90,000 gal/hour. Its theoretical detention time is 180,000 ÷ 90,000 = 2 hours.",
      },
      {
        prompt: "A plant doubles the feed concentration of a liquid product, measured in pounds of active ingredient per gallon. Plant flow stays constant. What pump rate delivers the same active mass per hour?",
        choices: ["Double the original rate", "Keep the original rate", "Half the original rate", "One quarter of the original rate"],
        correct: 2,
        explanation: "Pounds per hour equal pounds per gallon times gallons per hour. Doubling the concentration and halving the pump rate leaves the mass per hour unchanged.",
      },
    ],
  },
  {
    state: "MD",
    stream: "wastewater-collection",
    credential: "Wastewater collection Classes 1 and 2",
    status: "state",
    scope: "Maryland distinguishes gravity-only systems (Class 1) from gravity systems with pumping or vacuum flow (Class 2). A system operated and supervised by certified treatment plant personnel has no separate collection classification.",
    nextStep: "Ask the Board whether your system is classified separately. The exam application lists C2, so confirm the Class 1 process before applying.",
    source: {
      title: "Maryland operator examination application, section II (PDF)",
      url: "https://mde.maryland.gov/programs/permits/EnvironmentalBoards/Documents/WWSO-Operator-Exam-Application.pdf",
    },
    questions: [
      {
        prompt: "An independently classified Maryland collection system has gravity mains and a vacuum sewer district. Which classification fits this combination?",
        choices: ["Collection Class 2", "Collection Class 1", "Treatment W2", "Treatment W6"],
        correct: 0,
        explanation: "COMAR 26.06.01.03C places gravity systems with pumped or vacuum flow in Class 2. Class 1 covers gravity flow alone.",
      },
      {
        prompt: "A wet well contains 2,400 gallons between pump start and stop levels. A pump draws it down through that range in 6 minutes while 100 gallons per minute continue to enter. What is the pump’s discharge rate?",
        choices: ["300 gpm", "400 gpm", "500 gpm", "600 gpm"],
        correct: 2,
        explanation: "Stored volume falls at 2,400 ÷ 6 = 400 gpm. The pump also removes the 100 gpm entering the well, so total discharge is 500 gpm.",
      },
      {
        prompt: "One vacuum sewer branch loses vacuum while other branches stay near normal. What records would best help locate a persistent air leak?",
        choices: ["Daily electricity totals for the entire station", "Time-matched vacuum readings at several points on the affected branch", "Monthly wastewater volume at the treatment plant", "The station’s annual pump replacement cost"],
        correct: 1,
        explanation: "Comparing vacuum at several points over the same interval helps narrow the affected reach. Station totals combine all branches and can hide a local problem.",
      },
    ],
  },
  {
    state: "WV",
    stream: "wastewater-collection",
    credential: "Class C wastewater collection",
    status: "state",
    scope: "West Virginia calls its collection credential Class C, formerly 1C. Class C and Class I or higher wastewater operators can operate a Class C system. Class C does not advance automatically to Class I.",
    nextStep: "For a new Class C application, check Table 64-5B for the education, approved course and exam requirements. Section 6.3 explains how to start the treatment pathway.",
    source: {
      title: "West Virginia wastewater systems and operators rule, 64CSR5 (PDF)",
      url: "https://apps.sos.wv.gov/adlaw/csr/readfile.aspx?DocId=57052&Format=PDF",
    },
    questions: [
      {
        prompt: "An operator holds only a West Virginia Class C certificate and wants to qualify for Class I treatment work. How does the operator begin under section 6.3?",
        choices: ["Renew Class C as Class I", "Apply as an operator-in-training", "Request a collection Class II upgrade", "Exchange Class C for Class I after a year"],
        correct: 1,
        explanation: "Class C is a separate credential. Section 6.3 directs Class C operators seeking Class I or higher to start with an operator-in-training application.",
      },
      {
        prompt: "A pump lifts wastewater from an open wet well at elevation 822 ft to an open discharge at 891 ft. Friction and minor losses total 16 ft. Ignoring velocity head, what is the total dynamic head?",
        choices: ["53 ft", "69 ft", "75 ft", "85 ft"],
        correct: 3,
        explanation: "The static lift is 891 − 822 = 69 ft. Add 16 ft of losses to get 85 ft of total dynamic head.",
      },
      {
        prompt: "The wet well level rises sharply just after every pump stop, then resumes its usual slow rise. Inflow stays steady. Which fault best explains the brief surge?",
        choices: ["A leaking discharge check valve", "A partly blocked incoming gravity line", "A narrower start and stop level range", "A worn impeller during the pumping cycle"],
        correct: 0,
        explanation: "A check valve that fails to seat can let wastewater in the discharge line drain back after shutdown. That creates a rapid level rise followed by the normal refill rate.",
      },
    ],
  },
  {
    state: "VA",
    stream: "wastewater-collection",
    credential: "Collection system operations",
    status: "unconfirmed",
    scope: "Virginia’s wastewater works Classes 1–4 refer to treatment works. We could not verify a separate statewide collection credential from the licensing rules.",
    nextStep: "Ask the hiring utility for the exact credential, issuing body and exam outline for your collection role before selecting an exam.",
    source: {
      title: "Virginia wastewater works license classifications, 18VAC160-30-360",
      url: "https://law.lis.virginia.gov/admincode/title18/agency160/chapter30/section360/",
    },
    questions: [
      {
        prompt: "A utility advertises a “Collection Operator II” position. What would establish whether a particular exam is required?",
        choices: ["The position’s Roman numeral", "The nearest treatment plant’s class", "The credential and issuing body specified by the utility", "The diameter of the largest gravity main"],
        correct: 2,
        explanation: "A job title can describe an employer’s pay or experience level. Virginia’s treatment classifications alone do not identify a collection exam for this job.",
      },
      {
        prompt: "A sewer basin averages 360,000 gallons per day in dry weather. A 24-hour storm period produces 540,000 gallons. How much additional flow occurred as a percentage of the dry-weather baseline?",
        choices: ["50%", "33%", "67%", "150%"],
        correct: 0,
        explanation: "The increase is 540,000 − 360,000 = 180,000 gallons. Divide by the baseline of 360,000 and multiply by 100 to get 50%.",
      },
      {
        prompt: "Flow rises within minutes of heavy rain and returns close to normal soon after it stops. Which source best fits that timing?",
        choices: ["A steady industrial discharge", "Groundwater entering through deeply buried joints over several days", "A constant leak from a nearby water main", "A roof drain connected directly to the sanitary sewer"],
        correct: 3,
        explanation: "A direct connection can deliver rainwater almost immediately. Use the flow pattern to prioritize an inflow investigation, then verify the source in the field.",
      },
    ],
  },
];
