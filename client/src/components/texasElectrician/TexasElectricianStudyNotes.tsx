import type { ReactNode } from "react";
import { BookOpen, CheckCircle2, Lightbulb, RefreshCw, TriangleAlert } from "lucide-react";
import { TEXAS_ELECTRICIAN_AREAS, type TexasElectricianAreaCode } from "@shared/texasElectricianBlueprint";
import "@/courseSuite/SectionNotes.css";
import { TEXAS_ELECTRICIAN_NOTES } from "./notes";

function Block({ id, tone = "", icon, title, children }: { id: string; tone?: string; icon?: ReactNode; title: string; children: ReactNode }) {
  return <section className={`section-notes-block ${tone}`} aria-labelledby={id}>
    <h3 id={id}>{icon}{title}</h3>
    {children}
  </section>;
}

const count = (number: number, part: string) => `${number} ${part} ${number === 1 ? "question" : "questions"}`;

/** Everything in a topic's notes after its summary, which the overview above already shows. */
export function TexasElectricianStudyNotes({ area, onPractice }: {
  area: TexasElectricianAreaCode;
  /** Starts practice on this topic and closes the notes. */
  onPractice?: () => void;
}) {
  const notes = TEXAS_ELECTRICIAN_NOTES[area];
  const outline = TEXAS_ELECTRICIAN_AREAS.find(item => item.code === area)!;
  const id = (part: string) => `tx-notes-${area}-${part}`;
  return <div className="section-notes section-notes-embedded">
    <div className="section-notes-body">
      <p style={{ margin: 0, color: "#0b5fa5", fontSize: 14, fontWeight: 700 }}>
        On the exam: {count(outline.knowledge, "knowledge")} and {count(outline.calculations, "calculation")}
      </p>

      <Block id={id("key")} tone="section-notes-goals" icon={<CheckCircle2 size={18} aria-hidden="true" />} title="Key points">
        <ul>{notes.keyPoints.map(line => <li key={line}>{line}</li>)}</ul>
      </Block>

      <Block id={id("new")} tone="section-notes-formulas" icon={<RefreshCw size={18} aria-hidden="true" />} title="2026 code: watch for these">
        <ul>{notes.code2026.map(line => <li key={line}>{line}</li>)}</ul>
      </Block>

      <Block id={id("find")} icon={<BookOpen size={18} aria-hidden="true" />} title="Find it fast in your code book">
        <dl className="section-notes-facts">
          {notes.findItFast.map(item => <div key={item.topic}><dt>{item.section}</dt><dd>{item.topic}</dd></div>)}
        </dl>
      </Block>

      {notes.workedExamples.map((example, index) => <Block key={example.title} id={id(`example-${index + 1}`)} tone="section-notes-example"
        icon={<Lightbulb size={18} aria-hidden="true" />} title={`Worked example: ${example.title}`}>
        <p className="section-notes-problem">{example.problem}</p>
        <ol>{example.steps.map(step => <li key={step}>{step}</li>)}</ol>
        <p style={{ margin: "10px 0 0", fontWeight: 700 }}>Answer: {example.answer}</p>
      </Block>)}

      <Block id={id("mistakes")} tone="section-notes-mistakes" icon={<TriangleAlert size={18} aria-hidden="true" />} title="Common mistakes">
        <ul>{notes.commonMistakes.map(line => <li key={line}>{line}</li>)}</ul>
      </Block>

      {onPractice && <button type="button" className="section-notes-primary" onClick={onPractice}>Practice this topic</button>}
      <p style={{ margin: 0, color: "#475569", fontSize: 13, lineHeight: 1.5 }}>
        These notes explain the rules in our own words and do not reproduce the code book. Open your 2026 National Electrical Code at the
        sections named here. This is an independent course. It is not affiliated with TDLR, PSI or the National Fire Protection Association.
      </p>
    </div>
  </div>;
}
