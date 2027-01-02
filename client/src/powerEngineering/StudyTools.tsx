import { useState } from "react";
import { Waves, Flame, BookOpen, MapPin } from "lucide-react";
import { Calculator } from "./Calculator";
import { Boiler } from "./Boiler";
import { SteamTable } from "./SteamTable";
import { FourthReference, JurisdictionReference } from "./Reference";
import "./tools.css";
const tools = [
  {
    label: "Steam tables",
    icon: Waves,
    title: "Steam tables",
    intro: "Look up steam properties and follow the interpolation by hand.",
    credit:
      "IAPWS-IF97 · International Association for the Properties of Water and Steam",
    panel: SteamTable,
  },
  {
    label: "Boiler diagram",
    icon: Flame,
    title: "Natural circulation",
    intro: "Trace water and steam through a water-tube boiler.",
    credit: "Water-tube boiler · Simplified section · Not to scale",
    panel: Boiler,
  },
  {
    label: "Study notes",
    icon: BookOpen,
    title: "Fourth Class notes",
    intro:
      "Choose a paper and a topic to review the principles, worked examples and formulas.",
    credit:
      "Study reference · Follow site procedures and current local requirements in the plant.",
    panel: FourthReference,
  },
  {
    label: "Exam rules",
    icon: MapPin,
    title: "Exam rules",
    intro:
      "Find the local requirements for your exam. Study materials do not replace mandatory training.",
    credit: "Check the regulator’s current requirements before booking.",
    panel: JurisdictionReference,
  },
];
// Embeddable references. No course registration, commercial access or data loading.
export function StudyTools() {
  const [active, show] = useState(0);
  const current = tools[active];
  return (
    <section className="pe-tools" aria-label="Power engineering study tools">
      <div className="pe-wrap">
        <header>
          <div className="pe-mast">
            <span>Echelon</span>
            <span>Power engineering</span>
          </div>
          <nav aria-label="Study references">
            {tools.map(({ label, icon: Icon }, i) => (
              <button
                key={label}
                type="button"
                aria-pressed={i === active}
                onClick={() => show(i)}
              >
                <Icon aria-hidden />
                {label}
              </button>
            ))}
          </nav>
        </header>
        <h2>{current.title}</h2>
        <p>{current.intro}</p>
        {tools.map(({ panel: Panel, label }, i) => (
          <div hidden={i !== active} key={label}>
            <Panel />
          </div>
        ))}
        <footer>{current.credit}</footer>
        <Calculator />
      </div>
    </section>
  );
}
