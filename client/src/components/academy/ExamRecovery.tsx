import { useLayoutEffect, useRef } from "react";
import type { CeuLearningRecord, CeuQuestion } from "@shared/ceuLearning";
import "./ExamRecovery.css";

export type ExamDraft = NonNullable<CeuLearningRecord["assessmentDraft"]>;
export type ExamConflict = "loading" | "failed" | { latest: CeuLearningRecord | null };

export function firstPendingQuestion(draft?: ExamDraft) {
  if (!draft) return 0;
  const unanswered = draft.answers.indexOf(null);
  return unanswered >= 0 ? unanswered : draft.flaggedQuestionIndexes?.[0] ?? 0;
}

// The server owns the question AND option order. A different attempt or
// manifest cannot safely receive even one positional edit from this page.
function compareDrafts(base: ExamDraft, local: ExamDraft, latest: ExamDraft, questions: CeuQuestion[]) {
  if ([base, local, latest].some(draft =>
    draft.attemptId !== base.attemptId ||
    draft.answers.length !== questions.length ||
    JSON.stringify(draft.manifest) !== JSON.stringify(base.manifest)
  )) return null;
  const differences: string[] = [];
  const flags: number[] = [];
  let overwrites = false;
  const answers = questions.map((question, index) => {
    const here = local.answers[index];
    const saved = latest.answers[index];
    const edited = here !== base.answers[index];
    const describe = (value: number | null) => value === null ? "unanswered" : question.choices[value];
    if (here !== saved) {
      if (edited && saved !== base.answers[index]) overwrites = true;
      differences.push(`Question ${index + 1} — here “${describe(here)}”, saved “${describe(saved)}”. ${edited ? "Your edit would replace the saved answer." : "The saved answer will be kept."}`);
    }
    const flagged = (draft: ExamDraft) => draft.flaggedQuestionIndexes?.includes(index) ?? false;
    const useLocalFlag = flagged(local) !== flagged(base);
    if (flagged(local) !== flagged(latest)) {
      differences.push(`Question ${index + 1} — ${useLocalFlag ? "you" : "another session"} ${(useLocalFlag ? flagged(local) : flagged(latest)) ? "added" : "removed"} the flag. This change will be kept.`);
    }
    if (useLocalFlag ? flagged(local) : flagged(latest)) flags.push(index);
    return edited ? here : saved;
  });
  return { differences, overwrites, merged: { ...latest, answers, flaggedQuestionIndexes: flags } };
}

export function ExamReview({ conflict, base, local, questions, retry, resolve }: {
  conflict: ExamConflict;
  base: ExamDraft;
  local?: ExamDraft;
  questions: CeuQuestion[];
  retry: () => void;
  resolve: (latest: CeuLearningRecord | null, merged?: ExamDraft) => void;
}) {
  const panel = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    panel.current?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ block: "nearest" });
  }, [conflict]);

  const latest = typeof conflict === "object" ? conflict.latest : undefined;
  const comparison = latest?.assessmentDraft && !latest.completion
    ? compareDrafts(base, local ?? base, latest.assessmentDraft, questions) : null;
  return (
    <section className="ceu-exam-save-warning ceu-exam-review" role="alert" tabIndex={-1} ref={panel}>
      <h2>Your course changed in another session.</h2>
      {conflict === "loading" ? <p>Checking the latest saved record…</p>
        : conflict === "failed" ? <>
          <p>We could not load your saved record. Your answers are still here.</p>
          <button type="button" onClick={retry}>Retry loading saved record</button>
        </> : !comparison ? <>
          <p>This exam is no longer current. You can review your answers here, but they cannot be saved to another attempt.</p>
          <button type="button" onClick={() => resolve(conflict.latest)}>Discard local changes and open current record</button>
        </> : <>
          {comparison.differences.length ? <ul>{comparison.differences.map(line => <li key={line}>{line}</li>)}</ul>
            : <p>Your answers and flags match the latest saved version.</p>}
          <p>Review the saved version before submitting. Nothing will be submitted automatically.</p>
          <button type="button" onClick={() => resolve(conflict.latest)}>Use saved answers and flags</button>
          {local && comparison.differences.length > 0 && (
            <button type="button" onClick={() => resolve(conflict.latest, comparison.merged)}>
              {comparison.overwrites ? "Replace conflicting answers with my edits" : "Keep my edits and save"}
            </button>
          )}
        </>}
    </section>
  );
}
