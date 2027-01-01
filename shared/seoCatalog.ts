import { getAllCourses, getCourseByKey, type CourseEntry } from "./courseRegistry";
import { TEXAS_ELECTRICIAN } from "./texasElectricianBlueprint";
import { tradeForCourse } from "./trades";
import { INDIVIDUAL_PRODUCTS } from "./products";
import { statePracticeBank } from "./pennsylvaniaBanks";
import { getReleasedUSProduct } from "./usCommercialRelease";
import { US_STATE_NAMES } from "./usStateNames";

export const SITE_URL = "https://echeloninstitute.ca";

export interface RegionSeoPage {
  slug: string;
  path: string;
  name: string;
  shortName: string;
  authorityName: string;
  authorityUrl: string;
  title: string;
  description: string;
  heading: string;
  summary: string;
  frameworkNote: string;
  courseFamily: CourseEntry["examFamily"];
}

export const REGION_SEO_PAGES: RegionSeoPage[] = [
  {
    slug: "ontario",
    path: "/canada/ontario",
    name: "Ontario",
    shortName: "Ontario",
    authorityName: "Ontario Water Wastewater Certification Office (OWWCO)",
    authorityUrl: "https://owwco.ca/preparing-for-your-exam/",
    title: "Ontario Water & Wastewater Operator Exam Prep",
    description:
      "Prepare for Ontario OIT and Class 1–4 water and wastewater operator exams with course-specific practice, mock exams, flashcards, process guides, and an AI tutor.",
    heading: "Ontario Water and Wastewater Operator Exam Prep",
    summary:
      "Echelon provides Ontario-specific preparation for OIT, Water Quality Analyst, Water Treatment, Water Distribution and Supply, Wastewater Treatment, and Wastewater Collection candidates.",
    frameworkNote:
      "Ontario candidates should use the current OWWCO exam information and need-to-know material as the authority for eligibility, registration, permitted references, and exam requirements.",
    courseFamily: "ontario",
  },
  {
    slug: "british-columbia",
    path: "/canada/british-columbia",
    name: "British Columbia",
    shortName: "BC",
    authorityName: "Environmental Operators Certification Program (EOCP)",
    authorityUrl:
      "https://eocp.ca/certified-operators/preparing-for-your-exam/",
    title: "BC EOCP Water & Wastewater Operator Exam Prep",
    description:
      "WPI-aligned water treatment, wastewater treatment, distribution, and collection exam practice for British Columbia operators preparing through EOCP.",
    heading: "British Columbia EOCP Operator Exam Prep",
    summary:
      "Echelon's WPI-aligned courses support British Columbia operators studying across water treatment, wastewater treatment, water distribution, and wastewater collection.",
    frameworkNote:
      "EOCP controls British Columbia certification and examination requirements. Confirm your facility type, classification, exam syllabus, and eligibility with EOCP before selecting a course.",
    courseFamily: "western",
  },
  {
    slug: "alberta",
    path: "/canada/alberta",
    name: "Alberta",
    shortName: "Alberta",
    authorityName: "Government of Alberta operator certification program",
    authorityUrl:
      "https://www.alberta.ca/water-wastewater-operator-certification",
    title: "Alberta Water & Wastewater Operator Exam Prep",
    description:
      "WPI-aligned practice for Alberta water treatment, wastewater treatment, distribution, and collection operator certification exams, Class I–IV.",
    heading: "Alberta Water and Wastewater Operator Exam Prep",
    summary:
      "Echelon provides WPI-aligned practice courses for Alberta operators studying water treatment, wastewater treatment, water distribution, and wastewater collection.",
    frameworkNote:
      "The Government of Alberta controls operator certification and examination requirements. Confirm the current certification pathway and exam blueprint with the province before purchasing preparation material.",
    courseFamily: "western",
  },
  {
    slug: "saskatchewan",
    path: "/canada/saskatchewan",
    name: "Saskatchewan",
    shortName: "Saskatchewan",
    authorityName: "Saskatchewan Operator Certification Board",
    authorityUrl: "https://saskocb.ca/certification-exams/",
    title: "Saskatchewan Water & Wastewater Operator Exam Prep",
    description:
      "WPI-aligned water and wastewater operator exam practice for Saskatchewan treatment, distribution, and collection candidates, Class I–IV.",
    heading: "Saskatchewan Water and Wastewater Operator Exam Prep",
    summary:
      "Echelon provides WPI-aligned practice for Saskatchewan operators across treatment, distribution, and collection certification streams.",
    frameworkNote:
      "The Saskatchewan Operator Certification Board issues operator certificates. Confirm exam arrangements with your test centre and check certification requirements with the Board before choosing a course.",
    courseFamily: "western",
  },
  {
    slug: "manitoba",
    path: "/canada/manitoba",
    name: "Manitoba",
    shortName: "Manitoba",
    authorityName: "Government of Manitoba operator certification program",
    authorityUrl: "https://www.gov.mb.ca/sd/waste_management/wastewater/wastewater_certification_program/index.html",
    title: "Manitoba Water & Wastewater Operator Exam Prep",
    description:
      "WPI-aligned water treatment, wastewater treatment, distribution, and collection operator exam practice for Manitoba candidates, Class I–IV.",
    heading: "Manitoba Water and Wastewater Operator Exam Prep",
    summary:
      "Echelon provides WPI-aligned preparation for Manitoba water and wastewater operators studying treatment, distribution, and collection topics.",
    frameworkNote:
      "The Government of Manitoba controls operator certification requirements. Confirm the current exam, classification, and eligibility rules with the province before selecting a preparation course.",
    courseFamily: "western",
  },
];

const PRODUCT_BY_KEY = new Map(
  INDIVIDUAL_PRODUCTS.map(product => [product.key, product])
);

const TRACK_LABELS: Record<CourseEntry["track"], string> = {
  "water-treatment": "Water Treatment",
  "wastewater-treatment": "Wastewater Treatment",
  "water-distribution": "Water Distribution",
  "wastewater-collection": "Wastewater Collection",
  "water-quality": "Water Quality Analyst",
  oit: "Operator-in-Training",
  "construction-electrician": "Construction Electrician",
};

export interface CourseSeoPage {
  courseKey: string;
  path: string;
  displayName: string;
  title: string;
  description: string;
  heading: string;
  jurisdictionLabel: string;
  trackLabel: string;
  levelLabel: string;
  priceCAD: number;
  /** Native sale currency; "usd" for the US-authored products, else "cad". */
  currency: "cad" | "usd";
  quizPath: string;
  mockExamPath: string;
  flashcardPath: string | null;
  formulaPath: string | null;
  regionPath: string;
  regionLabel: string;
}

/**
 * The grade a state course names, such as "Class B" or "Grades I–IV". A course
 * that names none covers its whole stream, so it gets no level label.
 */
export function stateLevelLabel(courseKey: string): string {
  const label = statePracticeBank(courseKey)?.label ?? "";
  const grade = "(?:[IVX]+-[A-Z]\\b|[IVX]+[A-Z]?|[A-Z]{1,2}\\d?|\\d)";
  const named = new RegExp(`\\b((?:Subc|C)lass(?:es)?|Grades?|Levels?|Distribution System|Drinking Water|Wastewater|Domestic|MWEA)\\s+(${grade}(?:(?:-| and )${grade})?)(?![A-Za-z])`).exec(label);
  if (named) {
    const kind = ["Drinking Water", "Wastewater", "MWEA"].includes(named[1]) ? "Classes" : named[1] === "Domestic" ? "Grades" : named[1];
    const range = named[2].includes(" and ") ? named[2] : named[2].replace("-", "–");
    return `${range.includes("–") && kind === "Class" ? "Classes" : kind} ${range}`;
  }
  const coded = /\(((?:WW|CS)-\d to (?:WW|CS)-\d|[A-Z]-[A-Z])\)/.exec(label)?.[1];
  return !coded ? "" : /^[A-Z]-[A-Z]$/.test(coded) ? `Classes ${coded.replace("-", "–")}` : coded;
}

/** A page heading reads better without the scope note some state names carry. */
function stateExamName(displayName: string): string {
  return displayName.replace(/\s*\([^)]*\)$/, "").replace(/ Exam$/, "");
}

function levelLabel(course: CourseEntry): string {
  if (statePracticeBank(course.courseKey)) return stateLevelLabel(course.courseKey);
  if (course.track === "water-quality") return "Specialty certification";
  if (course.track === "construction-electrician") return course.allProvinces ? "Red Seal trade certification" : "Journeyman license exam";
  if (course.classLevel === 0) return "Entry level";
  return course.examFamily === "western" || course.examFamily === "us-wpi"
    ? `Class ${["", "I", "II", "III", "IV"][course.classLevel]}`
    : `Class ${course.classLevel}`;
}

/** The French landing page can list any released Québec certificate. */
export function isQuebecLandingActive(): boolean {
  return getAllCourses().some(course => course.examFamily === "qc-state" && course.isActive);
}

/** State courses are sold from the released US list, everything else from the shared one. */
const coursePageProduct = (course: CourseEntry) =>
  PRODUCT_BY_KEY.get(course.productKey) ?? getReleasedUSProduct(course.courseKey);

/** The state a US course is written for. A multi-state course has none. */
function courseState(course: CourseEntry) {
  const code = course.courseKey === "us-texas-class-d-water" || course.courseKey === TEXAS_ELECTRICIAN.courseKey ? "TX" : statePracticeBank(course.courseKey)?.stateCode;
  return US_STATE_NAMES.find(state => state.code === code);
}

export const COURSE_SEO_PAGES: CourseSeoPage[] = getAllCourses()
  .filter(course => course.isActive && course.examFamily !== "qc-state" && coursePageProduct(course))
  .map(course => {
    const product = coursePageProduct(course)!;
    const state = courseState(course);
    const isOntario = course.examFamily === "ontario";
    const isUS = course.examFamily === "us-wpi" || course.examFamily === "us-state";
    const national = course.allProvinces;
    const jurisdictionLabel = national
      ? "Across Canada"
      : isOntario
      ? "Ontario"
      : isUS
        ? state?.name ?? "United States"
        : "WPI-aligned jurisdictions";
    const texasElectrician = course.courseKey === TEXAS_ELECTRICIAN.courseKey;
    const trackLabel = texasElectrician ? "Electrician" : isOntario && course.track === "water-distribution"
      ? "Water Distribution and Supply"
      : TRACK_LABELS[course.track];
    const level = levelLabel(course);
    const stateCourse = Boolean(statePracticeBank(course.courseKey));
    const examName = national ? course.displayName : isOntario ? `Ontario ${course.displayName.replace(/^Ontario /, "").replace(" — ", " ")}`
      : stateCourse ? stateExamName(course.displayName) : course.displayName;
    // A mixed review spans several licenses, so it is not named after one exam.
    const heading = examName.endsWith("General Practice") ? examName : `${examName} Exam Prep`;
    return {
      courseKey: course.courseKey,
      path: `/courses/${course.courseKey}`,
      displayName: course.displayName,
      title: national ? `${heading} (${national.localName})` : heading,
      description: national
        ? `Try 15 free ${examName} practice questions (${national.localName}). Study with circuit drawings, worked solutions and timed mock exams built on the published exam outline.`
        : texasElectrician
        ? `Try 15 free ${examName} practice questions written for the ${TEXAS_ELECTRICIAN.codeEdition} code. Study both parts of the exam with worked solutions, flashcards and timed mock exams.`
        : stateCourse
        ? heading === examName
          ? `Try 15 free questions from ${examName}, then study with worked solutions and a timed mock exam.`
          : `Try 15 free ${examName} practice questions, then study with worked solutions and a timed mock exam.`
        : `Try 15 free ${examName} practice questions. Study a worked example, review the exam requirements and check your progress with a timed mock exam.`,
      heading,
      jurisdictionLabel,
      trackLabel,
      levelLabel: level,
      priceCAD: product.priceCAD,
      currency: product.currency ?? "cad",
      quizPath: course.quizPath,
      mockExamPath: course.mockExamPath,
      flashcardPath: course.flashcardPath,
      formulaPath: course.formulaPath,
      regionPath: national ? "/#find-course" : isOntario ? "/canada/ontario" : state ? `/us/states/${state.slug}` : isUS ? "/us" : "/wpi",
      regionLabel: national ? "Courses" : isOntario ? "Ontario exam prep" : state ? `${state.name} exam prep` : isUS ? "US exam prep" : "WPI exam prep",
    };
  });

export function getRegionSeoPage(slug: string): RegionSeoPage | undefined {
  return REGION_SEO_PAGES.find(page => page.slug === slug);
}

export function getCourseSeoPage(courseKey: string): CourseSeoPage | undefined {
  return COURSE_SEO_PAGES.find(page => page.courseKey === courseKey);
}

/** Region pages list water and wastewater operator courses only. */
export function getCoursesForRegion(page: RegionSeoPage): CourseSeoPage[] {
  return COURSE_SEO_PAGES.filter(course =>
    page.courseFamily === "ontario"
      ? course.jurisdictionLabel === "Ontario" && tradeForCourse(course.courseKey) === "water"
      : course.jurisdictionLabel === "WPI-aligned jurisdictions"
  );
}

export function formatCad(cents: number): string {
  return `CA$${(cents / 100).toFixed(0)}`;
}
