import { wastewaterStreamForProduct } from "../shared/wastewaterPaths";
/**
 * Study-utility page metadata (mock exams, flashcards, formula sheets, standalone hubs).
 *
 * Previously these routes were client-only, so search-engine crawlers received the
 * homepage's <title>, canonical, and empty body. This module derives per-page
 * metadata from the canonical courseRegistry so every publicly linked utility page
 * has server-rendered title, description, canonical, H1, JSON-LD, and body copy.
 *
 * Coverage:
 *   - /{course}-mock, /{course}-flashcards, /formulas-{...} for every active course
 *   - Standalone hubs: /formulas, /math-practice, /career, /chem-calc, /lab, /command,
 *     /process, /wastewater, /distribution-guide, /collection-guide, /pumping,
 *     /instrumentation, /partnerships, /municipal-solutions
 *
 * The `PageMeta` shape and JSON-LD helpers live in pageSsr.ts and are re-imported here.
 */

import { getAllCourses, type CourseEntry } from "../shared/courseRegistry";
import { mathInventory } from "../shared/operatorInventory";
import { MUNICIPAL_SOLUTIONS_META } from "../shared/municipalSolutionsMeta";
import { usCourseDetailHref } from "../shared/usStateSeo";
import { usCoursePassHref } from "../shared/funnelNavigation";
import { REPLACED_US_COURSES } from "../shared/usCommercialRelease";

const SITE_URL = "https://echeloninstitute.ca";

export interface StudyUtilityPageMeta {
  path: string;
  title: string;
  description: string;
  h1: string;
  changefreq: string;
  priority: string;
  bodyHtml: string;
  /** Optional JSON-LD schema block (already serialized) */
  jsonLd?: string;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildLearningResourceJsonLd(args: {
  path: string;
  title: string;
  description: string;
  learningResourceType: string;
  isAccessibleForFree?: boolean;
}): string {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "LearningResource",
    name: args.title,
    description: args.description,
    url: `${SITE_URL}${args.path}`,
    inLanguage: "en-CA",
    learningResourceType: args.learningResourceType,
    isAccessibleForFree: args.isAccessibleForFree ?? true,
    provider: {
      "@type": "EducationalOrganization",
      name: "Echelon Institute",
      url: SITE_URL,
    },
  });
}

// Inventory and buyer eligibility are checked on the course page. Cached study
// previews must not advertise a sale or declare checkout closed.
function usPracticeLinks(course: CourseEntry): string {
  const replacement = REPLACED_US_COURSES[course.courseKey];
  const href = replacement?.page ?? usCoursePassHref(course.courseKey) ?? usCourseDetailHref(course.courseKey);
  const label = replacement ? "Compare the new courses by grade" : "Check course details and access options";
  const options = href ? ` <a href="${escapeHtml(href)}">${label}</a>.` : "";
  return `<p><a href="${SITE_URL}${course.quizPath}">Try the ${escapeHtml(course.displayName)} practice preview</a>.${options}</p>`;
}

function mockPageMeta(course: CourseEntry): StudyUtilityPageMeta {
  const path = course.mockExamPath;
  const display = course.displayName;
  const us = course.examFamily === "us-state" || course.examFamily === "us-wpi";
  const title = `${display} Mock Exam | Echelon Institute`;
  const fullDescription = `Take a full-length ${display} mock exam with a realistic timer, question flags, and module-level scoring. Prepare for the certification exam under real test conditions.`;
  const description = us ? `Practice for ${display} with a timed mock exam. Review your answers and check course access options.` : fullDescription.length < 200
    ? fullDescription
    : `Prepare for ${display} with a timed mock exam, question flags, and module-level scoring.`;
  return {
    path,
    title,
    description,
    h1: `${display} Mock Exam`,
    changefreq: "weekly",
    priority: "0.8",
    jsonLd: buildLearningResourceJsonLd({
      path,
      title,
      description,
      learningResourceType: "Mock Exam",
      isAccessibleForFree: !us,
    }),
    bodyHtml: us ? `
      <h2>Timed practice</h2>
      <p>This ${escapeHtml(display)} mock uses Echelon practice settings. Check your exam notice for the official format and time limit.</p>
      ${usPracticeLinks(course)}
    ` : `
      <h2>Full-Length Timed Mock Exam</h2>
      <p>The ${escapeHtml(display)} mock exam simulates the real certification test format, with a timer, question flags, review mode, and module-level scoring so you can see exactly where to focus your remaining study time.</p>
      <h2>What the Mock Exam Covers</h2>
      <p>Questions are drawn from the ${escapeHtml(display)} question bank and weighted to the published blueprint. Every question includes a detailed explanation on review, plus a link to the underlying study module and process guide.</p>
      <h2>Continue Practising</h2>
      <p><a href="${SITE_URL}${course.quizPath}">Return to the ${escapeHtml(display)} practice questions</a>${
        course.flashcardPath
          ? ` or <a href="${SITE_URL}${course.flashcardPath}">review flashcards</a>`
          : ""
      }${
        course.formulaPath
          ? ` and the <a href="${SITE_URL}${course.formulaPath}">formula sheet</a>`
          : ""
      }.</p>
      <h2>Independent Preparation Provider</h2>
      <p>Echelon Institute is an independent preparation provider and is not affiliated with any certifying authority. Confirm the current exam blueprint and eligibility with the applicable regulator.</p>
    `,
  };
}

function flashcardPageMeta(course: CourseEntry): StudyUtilityPageMeta | null {
  if (!course.flashcardPath) return null;
  const path = course.flashcardPath;
  const display = course.displayName;
  const us = course.examFamily === "us-state" || course.examFamily === "us-wpi";
  const title = `${display} Flashcards | Echelon Institute`;
  const fullDescription = `Study ${display} concepts with explanation-backed flashcards organized by exam module. Review definitions, formulas, and process concepts.`;
  const description = us ? `Review ${display} concepts with flashcards. Try a practice preview and check course access options.` : fullDescription.length < 200 ? fullDescription
    : `Review ${display} with explanation-backed flashcards organized by module.`;
  return {
    path,
    title,
    description,
    h1: `${display} Flashcards`,
    changefreq: "weekly",
    priority: "0.7",
    jsonLd: buildLearningResourceJsonLd({
      path,
      title,
      description,
      learningResourceType: "Flashcards",
      isAccessibleForFree: !us,
    }),
    bodyHtml: us ? `
      <h2>Review key concepts</h2>
      <p>Use ${escapeHtml(display)} flashcards for independent practice. Check your certifying authority’s outline for the topics on your exam.</p>
      ${usPracticeLinks(course)}
    ` : `
      <h2>Concept Review by Module</h2>
      <p>Review ${escapeHtml(display)} concepts with explanation-backed flashcards organized by module. Each card includes the concept, a plain-language explanation, and links to the underlying practice questions.</p>
      <h2>Study Alongside Practice</h2>
      <p>Flashcards complement the ${escapeHtml(display)} practice question bank. When you get a practice question wrong, the flashcard set gives you a focused way to lock in the underlying concept before you try again.</p>
      <p><a href="${SITE_URL}${course.quizPath}">Return to ${escapeHtml(display)} practice</a> or <a href="${SITE_URL}${course.mockExamPath}">take the mock exam</a>.</p>
      <h2>Independent Preparation Provider</h2>
      <p>Echelon Institute is an independent preparation provider. It does not issue certificates or guarantee an exam result.</p>
    `,
  };
}

function formulaPageMeta(course: CourseEntry): StudyUtilityPageMeta | null {
  if (!course.formulaPath) return null;
  const path = course.formulaPath;
  const display = course.displayName;
  const title = `${display} Formula Sheet | Echelon Institute`;
  const description = `${display} exam formula reference with worked examples for CT values, dosing, hydraulics, pump power, and process calculations.`;
  return {
    path,
    title,
    description,
    h1: `${display} Formula Sheet`,
    changefreq: "monthly",
    priority: "0.7",
    jsonLd: buildLearningResourceJsonLd({
      path,
      title,
      description,
      learningResourceType: "Formula Reference",
    }),
    bodyHtml: `
      <h2>Formula Reference for the ${escapeHtml(display)} Exam</h2>
      <p>This sheet lists the calculations most likely to appear on the ${escapeHtml(display)} exam — CT values, chemical dosing, hydraulics, pump power, detention time, and process control — with worked examples showing correct unit handling and setup.</p>
      <h2>Use It Alongside the Practice Bank</h2>
      <p>When a practice calculation goes wrong, use the formula sheet to check your setup before looking at the answer. Write the formula, plug in units, and sanity-check the result — the same three steps examiners reward with partial marks.</p>
      <p><a href="${SITE_URL}${course.quizPath}">Practise ${escapeHtml(display)} questions</a> or <a href="${SITE_URL}${course.mockExamPath}">take the mock exam</a>.</p>
      <h2>Independent Preparation Provider</h2>
      <p>Echelon Institute is an independent preparation provider. Always confirm which references are permitted in the actual exam with your certifying authority.</p>
    `,
  };
}

// Standalone hubs that live outside the per-course flow but are publicly linked and rank in Google.
const STANDALONE_HUBS: StudyUtilityPageMeta[] = [
  {
    path: "/formulas",
    title: "Ontario Operator Exam Formula Sheet | Echelon Institute",
    description:
      "33 Ontario water and wastewater operator exam formulas with worked examples — CT values, SVI, pump power, dosing, hydraulics, and more.",
    h1: "Ontario Operator Exam Formula Sheet",
    changefreq: "monthly",
    priority: "0.7",
    jsonLd: buildLearningResourceJsonLd({
      path: "/formulas",
      title: "Ontario Operator Exam Formula Sheet",
      description:
        "33 Ontario water and wastewater operator exam formulas with worked examples.",
      learningResourceType: "Formula Reference",
    }),
    bodyHtml: `
      <h2>All the Formulas You Need for the Ontario Exam</h2>
      <p>This sheet consolidates the 33 formulas most likely to appear on Ontario OWWCO water and wastewater operator exams — CT values, chemical dosing, sludge volume index, pump power, detention time, filter loading rate, and more — each with a worked example showing correct unit handling.</p>
      <h2>Also Available Per Course</h2>
      <p>Every Class 1–4 water and wastewater course has its own targeted formula sheet inside the platform. Pick the one that matches your exam class for the tightest scope.</p>
      <p><a href="${SITE_URL}/math-practice">Try the calculation-only practice mode</a> to drill the formulas you just reviewed.</p>
    `,
  },
  {
    path: "/math-practice",
    title:
      "Math Practice Hub — Water & Wastewater Operator Exam Calculations | Echelon Institute",
    description: mathInventory,
    h1: "Master the Calculations. Pass the Exam.",
    changefreq: "weekly",
    priority: "0.8",
    jsonLd: buildLearningResourceJsonLd({
      path: "/math-practice",
      title: "Math Practice Hub for Water and Wastewater Operators",
      description: mathInventory,
      learningResourceType: "Practice Problems",
    }),
    bodyHtml: `
      <h2>Calculation-Only Practice, Course by Course</h2>
      <p>${mathInventory} Choose a course to practise with worked solutions, exam tips and feedback on units.</p>
      <h2>Choose a Calculation Topic</h2>
      <p>In an Ontario or WPI-aligned course, filter by a module such as Hydraulics or Chemical Dosing and switch on Math Practice mode for targeted drills.</p>
      <p><a href="${SITE_URL}/formulas">Review the master formula sheet</a> or <a href="${SITE_URL}/chem-calc">try the interactive chemical dosing calculator</a>.</p>
    `,
  },
  {
    path: "/process-lab",
    title: "3D Water and Wastewater Treatment Lab | Echelon Institute",
    description: "Explore two treatment plants and a 3D town. Inspect 32 cutaways and investigate ten simulated water and wastewater incidents.",
    h1: "Treatment processes",
    changefreq: "monthly",
    priority: "0.7",
    bodyHtml: `
      <h2>Follow a drop through a treatment plant</h2>
      <p>Explore screening, settling, aeration and disinfection in the wastewater plant. Switch to drinking water to compare coagulation, flocculation, filtration and chlorine contact. Open individual units to identify their working parts.</p>
      <p>Compare the effects of changing flow and check your understanding with free practice questions. Visit the <a href="${SITE_URL}/distribution-guide">water distribution guide</a> or the <a href="${SITE_URL}/collection-guide">wastewater collection guide</a> for five additional investigations. The examples use illustrative readings and do not prescribe operating limits.</p>
      <p><a href="${SITE_URL}/guides">Study guides</a> · <a href="${SITE_URL}/command">Echelon Command</a></p>
    `,
  },
  {
    path: "/process",
    title: "Water Treatment Process Guide | Echelon Institute",
    description:
      "Interactive drinking water treatment process guide — coagulation, flocculation, sedimentation, filtration, disinfection — with topic-linked practice questions.",
    h1: "Interactive Water Treatment Process Guide",
    changefreq: "monthly",
    priority: "0.7",
    bodyHtml: `
      <h2>See the Full Treatment Train</h2>
      <p>The Echelon water treatment process guide walks through coagulation, flocculation, sedimentation, filtration, disinfection (chlorination, UV, ozone), chemical feed, iron and manganese removal, and finished-water storage using interactive SVG diagrams.</p>
      <h2>Practise Every Concept</h2>
      <p>Every diagram links to the underlying practice questions in the Class 1–4 Water Treatment courses. When you hit a topic that's unclear, jump to targeted practice and come back.</p>
      <p><a href="${SITE_URL}/wastewater">Continue to the wastewater treatment guide</a> or <a href="${SITE_URL}/distribution-guide">explore the distribution guide</a>.</p>
    `,
  },
  {
    path: "/wastewater",
    title: "Wastewater Treatment Process Guide | Echelon Institute",
    description:
      "Interactive wastewater treatment process guide — primary and secondary treatment, biological processes, sludge handling — with topic-linked practice questions.",
    h1: "Interactive Wastewater Treatment Process Guide",
    changefreq: "monthly",
    priority: "0.7",
    bodyHtml: `
      <h2>From Headworks to Effluent</h2>
      <p>The Echelon wastewater treatment guide covers screening and grit removal, primary clarifiers, activated sludge, secondary clarifiers, disinfection, and biosolids handling using interactive SVG diagrams and topic-linked practice.</p>
      <h2>Ontario and WPI-Aligned</h2>
      <p>Content maps to Ontario OWWCO Class 1–4 wastewater treatment blueprints and to the WPI wastewater treatment need-to-know criteria used in BC, Alberta, Saskatchewan, and Manitoba.</p>
      <p><a href="${SITE_URL}/collection-guide">Continue to the collection guide</a> or <a href="${SITE_URL}/process">review the drinking water process guide</a>.</p>
    `,
  },
  {
    path: "/distribution-guide",
    title: "Water Distribution System Guide | Echelon Institute",
    description:
      "Trace drinking water across a 3D town, inspect seven cutaways and simulate a main break. Study pumps, storage and pressure with practice questions.",
    h1: "Interactive Water Distribution System Guide",
    changefreq: "monthly",
    priority: "0.7",
    bodyHtml: `
      <h2>Distribution System Fundamentals</h2>
      <p>Explore mains, valves, hydrants, storage tanks, booster stations, cross-connection control, disinfection residual monitoring, flushing, and water age using interactive diagrams and topic-linked practice questions.</p>
      <p><a href="${SITE_URL}/pumping">Study pump anatomy and performance curves</a> or <a href="${SITE_URL}/process">return to the treatment guide</a>.</p>
    `,
  },
  {
    path: "/collection-guide",
    title: "Wastewater Collection System Guide | Echelon Institute",
    description:
      "Explore sewers under a 3D town, inspect seven cutaways and compare lift station levels in dry weather, heavy rain and pump failure.",
    h1: "Interactive Wastewater Collection System Guide",
    changefreq: "monthly",
    priority: "0.7",
    bodyHtml: `
      <h2>Collection System Fundamentals</h2>
      <p>Explore gravity sewers, manholes, lift stations, force mains, sewer cleaning and inspection, inflow and infiltration, hydrogen sulfide control, and combined sewer overflows using interactive diagrams and topic-linked practice.</p>
      <p><a href="${SITE_URL}/wastewater">Continue to the wastewater treatment guide</a> or <a href="${SITE_URL}/pumping">study pump anatomy</a>.</p>
    `,
  },
  {
    path: "/career",
    title: "Water Operator Career Map | Echelon Institute",
    description:
      "Compare water and wastewater operator certification requirements, Job Bank wages and employer pay examples across five Canadian provinces.",
    h1: "Water Operator Career Map",
    changefreq: "monthly",
    priority: "0.7",
    bodyHtml: `
      <h2>Operator certification</h2>
      <p>Review education and experience requirements in Ontario, British Columbia, Alberta, Saskatchewan and Manitoba. Ontario’s Water Quality Analyst certificate has a separate path.</p>
      <h2>Treatment plant operator wages</h2>
      <p>Compare provincial and regional pay for water and waste treatment plant operators across all certification levels. The November 2026 <a href="https://open.canada.ca/data/en/dataset/adad580f-76b0-4502-bd05-20c125de9116">Job Bank wage release</a> covers 2024–25. <a href="${SITE_URL}/jobs">Browse operator jobs</a> to check individual employer rates.</p>
    `,
  },
  {
    path: "/chem-calc",
    title: "Chemical Feed Lab and Dosing Calculators | Echelon Institute",
    description:
      "Explore a simulated chemical feed station, practise calibration and calculate chlorine, alum, lime, fluoride and polymer feed rates.",
    h1: "Chemical Feed and Dosing Systems",
    changefreq: "monthly",
    priority: "0.6",
    bodyHtml: `
      <h2>How do you check a metering pump?</h2>
      <p>Practise a timed drawdown in the simulated 3D station. Divide the change in volume in mL by the elapsed seconds and multiply by 3.6 to get L/h. Compare this with the commanded feed rate. A volume test alone cannot verify chemical strength.</p>
      <p>Practise chlorine, alum, lime, fluoride and polymer calculations. Each simulation represents a separate system for training only. <a href="${SITE_URL}/formulas">Review the formula sheet</a> or <a href="${SITE_URL}/math-practice">try calculation-only practice</a>.</p>
    `,
  },
  {
    path: "/lab",
    title: "Water Operator Lab & Sampling Guide | Echelon Institute",
    description:
      "Water and wastewater lab procedures reference — jar tests, turbidity, chlorine residual, alkalinity, BOD, and QA/QC — with practice questions.",
    h1: "Water Operator Lab and Sampling Guide",
    changefreq: "monthly",
    priority: "0.6",
    bodyHtml: `
      <h2>Common Lab Tests, Explained</h2>
      <p>Reference guide for the lab procedures operators must know for certification exams — jar tests, turbidity, chlorine residual (DPD), alkalinity, hardness, pH, BOD, TSS — with method summaries, common errors, and QA/QC expectations.</p>
      <p><a href="${SITE_URL}/formulas">Review lab-related formulas</a>.</p>
    `,
  },
  {
    path: "/command",
    title: "Echelon Command · Drinking Water Incident Practice | Echelon Institute",
    description:
      "Practise four drinking water incidents in Echelon Command. Read simulated plant data, make five decisions per scenario and review the consequences.",
    h1: "Echelon Command",
    changefreq: "monthly",
    priority: "0.6",
    bodyHtml: `
      <h2>Drinking water incident practice</h2>
      <p>Choose a scenario involving storm-related turbidity, a chemical dosing failure, a water main break or a boil water advisory. Use simulated readings to make five decisions, then review your score and the consequences of each choice.</p>
      <p><a href="${SITE_URL}/lab">Review lab and sampling procedures</a> or <a href="${SITE_URL}/process">study the treatment process</a>.</p>
    `,
  },
  {
    path: "/pumping",
    title: "Water & Wastewater Pumping Systems Guide | Echelon Institute",
    description:
      "Explore a 3D pump station, compare single, parallel and series operation, investigate faults and practise pump calculations.",
    h1: "Interactive Pumping Systems Guide",
    changefreq: "monthly",
    priority: "0.7",
    bodyHtml: `
      <h2>Centrifugal Pumps, End to End</h2>
      <p>Trace a pump station, inspect the impeller, drive and discharge line, and change the speed and static lift. Compare head, efficiency and net positive suction head on interactive curves before working through four fault investigations and an exam-style practice quiz.</p>
      <p><a href="${SITE_URL}/distribution-guide">Continue to distribution</a> or <a href="${SITE_URL}/collection-guide">explore lift stations in the collection guide</a>.</p>
    `,
  },
  {
    path: "/instrumentation",
    title: "Water Operator Instrumentation & Process Control | Echelon Institute",
    description:
      "Explore a simulated SCADA panel. Tune the level controller, test a 4–20 mA transmitter, interpret alarms and practise exam questions.",
    h1: "Instrumentation and Process Control Guide",
    changefreq: "monthly",
    priority: "0.7",
    bodyHtml: `
      <h2>SCADA, PLCs, and Feedback Control</h2>
      <p>Use a virtual tank station to compare a sensor reading with actual water level. Adjust the pump command, tune a PID loop and see how an independent switch responds. Review 11 types of instruments, trend data and alarm scenarios before testing your knowledge.</p>
      <p><a href="${SITE_URL}/pumping">Continue to pumping systems</a> or <a href="${SITE_URL}/process">return to the treatment process guide</a>.</p>
    `,
  },
  {
    path: "/municipal-solutions",
    ...MUNICIPAL_SOLUTIONS_META.en,
    h1: "Custom solutions for municipalities",
    changefreq: "monthly",
    priority: "0.6",
    bodyHtml: `
      <p><a href="${SITE_URL}/municipal-solutions#examples">Explore examples</a> or <a href="${SITE_URL}/municipal-solutions#project">discuss a municipal project</a>.</p>
      <section id="examples">
        <h2>Digital inspections, reports and training</h2>
        <p>Operators can record inspections in the field, automate recurring reports and review results on a custom dashboard. Interactive training can walk operators through their own plant and equipment.</p>
      </section>
      <section id="project">
        <h2>Discuss your project</h2>
        <p>Tell Echelon Institute which task your team wants to improve and how you handle it today.</p>
        <noscript><a href="mailto:abello@echeloninstitute.ca">Email Echelon Institute</a></noscript>
      </section>
    `,
  },
  {
    path: "/partnerships",
    title: "Operator Training Partnerships | Echelon Institute",
    description:
      "Plan group exam preparation or a custom 3D training walkthrough for water and wastewater operators. Explore examples, team pricing and partnership options.",
    h1: "Bring your plant into the classroom.",
    changefreq: "monthly",
    priority: "0.5",
    bodyHtml: `
      <h2>Operator training partnerships</h2>
      <p>Utilities, training providers, colleges and industry associations can plan group exam preparation for water and wastewater operators. Assign licences, invite operators and follow study progress. <a href="${SITE_URL}/teams">View team pricing</a> or explore <a href="${SITE_URL}/municipal-solutions">municipal solutions</a>.</p>
      <h2>3D plant and equipment walkthroughs</h2>
      <p>Use a narrated plant tour, equipment cutaway or animated assembly to teach a process. Our independent examples include drinking water treatment, wastewater treatment and a dewatering centrifuge.</p>
      <h2>Discuss a project</h2>
      <p>Email <a href="mailto:abello@echeloninstitute.ca">abello@echeloninstitute.ca</a> with your training goal, group size and timing.</p>
    `,
  },
];

/**
 * Return every study-utility SSR page (mock exams, flashcards, formula sheets, hubs).
 * Deduplicates by path so the caller can safely spread this into STATIC_PAGE_META.
 */
export function getStudyUtilityPageMeta(): StudyUtilityPageMeta[] {
  const pages: StudyUtilityPageMeta[] = [];
  const seen = new Set<string>();

  const push = (page: StudyUtilityPageMeta | null): void => {
    if (!page) return;
    if (seen.has(page.path)) return;
    seen.add(page.path);
    pages.push(page);
  };

  for (const hub of STANDALONE_HUBS) push(hub);

  for (const course of getAllCourses()) {
    // Quebec tools and signed wastewater tabs use private, noindex app routes.
    if (!course.isActive || course.examFamily === "qc-state" || wastewaterStreamForProduct(course.courseKey)) continue;
    // Skip the 309A mock/flashcards — those are hand-authored in pageSsr.ts already.
    if (course.courseKey === "electrician-309a") continue;
    push(mockPageMeta(course));
    push(flashcardPageMeta(course));
    push(formulaPageMeta(course));
  }

  return pages;
}
