import { isSharedUSBank } from "@shared/usStudyContext";
import { ArrowRight, Bookmark, Box, Check, CircleHelp, LayoutGrid } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useSearch } from "wouter";
import GuideIcon from "@/components/GuideIcon";
import {
  GUIDE_BY_ID, GUIDE_REGISTRY, getPracticeHref, getPracticePath,
  type GuideId, type GuideJurisdiction, type GuideLevel,
} from "@/lib/guideRegistry";
import { useGuideProgress } from "@/hooks/useGuideProgress";
import { guideUnit, labLink } from "@/lib/processLabLinks";
import { canadianGuideSelection, guideEditionGrade, guideNavigation, practiceGuideContext, supplyGuideContext } from "@/lib/guideNavigation";
import { GUIDE_CHECKS } from "@/lib/guideChecks";
import GuideStudyRecording from "@/components/GuideStudyRecording";
import StudyQuestions from "@/components/StudyQuestions";
import { getAllCourses, wastewaterStreamForProduct } from "@shared/courseRegistry";
import { getStateByCode, usCatalogueCourses, sharedUSCourses, usCourseChoiceLabel, usCourseHref } from "@shared/usExamRouting";
import { trpc } from "@/lib/trpc";
import { useUSExamSchedule } from "@/hooks/useUSExamSchedule";
import { useT } from "@/lib/siteLanguage";
// Load the same files as USPageLayout, in the same order. Importing only the
// first one made the build ship it separately and apply it last, over its own
// corrections, on every US page.
import "./USPageLayout.css";
import "./USPageLayoutPresentation.css";
import "./USCourseCatalogue.css";
import "./GuideNav.css";

interface GuideNavProps {
  guideId: GuideId;
  currentStepId: string;
  currentStepLabel: string;
  totalSteps: number;
}

const LEVELS = ["oit", "1", "2", "3", "4"] as const;

export default function GuideNav({ guideId, currentStepId, currentStepLabel, totalSteps }: GuideNavProps) {
  const t = useT();
  const progress = useGuideProgress(guideId, totalSteps, currentStepId);
  const { isUS, link, course, practice, originCourse } = useGuideCourse(guideId, currentStepId, progress);
  const search = useSearch();
  const [checking, setChecking] = useState(false);
  const rail = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = rail.current;
    const active = row?.querySelector<HTMLAnchorElement>('[aria-current="page"]');
    if (row && active) row.scrollLeft = active.offsetLeft - (row.clientWidth - active.offsetWidth) / 2;
  }, [guideId]);
  const labContext = new URLSearchParams(search);
  if (isUS && !supplyGuideContext(originCourse?.courseKey, search)
    && !(originCourse && wastewaterStreamForProduct(originCourse.courseKey))) {
    labContext.set("stream", GUIDE_BY_ID[guideId].stream);
  }
  // A related unit may use a different practice picker. Attribute study and
  // the return link to the original pass when the learner arrived with one.
  const labCourse = originCourse ?? course;
  const lab = labLink(labContext.toString(), { unit: guideUnit(guideId, currentStepId), course: labCourse?.courseKey, us: isUS });
  const check = GUIDE_CHECKS[guideId][currentStepId];
  const bookmark = progress.isCurrentBookmarked ? t("Remove bookmark", "Retirer le signet") : t("Bookmark this topic", "Enregistrer ce sujet");

  return <section className="guide-nav learning-redesign" aria-label={t("Process guides navigation", "Navigation des guides")}>
    <h1 className="sr-only" lang="en">{GUIDE_BY_ID[guideId].title}</h1>
    <GuideStudyRecording preferredCourse={labCourse?.courseKey} topic={currentStepLabel} unitsCompleted={progress.record.completedStepIds.length} />
    <div className="guide-nav__top">
      <Link href={link("/guides")} className="guide-nav__hub-label"><LayoutGrid size={17} aria-hidden />{t("All guides", "Tous les guides")}</Link>
      <div className="guide-nav__rail" lang="en" ref={rail}>
        {GUIDE_REGISTRY.map(item =>
          <Link key={item.id} href={link(item.route)} aria-current={guideId === item.id ? "page" : undefined}>
            <GuideIcon guideId={item.id} size={15} /> {item.shortTitle}
          </Link>)}
      </div>
    </div>
    <div className="guide-nav__toolbar">
      <div className="guide-nav__progress">
        <div><strong lang="en">{currentStepLabel}</strong>
          <span>{progress.record.completedStepIds.length}/{totalSteps} {t("complete", "terminés")}</span></div>
        <div><div style={{ width: progress.progressPercent + "%" }} /></div>
      </div>
      <div className="guide-nav__actions">
        <button type="button" aria-label={bookmark} title={bookmark} aria-pressed={progress.isCurrentBookmarked}
          onClick={() => progress.toggleBookmark(currentStepId)}>
          <Bookmark size={17} fill={progress.isCurrentBookmarked ? "currentColor" : "none"} aria-hidden />
        </button>
        <button type="button" aria-pressed={progress.isCurrentComplete} onClick={() => progress.toggleComplete(currentStepId)}>
          <Check size={16} aria-hidden /> {progress.isCurrentComplete ? t("Completed", "Terminé") : t("Mark complete", "Marquer comme terminé")}
        </button>
        <a className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-blue-200 bg-white px-3 py-2 font-semibold text-blue-800 hover:underline"
          href={lab} target="_blank" rel="noopener noreferrer">
          <Box size={16} aria-hidden /> {guideId==="water-distribution"||guideId==="wastewater-collection"?t("3D municipality","Ville en 3D"):t("3D process lab", "Laboratoire 3D (en anglais)")}
          <span className="sr-only">{t(" (opens in a new tab)", " (nouvel onglet)")}</span>
        </a>
        {check && <button type="button" aria-expanded={checking} aria-controls="guide-check" onClick={() => setChecking(!checking)}>
          <CircleHelp size={16} aria-hidden /> {checking ? t("Close question", "Fermer la question") : t("Practise this topic", "S’exercer sur ce sujet")}
        </button>}
      </div>
      <div id="guide-check" className="guide-check us-page" hidden={!checking} lang="en">
        {checking && check && <StudyQuestions key={currentStepId} pool={[check]} topics={[currentStepLabel]}
          title={currentStepLabel} retry="Try again" />}
      </div>
      {practice}
    </div>
  </section>;
}


// The operator labs share the same course selection and entitlement-aware practice
// links as the reading guides, without mounting a second progress tracker.
export function useGuideCourse(
  guideId: GuideId, currentStepId: string, progress: ReturnType<typeof useGuideProgress>,
) {
  const t = useT();
  const guide = GUIDE_BY_ID[guideId];
  const search = useSearch();
  const hostname = typeof window === "undefined" ? undefined : window.location.hostname;
  const { isUS, state, link, originCourse } = guideNavigation(search, hostname);
  // Operator stations are shared by the treatment, distribution and collection labs.
  const origin = guideId === "pumping-systems" || guideId === "instrumentation" || guideId === "chemical-feed" ? originCourse : undefined;
  const supply = supplyGuideContext(originCourse?.courseKey, search);
  const originTrack = origin && (supply?.stream ?? origin.track);
  const stream = originTrack === "water-distribution" || originTrack === "wastewater-collection"
    || originTrack === "wastewater-treatment" ? originTrack : guide.stream;
  // Entering from feedback should not rewrite the learner's saved guide
  // preference. Manual changes still override the origin for this visit.
  const arrival = canadianGuideSelection(originCourse, search, hostname);
  const initial = !isUS && arrival?.stream === stream ? arrival : undefined;
  const [manual, setManual] = useState<{ search: string; jurisdiction: GuideJurisdiction; level: GuideLevel }>();
  const override = manual?.search === search ? manual : undefined;
  const { jurisdiction, level } = initial ? override ?? initial : progress.preferences;
  const [selection, setSelection] = useState<string>();
  const context = practiceGuideContext(originCourse, search, stream);
  const requested = selection ?? origin?.courseKey ?? supply?.course ?? context?.course;
  // Signed editions are not ordinary quiz banks. Return only an explicit
  // origin to its private workspace, which checks access even when sales pause.
  const edition = selection === undefined && context && originCourse && wastewaterStreamForProduct(context.course)
    ? usCourseHref(originCourse, "practice", context.state) : undefined;
  const editionGrade = edition && guideEditionGrade(context?.course, search);
  const stateConfig = getStateByCode(state?.code);
  useUSExamSchedule(isUS ? stateConfig?.code : undefined);
  const candidates = !isUS ? [] : stateConfig ? usCatalogueCourses(stateConfig, stream) : sharedUSCourses(stream);
  // A state credential is never inferred from a remembered Ontario or WPI class.
  const course = isUS ? candidates.find(c => c.courseKey === requested)
    : origin?.track === "water-quality" ? origin : getAllCourses().find(c => c.isActive && c.quizPath === getPracticePath(stream, jurisdiction, level));
  const returnStream = supply && course?.courseKey === supply.course ? supply.stream : stream;
  const path = course && (isUS ? usCourseHref(course, "practice", state?.code, returnStream)
    : initial?.province && course.courseKey === originCourse?.courseKey
      ? course.quizPath + "?province=" + initial.province : course.quizPath);
  const inventory = trpc.quiz.getBankMeta.useQuery(
    { bankKey: course?.questionBankKey ?? "",
      ...(isUS && course && isSharedUSBank(course.questionBankKey) && { usPractice: true as const }) },
    { enabled: !!path, staleTime: 60_000, retry: 1 },
  );
  const modules = inventory.data?.bankKey === course?.questionBankKey ? inventory.data?.modules : undefined;
  const href = path && getPracticeHref(guideId, currentStepId, path, modules ?? []);
  const chapter = href && new URLSearchParams(href.split("?")[1]).get("module");
  const finder = `/us/courses?${state ? "state=" + state.code + "&" : ""}stream=${stream}`;
  const practice = (
      <div className="guide-nav__course">
        {isUS ? <>
          {candidates.length > 0 && <select aria-label="Practice course" value={course?.courseKey ?? ""} onChange={event => setSelection(event.target.value)}>
            <option value="">Choose a course{state ? " · " + state.name : ""}</option>
            {candidates.map(item => <option key={item.courseKey} value={item.courseKey}>{usCourseChoiceLabel(stateConfig, item)}</option>)}
          </select>}
        </> : origin?.track === "water-quality" ? <span>{t("Water Quality Analyst", "Analyste de la qualité de l’eau")}</span> : <>
          <select aria-label={t("Exam jurisdiction", "Territoire d’examen")} value={jurisdiction}
            onChange={event => {
              const next = event.target.value as GuideJurisdiction;
              if (initial) setManual({ search, jurisdiction: next, level: next === "wpi" && level === "oit" ? "1" : level });
              else progress.setJurisdiction(next);
            }}>
            <option value="ontario">Ontario</option><option value="wpi">WPI / ABC</option>
          </select>
          <select aria-label={t("Certification level", "Niveau de certification")} value={jurisdiction === "wpi" && level === "oit" ? "1" : level}
            onChange={event => {
              const next = event.target.value as GuideLevel;
              if (initial) setManual({ search, jurisdiction, level: next });
              else progress.setLevel(next);
            }}>
            {LEVELS.filter(n => jurisdiction !== "wpi" || n !== "oit").map(n =>
              <option key={n} value={n}>{n === "oit" ? "OIT" : t("Class ", "Classe ") + n}</option>)}
          </select>
        </>}
        {edition ? <a href={editionGrade ? edition + "&grade=" + editionGrade : edition}>
          {t("Return to practice", "Retour aux exercices")} · {state?.name} <ArrowRight size={15} aria-hidden />
        </a> : href ? <a href={href}>
          {chapter ? t("Practise chapter", "Exercices du chapitre") : t("Course practice", "Exercices du cours")} <ArrowRight size={15} aria-hidden />
        </a> : isUS && <Link href={finder}>Find your exam <ArrowRight size={15} aria-hidden /></Link>}
        {href && <small aria-live="polite">{chapter
          ? <><strong lang="en">{chapter}</strong> · {t("Free previews may include other chapters.", "L’aperçu gratuit peut inclure d’autres chapitres.")}</>
          : inventory.isLoading ? t("Checking chapters…", "Vérification des chapitres…") : t("General practice for this course", "Exercices généraux de ce cours")}</small>}
      </div>
  );
  return { isUS, link, course, practice, originCourse };
}
