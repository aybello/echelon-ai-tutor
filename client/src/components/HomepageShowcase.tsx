import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import {
  ArrowRight,
  Box,
  Calculator,
  MessageCircleQuestion,
} from "lucide-react";
import { useT } from "@/lib/siteLanguage";
import { TutorGuideMark } from "./TutorGuideMark";
import HomepagePump from "./HomepagePump";
import "./HomepageShowcase.css";

/** Worked examples only. Visiting this page never opens a live tutor session. */
function TutorExample({ onExplore, us }: { onExplore: () => void; us: boolean }) {
  const t = useT();
  const [question, setQuestion] = useState(0);
  const examples = [
    {
      question: t(
        "Why does the pump sound like gravel?",
        "Pourquoi la pompe fait-elle un bruit de gravier ?"
      ),
      reply: t(
        `It could be cavitation. If pressure at the impeller eye drops below the water’s ${us ? "vapor" : "vapour"} pressure, bubbles form. They collapse as pressure rises, making that rattling sound.`,
        "Il peut s’agir de cavitation. Si la pression à l’entrée de la roue descend sous la pression de vapeur de l’eau, des bulles se forment. Elles implosent quand la pression remonte, ce qui produit ce bruit."
      ),
    },
    {
      question: t(
        "What causes the pressure to drop?",
        "Qu’est-ce qui fait baisser la pression ?"
      ),
      reply: t(
        "Imagine a clogged strainer on the suction line. Water loses more pressure passing through the blockage. That leaves less pressure at the impeller eye, where bubbles can form.",
        "Imaginez une crépine obstruée sur la conduite d’aspiration. L’eau perd davantage de pression en la traversant. La pression à l’entrée de la roue diminue et des bulles peuvent se former."
      ),
    },
    {
      question: t(
        "How does this damage the pump?",
        "Quel est le risque pour la pompe ?"
      ),
      reply: t(
        "When a bubble collapses next to a vane, a tiny jet of water can hit the metal. Repeated impacts leave pits on the impeller and can reduce pump performance.",
        "Quand une bulle implose près d’une aube, un petit jet d’eau peut frapper le métal. Les impacts répétés creusent la roue et peuvent réduire le rendement de la pompe."
      ),
    },
  ];
  const example = examples[question];

  return (
    <div className="tutor-example">
      <h2>
        <TutorGuideMark size={20} />
        {t("AI Tutor", "Tuteur IA")}{" "}
        <span>{t("Sample conversation", "Exemple de conversation")}</span>
      </h2>
      <div aria-live="polite" aria-atomic="true">
        <p className="tutor-example__question">{example.question}</p>
        <p className="tutor-example__answer">{example.reply}</p>
      </div>
      <div
        className="tutor-example__choices"
        role="group"
        aria-label={t("Try another question", "Essayez une autre question")}
      >
        {examples
          .filter((_, i) => i !== question)
          .map((item, i) => (
            <button
              type="button"
              key={i}
              onClick={() => setQuestion(examples.indexOf(item))}
            >
              {item.question}
            </button>
          ))}
      </div>
      <button type="button" className="showcase-link" onClick={onExplore}>
        {t("See the pump", "Voir la pompe")}{" "}
        <ArrowRight size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

export default function HomepageShowcase({
  children,
  us = false,
}: {
  children: ReactNode;
  us?: boolean;
}) {
  const t = useT();
  const id = useId();
  const [selected, setSelected] = useState(0);
  const tabs = [
    { label: t("Equipment", "Équipement"), icon: Box },
    { label: t("Practice", "Pratique"), icon: Calculator },
    { label: t("AI Tutor", "Tuteur IA"), icon: MessageCircleQuestion },
  ];

  function activate(index: number) {
    setSelected(index);
    document
      .getElementById(`${id}-tab-${index}`)
      ?.focus({ preventScroll: true });
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
      return;
    const last = tabs.length - 1;
    switch (event.key) {
      case "ArrowRight":
        activate(selected === last ? 0 : selected + 1);
        break;
      case "ArrowLeft":
        activate(selected === 0 ? last : selected - 1);
        break;
      case "Home":
        activate(0);
        break;
      case "End":
        activate(last);
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  const panels = [
    <HomepagePump us={us} active={selected === 0} />,
    children,
    <TutorExample us={us} onExplore={() => activate(0)} />,
  ];
  return (
    <div className="homepage-showcase">
      <div
        className="showcase-tabs"
        role="tablist"
        aria-label={t("Try Echelon", "Essayer Echelon")}
        onKeyDown={onKeyDown}
      >
        {tabs.map(({ label, icon: Icon }, i) => (
          <button
            type="button"
            role="tab"
            key={i}
            aria-selected={i === selected}
            tabIndex={i === selected ? 0 : -1}
            id={`${id}-tab-${i}`}
            aria-controls={`${id}-panel-${i}`}
            onClick={() => setSelected(i)}
          >
            <Icon aria-hidden="true" size={18} /> {label}
          </button>
        ))}
      </div>
      {panels.map((panel, i) => (
        <div
          role="tabpanel"
          key={i}
          id={`${id}-panel-${i}`}
          aria-labelledby={`${id}-tab-${i}`}
          hidden={selected !== i}
        >
          {panel}
        </div>
      ))}
    </div>
  );
}
