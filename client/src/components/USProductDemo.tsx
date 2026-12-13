import { useId, useRef, useState, type FormEvent } from "react";
import { ArrowRight, ChevronDown, RotateCcw } from "lucide-react";
import { Link } from "wouter";
import { getCourseByKey } from "@shared/courseRegistry";
import { usCourseHref } from "@shared/usExamRouting";
import { ECHELON_LOGO_URL } from "@/components/SiteNav";
import StepSolution from "@/components/StepSolution";
import "./HomepageProductDemo.css";

const US_CLASS_ONE_COURSE = getCourseByKey("us-class1-water");
const PRACTICE_HREF = US_CLASS_ONE_COURSE ? usCourseHref(US_CLASS_ONE_COURSE, "practice") : null;
const FORMULA_HREF = US_CLASS_ONE_COURSE ? usCourseHref(US_CLASS_ONE_COURSE, "formula") : null;
const WORKED_STEPS = [
  { l: "Relationship", c: "Feed (lbs/day) = Flow (MGD) × Dose (mg/L) × 8.34" },
  { l: "Substitution", c: "Feed = 2.0 × 2.5 × 8.34" },
  { l: "Result", c: "41.7 lbs/day" },
];

type Feedback = { kind: "invalid" | "incorrect" | "correct"; message: string };

/** 2.0 MGD × 2.5 mg/L × 8.34 = 41.7 lbs/day. Accepts plain or comma-grouped numbers, never expressions. */
export function gradeChlorineFeedAnswer(entered: string): Feedback["kind"] {
  const trimmed = entered.trim();
  const numeric = /^[+-]?(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?|\.\d+)$/;
  const value = Number(trimmed.replaceAll(",", ""));
  if (!numeric.test(trimmed) || !Number.isFinite(value)) return "invalid";
  return Math.abs(value - 41.7) < 0.05 ? "correct" : "incorrect";
}

/** US-units version of the homepage example: no requests, saved records, or tracking. */
export default function USProductDemo() {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [firstIncorrect, setFirstIncorrect] = useState<string | null>(null);
  const [solutionOpen, setSolutionOpen] = useState(false);

  function checkAnswer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const entered = answer.trim();
    const grade = gradeChlorineFeedAnswer(entered);
    if (grade === "invalid") {
      setFeedback({ kind: "invalid", message: "Enter a number, for example 12.5." });
      return;
    }
    if (grade === "correct") {
      setFeedback({ kind: "correct", message: "Correct. 2.0 × 2.5 × 8.34 = 41.7 lbs/day." });
      return;
    }
    setFirstIncorrect(previous => previous ?? entered);
    setFeedback({
      kind: "incorrect",
      message: "Not quite. Multiply flow in MGD by dose in mg/L, then by 8.34. Edit your answer and try again.",
    });
  }

  function resetExample() {
    setAnswer("");
    setFeedback(null);
    setFirstIncorrect(null);
    setSolutionOpen(false);
    inputRef.current?.focus();
  }

  return (
    <aside className="homepage-product-demo" aria-labelledby={`${id}-title`}>
      <div className="homepage-product-demo__topbar">
        <span className="homepage-product-demo__brand">
          <img src={ECHELON_LOGO_URL} alt="" width={28} height={28} />
          <span>Echelon Institute</span>
        </span>
        <button type="button" className="homepage-product-demo__reset" onClick={resetExample}>
          <RotateCcw size={13} aria-hidden="true" /> Reset
        </button>
      </div>

      <div className="homepage-product-demo__body">
        <p className="homepage-product-demo__eyebrow">Interactive example · US Class I Water</p>
        <h2 id={`${id}-title`}>Work out a chlorine feed rate</h2>
        <p className="homepage-product-demo__question" id={`${id}-question`}>
          A plant treats <strong>2.0 MGD</strong> at a chlorine dose of <strong>2.5 mg/L</strong>. How many lbs/day of chlorine are needed?
        </p>

        <form onSubmit={checkAnswer} noValidate>
          <label className="homepage-product-demo__label" htmlFor={`${id}-answer`}>Your answer (lbs/day)</label>
          <div className="homepage-product-demo__answer-row">
            <div className="homepage-product-demo__input-wrap">
              <input
                ref={inputRef}
                id={`${id}-answer`}
                name="chlorine-feed-answer"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                spellCheck={false}
                maxLength={40}
                value={answer}
                placeholder="Enter a number"
                aria-describedby={`${id}-question ${id}-feedback`}
                aria-invalid={feedback?.kind === "invalid" || feedback?.kind === "incorrect"}
                onChange={event => { setAnswer(event.target.value); setFeedback(null); }}
              />
              <span aria-hidden="true">lbs/day</span>
            </div>
            <button type="submit" className="homepage-product-demo__check">Check answer</button>
          </div>
          <div
            id={`${id}-feedback`}
            className="homepage-product-demo__feedback"
            data-state={feedback?.kind ?? "idle"}
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            {feedback ? <p>{feedback.message}</p> : <p>Try it here. No account needed; this example isn’t saved.</p>}
          </div>
          {firstIncorrect !== null && (
            <p className="homepage-product-demo__first-attempt">First incorrect answer: {firstIncorrect} lbs/day.</p>
          )}
        </form>

        <button
          type="button"
          className="homepage-product-demo__solution-toggle"
          aria-expanded={solutionOpen}
          aria-controls={`${id}-solution`}
          onClick={() => setSolutionOpen(open => !open)}
        >
          {solutionOpen ? "Hide worked solution" : "Show worked solution"}
          <ChevronDown size={16} aria-hidden="true" />
        </button>
        <div id={`${id}-solution`} hidden={!solutionOpen}>
          {solutionOpen && <StepSolution steps={WORKED_STEPS} tip="8.34 is the weight of one gallon of water in pounds." />}
        </div>
      </div>

      <div className="homepage-product-demo__footer">
        {PRACTICE_HREF && (
          <Link href={PRACTICE_HREF} className="homepage-product-demo__course-link">
            Try US Class I Water practice <ArrowRight size={15} aria-hidden="true" />
          </Link>
        )}
        {FORMULA_HREF && <Link href={FORMULA_HREF} className="homepage-product-demo__games-link">Open US formula sheets</Link>}
      </div>
    </aside>
  );
}
