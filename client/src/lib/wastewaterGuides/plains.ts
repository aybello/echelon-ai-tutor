import type { WastewaterGuide } from "./types";

export const plainsGuides: WastewaterGuide[] = [
  {
    state: "SD",
    stream: "wastewater-treatment",
    credential: "Wastewater Treatment Classes I–IV",
    status: "state",
    scope: "South Dakota assigns a class based on plant complexity. The Department of Agriculture and Natural Resources (DANR) lists a separate exam for small wastewater systems and stabilization ponds.",
    nextStep: "Check your plant’s classification and ask DANR which exam and experience requirements apply before you choose a class.",
    source: {
      title: "South Dakota DANR operator certification FAQ, questions 5–6 (PDF)",
      url: "https://danr.sd.gov/OfficeOfWater/OperatorCert/PDF/OpCert%20Summary.pdf",
    },
    questions: [
      {
        prompt: "You qualify for the South Dakota stabilization pond exam. According to the DANR FAQ, how many multiple-choice questions should you plan for?",
        choices: ["110", "100", "50", "70"],
        correct: 2,
        explanation: "The FAQ lists 50 questions for stabilization ponds. The regular wastewater treatment exams have 100 scored questions and 10 experimental questions.",
      },
      {
        prompt: "A plant treats 0.80 million gallons per day. The flow-weighted average influent BOD₅ is 180 mg/L. Using 8.34 lb per million gallons per mg/L, what is the daily BOD₅ load to the nearest pound?",
        choices: ["1,201 lb/day", "144 lb/day", "1,501 lb/day", "1,877 lb/day"],
        correct: 0,
        explanation: "Multiply flow in MGD by concentration in mg/L and the conversion factor. The load is 0.80 × 180 × 8.34 = 1,200.96 lb/day.",
      },
      {
        prompt: "You want to measure how much material settles from a liter of primary influent in one hour. Which result answers that question directly?",
        choices: ["Turbidity in NTU", "Suspended solids in mg/L", "Sludge blanket depth in ft", "Settleable solids in mL/L"],
        correct: 3,
        explanation: "An Imhoff cone measures the volume of solids that settle during the test. Suspended solids testing measures the mass captured on a filter.",
      },
    ],
  },
  {
    state: "SD",
    stream: "wastewater-collection",
    credential: "Wastewater Collection Classes I–IV",
    status: "state",
    scope: "South Dakota classifies collection systems separately from treatment plants. Classes I through IV each have their own collection exam. Class IV covers the most complex systems.",
    nextStep: "Confirm your system’s class with your supervisor and check how much operating experience DANR will credit in the collection category.",
    source: {
      title: "South Dakota DANR operator certification FAQ, questions 2 and 5–6 (PDF)",
      url: "https://danr.sd.gov/OfficeOfWater/OperatorCert/PDF/OpCert%20Summary.pdf",
    },
    questions: [
      {
        prompt: "A city operates a Class II sewer collection system and a Class III treatment plant. Which exam corresponds to the collection system’s classification?",
        choices: ["Wastewater Treatment Class II", "Wastewater Collection Class II", "Wastewater Collection Class III", "Water Distribution Class II"],
        correct: 1,
        explanation: "Use the category and class of the system in question. The treatment plant’s Class III rating applies to the treatment plant.",
      },
      {
        prompt: "A lift station pump lowers the wet well volume by 1,800 gallons in 6 minutes while 75 gallons per minute enter continuously. What is the pump’s average discharge?",
        choices: ["225 gpm", "300 gpm", "375 gpm", "450 gpm"],
        correct: 2,
        explanation: "The wet well loses 1,800 ÷ 6 = 300 gpm of stored water. The pump also removes the incoming 75 gpm, for a discharge of 375 gpm.",
      },
      {
        prompt: "Flow in a sanitary sewer spikes within minutes of rainfall and drops soon after it stops. Which connection would best explain this rapid response?",
        choices: ["A roof drain piped into a sanitary lateral", "A cracked joint below a steady groundwater table", "A continuously running household fixture", "A regular industrial discharge every morning"],
        correct: 0,
        explanation: "A connected roof drain sends runoff straight into the sewer. Groundwater infiltration through defects often persists after rain ends.",
      },
    ],
  },
  {
    state: "WY",
    stream: "wastewater-treatment",
    credential: "Wastewater Treatment Plant Levels 1–4",
    status: "state",
    scope: "Wyoming starts mechanical plant operators at Level 1. Operators take each exam in sequence up to the facility’s level. A town operating a lagoon and its sewer system has a separate Lagoon System exam.",
    nextStep: "Confirm the facility type and level with Wyoming DEQ, then open the study materials for your next exam.",
    source: {
      title: "Wyoming DEQ guide to choosing an operator exam",
      url: "https://deq.wyoming.gov/water-quality/water-wastewater/operator-certification/exams/",
    },
    questions: [
      {
        prompt: "A new operator with no prior certification joins a Level 3 activated sludge plant in Wyoming. Which exam begins the treatment sequence?",
        choices: ["Level 3 Wastewater Treatment", "Level 1 Collection System", "Lagoon System", "Level 1 Wastewater Treatment"],
        correct: 3,
        explanation: "Wyoming DEQ directs new treatment plant operators to start at Level 1 and progress through each level to the facility’s classification.",
      },
      {
        prompt: "A basin holds 450,000 gallons and receives 1.8 million gallons per day. Assuming steady flow and no recycle, what is its theoretical detention time?",
        choices: ["4 hours", "6 hours", "8 hours", "12 hours"],
        correct: 1,
        explanation: "Divide volume by flow in matching units. 450,000 ÷ 1,800,000 = 0.25 day. Multiply by 24 hours per day to get 6 hours.",
      },
      {
        prompt: "Which stream carries settled microorganisms from a secondary clarifier back to the aeration basin in a conventional activated sludge plant?",
        choices: ["Return activated sludge", "Waste activated sludge", "Primary sludge", "Secondary effluent"],
        correct: 0,
        explanation: "Return activated sludge brings settled biomass back to the aeration basin. The waste sludge stream removes excess biomass from the process.",
      },
    ],
  },
  {
    state: "WY",
    stream: "wastewater-collection",
    credential: "Collection System Levels 1 and 2",
    status: "state",
    scope: "Wyoming DEQ lists two levels for operators who specialize in sewer mains, manholes, lift stations and pumps. Candidates begin with the Level 1 Collection System exam.",
    nextStep: "Check whether your duties also include lagoon operation. For collection-only work, open the DEQ study materials for your level and review the formula sheet.",
    source: {
      title: "Wyoming DEQ collection system exams and study materials",
      url: "https://deq.wyoming.gov/water-quality/water-wastewater/operator-certification/exams/study-materials/collection-system-exams/",
    },
    questions: [
      {
        prompt: "A Wyoming sewer crew member has passed Level 1 Collection System and continues to work exclusively on the sewer network. Which exam is the next level in that series?",
        choices: ["Level 2 Wastewater Treatment", "Level 2 Water Distribution", "Level 2 Collection System", "Lagoon System"],
        correct: 2,
        explanation: "The Wyoming collection series has two levels. Level 2 Collection System continues the same specialty.",
      },
      {
        prompt: "A gravity sewer runs 600 feet horizontally. The upstream invert is at 5,124.8 feet and the downstream invert is at 5,122.4 feet. What is the pipe slope as a percent?",
        choices: ["0.04%", "0.24%", "2.40%", "0.40%"],
        correct: 3,
        explanation: "The invert drops 5,124.8 − 5,122.4 = 2.4 feet. Divide by the 600-foot run and multiply by 100 to get 0.40%.",
      },
      {
        prompt: "After a pump stops, flow reverses through its discharge line and the wet well rapidly refills. Which component should prevent this backflow automatically?",
        choices: ["An air release valve", "A discharge check valve", "A manual isolation valve", "A high-level float"],
        correct: 1,
        explanation: "A check valve closes when flow reverses. A manual isolation valve can isolate equipment, but it does not close automatically at the end of each pumping cycle.",
      },
    ],
  },
  {
    state: "MT",
    stream: "wastewater-collection",
    credential: "Sewer collection work in Montana",
    status: "unconfirmed",
    scope: "Montana DEQ lists municipal wastewater exams 1C and 3C for treatment systems. We could not verify a separate collection exam or a set of collection grades in its certification program.",
    nextStep: "Ask your employer which credential the position requires. Confirm the issuer and exam title before choosing a study outline.",
    source: {
      title: "Montana DEQ operator certification categories and exam table",
      url: "https://deq.mt.gov/water/Programs/operator",
    },
    questions: [
      {
        prompt: "A Montana sewer maintenance job posting mentions certification without naming an exam. What should you confirm first?",
        choices: ["The credential and issuer the employer requires", "The municipal plant’s Class 1C exam date", "The Class 3C treatment study schedule", "The nearest water distribution exam site"],
        correct: 0,
        explanation: "The DEQ table identifies treatment and water distribution exams. The job title alone does not establish which credential applies to sewer maintenance.",
      },
      {
        prompt: "A full 12-inch inside-diameter force main is 1,000 feet long. About how many gallons does it hold? Use 7.48 gallons per cubic foot.",
        choices: ["785 gallons", "2,940 gallons", "5,875 gallons", "23,500 gallons"],
        correct: 2,
        explanation: "The radius is 6 inches, or 0.5 foot. The volume is π × 0.5² × 1,000 ≈ 785.4 cubic feet. Multiply by 7.48 to get about 5,875 gallons.",
      },
      {
        prompt: "During high spring groundwater, a sewer inspection camera shows clear water seeping inward around pipe joints for days after the rain ends. What does this indicate?",
        choices: ["Exfiltration", "Groundwater infiltration", "Direct roof-drain inflow", "Force main backflow"],
        correct: 1,
        explanation: "Infiltration occurs when groundwater enters through defects such as leaking joints. Exfiltration moves wastewater in the opposite direction, out of the pipe.",
      },
    ],
  },
  {
    state: "NE",
    stream: "wastewater-collection",
    credential: "Sewer collection work in Nebraska",
    status: "unconfirmed",
    scope: "Nebraska Title 197 describes collection systems and lists treatment operator certificates. We could not verify a separate series of collection exams in those rules.",
    nextStep: "Review Appendix A with your supervisor. Ask Nebraska DWEE which requirements apply to the equipment you operate before registering for an exam.",
    source: {
      title: "Nebraska Title 197, Chapter 3 and Appendix A (PDF)",
      url: "https://dwee.nebraska.gov/sites/default/files/titles/Title%20197%20Effective%2004-06-2020.pdf",
    },
    questions: [
      {
        prompt: "A Nebraska municipal system has only sewers, lift stations and chlorination. How does Title 197 Appendix A classify it for the plant point rating?",
        choices: ["Class L treatment plant", "Class I treatment plant", "Industrial wastewater plant", "Collection system"],
        correct: 3,
        explanation: "Appendix A explicitly places this combination in the collection category. That classification alone does not establish a separate operator exam.",
      },
      {
        prompt: "A full force main carries 1.8 cubic feet per second through a cross-sectional area of 0.60 square foot. What is the average velocity?",
        choices: ["0.33 ft/s", "3.0 ft/s", "1.08 ft/s", "1.2 ft/s"],
        correct: 1,
        explanation: "Velocity equals flow divided by area. Dividing 1.8 ft³/s by 0.60 ft² gives 3.0 ft/s.",
      },
      {
        prompt: "A gravity sewer flows from manhole A to B to C. Water stands high at A and B, while C has unusually low flow. Which section should the crew investigate first for a blockage?",
        choices: ["Between B and C", "Upstream of A", "Between A and B", "Immediately downstream of C"],
        correct: 0,
        explanation: "The transition from backed-up wastewater at B to low flow at C points to a restriction between those two manholes.",
      },
    ],
  },
];
