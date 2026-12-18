import { useState } from "react";
import {
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  Download,
  FileText,
  RotateCcw,
  Wrench,
} from "lucide-react";
import { useT } from "@/lib/siteLanguage";

export function Inspection() {
  const t = useT();
  const [issue, setIssue] = useState(true);
  const [sent, complete] = useState(false);
  return (
    <>
      <div className="ms-demo-head">
        <h3>{t("Pump station 02", "Station de pompage 02")}</h3>
        <small>{t("Morning rounds", "Tournée du matin")}</small>
      </div>
      {sent ? (
        <div className="ms-complete" role="status">
          <CheckCircle2 size={31} />
          <h4>
            {issue
              ? t("Follow-up assigned", "Suivi attribué")
              : t("Inspection recorded", "Inspection enregistrée")}
          </h4>
          <p>
            {issue
              ? t(
                  "Maintenance received a task to replace the faded sign. The supervisor can track it in the shift report.",
                  "L’équipe d’entretien doit remplacer le panneau décoloré. Le superviseur peut suivre la tâche dans le rapport de quart."
                )
              : t(
                  "All three items were marked clear. The shift report now includes this visit.",
                  "Les trois points sont conformes. La visite figure au rapport de quart."
                )}
          </p>
          <button type="button" className="ms-text-link" onClick={() => complete(false)}>
            <RotateCcw size={15} />
            {t("Try again", "Réessayer")}
          </button>
        </div>
      ) : (
        <>
          <p className="ms-instruction">
            {t(
              "Choose the sign’s condition, then run the inspection to see who gets a follow-up.",
              "Modifiez le dernier point pour voir comment le formulaire déclenche une réparation."
            )}
          </p>
          {[t("Access gate", "Portail d’accès"), t("Walkway", "Voie piétonne")].map(item => (
            <div className="ms-item" key={item}>
              <span>{item}</span>
              <span className="ms-ok">
                <Check size={15} />
                {t("Clear", "En ordre")}
              </span>
            </div>
          ))}
          <label className="ms-item">
            <span>{t("Station sign", "Panneau de la station")}</span>
            <select value={issue ? "faded" : "clear"} onChange={e => setIssue(e.target.value === "faded")}>
              <option value="faded">{t("Faded", "Décoloré")}</option>
              <option value="clear">{t("Clear", "Lisible")}</option>
            </select>
          </label>
          <div className="ms-outcome" aria-live="polite">
            {issue ? <Wrench size={17} /> : <FileText size={17} />}
            {issue
              ? t(
                  "Next step · Assign sign replacement to maintenance",
                  "Étape suivante · Confier le remplacement à l’entretien"
                )
              : t("Next step · Add to the shift report", "Étape suivante · Ajouter au rapport de quart")}
          </div>
          <button type="button" className="ms-demo-action" onClick={() => complete(true)}>
            {t("Run sample inspection", "Simuler l’inspection")}
            <ArrowRight size={16} />
          </button>
        </>
      )}
    </>
  );
}

export function Renewals() {
  const t = useT();
  const [days, filter] = useState(90);
  const rows = [
    ["A. Chen", t("Water treatment I", "Traitement de l’eau I"), 7],
    ["J. Martin", t("Water distribution II", "Distribution d’eau II"), 24],
    ["D. Roy", t("Wastewater treatment I", "Traitement des eaux usées I"), 58],
    ["S. Brown", t("Wastewater collection II", "Collecte des eaux usées II"), 83],
  ] as const;
  return (
    <>
      <div className="ms-demo-head">
        <h3>{t("Upcoming renewals", "Renouvellements à venir")}</h3>
        <select
          aria-label={t("Renewal window", "Période de renouvellement")}
          value={days}
          onChange={e => filter(Number(e.target.value))}
        >
          {[30, 60, 90].map(n => (
            <option value={n} key={n}>
              {n} {t("days", "jours")}
            </option>
          ))}
        </select>
      </div>
      <p className="ms-instruction">
        {t(
          "Filter a combined register from your HR and training records.",
          "Filtrez un registre qui réunit vos données de formation et de ressources humaines."
        )}
      </p>
      <div aria-live="polite">
        {rows
          .filter(([, , n]) => n <= days)
          .map(([name, course, n]) => (
            <div key={name} className="ms-item">
              <span>
                <strong>{name}</strong>
                <small>{course}</small>
              </span>
              <span className={n <= 30 ? "ms-soon" : "ms-date"}>
                <CalendarClock size={15} />
                {n} {t("days", "jours")}
              </span>
            </div>
          ))}
      </div>
    </>
  );
}

export function Reporting() {
  const t = useT();
  const [month, choose] = useState(1);
  const months = [t("April", "Avril"), t("May", "Mai"), t("June", "Juin")];
  const data = [
    { label: t("Lakeview", "Du Lac"), values: [46, 51, 54] },
    { label: t("North River", "Rivière Nord"), values: [30, 28, 34] },
    { label: t("West Hill", "Côte Ouest"), values: [22, 31, 29] },
  ];
  const total = data.reduce((sum, r) => sum + r.values[month], 0);
  const csv = [
    [t("Month", "Mois"), t("Facility", "Installation"), "Inspections"],
    ...data.map(r => [months[month], r.label, r.values[month]]),
  ]
    .map(row => row.join(","))
    .join("\r\n");
  return (
    <>
      <div className="ms-demo-head">
        <h3>{t("Monthly inspections", "Inspections mensuelles")}</h3>
        <select
          aria-label={t("Report month", "Mois du rapport")}
          value={month}
          onChange={e => choose(Number(e.target.value))}
        >
          {months.map((m, i) => (
            <option value={i} key={i}>
              {m}
            </option>
          ))}
        </select>
      </div>
      <p className="ms-instruction">
        {t(
          "Combine site logs, check the totals and export one report.",
          "Regroupez les registres des sites, vérifiez les totaux et exportez un seul rapport."
        )}
      </p>
      <div className="ms-chart" aria-live="polite">
        <div>
          <b>{total}</b> {t("inspections across 3 sites", "inspections sur 3 sites")}
        </div>
        {data.map(r => (
          <div key={r.label}>
            <span>{r.label}</span>
            <i>
              <span style={{ width: (r.values[month] / 60) * 100 + "%" }} />
            </i>
            <strong>{r.values[month]}</strong>
          </div>
        ))}
      </div>
      <a
        className="ms-demo-action"
        download={"inspections-" + months[month] + ".csv"}
        href={"data:text/csv;charset=utf-8," + encodeURIComponent("\uFEFF" + csv)}
      >
        <Download size={16} />
        {t("Download sample CSV", "Télécharger le fichier CSV")}
      </a>
    </>
  );
}

export function Training() {
  const t = useT();
  const [flow, set] = useState(300);
  const volume = 12000,
    elapsed = 15,
    filled = flow * elapsed,
    level = (100 * filled) / volume;
  return (
    <>
      <div className="ms-demo-head">
        <h3>{t("How fast will the tank fill?", "Quand le réservoir sera-t-il plein ?")}</h3>
      </div>
      <p className="ms-instruction">
        {t(
          "Start with an empty 12,000 L tank. Adjust the steady inflow to see the level after 15 minutes with no outflow.",
          "Le réservoir de 12 000 L est vide. Réglez le débit constant pour voir le niveau après 15 minutes, sans sortie d’eau."
        )}
      </p>
      <div className="ms-tank-demo">
        <div className="ms-tank" aria-hidden="true">
          <i style={{ height: level + "%" }} />
          <b>{Math.round(level)}%</b>
        </div>
        <div aria-live="polite">
          <small>{t("After 15 minutes", "Après 15 minutes")}</small>
          <strong>{filled.toLocaleString(t("en-CA", "fr-CA"))} L</strong>
          <small>{t("Total time to fill", "Durée de remplissage")}</small>
          <strong>
            {(volume / flow).toLocaleString(t("en-CA", "fr-CA"), { maximumFractionDigits: 1 })} min
          </strong>
        </div>
      </div>
      <label className="ms-flow">
        <span>
          {t("Inlet flow", "Débit d’entrée")} <strong>{flow} L/min</strong>
        </span>
        <input
          type="range"
          min={100}
          max={800}
          step={50}
          value={flow}
          aria-valuetext={flow + " L/min"}
          onChange={e => set(Number(e.target.value))}
        />
      </label>
    </>
  );
}
