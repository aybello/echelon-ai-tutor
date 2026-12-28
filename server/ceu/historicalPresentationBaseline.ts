import { createHash } from "node:crypto";
import playerChanges from "./fixtures/academy-player-recovery.json";

/** Test-only projection for the separately reviewed CEU diagrams and academy UI.
 * Only these exact authored additions can be removed. Any edit to an addition
 * or to the pre-existing source still fails the original historical digest.
 */
export function historicalCeuPresentationSource(path: string, source: string): string {
  let additions: string[];
  if (path === "client/src/pages/ContinuingEducationCourse.tsx") {
    // Undo only the player recovery edits against ddd684407. Each current
    // span must match byte for byte, then the original managed-media digest
    // continues to protect everything else. Work backwards to retain offsets.
    const lines = source.split("\n");
    for (const { line, count, sha256, previous } of [...playerChanges].reverse()) {
      const span = lines.slice(line - 1, line - 1 + count).join("\n");
      if (createHash("sha256").update(span).digest("hex") !== sha256) {
        throw new Error(`Unexpected Academy recovery change on line ${line}`);
      }
      lines.splice(line - 1, count, ...previous);
    }
    source = lines.join("\n");
    // Reconstruct only the exact previous player labels and button styling.
    // The authored content, server grading and historical hashes stay pinned.
    const academyEdits = [
      ["{source.url ? <a href={source.url} target=\"_blank\" rel=\"noopener noreferrer\">{source.title} <ArrowRight size={14} /></a> : <strong className=\"ceu-print-reference\">{source.title} <span>Print reference</span></strong>}", "<a href={source.url} target=\"_blank\" rel=\"noreferrer\">{source.title} <ArrowRight size={14} /></a>"],
      ['<CourseCover courseKey={course.key} variant="overview" />', '{getCeuCourseByKey(course.key)?.cover && <img className="ceu-overview-cover" src={getCeuCourseByKey(course.key)!.cover!.src} alt={getCeuCourseByKey(course.key)!.cover!.alt} />}'],
      ["Preview this course", "Open course inspection"],
      ["Explore all lessons for free. Sign in to save your place, take the final exam and earn a non-credit pilot certificate.", "Browse every lesson slide and sample question without an account. Sign in only to save progress, submit a graded final exam and receive a non-credit pilot certificate."],
      ["className=\"ceu-primary-button\" onClick={() => setView(\"lesson\")}>Open all lessons", "className=\"ceu-secondary-button\" onClick={() => setView(\"lesson\")}>Open all lessons"],
      ["                  <button type=\"button\" className=\"ceu-secondary-button\" onClick={openFinal}>Preview sample questions", "                  <button type=\"button\" className=\"ceu-primary-button\" onClick={openFinal}>Preview sample questions"],
      ["{record ? \"Check the saving status before you leave.\" : \"Sign in and start a learning record to save your place.\"}", "Your place saves as you learn. Check the saving status before you leave."],
      ["activeModuleRecord?.resumeSlideIndex ?? activeModuleRecord?.slideIndex ?? 0) + 1", "activeModuleRecord?.slideIndex ?? 0) + 1"],
    ];
    for (const [current, previous] of academyEdits) {
      if (source.split(current).length !== 2) throw new Error("Unexpected academy presentation change");
      source = source.replace(current, previous);
    }
    additions = [
      "import { LessonExperiment } from \"@/components/academy/LessonExperiment\";\n",
      "import { ModuleScope } from \"@/components/academy/ModuleScope\";\n",
      "              <LessonExperiment key={activeSlide.id} slideId={activeSlide.id} />\n",
      "            <ModuleScope sourceIds={activeModule.sourceIds} />\n",
      'import { CourseCover } from "@/components/academy/CourseCover";\n',
      "import { CoursePractice, useAcademyResume } from \"@/components/academy/CoursePractice\";\n",
      "  useAcademyResume(\n    course && identity.data?.signedIn && !identity.isFetching && !recordQuery.isFetching && !recordQuery.isError ? record : null,\n    allModulesComplete, setView, setSubmittedAttemptId\n  );\n",
      "            <CoursePractice courseKey={course.key} moduleIds={course.modules.map(module => module.id)} />\n\n",
      'import CeuLearningDiagram from "@/components/CeuLearningDiagram";\n',
      'import { ceuDiagramSlideId } from "@shared/ceuDiagrams";\n',
      '  const diagramSlideId = useMemo(\n    () => (activeModule ? ceuDiagramSlideId(activeModule, slides) : ""),\n    [activeModule, slides]\n  );\n',
      '              {activeSlide.id === diagramSlideId && <CeuLearningDiagram module={activeModule} />}\n',
    ];
  } else if (path === "client/src/pages/ContinuingEducationCourse.css") {
    additions = [`

.ceu-learning-diagram { margin: 28px 0 32px; padding: 20px 20px 16px; border: 1px solid #d7e3ee; border-radius: 13px; background: linear-gradient(135deg, #f8fbfe 0%, #eef6fb 100%); }
.ceu-learning-diagram-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-bottom: 5px; }
.ceu-learning-diagram-heading h2 { margin: 0; color: #14283d; font-size: 18px; letter-spacing: -.02em; }
.ceu-diagram-eyebrow { display: block; margin-bottom: 4px; color: var(--ceu-blue); font-size: 10px; font-weight: 850; letter-spacing: .12em; text-transform: uppercase; }
.ceu-diagram-legend { display: inline-flex; align-items: center; gap: 7px; color: #526579; font-size: 11px; font-weight: 750; white-space: nowrap; }
.ceu-diagram-legend i { width: 9px; height: 9px; border-radius: 50%; }
.ceu-learning-diagram-svg { display: block; width: 100%; height: auto; margin-top: 5px; }
.ceu-learning-diagram figcaption { margin-top: 2px; color: #526579; font-size: 12px; line-height: 1.45; }
.ceu-learning-diagram-treatment { border-color: #b7ddd7; }
.ceu-learning-diagram-safety { border-color: #ead7aa; }
.ceu-learning-diagram-calculation { border-color: #f0c8b0; }
@media (max-width: 680px) {
  .ceu-learning-diagram { margin: 22px 0 27px; padding: 15px 12px 13px; overflow: hidden; }
  .ceu-learning-diagram-heading { display: block; }
  .ceu-diagram-legend { margin-top: 8px; }
  .ceu-learning-diagram-svg { width: 100%; max-width: 100%; }
}
`];
  } else {
    return source;
  }
  for (const addition of additions) {
    if (source.split(addition).length !== 2) throw new Error("Historical CEU projection requires the exact reviewed diagram addition");
    source = source.replace(addition, "");
  }
  return source;
}
