import { useId, useState } from "react";
import { fourthANotes, fourthAFormulas } from "./fourthA";
import { fourthBNotes, fourthBFormulas } from "./fourthB";
import {
  provinceGuides,
  provinceResearch,
  type ProvinceCode,
} from "./provinces";
import {
  paperLabel,
  provinceSelection,
  type RuleEntry,
} from "./provinceSelection";

const labels: Record<string, [string, string?]> = {
  authority: ["Regulator", "Autorité"],
  eligibility: ["Eligibility", "Admissibilité"],
  booking: ["Booking", "Inscription"],
  fees: ["Exam fees", "Frais"],
  rewrite: ["Rewrites", "Reprise"],
  validity: ["Validity", "Validité"],
  examDay: ["What to bring", "Matériel permis"],
  law: ["Local rules", "Réglementation"],
  experience: ["Experience", "Expérience"],
  editions: ["Code editions", "Éditions"],
  format: ["Exam format", "Format"],
  study: ["Study", "Révision"],
  transfer: ["Transfer", "Équivalence"],
  language: ["Language", "Langue"],
  papers: ["Pass mark per paper"],
  syllabus: ["Syllabus version"],
  code: ["Fourth Class code practice"],
  written: ["Written exam instructions"],
  changes: ["Changes to 1B3 and 1B4"],
  day: ["Exam day"],
};

function RuleGroup({
  title,
  entries,
  fr,
}: {
  title: string;
  entries: RuleEntry[];
  fr: boolean;
}) {
  const id = useId();
  if (!entries.length) return null;
  return (
    <section aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      {entries.map(({ key, rule }) => {
        const label =
          labels[key]?.[fr ? 1 : 0] ?? (fr ? "Classe " : "Class ") + key;
        return (
          <article className="pe-rule" key={key}>
            <h4>{label}</h4>
            <p>{rule.text}</p>
            <small>
              {fr ? "Fiche du" : "Map checked"} {rule.checkedOn}
            </small>
            <div className="pe-links">
              {rule.sources.map((url, i) => (
                <a
                  key={url}
                  rel="noopener noreferrer"
                  target="_blank"
                  href={url}
                  aria-label={`${fr ? "Source" : "Reference"} ${i + 1} · ${label} · ${title}`}
                >
                  {fr ? "Source" : "Reference"} {i + 1} ↗
                </a>
              ))}
            </div>
          </article>
        );
      })}
    </section>
  );
}

export function JurisdictionReference() {
  const [code, pick] = useState<ProvinceCode>("AB");
  const [requested, choose] = useState("");
  const { guide, paper, papers, confirm, mapped, study, national } =
    provinceSelection(code, requested);
  const fr = guide.language === "fr";
  return (
    <div className="pe-layout pe-reference" lang={guide.language}>
      <section className="pe-panel">
        <label>
          {fr ? "Province ou territoire" : "Province or territory"}
          <select
            value={code}
            onChange={e => {
              pick(e.target.value as ProvinceCode);
              choose("");
            }}
          >
            {Object.entries(provinceGuides).map(([key, g]) => (
              <option key={key} value={key}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
        {papers.length > 0 && (
          <label>
            Exam paper
            <select value={paper ?? ""} onChange={e => choose(e.target.value)}>
              <option value="">All classes</option>
              {papers.map(id => (
                <option key={id} value={id}>
                  {paperLabel(id)}
                </option>
              ))}
            </select>
          </label>
        )}
        {national && (
          <p className="pe-tip">
            <strong>Study format</strong>
            <br />
            {national.summary} Confirm local availability before booking.
          </p>
        )}
        <p className="pe-tip">{provinceResearch[guide.language]}</p>
      </section>
      <section className="pe-panel">
        <h3 aria-live="polite" aria-atomic="true">
          {guide.name}
          {paper && (
            <>
              {" · "}
              <span style={{ whiteSpace: "nowrap" }}>{paperLabel(paper)}</span>
            </>
          )}
        </h3>
        <p>{guide.notice}</p>
        {guide.attribution && (
          <aside aria-label="Source notice" className="pe-tip">
            {guide.attribution}
          </aside>
        )}
        <RuleGroup
          title={
            fr ? "À confirmer avec l’autorité" : "Confirm with the regulator"
          }
          entries={confirm}
          fr={fr}
        />
        <RuleGroup
          title={fr ? "Conseils de révision" : "Study guidance"}
          entries={study}
          fr={fr}
        />
        <RuleGroup
          title={fr ? "Règles de la fiche" : "Mapped rules"}
          entries={mapped}
          fr={fr}
        />
        {national && (
          <RuleGroup
            title="National study guidance"
            entries={national.notes}
            fr={false}
          />
        )}
      </section>
    </div>
  );
}

export function FourthReference() {
  const [paper, choose] = useState<"4A" | "4B">("4A");
  const notes = paper === "4A" ? fourthANotes : fourthBNotes;
  const formulas = paper === "4A" ? fourthAFormulas : fourthBFormulas;
  const [index, select] = useState(0);
  const note = notes[index];
  const matches = formulas.filter(f => f.code === note.code);
  return (
    <div className="pe-layout pe-reference">
      <section className="pe-panel">
        <div className="pe-toggle" role="group" aria-label="Fourth Class paper">
          {(["4A", "4B"] as const).map(v => (
            <button
              key={v}
              type="button"
              aria-pressed={v === paper}
              onClick={() => {
                choose(v);
                select(0);
              }}
            >
              Paper {v}
            </button>
          ))}
        </div>
        <label>
          Topic
          <select value={index} onChange={e => select(Number(e.target.value))}>
            {notes.map((n, i) => (
              <option key={n.code} value={i}>
                {n.title}
              </option>
            ))}
          </select>
        </label>
        <p className="pe-tip">{note.goal}</p>
      </section>
      <section className="pe-panel">
        <h3>{note.title}</h3>
        <ul>
          {note.facts.map(f => (
            <li key={f}>{f}</li>
          ))}
        </ul>
        <h4>Worked example</h4>
        <p>{note.example}</p>
        <p className="pe-tip">
          <strong>Common mistake</strong>
          <br />
          {note.mistake}
        </p>
        {matches.length > 0 && (
          <>
            <h4>Formula sheet</h4>
            {matches.map(f => (
              <details key={f.title}>
                <summary>{f.title}</summary>
                <div className="pe-formula">{f.formula}</div>
                <p>{f.units}</p>
                <p>{f.example}</p>
                <p>
                  <strong>Watch for</strong>
                  <br />
                  {f.mistake}
                </p>
              </details>
            ))}
          </>
        )}
      </section>
    </div>
  );
}
