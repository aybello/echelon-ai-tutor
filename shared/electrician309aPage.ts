import { ELECTRICIAN_309A, ELECTRICIAN_309A_MODULES, ELECTRICIAN_309A_TASK_COUNT_SOURCE_URL, type Electrician309AModuleCode } from "./electrician309aBlueprint";

/**
 * Words and facts for the public 309A course page. The app and the page that
 * search engines read both use this file, so they always say the same thing.
 * Exam facts come from the blueprint. Never add a question from the paid bank.
 */

/** Plain names for the five sections of the official outline. */
const SECTION_NAMES: Record<Electrician309AModuleCode, { name: string; covers: string }> = {
  A: { name: "Safety, tools and planning", covers: "Safe work, tools, organizing a job, supports and commissioning" },
  B: { name: "Services and distribution", covers: "Services, protection, grounding, transformers, UPS, generation and solar" },
  C: { name: "Wiring systems", covers: "Raceways and cables, branch circuits, HVAC, electric heat and emergency lighting" },
  D: { name: "Motors and controls", covers: "Starters, drives, motors and automated control" },
  E: { name: "Signalling and communication", covers: "Fire alarm and other signalling, communication and integrated control" },
};

export const ELECTRICIAN_309A_EXAM_SECTIONS = ELECTRICIAN_309A_MODULES.map(module => ({
  code: module.code, questions: module.examQuestions, ...SECTION_NAMES[module.code],
}));

export const ELECTRICIAN_309A_EXAM_FACTS = [
  { value: String(ELECTRICIAN_309A.examQuestions), label: "multiple-choice questions" },
  { value: `${ELECTRICIAN_309A.examDurationMinutes / 60} hours`, label: "to finish" },
  { value: `${ELECTRICIAN_309A.passMarkPercent}%`, label: "to pass" },
] as const;

export const ELECTRICIAN_309A_EXAM_SOURCE = { label: "Red Seal exam information", href: ELECTRICIAN_309A_TASK_COUNT_SOURCE_URL };

/** A control circuit every electrician knows, so the page shows the work at a glance. */
export const ELECTRICIAN_309A_SAMPLE_DRAWING = "E01";

export const ELECTRICIAN_309A_FREE_TOOLS = [
  { label: "15 practice questions", text: "Answer each one, then read the explanation.", href: "/electrician-309a" },
  { label: "Formula sheet", text: "Ohm's law, three-phase, transformers, motors and voltage drop, with worked examples.", href: "/electrician-309a-formulas" },
  { label: "Study notes", text: "Notes for all 28 tasks on the exam outline.", href: "/electrician-309a?panel=notes" },
] as const;

export const ELECTRICIAN_309A_FAQ = [
  {
    question: "Can I try the course before I pay?",
    answer: "Yes. 15 practice questions, the study notes and the formula sheet are free. You don't need an account or a credit card.",
  },
  {
    question: "Does it work for my province?",
    answer: "Every province and territory uses this exam for the Red Seal, and most use it as the final certification exam. Your apprenticeship office decides who can write it and books the exam.",
  },
  {
    question: "I'm in Ontario. Is this the 309A exam?",
    answer: "Yes. Ontario calls the trade Electrician, Construction and Maintenance, or 309A. Its candidates write the Red Seal Construction Electrician exam.",
  },
  {
    question: "What about Alberta and Quebec?",
    answer: "Alberta apprentices certify through Alberta's own period exams, and the Red Seal is an optional extra. In Quebec, you need a Quebec certificate first. This course prepares you for the Red Seal exam, not for the Alberta period exams or the Quebec qualification exam.",
  },
  {
    question: "Is the course in French?",
    answer: "No. The course is in English. The Red Seal exam itself is offered in English or French.",
  },
  {
    question: "Are these real exam questions?",
    answer: "No. Echelon writes its own questions and follows the published exam outline. We are independent and not affiliated with the Red Seal Program or any apprenticeship authority.",
  },
  {
    question: "Which version of the exam does it follow?",
    answer: "The outline used for today's exams. Red Seal has published a newer standard, but its new exams are still being developed.",
  },
  {
    question: "How long does a pass last?",
    answer: "12 months from the day you pay. It is one payment for one learner, and it does not renew by itself.",
  },
] as const;
