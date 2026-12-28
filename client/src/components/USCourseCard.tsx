import type { NYSelection } from "@shared/nyGradePractice";
import { stateExamGuidance, withNYGrade } from "@/lib/usGradeLinks";
import { alaskaPondHref, localStudyLesson } from "@/lib/usWastewaterLesson";
import { independentCourseScope } from "@/lib/usWastewaterScope";
import { CoursePracticeCount } from "./CoursePracticeCount";
import type { OperatorInventory } from "@shared/operatorInventory";
import { useEffect, useRef } from "react";
import { Link } from "wouter";
import { usCourseHref, type USStateConfig } from "@/lib/stateConfig";
import { usCataloguePassHref, usCatalogueProduct } from "@/lib/usCoursePass";
import { usCoursePassHref } from "@shared/funnelNavigation";
import { usCourseDetailHref } from "@shared/usStateSeo";
import { combinedUSWaterPracticeScope, dualStreamWaterState, usLocalExamLabel, type USStreamKey } from "@shared/usExamRouting";
import type { CourseEntry } from "@shared/courseRegistry";
import { statePracticeBank } from "@shared/pennsylvaniaBanks";
import { formatProductPrice } from "@shared/products";
import { pathHref } from "@/lib/usStudyPaths";
import UsCoursePurchase from "./UsCoursePurchase";

type CourseCardProps = {
  inventory: OperatorInventory;
  course: CourseEntry;
  state?: USStateConfig;
  stream?: USStreamKey;
  ny?: NYSelection;
  independent?: boolean;
  selected?: boolean;
};

function describeCourse({ course, state, independent }: CourseCardProps) {
  if (independent) return {
    label: state && statePracticeBank(course.courseKey)?.stateCode === state.code ? `${state.name} course` : "Multi-state practice",
    description: [independentCourseScope[course.courseKey], combinedUSWaterPracticeScope(course.courseKey)]
      .filter(Boolean).join(" ") || "Practice questions with worked solutions, a timed mock exam and flashcards. Try 15 questions free.",
  };
  if (course.courseKey === "us-texas-class-d-water") return {
    label: "Texas-specific preparation",
    description: "Covers Texas water treatment and water distribution. Includes original questions based on the public TCEQ Class D topic scope. Echelon is an independent preparation provider and is not endorsed by TCEQ.",
  };
  if (course.examFamily === "us-state") return {
    label: "State-specific practice · free preview",
    description: "Practice in US customary units with worked solutions, a timed mock exam and flashcards. Try 15 questions free.",
  };
  return {
    label: course.examFamily === "us-wpi" ? "Dedicated US Class I course" : "Shared WPI preparation",
    description: state?.code === "OH" && course.track === "water-distribution"
      ? "Ohio EPA assigns the WPI exam based on your Ohio certificate level. Check your assigned WPI class before choosing a pass."
      : (course.examFamily === "us-wpi"
      ? "Written to the WPI Class 1 Need-to-Know Criteria in US customary units, with cited public sources and worked calculation steps."
      : "Confirm your authority's exam version and local class before choosing this course."),
  };
}

export default function USCourseCard(props: CourseCardProps) {
  const { course, state, stream, selected, independent } = props;
  const localGrade = usLocalExamLabel(state, course);
  const lesson = localStudyLesson(state, course);
  const guidance = stateExamGuidance(course, state);
  const { label, description } = describeCourse(props);
  const titleId = selected ? "us-selected-course" : `course-${course.courseKey}`;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!selected || !heading.current) return;
    heading.current.focus({ preventScroll: true });
    heading.current.scrollIntoView({ block: "start" });
  }, [selected, course.courseKey]);

  // Browsing the entire country should not trigger a separate access check
  // for every bank. Expand checkout only for a state or a chosen course.
  const expanded = Boolean(state || selected);
  const product = !expanded && usCatalogueProduct(course);
  const practice = usCourseHref(course, "practice", state?.code, stream);
  const mock = usCourseHref(course, "mock", state?.code);
  const studyPlan = pathHref(course.courseKey, "choose", 1, state?.code);
  const flashcards = usCourseHref(course, "flashcards", state?.code);
  const formula = usCourseHref(course, "formula", state?.code);
  const details = !independent && usCourseDetailHref(course.courseKey, state,
    stream === "water-distribution" && dualStreamWaterState(course.courseKey) ? stream : undefined);
  if (!practice) return null;
  return <article className="us-card us-course-card" data-course-key={course.courseKey} aria-labelledby={titleId}>
    <div className="us-course-summary">
      <div className="us-course-labels">
        {selected && <strong className="us-kicker">Selected course</strong>}
        {localGrade && state
          ? <span className="us-local-grade" id={`${titleId}-grade`}>{state.name} · {localGrade}</span>
          : <span className="us-course-scope" data-independent={independent || undefined}>{label}</span>}
      </div>
      <h3 id={titleId} ref={heading} aria-describedby={localGrade ? `${titleId}-grade` : undefined} tabIndex={selected ? -1 : undefined}>{course.displayName}</h3>
      {studyPlan && <Link href={studyPlan} className="us-text-link" aria-describedby={titleId}>Choose a study plan</Link>}
      <CoursePracticeCount us inventory={props.inventory} courseKey={course.courseKey} />
      {state?.code === "MO" && localGrade
        ? <p>Practice all 110 questions for {localGrade}. Only 100 count toward your score. Review identifies the 10 unscored questions.
          {course.examFamily === "western" && " This shared WPI course includes Canadian examples and is billed in US dollars."}</p>
        : <p>{guidance?.description ?? lesson?.scope ?? description}</p>}
      {lesson && <div>
        <Link className="us-text-link" aria-describedby={titleId} href={withNYGrade(lesson.href, course.courseKey, props.ny)}>{lesson.link}</Link>
        {state?.code === "AK" && course.track === "wastewater-treatment" && course.classLevel === 1 &&
          <div><Link className="us-text-link" href={alaskaPondHref}>Studying for WWSP? Use the free pond guide</Link></div>}
      </div>}
      <div className="us-actions">
        <Link href={withNYGrade(practice, course.courseKey, props.ny)} className="us-action us-action-secondary" aria-describedby={titleId}>Practice Quiz</Link>
        {details && <a href={details} className="us-text-link" aria-label={`Course details for ${course.displayName}`}>Course details</a>}
        {mock && <Link href={mock} className="us-text-link" aria-describedby={titleId}>Mock Exam</Link>}
        {guidance?.link && <Link href={guidance.link.href} className="us-text-link" aria-describedby={titleId}>{guidance.link.label}</Link>}
        {flashcards && <Link href={flashcards} className="us-text-link" aria-describedby={titleId}>Flashcards</Link>}
        {formula && <Link href={formula} className="us-text-link" aria-describedby={titleId}>Formulas</Link>}
      </div>
    </div>
    {expanded && <UsCoursePurchase courseKey={course.courseKey} stateCode={state?.code} describedBy={titleId} />}
    {product && <Link href={usCoursePassHref(course.courseKey, stream ? `stream=${stream}` : "") ?? usCataloguePassHref(course)}
      className="us-action us-course-details" aria-describedby={titleId}>View course pass · {formatProductPrice(product)}</Link>}
  </article>;
}
