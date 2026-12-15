import { useId, useRef, useState, type FormEvent } from "react";
import { ArrowRight, ChevronDown, RotateCcw } from "lucide-react";
import { Link } from "wouter";
import { useSiteLanguage } from "@/lib/siteLanguage";
import { getCourseByKey } from "@shared/courseRegistry";
import { ECHELON_LOGO_URL } from "@/components/SiteNav";
import StepSolution from "@/components/StepSolution";
import "./HomepageProductDemo.css";

const CLASS_ONE_COURSE = getCourseByKey("class1-water");
const TEXT = {
  en: {
    steps: [
      { l: "Relationship", c: "Q (m³/d) = Q (L/s) × 86.4" },
      { l: "Substitution", c: "Q = 25 × 86.4" },
      { l: "Result", c: "2,160 m³/d" },
    ],
    tip: "1 L/s = 86.4 m³/d.",
    invalid: "Enter a number, with or without thousands commas.",
    correct: "Correct. 25 × 86.4 = 2,160 m³/d.",
    incorrect: "Not quite. Use 86.4 to convert L/s to m³/d. Edit your answer and try again.",
    reset: "Reset", eyebrow: "Interactive example · Water Class 1", title: "Convert plant flow to daily volume",
    questionBefore: "A plant treats ", questionAfter: ". What is the daily flow in m³/d?",
    label: "Your answer (m³/d)", placeholder: "Enter a number", check: "Check answer",
    idle: "Try it here. No account needed; this example isn’t saved.", first: "First incorrect answer:",
    hide: "Hide worked solution", show: "Show worked solution",
    courseLink: "Try Class 1 Water practice", gamesLink: "Explore Water OIT games",
  },
  fr: {
    steps: [
      { l: "Relation", c: "Q (m³/d) = Q (L/s) × 86,4" },
      { l: "Substitution", c: "Q = 25 × 86,4" },
      { l: "Résultat", c: "2 160 m³/d" },
    ],
    tip: "1 L/s = 86,4 m³/d.",
    invalid: "Entrez un nombre, par exemple 2160 ou 2 160.",
    correct: "Exact. 25 × 86,4 = 2 160 m³/d.",
    incorrect: "Pas tout à fait. Utilisez 86,4 pour convertir des L/s en m³/d. Modifiez votre réponse et réessayez.",
    reset: "Recommencer", eyebrow: "Exemple interactif · Eau potable", title: "Convertir un débit en volume quotidien",
    questionBefore: "Une installation produit ", questionAfter: ". Quel est le débit quotidien en m³/d?",
    label: "Votre réponse (m³/d)", placeholder: "Entrez un nombre", check: "Vérifier",
    idle: "Essayez ici. Aucun compte requis; cet exemple n'est pas enregistré.", first: "Première réponse incorrecte :",
    hide: "Masquer la solution détaillée", show: "Afficher la solution détaillée",
    courseLink: "Essayer la pratique OPA", gamesLink: "",
  },
} as const;

type Feedback = { kind: "invalid" | "incorrect" | "correct"; message: string };

/** A self-contained example: no requests, saved learning records, or tracking. */
export default function HomepageProductDemo({ locale: fixedLocale }: { locale?: "en" | "fr" } = {}) {
  const { language } = useSiteLanguage();
  const locale = fixedLocale ?? language;
  const t = TEXT[locale];
  const course = locale === "fr" ? getCourseByKey("qc-opa") : CLASS_ONE_COURSE;
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [firstIncorrect, setFirstIncorrect] = useState<string | null>(null);
  const [solutionOpen, setSolutionOpen] = useState(false);

  function checkAnswer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const entered = answer.trim();
    // Accept plain decimals and correctly grouped thousands, never expressions.
    const numeric = locale === "fr"
      // French: spaces group thousands and a comma marks decimals (2 160 or 2160,0).
      ? /^[+-]?(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:,\d+)?$/
      : /^[+-]?(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?|\.\d+)$/;
    const value = locale === "fr"
      ? Number(entered.replace(/[ \u00a0\u202f]/g, "").replace(",", "."))
      : Number(entered.replaceAll(",", ""));
    if (!numeric.test(entered) || !Number.isFinite(value)) {
      setFeedback({ kind: "invalid", message: t.invalid });
      return;
    }
    if (value === 2160) {
      setFeedback({ kind: "correct", message: t.correct });
      return;
    }
    setFirstIncorrect(previous => previous ?? entered);
    setFeedback({
      kind: "incorrect",
      message: t.incorrect,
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
          <RotateCcw size={13} aria-hidden="true" /> {t.reset}
        </button>
      </div>

      <div className="homepage-product-demo__body">
        <p className="homepage-product-demo__eyebrow">{t.eyebrow}</p>
        <h2 id={`${id}-title`}>{t.title}</h2>
        <p className="homepage-product-demo__question" id={`${id}-question`}>
          {t.questionBefore}<strong>25 L/s</strong>{t.questionAfter}
        </p>

        <form onSubmit={checkAnswer} noValidate>
          <label className="homepage-product-demo__label" htmlFor={`${id}-answer`}>{t.label}</label>
          <div className="homepage-product-demo__answer-row">
            <div className="homepage-product-demo__input-wrap">
              <input
                ref={inputRef}
                id={`${id}-answer`}
                name="daily-flow-answer"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                spellCheck={false}
                maxLength={40}
                value={answer}
                placeholder={t.placeholder}
                aria-describedby={`${id}-question ${id}-feedback`}
                aria-invalid={feedback?.kind === "invalid" || feedback?.kind === "incorrect"}
                onChange={event => { setAnswer(event.target.value); setFeedback(null); }}
              />
              <span aria-hidden="true">m³/d</span>
            </div>
            <button type="submit" className="homepage-product-demo__check">{t.check}</button>
          </div>
          <div
            id={`${id}-feedback`}
            className="homepage-product-demo__feedback"
            data-state={feedback?.kind ?? "idle"}
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            {feedback ? <p>{feedback.message}</p> : <p>{t.idle}</p>}
          </div>
          {firstIncorrect !== null && (
            <p className="homepage-product-demo__first-attempt">{t.first} {firstIncorrect} m³/d.</p>
          )}
        </form>

        <button
          type="button"
          className="homepage-product-demo__solution-toggle"
          aria-expanded={solutionOpen}
          aria-controls={`${id}-solution`}
          onClick={() => setSolutionOpen(open => !open)}
        >
          {solutionOpen ? t.hide : t.show}
          <ChevronDown size={16} aria-hidden="true" />
        </button>
        <div id={`${id}-solution`} hidden={!solutionOpen}>
          {solutionOpen && <StepSolution steps={[...t.steps]} tip={t.tip} locale={locale} />}
        </div>
      </div>

      <div className="homepage-product-demo__footer">
        {course && (
          <Link href={course.quizPath} className="homepage-product-demo__course-link">
            {t.courseLink} <ArrowRight size={15} aria-hidden="true" />
          </Link>
        )}
        {t.gamesLink && <Link href="/courses/oit/interactive" className="homepage-product-demo__games-link">{t.gamesLink}</Link>}
      </div>
    </aside>
  );
}
