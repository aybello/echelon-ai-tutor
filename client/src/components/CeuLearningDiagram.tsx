import { useState } from "react";
import { ArrowRight, CheckCircle, ChevronDown, Eye, Gauge } from "lucide-react";
import { Link } from "wouter";
import type { CeuLesson } from "@shared/ceuLearning";
import { ceuDiagramFor } from "@shared/ceuDiagrams";
import { scenarios, scenarioUrl } from "./academy/scenarios";
import { fieldChecks, type FieldCheck } from "./academy/fieldChecks";
import { LessonModel, modelIds } from "./academy/LessonModels";
import { InspectButton } from "./academy/EquipmentStudy";
import { moduleEquipment } from "./academy/moduleEquipment";
import "./academy/FieldGuide.css";

function CompareReadings({ check }: { check: FieldCheck }) {
  const [left, a, right, b, prompt, explanation] = check;
  const [show, setShow] = useState(false);
  return (
    <>
      <h2>{prompt}</h2>
      <dl className="field-pair">
        <div>
          <dt>{left}</dt>
          <dd>{a}</dd>
        </div>
        <div>
          <dt>{right}</dt>
          <dd>{b}</dd>
        </div>
      </dl>
      <button
        type="button"
        className="field-reveal"
        aria-expanded={show}
        onClick={() => setShow(!show)}
      >
        {show ? <CheckCircle size={17} /> : <Eye size={17} />}
        {show ? "Hide explanation" : "Reveal explanation"}
        <ChevronDown size={16} />
      </button>
      {show && <p role="status">{explanation}</p>}
    </>
  );
}

export default function CeuLearningDiagram({
  module,
}: {
  module: Pick<CeuLesson, "id" | "title">;
}) {
  const { id } = module;
  const guide = ceuDiagramFor(module);
  const check = fieldChecks[id];
  const model = modelIds.includes(id);
  const scenario = scenarios.find(item => item.moduleId === id);
  const equipment = moduleEquipment[id];

  return (
    <section
      className="ceu-learning-diagram field-guide"
      key={id}
      data-family={guide.family}
      aria-label={model ? "Interactive example" : "Practice guide"}
    >
      <div className="field-label">
        <Gauge size={17} />
        {model ? "Interactive example" : "Field check"} · Ungraded
      </div>
      {model ? (
        <LessonModel id={id} />
      ) : check ? (
        <CompareReadings check={check} />
      ) : (
        <>
          <h2>{guide.title}</h2>
          <ol>
            {guide.steps.map(step => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <p>{guide.caption}</p>
        </>
      )}
      {(equipment || scenario) && (
        <div className="field-tools">
          {equipment && <InspectButton slug={equipment} />}
          {scenario && (
            <Link
              href={scenarioUrl(scenario)}
              target="_blank"
              rel="noopener noreferrer"
            >
              Shift scenario · {scenario.location} <ArrowRight size={16} />
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
