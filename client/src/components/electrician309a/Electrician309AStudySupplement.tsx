import { Fragment, type ReactNode } from "react";
import { Calculator, CheckCircle2, Lightbulb, ListChecks, TriangleAlert } from "lucide-react";
import { workedExampleSteps, type StudyTable } from "@shared/courseSuite";
import { ELECTRICIAN_309A_TASKS, type Electrician309AModuleCode } from "@shared/electrician309aBlueprint";
import { useT } from "@/lib/siteLanguage";
import "@/courseSuite/SectionNotes.css";
import { CircuitDrawing } from "./CircuitDrawings";
import { ELECTRICIAN_309A_NOTES, ELECTRICIAN_309A_NOTES_LIMITS } from "./electrician309aNotes";

/** How to work through a question in each section, in order. */
const APPROACH: Record<Electrician309AModuleCode, readonly string[]> = {
  A: [
    "Name every energy source and every load or force in the job.",
    "Decide what must happen first so the next step is safe: isolate, prove dead, support, barricade.",
    "Work out the number the choice depends on, such as ladder base, sling tension or hanger load.",
    "Pick the tool, support or access method rated above that number.",
    "Ask what the test or startup step would reveal if something were wrong.",
  ],
  B: [
    "Identify the system: voltage, phases, wye or delta, grounded or not.",
    "Trace the normal current path on the one-line, then trace the fault path back to the source.",
    "Calculate full-load current, neutral current or available fault current as needed.",
    "Compare that value with the voltage, current and interrupting ratings.",
    "List what stays live after the switch opens: back-feeds, batteries, arrays, capacitors and long cables.",
  ],
  C: [
    "Draw the circuit from the supply through each control to the load and back.",
    "Mark what is switched, what is shared and what is only bonded.",
    "Calculate load, voltage drop or bend spacing, with one-way and return length kept straight.",
    "Use the voltage readings: full voltage across an open part, near zero across a closed one.",
    "Ask what changes when heat, moisture, distance or a lost phase is added.",
  ],
  D: [
    "Separate the power circuit from the control circuit.",
    "Follow the control path from stop and safety contacts, through start and seal-in, to the coil.",
    "Find the first point where the expected voltage disappears. The open part is between there and the last good reading.",
    "Use the nameplate for speed, current and overload questions, and work from output back to input.",
    "Decide whether the symptom follows the motor, the starter, the drive or the supply.",
  ],
  E: [
    "Name the signal: contact, current, voltage, light, sound or data.",
    "Trace it from the field device to the panel or controller, then to the output.",
    "Decide what the circuit looks like in the normal, active, open and grounded states.",
    "Calculate battery size, voltage drop, loop current or signal loss from the worst case.",
    "Find the first place where the signal is wrong. The fault is between there and the last good point.",
  ],
};

const headingId = (task: string) => `309a-notes-${task}`;

function Block({ id, tone = "", icon, title, children }: { id: string; tone?: string; icon?: ReactNode; title: string; children: ReactNode }) {
  return <section className={`section-notes-block ${tone}`} aria-labelledby={id}>
    <h3 id={id}>{icon}{title}</h3>
    {children}
  </section>;
}

function NotesTable({ table }: { table: StudyTable }) {
  return <div className="section-notes-table-wrap" tabIndex={0} role="region" aria-label={table.title} lang="en">
    <table className="section-notes-table">
      <thead><tr>{table.columns.map(column => <th key={column} scope="col">{column}</th>)}</tr></thead>
      <tbody>{table.rows.map(([first, ...rest]) => <tr key={first}>
        <th scope="row">{first}</th>{rest.map((cell, i) => <td key={i}>{cell}</td>)}
      </tr>)}</tbody>
    </table>
  </div>;
}

export function Electrician309AStudySupplement({ moduleCode, questionCount, onPractise }: {
  moduleCode: Electrician309AModuleCode;
  /** Practice questions available in this section, shown on the practise button. */
  questionCount?: number;
  /** Starts practice on this section and closes the notes. */
  onPractise?: () => void;
}) {
  const t = useT();
  // The overview above already shows the summary, so the notes start at the goals.
  const notes = ELECTRICIAN_309A_NOTES[moduleCode];
  const examples = [notes.workedExample, ...notes.moreExamples].map(workedExampleSteps);
  const openTopic = (task: string) => {
    const heading = document.getElementById(headingId(task));
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: "start" });
  };
  const practise = onPractise && <button type="button" className="section-notes-primary" onClick={onPractise}>
    {t("Practise Section", "S'exercer sur la section")} {moduleCode}{questionCount ? ` (${questionCount} ${t("questions", "questions")})` : ""}
  </button>;

  return <div className="section-notes section-notes-embedded">
    <div className="section-notes-body">
      <Block id={`309a-goals-${moduleCode}`} tone="section-notes-goals" icon={<CheckCircle2 size={18} aria-hidden="true" />}
        title={t("By the end of this section you can", "À la fin de cette section, vous pourrez")}>
        <ul lang="en">{notes.objectives.map(line => <li key={line}>{line}</li>)}</ul>
      </Block>

      <nav aria-label={t("Topics in this section", "Sujets de cette section")} style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {notes.topics.map(topic => <button key={topic.task} type="button" onClick={() => openTopic(topic.task)} lang="en" style={{
          minHeight: 44, maxWidth: "100%", padding: "8px 12px", border: "1.5px solid #cbd5e1", borderRadius: 10, background: "#fff",
          color: "#0b5fa5", font: "inherit", fontSize: 14, fontWeight: 700, textAlign: "left", cursor: "pointer",
        }}>{topic.heading}</button>)}
      </nav>

      <Block id={`309a-facts-${moduleCode}`} icon={<ListChecks size={18} aria-hidden="true" />} title={t("Key facts to remember", "Faits essentiels à retenir")}>
        <dl className="section-notes-facts" lang="en">
          {notes.keyFacts?.map(fact => <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}
        </dl>
      </Block>

      <Block id={`309a-formulas-${moduleCode}`} tone="section-notes-formulas" icon={<Calculator size={18} aria-hidden="true" />} title={t("Formulas", "Formules")}>
        <ul lang="en">{notes.formulas?.map(f => <li key={f.name}>
          <span className="section-notes-formula-name">{f.name}</span>
          <code>{f.formula}</code>
          {f.note && <span className="section-notes-formula-note">{f.note}</span>}
        </li>)}</ul>
      </Block>

      {notes.topics.map(topic => {
        const exam = ELECTRICIAN_309A_TASKS.find(task => task.code === topic.task)?.examQuestions;
        return <Fragment key={topic.task}>
          <section className="section-notes-topic" aria-labelledby={headingId(topic.task)}>
            <h3 id={headingId(topic.task)} tabIndex={-1} lang="en" style={{ scrollMarginTop: 12 }}>{topic.heading}</h3>
            <p style={{ margin: "0 0 8px", color: "#0b5fa5", fontSize: 13, fontWeight: 700 }}>
              {t("Task", "Tâche")} {topic.task}{exam ? `: ${exam} ${exam === 1 ? t("question on the exam", "question à l'examen") : t("questions on the exam", "questions à l'examen")}` : ""}
            </p>
            <ul lang="en">{topic.points.map(point => <li key={point}>{point}</li>)}</ul>
          </section>
          {topic.drawings?.map(id => <CircuitDrawing key={id} id={id} />)}
          {topic.table && <Block id={`309a-table-${topic.task}`} title={topic.table.title}><NotesTable table={topic.table} /></Block>}
        </Fragment>;
      })}

      {notes.table && <Block id={`309a-table-${moduleCode}`} title={notes.table.title}><NotesTable table={notes.table} /></Block>}

      {examples.map(({ problem, steps }, index) => <Block key={problem} id={`309a-example-${moduleCode}-${index + 1}`} tone="section-notes-example"
        icon={<Lightbulb size={18} aria-hidden="true" />} title={`${t("Worked example", "Exemple résolu")} ${index + 1}`}>
        <p className="section-notes-problem" lang="en">{problem}</p>
        <ol lang="en">{steps.map(step => <li key={step}>{step}</li>)}</ol>
      </Block>)}

      <Block id={`309a-approach-${moduleCode}`} title={t("How to work through a question", "Comment aborder une question")}>
        <ol lang="en">{APPROACH[moduleCode].map(step => <li key={step}>{step}</li>)}</ol>
      </Block>

      <Block id={`309a-mistakes-${moduleCode}`} tone="section-notes-mistakes" icon={<TriangleAlert size={18} aria-hidden="true" />} title={t("Common mistakes", "Erreurs fréquentes")}>
        <ul lang="en">{notes.mistakes?.map(line => <li key={line}>{line}</li>)}</ul>
      </Block>

      <p className="section-notes-takeaway"><strong>{t("Takeaway:", "À retenir :")}</strong> <span lang="en">{notes.takeaway}</span></p>
      {practise}
      <p style={{ margin: 0, color: "#475569", fontSize: 13, lineHeight: 1.5 }} lang="en">{ELECTRICIAN_309A_NOTES_LIMITS}</p>
    </div>
  </div>;
}
