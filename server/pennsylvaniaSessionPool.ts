import { TRPCError } from "@trpc/server";
import { paForms, type PaTest } from "../shared/pennsylvaniaSession";
import { selectMappedMockQuestions } from "./mockExamSession";
import type { parseLearnerQuestions } from "./routers/quizRouter";

export type PaRow = ReturnType<typeof parseLearnerQuestions>[number];
const program = "Operator certification";
const safety = "Operational safety";

// Counts and raw cutoffs come from Appendix A. The allocation among Echelon
// topics is a practice choice. In particular Part I has its own rows even
// when both treatment tests run under the same drinking water course pass.
const targets: Record<PaTest, Record<string, number>> = {
  water: {
    "Pennsylvania certification rules": 4,
    "Sampling and water analysis (Part I)": 7,
    "Administrative duties and records (Part I)": 4,
    "Equipment operation and maintenance (Part I)": 5,
    "Source water and hydrology (Part I)": 5,
    "Safety (Part I)": 5,
    "Part 141 drinking water regulations": 4,
  },
  filtration: {
    "Coagulation and flocculation": 12,
    "Sedimentation and clarification": 10,
    "Granular-media filtration": 13,
    "Disinfection and CT": 6,
    "Process control and chemical feed": 8,
    "Water treatment math": 4,
  },
  distribution: {
    [program]: 4, [safety]: 4, "Network components": 12, "Hydraulics": 11,
    "Storage": 8, "Water quality and monitoring": 10,
  },
  wastewater: {
    [program]: 4, [safety]: 4, "Treatment fundamentals": 14, "Disinfection and chlorination": 11,
    "Solids handling and disposal": 9, "Chemical feed systems": 4, "Pumps, hydraulics and maintenance": 7,
    "Flow measurement": 4, "Laboratory and administration": 6, "General chemistry for wastewater": 3, "Basic math": 16,
  },
  collection: {
    [program]: 4, "Collection systems": 24, "Pumping stations": 11,
    "Industrial pretreatment": 6, "Work hazards": 14, "Flow, hydraulics and math": 19,
  },
};

// Original scenario supplements for gaps in the four existing courses.
// Identifiers above this floor are session-only. They never represent a database
// question or enter a learner's bank-based missed-question history.
export const paSupplementFloor = 1_000_000;
function extra(id: number, module: string, question: string, options: string[], correctIndex: number, explanation: string): PaRow {
  return { id: paSupplementFloor + id, module, question, options, correctIndex, explanation, topic: module,
    difficulty: "medium", cognitiveLevel: "application", steps: undefined, tip: undefined, isCalc: false };
}

export const paSupplements: Record<PaTest, PaRow[]> = {
  water: [],
  filtration: [],
  distribution: [
    extra(1, program, "A Pennsylvania consecutive water system distributes finished water and provides no treatment. Which exam directly addresses that work?",
      ["Wastewater E4", "Drinking Water Class E", "Drinking Water Subclass 1", "Drinking Water Class Dc"], 1,
      "Class E covers distribution and consecutive water systems. Dc has separate small groundwater system requirements."),
    extra(2, program, "A Class E operator is asked to run a new chemical feed process. What should the utility confirm before assigning process control decisions?",
      ["The supplier issued a training completion certificate", "The operator holds Class E for the original service zone", "The operator renewed a distribution license this cycle", "The operator holds the applicable treatment subclass"], 3,
      "Distribution certification alone does not establish treatment qualifications. Confirm the subclassification for the actual process with DEP."),
    extra(3, program, "Which is a possible addition to a Pennsylvania Class E distribution certificate for a system using an applicable treatment process?",
      ["Subclass 7, corrosion control", "Subclass 1, conventional filtration", "Subclass 4, slow sand filtration", "Wastewater Subclass 4, collection"], 0,
      "DEP lists water technology subclasses 7 through 14 for Class E. Corrosion control falls in that group."),
    extra(4, program, "A new hire wants to sit for the Class E examination. What is the appropriate way to reserve a place?",
      ["Submit an initial certificate application to the board", "Notify the DEP regional inspection team", "Register through an approved exam provider", "File a training plan with the system owner"], 2,
      "Pennsylvania schedules exams through approved providers. Taking an exam and applying for certification are separate steps."),
    extra(5, program, "An operator already has a DEP client ID. Which identifier belongs on the next examination registration?",
      ["The operator’s existing DEP client ID", "The facility’s public water system ID", "The employer’s registration number", "The most recent exam provider course code"], 0,
      "The existing client ID connects examination records for the same operator. It can be found on prior results or a certificate."),
    extra(6, program, "Which employee record best helps the utility confirm an operator can make distribution process control decisions?",
      ["The operator’s current equipment training log", "A current certificate with the required class and subclasses", "A continuing education transcript for the renewal cycle", "A record of the employee’s responsibilities on each shift"], 1,
      "Compare current certification with the system classification. Registration or training by itself cannot demonstrate qualification."),
    extra(7, safety, "A crew will enter a deep main-break excavation. Water is seeping through a cracked sidewall. What is the immediate priority?",
      ["Post a lookout to monitor new cracks while repairs proceed", "Move the ladder away from the seep and permit brief entry", "Suspend entry pending competent-person assessment and controls", "Begin pumping and enter as soon as the standing water recedes"], 2,
      "Water and cracking signal possible collapse. Keep people out until the hazard is controlled and the excavation is cleared for entry."),
    extra(8, safety, "A booster pump starts automatically on pressure demand. Which action is necessary before the coupling guard is removed for service?",
      ["Isolate energy under lockout/tagout and verify the result", "Set the control to manual and check that the speed reads zero", "Disable the automatic schedule in the control system", "Post a warning at the control panel and call the dispatcher"], 0,
      "A control mode is not energy isolation. Apply lockout/tagout and verify hazardous energy has been controlled before work begins."),
    extra(9, safety, "A damaged hydrant is still under pressure. Why must isolation and pressure relief be verified before removing bolts?",
      ["Closing the valve alone can change the billing meter factor", "Stagnant water can lower the hydrant’s published flow rating", "Removing a bolt changes the pressure setting of the pump", "Stored pressure can eject parts or spray water"], 3,
      "A closed upstream valve alone does not prove zero pressure. Verify isolation and relief before dismantling the assembly."),
    extra(10, safety, "The ventilation blower fails before a permit-required vault entry. The permit specifies continuous ventilation. What should the attendant do?",
      ["Shorten the entry and record an exception on the permit", "Delay entry until all permit conditions are restored and checked", "Allow entry if the initial test still shows normal oxygen levels", "Substitute more frequent air checks for the failed ventilation"], 1,
      "Entry conditions must be met throughout the work. Restore the required ventilation and verify conditions under the entry procedure."),
    extra(11, safety, "Crews must work at a valve box in a live traffic lane. What should be in place before they step into the work zone?",
      ["Temporary traffic controls and required high-visibility clothing", "A crew member signaling from the lane and the truck’s headlights", "An advance notice sent to residents and a parked utility vehicle", "A work vehicle with flashers and a verbal briefing for the crew"], 0,
      "Establish the designated work zone and protect workers from traffic before exposure begins."),
    extra(12, safety, "An exterior ladder to a storage tank has missing rungs. Which response best protects the inspection crew?",
      ["Stay connected to the radio and climb past the gap", "Send one climber up with another worker watching below", "Block access and arrange an alternative or repair", "Have the first climber mark the broken rungs with warning tape"], 2,
      "Remove unsafe access from service. Communication cannot compensate for a damaged ladder."),
  ],
  wastewater: [
    extra(21, program, "A Pennsylvania operator plans to qualify for an activated sludge treatment plant in Class C. Which exam combination addresses that process?",
      ["Distribution Class E only", "Wastewater Part I General and Subclass 1", "Wastewater Part I General and Subclass 3 only", "Drinking Water Part I and conventional filtration"], 1,
      "Wastewater Classes A through D use general knowledge plus applicable process examinations. Subclass 1 covers activated sludge."),
    extra(22, program, "An operator moves to a larger wastewater plant using the same treatment technologies. Which requirement should be checked before taking another exam solely for plant size?",
      ["The next available sitting for all prior subclasses", "The deadline to take the general examination again", "Eligibility for a size-class upgrade through DEP", "The date to apply for a new collection certificate"], 2,
      "A size change among Classes A through D calls for checking experience and upgrade requirements. DEP does not require a repeat exam solely for the size change."),
    extra(23, program, "Which examination is relevant when a wastewater plant adds a trickling filter process to the operator’s duties?",
      ["Subclass 2, fixed film", "Subclass 3, treatment ponds", "Subclass 4, collection", "Drinking water Class E"], 0,
      "A trickling filter is an attached-growth or fixed-film process. Confirm the need for Subclass 2 before assuming the duties."),
    extra(24, program, "An applicant has passed the wastewater exams but lacks the required operating experience. What does an operator-in-training designation establish?",
      ["Immediate authorization to serve as the only certified operator", "Permanent credit for all future processes", "A waiver of all remaining experience", "Exam progress while working toward required experience"], 3,
      "An OIT still needs the required experience and appropriate certification before serving as the properly certified operator."),
    extra(25, program, "An operator at an A–D plant wants to add the laboratory supervisor subclassification. What should the operator verify first?",
      ["Whether a general laboratory safety course alone meets the requirement", "The required treatment certificate and operating experience", "Whether collection system experience alone qualifies the operator", "The minimum number of water distribution exams required"], 1,
      "Pennsylvania treats wastewater laboratory supervision as a separate subclassification with eligibility requirements, including current A–D certification."),
    extra(26, program, "Which wastewater exam should a candidate investigate for a facility using treatment lagoons?",
      ["Drinking Water Subclass 1", "Distribution Class E", "Wastewater Subclass 3", "Wastewater Subclass 5"], 2,
      "Treatment ponds and lagoons are covered by wastewater Subclass 3. General treatment requirements also apply."),
    extra(27, safety, "A chlorine alarm sounds beside the contact tank. What should an operator outside the affected area do first?",
      ["Approach the room entrance to confirm the source by odor", "Acknowledge the alarm and wait for the next monitor cycle", "Ask the nearest operator to enter for a visual inspection", "Stay clear, warn others and activate the emergency plan"], 3,
      "Do not enter a suspected hazardous atmosphere without appropriate training and protection. Follow the response plan and alert qualified responders."),
    extra(28, safety, "A mixer must be serviced inside the basin. The local stop button has been pressed. What must happen before exposure to moving parts?",
      ["Apply lockout/tagout and verify energy isolation", "Secure the stop button with a sign and warn the next shift", "Assign a coworker to monitor the panel during service", "Check the local run light and disable automatic sequencing"], 0,
      "Control switches alone do not isolate energy. Verify isolation under the energy-control procedure, including stored energy."),
    extra(29, safety, "A worker is unresponsive inside a permit-required wet well. What is the attendant’s first responsibility?",
      ["Make a quick entry with a portable air monitor", "Wait for a second attendant before calling for help", "Activate the rescue plan and stay out of the space", "Ventilate until the alarm clears before calling the rescue team"], 2,
      "Summon the designated rescue service immediately. Use non-entry retrieval as provided by the plan without creating another victim."),
    extra(30, safety, "A corrosive chemical splashes into a worker’s eyes. What action takes priority?",
      ["Check the concentration before choosing a flush duration", "Start immediate eyewash flushing and obtain medical help", "Use the product’s neutralizing agent before rinsing", "Identify the exact chemical and call the supplier first"], 1,
      "Immediate flushing limits contact time. Follow the safety data sheet and emergency procedure while arranging medical evaluation."),
    extra(31, safety, "A walkway above an operating aeration basin has a missing guardrail. Which immediate control is appropriate?",
      ["Assign a spotter to guide each person across the gap", "Divert workers to the center of the same walkway", "Post a warning at the control panel for the next shift", "Barricade access and arrange protected work and repair"], 3,
      "Prevent access to the unprotected edge. A fall into an operating basin can result in drowning."),
    extra(32, safety, "Wastewater has contaminated a sampler’s gloves. Which action helps prevent exposure when the worker returns to the control room?",
      ["Remove gloves safely and wash hands before using controls", "Wipe the gloves dry before handling the control room computer", "Handle controls with the glove used only on sample bottles", "Cover the sampling gloves with a clean pair at the keyboard"], 0,
      "Contamination can transfer to common surfaces. Remove contaminated PPE appropriately and wash hands before touching clean equipment."),
  ],
  collection: [
    extra(41, program, "Which Pennsylvania credential directly addresses a satellite wastewater collection system with a pump station?",
      ["Water Class E with a treatment subclass", "Wastewater Class E with Subclass 4", "Wastewater Class D with Subclass 3", "Water Class Dc with disinfection"], 1,
      "DEP pairs wastewater Class E with Subclass 4 for qualifying satellite collection systems."),
    extra(42, program, "An operator is registering for the Pennsylvania wastewater E4 standalone exam only. Which statement applies?",
      ["The drinking water general exam is required first", "A laboratory supervisor exam must accompany it", "Wastewater Part I is a mandatory companion", "E4 can be taken on its own"], 3,
      "Wastewater E4 is one of DEP’s standalone exams. Collection certification does not confer treatment qualifications."),
    extra(43, program, "Which work falls outside the treatment authority conferred by a wastewater collection E4 certificate alone?",
      ["Setting aeration targets at an activated sludge plant", "Scheduling manhole inspections in a sanitary sewer system", "Reviewing changes in run times at a satellite pump station", "Prioritizing sewer segments for cleaning and inspection"], 0,
      "E4 addresses collection. Process control at a treatment plant requires appropriate treatment certification."),
    extra(44, program, "An operator holds wastewater treatment certification and will also take responsibility for collection operations. Which DEP exam can be combined with wastewater Classes A through D?",
      ["Water Class Dc", "Water Subclass 7", "Wastewater E4", "Water Subclass 1"], 2,
      "DEP permits E4 with A–D wastewater certifications. Confirm both the class and the subclassifications required at the assigned system."),
    extra(45, program, "A municipality is unsure which certification applies to its collection system. Which information is most useful when contacting DEP?",
      ["Service connection numbers and the receiving plant’s design flow", "System arrangement and presence of a pumping station", "Annual cleaning footage and sewer rehabilitation spending", "The highest rated capacity of a contractor’s bypass pump"], 1,
      "Pennsylvania’s definitions distinguish collection system arrangements and pump stations. Those facts help determine the applicable credential."),
    extra(46, program, "A candidate schedules the wastewater E4 test and other eligible exams at the same Pennsylvania sitting. How should the candidate interpret the times listed by each test?",
      ["Each listed time is a mandatory limit for its individual test", "Each test is allocated a new four-hour session at the site", "The listed times guide pacing within one four-hour session", "The proctor adds each suggested duration to determine the total"], 2,
      "DEP allows up to eight tests in one four-hour sitting. The listed individual times are suggestions."),
  ],
};

export function paPool(test: PaTest, rows: PaRow[]) {
  return [...rows.filter(row => row.id > 0 && row.id < paSupplementFloor && row.module !== program && row.module !== safety && Object.hasOwn(targets[test], row.module)),
    ...paSupplements[test]];
}

export function drawPaForm(test: PaTest, pool: PaRow[], random = Math.random) {
  try {
    const selected = selectMappedMockQuestions(pool, targets[test], paForms[test].count, row => row.module, random);
    if (new Set(selected.map(row => row.question.trim().toLowerCase())).size !== selected.length) throw new Error();
    return selected;
  } catch {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "This test needs more reviewed questions in one or more topics. Choose a different test or return to practice." });
  }
}
