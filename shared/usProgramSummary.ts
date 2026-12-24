import { resolveUSProgram, type USProgramEvidence, type USStateConfig } from "./usExamRouting";
import { US_LEARNER_NOTE_PROGRAMS } from "./usLearnerNotes";

/**
 * What a learner sees about a state program. The notes, limits and course needs
 * in usExamResearch are working records for maintainers ("shared routing remains
 * off", "do not advertise…"), so public pages describe the same finding in plain
 * words instead of printing them.
 */
const ROMAN = ["", "I", "II", "III", "IV"];

/** Local level text without research asides such as "latest DOCX revision unverified". */
export function usLocalLevels(program: USProgramEvidence): string {
  const text = program.localLevels
    .split(/(?<=[.;])\s+/)
    .filter(part => !/unverified|not (?:explicitly )?(?:stated|verified)|the opened|opened (?:category|source)|^one listed|^portal exam label|published application/i.test(part))
    .join(" ")
    .replace(/\s+-\s+/g, " – ")
    .replace(/[;\s]+$/, "")
    .trim();
  return text || "Check with the certifying authority";
}

export function usProgramSummary(state: Pick<USStateConfig, "code" | "name">, evidence: USProgramEvidence, now?: Date): string {
  const program = resolveUSProgram(evidence, now);
  // A dated change carries its own learner-ready announcement.
  if (program.note !== evidence.note) return program.note;
  if (program.formatReviewedAt || US_LEARNER_NOTE_PROGRAMS.has(`${state.code}:${program.stream}`)) return program.note;
  const matches = Object.entries(program.localLabelsByWpiClass ?? {})
    .filter(([level]) => program.verifiedSharedLevels.includes(Number(level)))
    .map(([level, label]) => `${label} matches WPI Class ${ROMAN[Number(level)]}`);
  if (matches.length) {
    const list = matches.length > 1 ? `${matches.slice(0, -1).join(", ")} and ${matches.at(-1)}` : matches[0];
    return `${state.name} uses standardized WPI exams here. ${list}. Ask the authority about any grade that is not listed.`;
  }
  switch (program.examSystem) {
    case "wpi-standardized":
      return `${state.name} uses standardized WPI exams for this stream. Ask the authority which WPI class matches your grade before you choose a course.`;
    case "wpi-unspecified":
      return "WPI provides testing services here. Confirm your exam version and class with the program before selecting practice.";
    case "no-separate-state-class":
      return `The ${state.name} certification program lists no separate class for this work. Check local requirements with your utility.`;
    case "association-specific":
      return "Check the association’s exam requirements and confirm which credential your employer accepts.";
    case "wpi-customized":
      return `WPI prepares a customized exam for ${state.name}. Follow the state’s own exam outline and use our practice for the shared technical topics.`;
    case "state-specific":
      return `${state.name} has its own exam for this stream. Follow the official outline for your grade and use our practice for the shared technical topics.`;
    case "mixed":
      return `Some ${state.name} exams in this stream are standardized and others may be written for the state. Check which one your grade uses.`;
    default:
      return "Check the exam outline for your grade with the authority. Our practice covers the technical topics these exams share.";
  }
}

const STATE_CHECKS: Partial<Record<string, string>> = {
  OR: "Confirm the stream and grade on your DEQ exam approval. The Small Wastewater System exam is separate from Grades I–IV.",
  VA: "Virginia numbers wastewater treatment classes in reverse order from WPI. Use the class on your DPOR approval and check the exam edition before choosing a pass.",
  MS: "MDEQ treatment Classes I–IV have grade-specific study plans. Voluntary collection Classes I-C and II-C are separate. General practice does not establish a class match.",
  MO: "For exams from January 1, 2027, match the grade on your Missouri DNR notice. Distribution Systems 1, 2 and 3 use WPI Classes II, III and IV. Voluntary collection and CAFO exams are separate.",
  NV: "Verify your grade with NWEA. Wastewater treatment certification is mandatory. Collection certification is voluntary.",
  SC: "Check the exact license type and level on your exam notice. The Biological Wastewater license and the voluntary WEASC collection credential follow different rules.",
  GA: "Use your Georgia class when choosing a course. The WPI class numbers for biological treatment differ from Georgia’s. Collection has a single separate certificate.",
  AZ: "Verify the profession, grade and testing arrangements with ADEQ. Grade 1 is the usual entry point. Ask ADEQ about approval before testing early or skipping a grade.",
  AK: "Confirm your facility classification, required level and current exam edition with Alaska DEC. The small water system exams and wastewater stabilization pond exam have separate requirements.",
  TX: "Confirm the class on your TCEQ approval and the current testing arrangements before booking. Exam preparation does not replace approved training, experience or licensing fees.",
};

/** One practical check before a learner books an exam or buys a pass. */
export function usRegistrationCheck(state: Pick<USStateConfig, "code" | "name">): string {
  return STATE_CHECKS[state.code]
    ?? `Look at your ${state.name} approval or exam notice for the exact stream and grade. Ask the certifying authority which exam edition you will write, what experience or training you need first, and which calculator and references you may bring.`;
}

/** The body a learner would recognize, without the divisions and process notes on record. */
export function shortAuthorityName(name: string): string {
  const main = name.split(/;|\s{2,}-\s+|\s+-\s+|\s+\/\s+/)[0].trim();
  return /^[^(]*\([A-Z]{2,}\)/.exec(main)?.[0] ?? main.split(",")[0].trim();
}
