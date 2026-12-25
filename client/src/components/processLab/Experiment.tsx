import { Calculator, ChevronDown, CloudRain } from "lucide-react";
import { hydraulics, fmt, type PathKey } from "@shared/processLab";
import { useT } from "@/lib/siteLanguage";

export default function Experiment({
  plant,
  flow,
  us,
  onFlow,
}: {
  plant: PathKey;
  flow: number;
  us: boolean;
  onFlow: (n: number) => void;
}) {
  const t = useT(),
    d = plant === "water";
  const h = hydraulics(plant, flow, us),
    base = hydraulics(plant, 6000, us);
  const q = (q: number) =>
    us ? q.toLocaleString("en-US", { maximumFractionDigits: 0 }) : fmt(q);
  return (
    <section className="pl-card pl-experiment">
      <div className="pl-flow-title">
        <span>
          <CloudRain />
        </span>
        <div>
          <h3>{t("What if flow doubles?", "Et si le débit doublait ?")}</h3>
          <p lang="en">
            {flow === 6000
              ? d
                ? "Move the slider to compare settling and chlorine contact time."
                : "Move the slider to see how flow affects settling and time in the aeration basin."
              : d
                ? "More floc may reach the filters. Water also spends less time in the chlorine basin."
                : "Faster overflow may carry solids into the UV channel, where they can shield microbes."}
          </p>
        </div>
      </div>
      <div className="pl-reading pl-flow">
        <div>
          <label htmlFor="pl-rate">{t("Plant flow", "Débit")}</label>
          <button onClick={() => onFlow(flow === 12000 ? 6000 : 12000)}>
            {flow === 12000
              ? t("Reset flow", "Réinitialiser")
              : flow === 6000
                ? t("Double flow", "Doubler")
                : t("2× baseline", "2 × le débit initial")}
          </button>
        </div>
        <output htmlFor="pl-rate">
          {q(h.q)} <small>{h.qUnit}</small>
        </output>
        <input
          type="range"
          id="pl-rate"
          min={6000}
          max={12000}
          step={500}
          value={flow}
          aria-valuetext={q(h.q) + " " + h.qUnit}
          onChange={e => onFlow(+e.target.value)}
        />
      </div>
      <div className="pl-reading">
        <div>{t("Surface overflow rate", "Charge superficielle")}</div>
        <output htmlFor="pl-rate">
          {fmt(h.rate)} <small>{h.rateUnit}</small>
        </output>
        <span>
          {d
            ? t("Settling", "Décantation")
            : t("Secondary clarifier", "Clarificateur secondaire")}{" "}
          · {fmt(h.area)} {h.areaUnit}
        </span>
      </div>
      <div className="pl-reading">
        <div>
          {d
            ? t("Nominal contact time", "Temps de contact nominal")
            : t("Nominal aeration time", "Durée nominale d’aération")}
        </div>
        <output htmlFor="pl-rate">
          {fmt(h.time)} <small>{h.timeUnit}</small>
        </output>
        <span>
          {d
            ? t("Chlorine basin", "Bassin de chloration")
            : t("Aeration basin", "Bassin d’aération")}{" "}
          · {fmt(h.volume)} {h.volumeUnit}
        </span>
      </div>
      <details>
        <summary>
          <Calculator />
          {t("See the math", "Voir le calcul")}
          <ChevronDown />
        </summary>
        <div lang="en">
          <p>
            Surface overflow rate ≈ {q(h.q)} {h.qUnit} ÷ {fmt(h.area)}{" "}
            {h.areaUnit} ={" "}
            <b>
              {fmt(h.rate)} {h.rateUnit}
            </b>
            . At the starting flow it was {fmt(base.rate)} {h.rateUnit}.
          </p>
          <p>
            Nominal time ≈ {fmt(h.volume)} {h.volumeUnit} ÷ {q(h.q)} {h.qUnit} ×{" "}
            {d ? "1,440 min" : "24 h"}/day ≈{" "}
            <b>
              {fmt(h.time)} {h.timeUnit}
            </b>
            . Values are rounded.
          </p>
          <p>
            {d
              ? "Assess disinfection using verified residual and effective contact time. Tracer studies can reveal short-circuiting."
              : "This comparison uses forward flow only and excludes recycle. Assess blanket depth, solids loading and settleability separately."}
          </p>
        </div>
      </details>
    </section>
  );
}
