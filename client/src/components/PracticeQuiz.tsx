import { useId, type ReactNode, type Ref } from "react";
import { BookOpen, Calculator, Check, CircleCheck, GraduationCap, Target, X } from "lucide-react";
import { useStudyText } from "@/lib/studyLocale";
import { class1OptionOrder } from "@/lib/class1OptionOrder";
import { practiceOptionText } from "@/lib/practiceOptionText";
import ConfidenceMeter from "./ConfidenceMeter";
import "./FocusedPractice.css";

/** Presentation only. The caller owns progress, permissions and grading. */
export function PracticeHeader({ position, total, answered, correctCount, options, subtitle, children, savedProgress, headingAs: Heading = "h1" }: {
  position: number;
  total: number | null;
  answered: number;
  correctCount?: number;
  options?: ReactNode;
  subtitle?: ReactNode;
  children?: ReactNode;
  savedProgress?: boolean;
  headingAs?: "h1" | "h2" | "h3" | "span";
}) {
  const t = useStudyText();
  return (
    <section className="practice-header" aria-label={t("practice.sessionAria")}>
      <div className="practice-header-inner">
        <div className="practice-session-stats" aria-live="polite">
          <Heading className="practice-position">{total
            ? t("quiz.questionCounter", { current: position, total })
            : t("practice.questionNumber", { current: position })}</Heading>
          {correctCount !== undefined && <>
            <span className="practice-score"><CircleCheck size={16} aria-hidden="true" /><strong>{correctCount}</strong> {t("practice.statCorrect")}</span>
            {answered > 0 && <span className="practice-score"><Target size={16} aria-hidden="true" /><strong>{Math.round(correctCount / answered * 100)}%</strong> {t("practice.statAccuracy")}</span>}
          </>}
        </div>
        {options}
        {total !== null && total > 0 && (
          <div className="practice-progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={answered} aria-label={t(savedProgress ? "practice.setProgressAria" : "practice.progressAria")}>
            <span style={{ width: `${answered / total * 100}%` }} />
          </div>
        )}
        {subtitle && <p className="practice-exam-context">{subtitle}</p>}
        {children}
      </div>
    </section>
  );
}

const difficultyKeys = { easy: "practice.difficulty.easy", medium: "practice.difficulty.medium", hard: "practice.difficulty.hard" } as const;

type QuestionProps = {
  id?: number | string;
  question: string;
  module: string;
  options: readonly string[];
  selected: number | null;
  onSelect: (index: number) => void;
  /** Omitted until the session confirms this answer. Never infer a key from an option. */
  answerKey?: number;
  disabled?: boolean;
  isCalculation?: boolean;
  difficulty?: string;
  examType?: string;
  radio?: boolean;
  supplement?: ReactNode;
  timer?: ReactNode;
  questionRef?: Ref<HTMLParagraphElement>;
  children?: ReactNode;
};

/** Numeric exercises use the same prompt without inventing multiple-choice options. */
export function PracticePrompt({ promptId, id, questionRef, question, module, isCalculation, difficulty, timer, supplement }:
  Pick<QuestionProps, "id" | "questionRef" | "question" | "module" | "isCalculation" | "difficulty" | "timer" | "supplement"> & { promptId: string }) {
  const t = useStudyText();
  const difficultyKey = difficultyKeys[difficulty as keyof typeof difficultyKeys];
  return <>
    <div className="practice-question-meta">
      <span className="practice-module">
        {isCalculation ? <Calculator size={17} aria-hidden="true" /> : <BookOpen size={17} aria-hidden="true" />}
        {module}
      </span>
      {difficulty && <span className="practice-level" data-level={difficulty}>
        <span aria-hidden="true"><i /><i /><i /></span>
        {difficultyKey ? t(difficultyKey) : difficulty}
      </span>}
      {timer}
    </div>
    {supplement}
    <p id={promptId} ref={questionRef} tabIndex={-1} data-testid="practice-question" data-question-id={id}>{question}</p>
  </>;
}

export function PracticeQuestion({
  id, question, module, options, selected, answerKey, onSelect, disabled = false,
  isCalculation, difficulty, examType, radio, timer, supplement, questionRef, children,
}: QuestionProps) {
  const t = useStudyText();
  const group = useId();
  const choices = class1OptionOrder(examType, id, options.length).map((idx, displayIndex) => {
    const isSelected = selected === idx;
    const isCorrect = idx === answerKey;
    const isWrong = answerKey !== undefined && isSelected && !isCorrect;
    const result = isCorrect ? "correct" : isWrong ? "wrong" : undefined;
    let bg = "#F8FAFC";
    let border = "#E2E8F0";
    let color = "#0F172A";
    if (isCorrect)       { bg = "#DCFCE7"; border = "#86EFAC"; color = "#15803D"; }
    else if (isWrong)    { bg = "#FEE2E2"; border = "#FCA5A5"; color = "#B91C1C"; }
    else if (isSelected) { bg = "#EFF6FF"; border = "#93C5FD"; color = "#1D4ED8"; }

    const style = { borderColor: border, background: bg, color };
    const contents = <>
      <span className="qs-option-letter" aria-hidden="true">{String.fromCharCode(65 + displayIndex)}</span>
      <span className="practice-choice-text">{practiceOptionText(options[idx]!)}</span>
      <span className="practice-choice-mark" aria-hidden="true">
        {isWrong ? <X size={15} /> : (isCorrect || isSelected) && <Check size={15} />}
      </span>
      {result && <span className="sr-only">{t(isCorrect ? "quiz.correct" : "quiz.incorrect")}</span>}
    </>;
    if (radio) return (
      <label key={idx} className="qs-option" data-result={result} data-state={result ?? (isSelected ? "selected" : "default")} style={style}>
        <input type="radio" name={group} value={idx} checked={isSelected} disabled={disabled} onChange={() => onSelect(idx)} />
        {contents}
      </label>
    );
    return (
      <button key={idx} type="button" className="qs-option" data-result={result} aria-pressed={isSelected}
        disabled={disabled} onClick={() => onSelect(idx)} style={style}>
        {contents}
      </button>
    );
  });

  return <>
    <PracticePrompt promptId={group} id={id} questionRef={questionRef} question={question} module={module}
      isCalculation={isCalculation} difficulty={difficulty} timer={timer} supplement={supplement} />
    {radio
      ? <fieldset className="practice-choices" aria-labelledby={group} disabled={disabled}>{choices}</fieldset>
      : <div className="practice-choices">{choices}</div>}
    {children}
  </>;
}

export function PracticeFeedback({ selected, answerKey, answer, explanation, letter, children, feedbackRef }: {
  selected: number | null;
  answerKey: number;
  answer: string;
  explanation?: string;
  letter?: string;
  children?: ReactNode;
  feedbackRef?: Ref<HTMLDivElement>;
}) {
  const t = useStudyText();
  const resultId = useId();
  const correct = selected === answerKey;
  return <div className="practice-explanation" data-correct={correct} ref={feedbackRef} tabIndex={-1} role="region" aria-labelledby={resultId}>
    <div className="practice-result-label" id={resultId} style={{ color: correct ? "#15803D" : "#C2410C" }}>
      {correct ? <CircleCheck size={19} aria-hidden="true" /> : <GraduationCap size={20} aria-hidden="true" />}
      {correct ? t("quiz.correct") : selected === null ? t("timer.timeUp") : t("quiz.incorrect")}
      {!correct && <span>
        {t("practice.answerLetter", { letter: letter ?? String.fromCharCode(65 + answerKey) })}
        <span className="sr-only"> {answer}</span>
      </span>}
    </div>
    {explanation ? (
      <div className="practice-explanation-content" style={{ fontSize: 15, color: "#374151", lineHeight: 1.7 }}>
        {explanation.split("\n").map((line, i) => (
          !line.trim() ? <div key={i} style={{ height: 6 }} /> :
            <div key={i} style={{ marginBottom: 4 }}>
              {line.startsWith("**") ? <strong style={{ color: "#0F172A" }}>{line.replace(/\*\*/g, "")}</strong> : line}
            </div>
        ))}
      </div>
    ) : <p>{answer}</p>}
    {children}
  </div>;
}

export function PracticeActions({
  selected, confirmed, disabled, onConfirm, onNext, onBack, confidence, onConfidenceChange,
  nextLabel, confirmLabel, accent, nextButtonRef,
}: {
  selected: number | null;
  disabled?: boolean;
  onNext: () => void;
  onBack?: () => void;
  confidence?: number | null;
  onConfidenceChange?: (value: number) => void;
  nextLabel?: string;
  confirmLabel?: string;
  accent?: string;
  nextButtonRef?: Ref<HTMLButtonElement>;
} & ({ confirmed: boolean; onConfirm: () => void } | { confirmed: true; onConfirm?: never })) {
  const t = useStudyText();
  return <div className="qs-action-row practice-primary-actions">
    {selected !== null && !confirmed && onConfidenceChange && (
      <details className="practice-confidence"><summary>{t("practice.confidencePrompt")}</summary>
        <ConfidenceMeter value={confidence ?? null} onChange={onConfidenceChange} disabled={disabled} />
      </details>
    )}
    <div className="practice-action-buttons">
      {onBack && <button type="button" disabled={disabled} onClick={onBack}>{t("practice.backToPrevious")}</button>}
      {!confirmed ? (
        <button type="button" onClick={onConfirm} disabled={disabled || selected === null} style={{ background: selected !== null ? accent : undefined }}>
          {confirmLabel ?? (selected === null ? t("quiz.chooseAnswer") : t("quiz.confirmAnswer"))}
        </button>
      ) : (
        <button type="button" ref={nextButtonRef} onClick={onNext} disabled={disabled} style={{ background: accent }}>{nextLabel ?? t("practice.nextQuestion")}</button>
      )}
    </div>
  </div>;
}
