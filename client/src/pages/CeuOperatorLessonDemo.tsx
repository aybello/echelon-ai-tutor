import { useEffect, useRef, useState } from "react";
import { Link, useSearch } from "wouter";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  Radio,
  RotateCcw,
} from "lucide-react";
import SiteNav from "@/components/SiteNav";
import { EquipmentStudy } from "@/components/academy/EquipmentStudy";
import { scenarios, type Scenario } from "@/components/academy/scenarios";
import { getCeuCourseByKey } from "@shared/ceuCourses";
import { usePageMeta } from "@/hooks/usePageMeta";
import "./CeuOperatorLessonDemo.css";

const steps = [
  "Assess the signal",
  "Inspect the equipment",
  "Hand over the shift",
];

export default function CeuOperatorLessonDemo() {
  const id = new URLSearchParams(useSearch()).get("scenario");
  const scenario = scenarios.find(item => item.id === id) ?? scenarios[0];
  usePageMeta({
    title: scenario.title + " | Operator Academy",
    description: scenario.observation,
    noindex: true,
  });
  return <Shift key={scenario.id} scenario={scenario} />;
}

function Shift({ scenario: s }: { scenario: Scenario }) {
  const course = getCeuCourseByKey(s.courseKey)!;
  const [stage, setStage] = useState(0);
  const [choice, setChoice] = useState<number>();
  const [log, setLog] = useState<string>();
  const selected = choice === undefined ? undefined : s.choices[choice];
  const complete = log === s.log;
  const heading = useRef<HTMLHeadingElement>(null);
  const feedback = useRef<HTMLDivElement>(null);
  const status = stage === 0 ? selected?.why : stage === 2 ? log : undefined;
  const entries =
    s.id === "solids" ? [s.unsupported, s.log] : [s.log, s.unsupported];

  useEffect(() => {
    if (status) feedback.current?.scrollIntoView({ block: "nearest" });
  }, [status]);
  function go(step: number) {
    setStage(step);
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: "start" });
    });
  }

  return (
    <div className="shift">
      <SiteNav currentPath="/continuing-education" variant="marketing" />
      <div className="shift-wrap">
        <div className="shift-links">
          <Link href="/continuing-education?view=scenarios">
            <ArrowLeft size={16} /> Plant scenarios
          </Link>
          <span>Fictional practice · No credit or saved record</span>
        </div>
        <div className="shift-layout">
          <aside className="shift-rail">
            <p>Operator Academy</p>
            <h2>{course.shortTitle}</h2>
            <nav aria-label="Scenario steps">
              {steps.map((step, i) => (
                <button
                  key={step}
                  disabled={
                    (i > 0 && !selected?.best) ||
                    (i === 2 && stage === 0 && !log)
                  }
                  aria-current={i === stage ? "step" : undefined}
                  onClick={() => go(i)}
                >
                  <span>
                    {i < stage || complete ? <Check size={15} /> : i + 1}
                  </span>
                  {step}
                </button>
              ))}
            </nav>
            <p className="shift-reminder">
              In the field, follow your facility’s procedures and reporting
              requirements.
            </p>
          </aside>
          <section className="shift-stage">
            <p className="shift-label">
              {s.location} · Step {stage + 1} of {steps.length}
            </p>
            <h1 ref={heading} tabIndex={-1}>
              {stage === 0 ? s.title : steps[stage]}
            </h1>
            {stage === 0 && (
              <>
                <div className="shift-scene">
                  <img
                    src={
                      s.id === "pumping"
                        ? getCeuCourseByKey("ceu-collection-wet-weather")?.cover
                            ?.src
                        : course.cover?.src
                    }
                    alt=""
                  />
                  <div>
                    <strong>
                      <Radio size={16} /> Shift report
                    </strong>
                    <p>{s.observation}</p>
                  </div>
                </div>
                <dl className="shift-values">
                  {s.readings.map(([label, value, trend]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>
                        {value}
                        <span>{trend}</span>
                      </dd>
                    </div>
                  ))}
                </dl>
                <h2>{s.question}</h2>
                <div className="shift-choices">
                  {s.choices.map((item, i) => (
                    <button
                      key={item.label}
                      aria-pressed={choice === i}
                      onClick={() => {
                        setChoice(i);
                        setLog(undefined);
                      }}
                    >
                      <span>{String.fromCharCode(65 + i)}</span>
                      {item.label}
                    </button>
                  ))}
                </div>
                {selected && (
                  <div
                    className="shift-response"
                    role="status"
                    ref={feedback}
                    data-good={!!selected.best}
                  >
                    <strong>
                      {selected.best
                        ? "Good decision"
                        : "Reconsider the evidence"}
                    </strong>
                    <p>{selected.why}</p>
                    {selected.best && (
                      <button className="shift-go" onClick={() => go(1)}>
                        Inspect equipment <ArrowRight size={16} />
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
            {stage === 1 && (
              <>
                <EquipmentStudy
                  slug={s.equipment}
                  focus={s.focus}
                  task={s.inspection}
                />
                <div className="shift-response" data-good="true">
                  <strong>New evidence</strong>
                  <p>{s.evidence}</p>
                  <button className="shift-go" onClick={() => go(2)}>
                    Write the handover <ArrowRight size={16} />
                  </button>
                </div>
              </>
            )}
            {stage === 2 && (
              <>
                <p>{s.evidence}</p>
                <h2>Which entry belongs in the shift log?</h2>
                <div className="shift-choices">
                  {entries.map((entry, i) => (
                    <button
                      key={entry}
                      aria-pressed={log === entry}
                      onClick={() => setLog(entry)}
                    >
                      <span>{i === 0 ? "A" : "B"}</span>
                      {entry}
                    </button>
                  ))}
                </div>
                {log && (
                  <div
                    className="shift-response"
                    data-good={complete}
                    ref={feedback}
                    role="status"
                  >
                    <strong>
                      {complete ? "Scenario complete" : "Check the conclusion"}
                    </strong>
                    <p>
                      {complete
                        ? "Your entry separates what was observed from what needs verification."
                        : "This entry asserts a cause or a change the readings cannot prove. Try the other entry."}
                    </p>
                    {complete && (
                      <Link
                        className="shift-go"
                        href={"/continuing-education/" + s.courseKey}
                      >
                        {course.shortTitle} <ChevronRight size={17} />
                      </Link>
                    )}
                  </div>
                )}
              </>
            )}
            <div className="shift-links">
              <button
                onClick={() => {
                  setChoice(undefined);
                  setLog(undefined);
                  go(0);
                }}
              >
                <RotateCcw size={15} /> Start over
              </button>
              <Link href={"/continuing-education/" + s.courseKey}>
                Related course <ArrowRight size={16} />
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
