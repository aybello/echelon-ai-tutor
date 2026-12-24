import { useState } from "react";
import { Link } from "wouter";
import {
  pennsylvaniaStudyHref,
  pennsylvaniaTechnologies,
  type PennsylvaniaTechnology,
} from "@shared/pennsylvaniaTechnology";
import { usePageMeta } from "@/hooks/usePageMeta";
import QuizWorkspacePage from "./QuizWorkspacePage";
import {
  pennsylvaniaCases,
  pennsylvaniaReferences,
  pennsylvaniaWorkbooks,
  workbookHref,
} from "./PennsylvaniaTechnologyCases";
import "./PennsylvaniaTechnologyStudy.css";

function ProcessSketch({ id }: { id: PennsylvaniaTechnology }) {
  const caption = pennsylvaniaCases[id].caption;
  return <figure>
    <svg role="img" aria-label={caption} viewBox="0 0 400 148" fill="#193754" fontSize="14" fontWeight="600" textAnchor="middle">
      {id === "activated-sludge" && <>
        <path d="M27 37H162V94H27Z M238 37H368V57L317 94H289L238 57Z" fill="#b4e7f1" />
        <path d="M27 29V94H162V29 M238 29V57L289 94H317L368 57V29" fill="none" stroke="#315479" strokeWidth="3"/>
        {[48, 80, 112, 144].map(x => <g key={x} fill="white" stroke="#3793b8">
          <circle cx={x} cy="78" r="4"/><circle cx={x-5} cy="63" r="3"/><circle cx={x+2} cy="47" r="5"/>
        </g>)}
        <path d="M268 77H338L316 93H290Z" fill="#907959"/>
        <path d="M2 44H25M163 44H236M368 44H397" stroke="#1365ae" strokeWidth="3"/>
        <path d="M17 38L27 44L17 50Z M228 38L238 44L228 50Z M390 38L400 44L390 50Z" fill="#1365ae"/>
        <path d="M303 94V129H89V97 M303 129H389" fill="none" stroke="#077661" strokeWidth="3"/>
        <path d="M83 104L89 94L95 104Z M383 123L393 129L383 135Z" fill="#077661"/>
        <text x="94" y="20">Aeration</text><text x="303" y="20">Clarifier</text>
        <text x="191" y="120">Return (RAS)</text><text x="349" y="120">Waste (WAS)</text>
      </>}
      {id === "fixed-film" && <>
        <text x="100" y="19">Trickling filter</text><text x="300" y="19">Rotating discs</text>
        <path d="M20 53V127H180V53 M220 72V127H380V72" stroke="#315479" strokeWidth="3" fill="none"/>
        <path d="M23 114H177V125H23Z M222 81H378V125H222Z" fill="#83d6e6"/>
        <path d="M32 41H168 M100 29V41" stroke="#315479" strokeWidth="5"/>
        {[40,64,88,112,136,160].map(x => <g key={x}>
          <path d={`M${x} 45v18`} stroke="#0e74ad" strokeDasharray="3 3" strokeWidth="3"/>
          <rect x={x-10} y="65" width="20" height="44" rx="6" fill="#78c5a9" stroke="#217565" strokeWidth="2"/>
        </g>)}
        {[245,267,289,311,333,355].map(x => <ellipse key={x} cx={x} cy="74" rx="10" ry="43" fill="#78c5a9" stroke="#217565" strokeWidth="2"/>)}
        <path d="M217 74H383" stroke="#315479" strokeWidth="5"/>
      </>}
      {id === "ponds" && <>
        <circle cx="64" cy="23" r="16" fill="#ffc657"/>
        <path d="M101 16H245 M159 28H291" stroke="#6893aa" strokeWidth="2"/>
        <path d="M240 11L249 16L240 21Z M286 23L295 28L286 33Z" fill="#6893aa"/>
        <path d="M24 49H376L325 130H75Z" fill="#b4e7f1"/>
        <path d="M44 81Q110 72 200 84T356 81L325 130H75Z" fill="#438c92"/>
        <path d="M62 110Q120 100 200 110T338 110L325 130H75Z" fill="#69523f"/>
        <path d="M9 27L75 131H325L391 27" stroke="#315479" strokeWidth="4" fill="none"/>
        <text x="200" y="69">Algae and oxygen</text>
        <text fill="white" x="200" y="125">Anaerobic sludge</text>
      </>}
    </svg>
    <figcaption>{caption}</figcaption>
  </figure>;
}

function Calculation({ id }: { id: PennsylvaniaTechnology }) {
  const example = pennsylvaniaCases[id].calculation;
  const [values, setValues] = useState(() => example.initial.map(String));
  const [a, b] = values.map(Number);
  const result = example.result(a, b);
  const error = id === "activated-sludge" && a > 1000 ? "Settled volume cannot exceed 1,000 mL/L."
    : a > 0 && b > 0 && result > 0 && Number.isFinite(result) ? "" : "Use two positive numbers for this example.";
  return <section className="pa-tech-math">
    <h2>{example.title}</h2>
    <p>{example.formula}</p>
    <div className="pa-tech-fields">
      {example.fields.map((field, i) => <label key={field}>{field}
        <input type="number" inputMode="decimal" min="0" step="any" value={values[i]}
          onChange={e => setValues(values.map((v, j) => j === i ? e.target.value : v))}/>
      </label>)}
    </div>
    <output aria-live="polite">{error || result.toLocaleString("en-US", { maximumSignificantDigits: 5 }) + " " + example.units}</output>
    <p>{example.meaning}</p>
    <button type="button" onClick={() => setValues(example.initial.map(String))}>Reset example</button>
  </section>;
}

function WorkbookLink({ number }: { number: keyof typeof pennsylvaniaWorkbooks }) {
  return <a href={workbookHref(number)} target="_blank" rel="noopener noreferrer">
    DEP {number} · {pennsylvaniaWorkbooks[number][0]} (PDF)
  </a>;
}

export default function PennsylvaniaTechnologyStudy({ technology }: { technology: typeof pennsylvaniaTechnologies[number] }) {
  const { id, title, subclass } = technology;
  const track = pennsylvaniaCases[id];
  usePageMeta({
    title: `Pennsylvania Wastewater Part II · ${title}`,
    description: track.lead,
    noindex: true,
  });
  return <QuizWorkspacePage title={title} subtitle={`Pennsylvania · Wastewater Part II · Subclass ${subclass}`}
    navigation={<Link className="pa-tech-back" href={pennsylvaniaStudyHref()}>← Part I practice</Link>}>
    <div className="pa-tech">
      <nav aria-label="Treatment technology">
        {pennsylvaniaTechnologies.map(item =>
          <Link key={item.id} href={pennsylvaniaStudyHref(item.id)} aria-current={item.id === id ? "page" : undefined}>
            <span>Subclass {item.subclass}</span>{item.title}
          </Link>)}
      </nav>
      <section>
        <h2>Which subclass do you need?</h2>
        <p>For treatment Classes A–D, the class depends on permitted flow. Your plant’s technology determines which Part II exams you need alongside Part I. Check your facility’s classification and confirm your exam selection with DEP.</p>
        <p>{track.lead}</p>
        <ProcessSketch id={id}/>
        <p>These independent study cases are ungraded. The timed wastewater mock covers Part I only.</p>
      </section>
      {track.cases.map((item, index) => <section key={item.title}>
        <h2>{index + 1}. {item.title}</h2>
        <p>{item.lesson}</p>
        <p><strong>{item.question}</strong></p>
        <details><summary>Check your reasoning</summary><p>{item.reasoning}</p></details>
        <div className="pa-tech-links">{item.modules.map(number => <WorkbookLink key={number} number={number}/>)}</div>
      </section>)}
      <Calculation key={id} id={id}/>
      <section>
        <h2>Safety on site</h2>
        <p>{track.safety}</p>
        <WorkbookLink number={30}/>
      </section>
      <section>
        <h2>Pennsylvania references</h2>
        <ul>{pennsylvaniaReferences.map(([label, url]) =>
          <li key={url}><a href={url} rel="noopener noreferrer" target="_blank">{label}</a></li>)}</ul>
      </section>
      <Link className="pa-tech-back" href={pennsylvaniaStudyHref()}>Back to Part I practice</Link>
    </div>
  </QuizWorkspacePage>;
}
