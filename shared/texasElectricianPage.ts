import {
  TEXAS_ELECTRICIAN, TEXAS_ELECTRICIAN_AREAS, TEXAS_ELECTRICIAN_PART_KEYS, TEXAS_ELECTRICIAN_PARTS, type TexasElectricianAreaCode,
} from "./texasElectricianBlueprint";

/**
 * Words and facts for the public Texas electrician course page. The app and the page
 * that search engines read both use this file, so they always say the same thing.
 * Exam facts come from the blueprint. Never add a question from the paid bank.
 */

const COVERS: Record<TexasElectricianAreaCode, string> = {
  theory: "Code definitions, Ohm's law, power and reading plans",
  services: "Service loads, fault current, grounding and bonding, transformers",
  feeders: "Feeder loads, taps, neutrals and overcurrent protection",
  branch: "GFCI and AFCI, circuit sizing, ampacity and derating",
  wiring: "Raceways, cables, boxes, panels and underground wiring",
  equipment: "Receptacles, lighting, appliances, HVAC and working space",
  motors: "Conductors, breakers, overloads, drives and generators",
  controls: "Where the disconnect goes and how big it must be",
  special: "Pools, RV parks, marinas, hazardous locations and emergency systems",
  renewable: "Solar and electric vehicle charging",
};

export const TEXAS_ELECTRICIAN_EXAM_PARTS = TEXAS_ELECTRICIAN_PART_KEYS.map(key => {
  const part = TEXAS_ELECTRICIAN_PARTS[key];
  return {
    key, name: part.name,
    facts: [
      { value: String(part.questions), label: "questions" },
      { value: `${part.minutes} min`, label: "to finish" },
      { value: `${TEXAS_ELECTRICIAN.passMarkPercent}%`, label: "to pass" },
    ],
  };
});

/** Scored questions for each topic, both parts added together. */
export const TEXAS_ELECTRICIAN_EXAM_SECTIONS = TEXAS_ELECTRICIAN_AREAS.map(area => ({
  code: area.code, name: area.name, covers: COVERS[area.code],
  knowledge: area.knowledge, calculations: area.calculations, questions: area.knowledge + area.calculations,
}));

export const TEXAS_ELECTRICIAN_EXAM_SOURCE = { label: "PSI exam bulletin for TDLR, December 2026", href: TEXAS_ELECTRICIAN.sourceUrl };

/** TDLR's own counts for September 2025 to August 2026. It does not say how repeat attempts are counted. */
export const TEXAS_ELECTRICIAN_PASS_RATE = {
  text: "TDLR reports that 23% of Journeyman NEC Knowledge exams and 25% of Calculations exams were passed in the year to August 2026.",
  href: "https://www.tdlr.texas.gov/electricians/elecExamStats2026.htm",
} as const;

export const TEXAS_ELECTRICIAN_FREE_TOOLS = [
  { label: "15 practice questions", text: "Answer each one, then read why it is right and where to look it up.", href: "/us/texas-electrician" },
  { label: "Formula sheet", text: "Load, voltage drop, motor, box fill and transformer formulas, with worked examples.", href: "/us/texas-electrician-formulas" },
  { label: "Study notes", text: "Notes for all 10 topics on the exam outline, written for the 2026 code.", href: "/us/texas-electrician?panel=notes" },
] as const;

export const TEXAS_ELECTRICIAN_FAQ = [
  {
    question: "Can I try the course before I pay?",
    answer: "Yes. 15 practice questions, the study notes and the formula sheet are free. You don't need an account or a credit card.",
  },
  {
    question: "Which code edition does it use?",
    answer: "The 2026 National Electrical Code. The Texas exam has been based on the 2026 edition since September 1, 2026, and the course points out many of the rules that changed.",
  },
  {
    question: "Do I need my own code book?",
    answer: "Yes. The exam is open book, and you bring your own soft-bound 2026 code book. The book is not part of this course. Explanations name the section to look up, so you can practice finding rules in your copy.",
  },
  {
    question: "Do I have to pass both parts?",
    answer: "Yes. NEC Knowledge and Calculations each have their own clock, and you need 70% on each one. Our mock exams work the same way, so you can practice one part at a time.",
  },
  {
    question: "Are these real exam questions?",
    answer: "No. Echelon writes its own questions from the published exam outline and public guides to the 2026 code. We are independent and not affiliated with TDLR, PSI or the National Fire Protection Association. If your code book ever disagrees with a question, go by the book and use Report to tell us.",
  },
  {
    question: "Is it for the Master Electrician exam too?",
    answer: "No. It follows the Journeyman outline. The Master exam has different question counts and covers some topics in more depth.",
  },
  {
    question: "I work in another state. Will it help?",
    answer: "It is written for the Texas exam. Other states use different exams and may be on an older code edition, so check with your licensing office first.",
  },
  {
    question: "How long does a pass last?",
    answer: "12 months from the day you pay. It is one payment for one learner, and it does not renew by itself.",
  },
] as const;

/** Shown wherever the course is described. The owner approved these limits. */
export const TEXAS_ELECTRICIAN_LIMITS =
  "This is an independent study course. It is not affiliated with TDLR, PSI or the National Fire Protection Association, and none of them has reviewed it. It does not include the code book or reproduce its text and tables. National Electrical Code and NEC are registered trademarks of the National Fire Protection Association.";
