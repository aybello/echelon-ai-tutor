import { stateExamGuidance, withNYGrade } from "./usGradeLinks";
import { nyPracticeHref, type NYSelection } from "@shared/nyGradePractice";
import type { CourseEntry } from "@shared/courseRegistry";
import { formatProductPrice, US_WASTEWATER_PRODUCTS } from "@shared/products";
import { stateLevelLabel } from "@shared/seoCatalog";
import {
  combinedUSWaterPracticeScope, usCatalogueCourses, usLocalExamLabel, US_STREAMS, type USStateConfig, type USStreamKey,
} from "@shared/usExamRouting";
import { usCourseDetailHref } from "@shared/usStateSeo";
import { wastewaterPassHref, wastewaterProductKey } from "@shared/wastewaterPaths";
import type { OperatorInventory } from "@shared/operatorInventory";
import { alaskaPondHref, localStudyLesson } from "./usWastewaterLesson";
import { usCatalogueProduct, usCataloguePassHref } from "./usCoursePass";
import { listedEdition } from "./wastewaterOffer";
import { wastewaterStudy } from "./wastewaterStudy";
import { independentCourseScope } from "./usWastewaterScope";
import { COURSE_CARD_DESCRIPTION, COURSE_CARD_TERM } from "@/components/CatalogueParts";

export type StateCard = {
  key: string;
  courseKey?: string;
  trackLabel: string;
  displayName: string;
  levelLabel?: string;
  description: string;
  price: string;
  term: string;
  href: string;
  linkLabel?: string;
  /** Secondary study link. Mock access remains gated by the course. */
  lesson?: { href: string; label: string };
};

const FREE = { price: "Free", term: "No account needed", linkLabel: "Open guide" } as const;
const CLASS_ORDER = ["Class D", "Class C", "Class B", "Class A"];

/** Class D Water and three state courses cover both water streams in one pass. */
const coversBothWaterStreams = (course: CourseEntry) =>
  course.courseKey === "us-texas-class-d-water" || Boolean(combinedUSWaterPracticeScope(course.courseKey));

function description(course: CourseEntry, state: USStateConfig, grade: string | undefined): string {
  if (state.code === "MO" && grade) {
    return `Practice all 110 questions for ${grade}. Only 100 count toward your score. Review identifies the 10 unscored questions.${
      course.examFamily === "western" ? " This shared WPI course includes Canadian examples and is billed in US dollars." : ""}`;
  }
  if (state.code === "OH" && grade && course.track === "water-distribution") {
    return "Ohio EPA assigns the WPI exam based on your certificate level. Check your assigned WPI class before you choose a pass.";
  }
  const scope = combinedUSWaterPracticeScope(course.courseKey) ?? independentCourseScope[course.courseKey];
  if (scope) return scope;
  if (course.courseKey === "us-texas-class-d-water") return `Covers both water treatment and distribution. ${COURSE_CARD_DESCRIPTION}`;
  if (course.displayName.endsWith("General Practice")) return `A mixed review of treatment, wells and distribution. ${COURSE_CARD_DESCRIPTION}`;
  return COURSE_CARD_DESCRIPTION;
}

export function usCourseCardDetails(course: CourseEntry, state?: USStateConfig, stream?: USStreamKey, ny?: NYSelection): StateCard | undefined {
  const product = usCatalogueProduct(course);
  if (!product) return;
  const grade = usLocalExamLabel(state, course);
  const lesson = localStudyLesson(state, course);
  const guidance = stateExamGuidance(course, state);
  const href = usCourseDetailHref(course.courseKey, state, stream) ?? usCataloguePassHref(course, state, stream);
  return {
    key: course.courseKey,
    courseKey: course.courseKey,
    trackLabel: coversBothWaterStreams(course) ? "Water Treatment and Distribution"
      : US_STREAMS.find(item => item.key === course.track)!.label,
    displayName: course.displayName,
    levelLabel: grade ?? (course.courseKey === "us-texas-class-d-water" ? "Class D"
      : course.examFamily === "us-state" ? stateLevelLabel(course.courseKey) : `Class ${["", "I", "II", "III", "IV"][course.classLevel]}`),
    description: guidance?.description ?? (state ? description(course, state, grade) : COURSE_CARD_DESCRIPTION),
    price: formatProductPrice(product),
    term: COURSE_CARD_TERM,
    href: withNYGrade(href, course.courseKey, ny),
    lesson: lesson ? { href: withNYGrade(lesson.href, course.courseKey, ny), label: lesson.link } : guidance?.link,
  };
}

/** Licenses in the order an operator earns them, with mixed reviews after them. */
export function inLadderOrder(courses: CourseEntry[]): CourseEntry[] {
  const rank = (course: CourseEntry) => {
    const level = CLASS_ORDER.indexOf(course.courseKey === "us-texas-class-d-water" ? "Class D" : stateLevelLabel(course.courseKey));
    return (level < 0 ? 0 : level) + (course.displayName.endsWith("General Practice") ? 10 : 0);
  };
  return courses.map((course, index) => ({ course, index }))
    .sort((a, b) => rank(a.course) - rank(b.course) || a.index - b.index).map(item => item.course);
}

export type StateCardGroup = { key: USStreamKey; label: string; cards: StateCard[] };

/**
 * Everything a learner can study for one state, one card each: courses, free
 * guides and multi-state passes. The cards sit under the stream each belongs
 * to, so a state with many courses reads as four short lists. A chosen stream
 * comes first, and a course that covers two streams is listed once, under the
 * first of them.
 */
export function usStateCardGroups(state: USStateConfig, inventory: OperatorInventory, selected?: USStreamKey, neweaPracticeHref?: string, ny?: NYSelection): StateCardGroup[] {
  const streams = [...US_STREAMS].sort((a, b) => Number(b.key === selected) - Number(a.key === selected));
  const listed = new Set<string>();
  return streams.map(stream => {
    const courses = usCatalogueCourses(state, stream.key);
    const found: (StateCard | undefined)[] = inLadderOrder(courses).map(course => usCourseCardDetails(course, state, stream.key, ny));
    const edition = listedEdition(inventory, state.code, stream.key);
    if (edition) {
      const product = US_WASTEWATER_PRODUCTS.find(item => item.key === wastewaterProductKey(edition.stream))!;
      found.push({
        key: `${stream.key}-pass`, trackLabel: stream.label, displayName: `${state.name} ${stream.label} Study Pass`,
        description: "Technical lessons, a state chapter, practice questions, a timed mock and flashcards.",
        price: formatProductPrice(product), term: COURSE_CARD_TERM,
        href: withNYGrade(wastewaterPassHref(edition.stream, state.code), product.key, ny), linkLabel: "View study pass",
      });
    }
    const guide = wastewaterStudy(state.code, stream.key, courses.length > 0, !!edition);
    if (guide) found.push({
      key: `${stream.key}-guide`, trackLabel: stream.label, ...FREE,
      displayName: guide.kind === "regional" ? "NEWEA Collection Practice" : `${state.name} ${stream.label} Guide`,
      levelLabel: guide.kind === "regional" ? "Grades I–IV" : undefined,
      description: guide.kind === "regional"
        ? "Practice for NEWEA’s voluntary regional certification. Check which credential your employer requires."
        : guide.kind === "ny" ? "A study plan, a worked case and a practice quiz for each grade."
          : "The certification path for this stream, with three practice questions.",
      href: guide.kind === "regional" ? neweaPracticeHref ?? guide.href
        : guide.kind === "ny" && ny?.stream === stream.key ? nyPracticeHref(ny, "guide") : guide.href,
      linkLabel: guide.kind === "regional" ? "Open practice" : FREE.linkLabel,
    });
    if (state.code === "AK" && stream.key === "wastewater-treatment") found.push({
      key: "ak-pond", trackLabel: stream.label, ...FREE, displayName: "Wastewater Stabilization Pond Guide", levelLabel: "WWSP",
      description: "A free guide for Alaska’s separate stabilization pond exam.", href: alaskaPondHref,
    });
    const cards = found.filter(card => card !== undefined).filter(card => !listed.has(card.key));
    for (const card of cards) listed.add(card.key);
    return { key: stream.key, label: stream.label, cards };
  }).filter(group => group.cards.length > 0);
}
