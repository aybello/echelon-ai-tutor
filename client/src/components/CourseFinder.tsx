import { isSharedUSCourse } from "@/lib/usPracticeScope";
import { listedEdition } from "@/lib/wastewaterOffer";
import { wastewaterPassHref } from "@shared/wastewaterPaths";
import { FinderInventory } from "@/hooks/useOperatorInventory";
import { useUSExamSchedule } from "@/hooks/useUSExamSchedule";
import { alaskaPondHref, localStudyLesson } from "@/lib/usWastewaterLesson";
import { wastewaterStudy } from "@/lib/wastewaterStudy";
import { NOVA_SCOTIA_EXAM_GUIDANCE_URL, NOVA_SCOTIA_PREPARATION_NOTE } from "@shared/novaScotiaPreparation";
import { useContext, useId } from "react";
import { useLocation, useSearch } from "wouter";
import { ArrowRight, BookOpen, MapPin } from "lucide-react";
import { FINDER_FR, FINDER_PROVINCES, FINDER_TRACKS, getFinderCourses, getFinderLevelLabel, getFinderTrackLabel, getUSFinderCourses, resolveUSFinder, usStateHasNoCourses } from "@/lib/courseFinder";
import { useSiteLanguage, useT } from "@/lib/siteLanguage";
import QcCoursePurchase from "@/components/QcCoursePurchase";
import { quebecCalculationCount } from "@shared/quebecBanks";
import { buildPricingHref, courseProvinceHref, funnelProvince } from "@shared/funnelNavigation";
import { statePracticeBank } from "@shared/pennsylvaniaBanks";
import { US_STATE_NAMES } from "@shared/usStateNames";
import { usCataloguePassHref } from "@/lib/usCoursePass";
import { getStateByCode, matchedUSCourses, US_STREAMS, usCourseHref, usCourseChoiceLabel } from "@shared/usExamRouting";
import type { ExamFamily } from "@shared/courseRegistry";
import "./StudyWorkspace.css";

type CourseFinderProps = {
  country?: "canada" | "us";
  initialProvince?: string | null;
  onProvinceSelected?: (province: string) => void;
  onCourseSelected?: (selection: { courseKey: string; examFamily: ExamFamily }) => void;
};

export default function CourseFinder({ country = "canada", initialProvince, onProvinceSelected, onCourseSelected }: CourseFinderProps) {
  const id = useId();
  const t = useT();
  const fr = useSiteLanguage().language === "fr";
  // Province, system and level names in the site language.
  const place = (label: string) => fr ? FINDER_FR[label] ?? label : label;
  const [location, navigate] = useLocation();
  const search = useSearch();
  const params = new URLSearchParams(search);
  const isUS = country === "us";
  const state = getStateByCode(params.get("state"));
  useUSExamSchedule(isUS ? state?.code : undefined);
  // Quebec is a finder province of its own; it is not a WPI/Ontario funnel province.
  const province = (params.get("province")?.toUpperCase() === "QC" ? "qc" : undefined)
    ?? funnelProvince(params.get("province"))?.toLowerCase()
    ?? (FINDER_PROVINCES.some(item => item.id === initialProvince) ? initialProvince! : "");
  const region = isUS ? state?.code ?? "" : province;
  const regionOptions = isUS
    ? US_STATE_NAMES.map(item => ({ id: item.code, label: item.name }))
    : FINDER_PROVINCES;
  const getCourses = (nextRegion: string, nextTrack: string) => isUS
    ? getUSFinderCourses(nextRegion, nextTrack)
    : getFinderCourses(nextRegion, nextTrack);
  const tracks = isUS ? US_STREAMS.map(item => ({ id: item.key, label: item.label })) : FINDER_TRACKS;
  // Keep the system menu available for states with free guides only.
  const stateIsEmpty = isUS && usStateHasNoCourses(region);
  const availableTracks = isUS
    ? (region ? tracks : [])
    : tracks.filter(item => getCourses(region, item.id).length > 0);
  const requestedCourseKey = params.get(isUS ? "usProduct" : "product") ?? "";
  const requestedTrack = params.get(isUS ? "stream" : "track");
  const track = availableTracks.find(item => item.id === requestedTrack)?.id
    ?? availableTracks.find(item => getCourses(region, item.id).some(course => course.courseKey === requestedCourseKey))?.id
    ?? "";
  const usResult = isUS ? resolveUSFinder(region, track, requestedCourseKey) : null;
  const courses = usResult ? usResult.courses : getCourses(region, track);
  const course = usResult ? usResult.course : courses.find(item => item.courseKey === requestedCourseKey);
  const trackLabel = tracks.find(item => item.id === track)?.label ?? "";
  const courseKey = course?.courseKey ?? "";
  const inventory = useContext(FinderInventory);
  const questionCount = isUS && isSharedUSCourse(courseKey) ? undefined : inventory.countFor(courseKey);
  const edition = isUS && listedEdition(inventory, state?.code, track);
  const countLabel = questionCount?.toLocaleString(fr ? "fr-CA" : "en-CA");
  const choose = (nextRegion: string, nextTrack = "", nextCourse = "") => {
    const next = new URLSearchParams();
    // Each country owns its own keys. Changing one never erases the other path.
    for (const key of ["finderCountry", ...(isUS ? ["province", "track", "product"] : ["state", "stream", "usProduct"])]) {
      const value = params.get(key);
      if (value) next.set(key, value);
    }
    if (isUS) {
      const selectedState = getStateByCode(nextRegion);
      if (selectedState) next.set("state", selectedState.code);
      if (nextTrack) next.set("stream", nextTrack);
      if (nextCourse) next.set("usProduct", nextCourse);
    } else {
      const validProvince = nextRegion === "qc" ? "QC" : funnelProvince(nextRegion);
      if (validProvince) next.set("province", validProvince);
      if (nextTrack) next.set("track", nextTrack);
      if (nextCourse) next.set("product", nextCourse);
      const selectedCourse = courses.find(item => item.courseKey === nextCourse);
      if (selectedCourse && selectedCourse.courseKey !== courseKey) {
        onCourseSelected?.({ courseKey: selectedCourse.courseKey, examFamily: selectedCourse.examFamily });
      }
    }
    navigate(`${location.split("?")[0]}${next.size ? `?${next}` : ""}`);
  };
  const catalogueParams = new URLSearchParams();
  if (state) catalogueParams.set("state", state.code);
  if (track && usResult?.kind !== "none") catalogueParams.set("stream", track);
  const explicitUSCourse = isUS && course && requestedCourseKey === course.courseKey
    && ["state", "stream", "usProduct"].every(key => params.getAll(key).length === 1);
  if (explicitUSCourse) catalogueParams.set("usProduct", course.courseKey);
  const catalogueHref = `/us/courses${catalogueParams.size ? `?${catalogueParams}` : ""}`;
  const accessHref = course
    ? isUS
      ? usCataloguePassHref(course, state, track)
      : buildPricingHref(course.courseKey, province)
    : null;
  const ownState = course?.courseKey === "us-texas-class-d-water" || (state && course && statePracticeBank(course.courseKey)?.stateCode === state.code);
  const independent = isUS && state && course && !matchedUSCourses(state, track).some(item => item.courseKey === course.courseKey);
  const study = isUS ? wastewaterStudy(state?.code, track, courses.length > 0, !!edition) : undefined;
  const lesson = isUS ? localStudyLesson(state, course) : undefined;
  const freeGuide = study?.kind === "ny";
  const neweaPractice = study?.kind === "regional" ? study.href : undefined;
  const practiceOnly = neweaPractice && usResult?.kind === "none";
  const details = new URLSearchParams(catalogueParams);
  details.delete("state");
  if (track) details.set("stream", track);
  const stateGuideHref = state ? `/us/states/${state.slug}${details.size ? `?${details}` : ""}` : null;
  const quizHref = !course ? null : isUS
    ? usCourseHref(course, "practice", state?.code, params.getAll("stream").length === 1 ? track : undefined)
    : courseProvinceHref(course.quizPath, course.courseKey, province);
  const regionLabel = isUS ? t("State", "État") : "Province";
  const isQuebecCourse = course?.examFamily === "qc-state";
  return <section className="course-finder" aria-labelledby={`${id}-title`}>
    <div className="course-finder-heading"><span className="workspace-eyebrow"><MapPin size={14} /> {t("Your certification path", "Votre parcours de certification")}</span>
      <h2 id={`${id}-title`}>{t("Find your course", "Trouvez votre cours")}</h2><p>{t("Choose where you write your exam, your system and your level.", "Choisissez où vous passez votre examen, votre domaine et votre niveau.")}</p></div>
    <div className="course-finder-fields">
      <label htmlFor={`${id}-region`}><span>1. {regionLabel}</span><select id={`${id}-region`} value={region} onChange={event => { choose(event.target.value); if (!isUS) onProvinceSelected?.(event.target.value); }}>
        <option value="">{isUS ? t("Select your state", "Choisissez votre État") : t("Select your province", "Choisissez votre province")}</option>{regionOptions.map(item => <option key={item.id} value={item.id}>{isUS ? item.label : place(item.label)}</option>)}
      </select></label>
      <label htmlFor={`${id}-track`}><span>2. {t("System", "Domaine")}</span><select id={`${id}-track`} value={track} disabled={!region || availableTracks.length === 0} onChange={event => choose(region, event.target.value)}>
        <option value="">{t("Select your system", "Choisissez votre domaine")}</option>{availableTracks.map(item => <option key={item.id} value={item.id}>{isUS ? item.label : place(getFinderTrackLabel(province, item.id))}</option>)}
      </select></label>
      {usResult?.kind === "single" ? <div className="course-finder-fixed-level"><span>3. {t("Level", "Niveau")}</span><p data-finder-single-level>{usCourseChoiceLabel(state, usResult.course)}</p></div>
        : usResult?.kind === "none" || stateIsEmpty ? null
        : <label htmlFor={`${id}-course`}><span>3. {isQuebecCourse || province === "qc" ? t("Certificate", "Certificat") : t("Level", "Niveau")}</span><select id={`${id}-course`} value={courseKey} disabled={!track} onChange={event => choose(region, track, event.target.value)}>
        <option value="">{province === "qc" ? t("Select your certificate", "Choisissez votre certificat") : t("Select your level", "Choisissez votre niveau")}</option>{courses.map(item => <option key={item.courseKey} value={item.courseKey}>{isUS ? usCourseChoiceLabel(state, item) : place(getFinderLevelLabel(item))}</option>)}
      </select></label>}
    </div>
    {!isUS && province === "ns" && <p role="note">{NOVA_SCOTIA_PREPARATION_NOTE} <a href={NOVA_SCOTIA_EXAM_GUIDANCE_URL}>{t("Official exam guidance", "Information officielle sur l'examen")}</a></p>}
    <div className="course-finder-result" aria-live="polite">
      {course && quizHref ? <>
        <div>
          <strong><BookOpen size={17} /> {course.displayName}</strong>
          <p>
            {isUS && state && ownState ? t(`${state.name} exam preparation`, `Préparation à l'examen : ${state.name}`) : isUS && independent ? t("Multi-state practice", "Exercices pour plusieurs États") : isUS ? t("WPI exam preparation", "Préparation à l'examen WPI")
              : isQuebecCourse ? t("Quebec exam preparation, in French", "Préparation à l'examen du Québec, en français")
              : !isUS && province === "on" ? t("Ontario exam preparation", "Préparation à l'examen de l'Ontario")
              : t("WPI exam preparation", "Préparation à l'examen WPI")}
            {countLabel && !isQuebecCourse && <> · <b>{countLabel} {t("practice questions", "questions de pratique")}</b></>}
            {" · "}{t("Mock exams and study tools", "Examens blancs et outils d’étude")}
            {fr && !isQuebecCourse ? " · Questions en anglais" : ""}
          </p>
        </div>
        <a className="workspace-primary" href={quizHref}>{t("Try this course", "Essayer ce cours")} <ArrowRight size={17} /></a>{!isQuebecCourse && <a className="workspace-text-link" href={accessHref!}>{t("View access plans", "Voir les forfaits")}</a>}</>
        : freeGuide ? <div>
          <strong><BookOpen size={17} />{t("New York grade guide", "Guide par niveau de New York")}</strong>
          <p>{t("Choose your grade and try a worked example.", "Choisissez votre niveau et essayez un exercice corrigé.")}</p>
        </div>
        : study?.kind === "local" ? <div>
          <strong><BookOpen size={17} />{t("Free study guide", "Guide d’étude gratuit")}</strong>
          <p>{t(`Check ${state?.name} requirements and try three practice questions.`,
            "Consultez les exigences de cet État et répondez à trois questions en anglais.")}</p>
        </div>
        : isUS && stateIsEmpty && !track && state ? <p data-finder-none>{t(`We do not have a course for ${state.name} yet.`, `Nous n'avons pas encore de cours pour l'État : ${state.name}.`)} <a href={`/us/states/${state.slug}`}>{t(`See the ${state.name} exam guide`, `Voir le guide d'examen : ${state.name}`)}</a> {t("for what the state requires.", "pour connaître les exigences de l'État.")}</p>
        : practiceOnly ? <div>
          <strong><BookOpen size={17} /> {t("NEWEA collection practice · Grades I–IV", "Collecte des eaux usées · NEWEA · Niveaux I à IV")}</strong>
          <p>{t("Try questions for NEWEA’s voluntary regional certification.", "Préparez-vous à la certification régionale volontaire de la NEWEA avec des questions en anglais.")}</p>
        </div>
        : isUS && usResult?.kind === "none" && state ? <p data-finder-none>{t(`We do not have a ${trackLabel.toLowerCase()} course for ${state.name} yet.`, `Nous n'avons pas encore de cours dans ce domaine pour l'État : ${state.name}.`)} <a href={stateGuideHref!}>{t(`See the ${state.name} exam guide`, `Voir le guide d'examen : ${state.name}`)}</a> {t("for what the state requires.", "pour connaître les exigences de l'État.")}</p>
        : isUS && usResult?.kind === "several" ? <p>{t(`Choose from ${courses.length} ${trackLabel.toLowerCase()} courses for ${state?.name}. Check the class or local grade on your exam notice.`, `Choisissez parmi les ${courses.length} cours offerts dans ce domaine pour ${state?.name}. Vérifiez le niveau sur votre avis d'examen.`)}</p>
        : isUS ? <p>{t("Choose your state and system to find your course. You can try practice questions before buying.", "Choisissez votre État et votre domaine pour trouver votre cours. Vous pouvez essayer des questions avant d'acheter.")}</p>
        : <p>{t("Select all three options to open the right course. You can try practice questions before buying.", "Faites les trois choix pour ouvrir le bon cours. Vous pouvez essayer des questions avant d'acheter.")}</p>}
      {lesson && <a className="workspace-text-link" href={lesson.href}>
        {t("Study plan and free exercises", "Plan d’étude et exercices gratuits")}
      </a>}
      {isUS && state?.code === "AK" && track === "wastewater-treatment" &&
        <a className="workspace-text-link" href={alaskaPondHref}>{t("Free guide for the separate WWSP exam", "Guide gratuit pour l’examen distinct WWSP")}</a>}
      {edition && <a className="workspace-text-link" href={wastewaterPassHref(edition.stream, edition.code)}>
        {t("View the full study pass", "Voir le parcours d’étude complet")}
      </a>}
      {freeGuide && <a className="workspace-primary" href={study.href}>
        {t("Open the free grade guide", "Voir le guide gratuit par niveau")} <ArrowRight size={17} />
      </a>}
      {neweaPractice && <a className={practiceOnly ? "workspace-primary" : "workspace-text-link"} href={neweaPractice}>
        {t("Try free NEWEA practice", "Essayer les exercices gratuits de la NEWEA")} {practiceOnly && <ArrowRight size={17} />}
      </a>}
      {study?.kind === "local" && <a className="workspace-primary" href={study.href}>
        {t("Open guide and practice", "Voir le guide et les exercices")} <ArrowRight size={17} />
      </a>}
      {isUS && !study && usResult?.kind === "none" && state && !stateIsEmpty && (
        <a className="workspace-text-link" href={catalogueHref}>
          {t(`Browse other ${state.name} courses`, `Autres cours pour ${state.name}`)}
        </a>
      )}
    </div>
    {isQuebecCourse && course && (() => {
      const calculations = quebecCalculationCount(course.courseKey, questionCount);
      return <div id={`achat-${course.courseKey}`}>
        <p className="course-finder-scope" lang="fr">
          {countLabel && <>{countLabel} questions de pratique en français{calculations !== undefined && `, dont ${calculations} calculs`}. </>}
          Aperçu gratuit de 15 questions.
        </p>
        <QcCoursePurchase courseKey={course.courseKey} source="course-finder" />
      </div>;
    })()}
    {isUS && course && <p className="course-finder-scope">{course.examFamily === "us-state" ? t("Match the class or grade to your state approval before you buy.", "Vérifiez que la classe ou le niveau correspond à votre approbation avant l'achat.") : t("Confirm your local exam and class with your state authority.", "Confirmez votre examen et votre classe auprès de l'autorité de votre État.")} </p>}
    <div className="course-finder-other">{isUS ? <><a href={catalogueHref}>{t("Browse US courses", "Parcourir les cours américains")}</a>{state && <a href={stateGuideHref!}>{t(`View ${state.name} exam details`, `Détails de l'examen : ${state.name}`)}</a>}<a href="/us/teams">{t("Training a team?", "Vous formez une équipe?")}</a></> : <><a href="/us">{t("Looking for a US exam?", "Vous cherchez un examen américain?")}</a><a href="/electrician-309a">{t("Ontario 309A electrician", "Électricien 309A (Ontario)")}</a><a href="/teams">{t("Training a team?", "Vous formez une équipe?")}</a></>}</div>
  </section>;
}
