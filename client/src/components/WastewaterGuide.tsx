import { type EditionReturn } from "@shared/wastewaterStudyGrade";
import { useId } from "react";
import { ExternalLink } from "lucide-react";
import type { WastewaterGuide as Guide } from "@/lib/wastewaterGuides/types";
import CollectionLiftStation from "./CollectionLiftStation";
import { Link } from "wouter";
import { guidePracticeHref } from "@shared/usGuidePractice";
import "./WastewaterGuide.css";

const statusLabels = {
  state: "State certification",
  voluntary: "Voluntary certification",
  unconfirmed: "Separate credential unconfirmed",
  future: "State exams pending",
};

// A plan view of a circular settling basin. The dark truss and rotating
// scraper are distinct from the direction of flow toward the perimeter.
function SettlingBasin() {
  const id = useId();
  const paint = (name: string) => `url(#${id}-${name})`;
  return <svg viewBox="0 0 340 160" aria-hidden="true">
    <defs>
      <radialGradient id={`${id}-water`}>
        <stop stopColor="#24707d" />
        <stop offset="1" stopColor="#64d8d3" />
      </radialGradient>
      <pattern id={`${id}-grid`} width="14" height="14" patternUnits="userSpaceOnUse">
        <path d="M14 0H0V14" fill="none" stroke="#b2d6e2" strokeWidth=".7"/>
      </pattern>
    </defs>
    <rect width="340" height="160" fill="#e2f2f8"/>
    <rect width="340" height="160" fill={paint("grid")}/>
    <g transform="translate(115 80)">
      <path d="M-115 0H0M60 0H225" stroke="#658397" strokeWidth="16"/>
      <path d="M-115 0H0M60 0H225" stroke="#3ca9b9" strokeWidth="9"/>
      <circle r="72" fill="#d2dee2" stroke="#738f9c" strokeWidth="2"/>
      <circle r="65" fill={paint("water")} stroke="#2c7488" strokeWidth="4"/>
      <circle r="60" fill="none" stroke="#e6fbff" strokeDasharray="2 2" strokeWidth="3"/>
      {Array.from({length:8}, (_, i) =>
        <g key={i} transform={`rotate(${45*i})`}>
          <path d="M22 0H48M41 -5L48 0L41 5" fill="none" stroke="#edffff" strokeWidth="2.4" />
        </g>
      )}
      <g transform="rotate(-26)">
        <path d="M-68 0H68" stroke="#2a6570" strokeWidth="9" opacity=".6"/>
        {[-1,1].map(sign=><path key={sign} transform={`scale(${sign} 1)`} d="M19 -8V8M32 -8V8M45 -8V8M58 -8V8" stroke="#28475d" strokeWidth="2"/>)}
      </g>
      <path d="M0 0H-72" stroke="#304961" strokeWidth="9"/>
      <path d="M0 -5H-72M0 5H-72" stroke="#f3b232" strokeWidth="2.5"/>
      <circle r="16" fill="#e8f2fb" stroke="#30556b" strokeWidth="3"/>
      <circle r="10" fill="#2895ad" stroke="#fabd3b" strokeWidth="3"/>
      <path d="M5 -6L38 -52H93M48 46L73 52H93" stroke="#264a67" fill="none" strokeWidth="1.6"/>
    </g>
    <g fill="#123552" fontFamily="'Source Sans 3',sans-serif" fontWeight="650" fontSize="14">
      <text x="214" y="33">Center inlet</text>
      <text x="214" y="67">Clarified water</text>
      <text x="214" y="137">Overflow weir</text>
    </g>
    <path d="M302 75L311 80L302 85" stroke="white" fill="none" strokeWidth="2.5"/>
  </svg>;
}

export default function WastewaterGuide({ guide, stateName, selection }: { guide: Guide; stateName: string; selection?: EditionReturn }) {
  const context = new URLSearchParams({ state: guide.state, stream: guide.stream });
  if (selection?.state === guide.state && guide.stream === "wastewater-" + selection.stream) context.set("editionGrade", selection.grade);
  const collection = guide.stream === "wastewater-collection";
  const topic = collection ? "Wastewater collection" : "Wastewater treatment";
  return <section className="ww-study" data-study-guide={guide.state} aria-labelledby="ww-guide-title">
    <h2 id="ww-guide-title">{topic}</h2>
    <p>Try three original questions with worked explanations. These exercises are independent practice. Confirm your exam and grade with the issuing organization.</p>
    <div className="guide-practice-layout">
      <div className="us-card">
        <span className="us-kicker">Free practice · {stateName}</span>
        <h3>{topic}</h3>
        <p>Check each answer, review the explanation and retry any questions you missed.</p>
        <Link className="us-action" href={guidePracticeHref(context.toString())}>Practice 3 questions</Link>
      </div>
      <aside className="us-card ww-path" aria-label={`${stateName} certification guidance`}>
        <span className="ww-status">{statusLabels[guide.status]}</span>
        <h3>{guide.credential}</h3>
        <p>{guide.scope}</p>
        <p><strong>Next step</strong> {guide.nextStep}</p>
        <a className="us-text-link" href={guide.source.url} target="_blank" rel="noopener noreferrer">
          {guide.source.title}<ExternalLink size={15} aria-hidden="true" />
        </a>
      </aside>
    </div>
    <figure className="ww-field-note">
      {collection ? <CollectionLiftStation /> : <SettlingBasin />}
      <figcaption>
        <span className="us-kicker">Equipment in context</span>
        <h3>{collection ? "Why pump runtime matters" : "How flow affects settling"}</h3>
        {collection
          ? <p>A lift station raises wastewater from a gravity sewer into a force main. If one pump delivers 240 gallons per minute for 15 minutes, it moves 3,600 gallons. To estimate the change in wet well volume, account for incoming flow during those 15 minutes.</p>
          : <p>Water enters a circular clarifier at the center. Solids settle as water travels toward the weir. At 1,000,000 gallons per day over 2,000 square feet, the surface overflow rate is 500 gallons per day per square foot. Doubling flow doubles that rate, making it harder for slow-settling particles to stay in the tank.</p>}
      </figcaption>
    </figure>
  </section>;
}
