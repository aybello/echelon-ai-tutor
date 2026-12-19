import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { useT } from "@/lib/siteLanguage";

/** The fixed aspect ratio keeps each numbered control on the corresponding part. */
export default function BlogClarifier() {
  const t = useT();
  const [active, setActive] = useState(0);
  const points = [
    { left: "49%", top: "34%", label: t("Feedwell", "Puits d’alimentation"),
      detail: t("Slows and distributes incoming flow so solids can settle.", "Ralentit et répartit le débit entrant pour faciliter la décantation.") },
    { left: "65%", top: "77%", label: t("Sludge scraper", "Racleur de boues"),
      detail: t("Sweeps settled solids toward the sludge collection point.", "Dirige les solides décantés vers le point de collecte des boues.") },
    { left: "76%", top: "18%", label: t("Effluent weir", "Déversoir de sortie"),
      detail: t("Clarified water flows over the rim into a collection channel.", "L’eau clarifiée déborde dans une goulotte de collecte.") },
  ];
  const point = points[active];
  return <figure className="journal-figure" aria-label={t("Explore a clarifier", "Explorer un clarificateur")}>
    <div className="journal-diagram">
      <img src="/images/about-clarifier.webp" width={1672} height={941}
        alt={t("Clarifier cutaway showing the central feedwell, bottom scraper and perimeter weir", "Coupe du clarificateur présentant le puits central, le racleur de fond et le déversoir périphérique")} />
      {points.map(({ label, left, top }, index) => (
        <button type="button" key={index} style={{ left, top }} onClick={() => setActive(index)}
          aria-pressed={index === active} aria-label={`${index + 1}. ${label}`}>
          <span>{index + 1}</span>
        </button>
      ))}
    </div>
    <figcaption>
      <div aria-live="polite" aria-atomic="true">
        <strong>{t("Clarifier", "Clarificateur")} · {point.label}</strong>
        <p>{point.detail}</p>
      </div>
      <button type="button" aria-label={t("Next clarifier part", "Élément suivant du clarificateur")}
        onClick={() => setActive((active + 1) % points.length)}><ArrowRight aria-hidden size={18} /></button>
    </figcaption>
  </figure>;
}
