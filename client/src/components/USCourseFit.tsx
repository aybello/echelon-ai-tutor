import { useT } from "@/lib/siteLanguage";
import { getCourseByKey } from "@shared/courseRegistry";
import { isElectricianCourse } from "@shared/electricianCourses";
import { statePracticeBank } from "@shared/pennsylvaniaBanks";
import { getStateByCode, independentUSPracticeCourses, matchedUSCourses, usLocalExamLabel } from "@shared/usExamRouting";
import { wastewaterEdition, wastewaterStreamForProduct } from "@shared/wastewaterPaths";

/** Evidence for this pass only. This never changes price, access or checkout selection. */
export function usCourseFit(courseKey: string, stateCode?: string, now = new Date()) {
  const course = getCourseByKey(courseKey);
  if (!course) return;
  const state = getStateByCode(stateCode);
  const matches = state ? matchedUSCourses(state, course.track, now) : [];
  const independent = independentUSPracticeCourses(state, course.track);
  const wastewater = wastewaterStreamForProduct(courseKey);
  const listed = matches.some(item => item.courseKey === courseKey);
  const practice = wastewater
    ? !state || Boolean(wastewaterEdition(wastewater, state.code))
    : independent.some(item => item.courseKey === courseKey);
  const kind = listed ? (course.examFamily === "us-state" ? "local" : "standardized")
    : practice ? "independent" : "unconfirmed";
  const query = new URLSearchParams();
  if (state) query.set("state", state.code);
  query.set("stream", course.track);
  // Only preselect an alternative when the catalogue has exactly one choice.
  // No grade or paid offer can be inferred from a similar-looking class number.
  const choices = [...matches, ...independent];
  const separatePass = course.track === "wastewater-treatment" ? wastewaterEdition("treatment", state?.code)
    : course.track === "wastewater-collection" ? wastewaterEdition("collection", state?.code) : undefined;
  if (state && choices.length === 1 && kind === "unconfirmed" && !separatePass) {
    query.set("usProduct", choices[0].courseKey);
  }
  return {
    kind, state: state?.name, grade: usLocalExamLabel(state, course, now),
    ownState: Boolean(state && statePracticeBank(courseKey)?.stateCode === state.code),
    texas: courseKey === "us-texas-class-d-water",
    href: `/us/courses?${query}${state && (choices.length || separatePass) ? "#course-prices" : ""}`,
  };
}

export default function USCourseFit({ courseKey, stateCode }: { courseKey: string; stateCode?: string }) {
  const tr = useT();
  const fit = usCourseFit(courseKey, stateCode);
  if (!fit) return null;
  // The rest of this box compares water operator grades. An electrician course names its one exam.
  if (isElectricianCourse(courseKey)) return <div data-course-fit="electrician" style={{
    background: "#F1F5F9", borderLeft: "3px solid #1757B8", borderRadius: 6, padding: "9px 12px", marginBottom: 10,
    textAlign: "left", fontSize: 14, lineHeight: 1.5, color: "#334155",
  }}>
    <strong style={{ display: "block", color: "#0F172A" }}>{tr("For the Texas Journeyman exam only", "Pour l’examen de compagnon du Texas uniquement")}</strong>
    {tr("Check your eligibility with TDLR before you buy.", "Vérifiez votre admissibilité auprès du TDLR avant l’achat.")}
  </div>;
  const { kind, grade, state, ownState, texas } = fit;
  const label = kind === "standardized"
    ? tr(`${state} · WPI class match`, `${state} · Classe WPI confirmée`)
    : texas
      ? tr("Texas Class D Water only", "Eau au Texas, classe D uniquement")
    : kind === "local" ? tr(`${state} · State-specific preparation`, `${state} · Préparation locale`)
      : kind === "independent" ? (ownState ? tr(`Practice for ${state}`, `Exercices pour cet État (${state})`) : tr("Multi-state practice", "Exercices pour plusieurs États"))
      : tr("General WPI practice", "Exercices généraux de WPI");
  const note = kind === "standardized"
    ? tr(`${grade ? grade + ". " : ""}Check your assigned exam edition and local requirements.`,
         `${grade ? grade + ". " : ""}Vérifiez la version de l’examen et les exigences locales.`)
    : kind === "local" && texas
      ? tr("Based on the public TCEQ topic outline. Check your eligibility with TCEQ.", "Contenu fondé sur les sujets publiés par la TCEQ. Vérifiez votre admissibilité auprès de la TCEQ.")
      : kind === "local" ? tr("Check your grade with the certifying authority.", "Vérifiez votre niveau auprès de l’organisme de certification.")
      : kind === "independent" && state ? tr("Match the class or grade to your approval before you buy.", "Vérifiez que la classe ou le niveau correspond à votre approbation avant l’achat.")
      : state ? tr(`No confirmed exam match for this pass in ${state}.`, `Aucune correspondance confirmée avec un examen de cet État (${state}) pour ce cours.`)
      : tr("Select a state to check the exam and grade before buying.", "Choisissez un État pour vérifier l’examen et le niveau avant l’achat.");
  const classT = courseKey === "ok-water-distribution"
    ? tr("This pass covers water distribution only. Wastewater collection practice is sold separately.",
         "Ce cours couvre uniquement la distribution d’eau. Les exercices sur la collecte des eaux usées sont vendus séparément.")
    : courseKey === "ok-wastewater-collection"
      ? tr("This pass covers wastewater collection only. Water distribution practice is sold separately.",
           "Ce cours couvre uniquement la collecte des eaux usées. Les exercices sur la distribution d’eau sont vendus séparément.")
      : undefined;
  const warn = kind === "unconfirmed" && state;
  return <div data-course-fit={kind} style={{
    background: warn ? "#FFFBEB" : "#F1F5F9", borderLeft: `3px solid ${warn ? "#B45309" : "#1757B8"}`,
    borderRadius: 6, padding: "9px 12px", marginBottom: 10, textAlign: "left", fontSize: 14, lineHeight: 1.5, color: "#334155",
  }}>
    <strong style={{ display: "block", color: warn ? "#92400E" : "#0F172A" }}>{label}</strong>
    {classT && <div data-class-t-scope>
      {tr("Oklahoma has one Class T technician exam for distribution and collection.",
          "L’Oklahoma propose un seul examen de technicien de classe T pour la distribution et la collecte.")} {classT}
    </div>}
    {(!classT || !ownState) && note}
    {(kind === "unconfirmed" || !state) && <a href={fit.href} style={{ display: "block", color: "#1757B8", fontWeight: 700, textDecoration: "underline", marginTop: 4 }}>
      {state ? tr(`Check ${state} study options`, `Voir les options d’étude pour ${state}`) : tr("Choose your state", "Choisir votre État")}
    </a>}
  </div>;
}
