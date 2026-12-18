import { ArrowUpRight, CalendarDays, ChevronDown, CircleDollarSign, Clock3, Users } from "lucide-react";
import { useT, tr } from "@/lib/siteLanguage";
import { PROVINCES, type ProvinceData } from "@/lib/careerDataProvinces";
import type { CareerSelection } from "@/lib/careerMap";
import {
  annualPay, ocwaRates, ocwaSource, ontarioHolders, postings, registrySource, wages, wageSource,
} from "@/lib/careerWages";

export function provinceName(province: ProvinceData) {
  return province.id === "bc" ? tr("British Columbia", "Colombie-Britannique") : province.name;
}

function count(value: number) {
  return value.toLocaleString(tr("en-CA", "fr-CA"));
}

function money(rate: number, annual = false) {
  const amount = annual ? count(annualPay(rate)) : tr(rate.toFixed(2), rate.toFixed(2).replace(".", ","));
  return tr(`$${amount}`, `${amount} $`);
}

function RegistryNote({ map }: { map: CareerSelection }) {
  const t = useT();
  const { track, level } = map;
  const n = count(ontarioHolders(track, level.id));
  const label = level.id === "wqa" ? "WQA" : level.short + (track === "water"
    ? t(" · water", " · eau potable") : track === "wastewater" ? t(" · wastewater", " · eaux usées") : "");
  return (
    <p className="cm-note cm-registry">
      <Users aria-hidden="true" />
      <span>
        <strong>{t(`${n} credential holders`, `${n} titulaires`)}</strong> ({label}) · {" "}
        <a href={registrySource} target="_blank" rel="noopener noreferrer">
          {t("OWWCO, Dec 18, 2026", "OWWCO, 18 déc. 2026")}
        </a>
      </span>
    </p>
  );
}

export function LevelMetrics({ map }: { map: CareerSelection }) {
  const t = useT();
  const { province, level } = map;
  const isOntario = province.id === "on";
  const isWqa = level.id === "wqa";
  const band = isOntario ? ocwaRates[level.id] : undefined;
  const pay = (annual: boolean) => band
    ? band.map(rate => money(rate, annual)).join("–")
    : money(wages[province.id].median, annual);
  return (
    <>
      <dl className="cm-metrics">
        <div>
          <dt><Clock3 />{t("Experience", "Expérience")}</dt>
          <dd>{t(...level.experience)}</dd>
        </div>
        {!isWqa && <>
          <div>
            <dt><CircleDollarSign />{band ? t("OCWA example / hr", "Exemple OCWA / h") : t("Provincial median / hr", "Médiane provinciale / h")}</dt>
            <dd>{pay(false)}</dd>
          </div>
          <div>
            <dt><CalendarDays />{t("Annual estimate", "Estimation annuelle")}</dt>
            <dd>{pay(true)}</dd>
          </div>
        </>}
      </dl>
      {!isWqa && <p className="cm-note">
        {band
          ? <a target="_blank" rel="noopener noreferrer" href={ocwaSource}>{t("OCWA · Petrolia Cluster, Dec 2026", "OCWA · Petrolia, déc. 2026")}</a>
          : <a target="_blank" rel="noopener noreferrer" href={wageSource}>{t("Job Bank · Treatment plant operators, all levels, 2024–25", "Guichet-Emplois · Traitement, tous niveaux, 2024–25")}</a>}
        {" · "}{t("CAD, 40 h/week × 52 weeks, before overtime.", "CAD, 40 h/sem. × 52 semaines, hors heures supplémentaires.")}
      </p>}
      {isOntario && <RegistryNote map={map} />}
    </>
  );
}

export function EmployerPay({ province }: { province: ProvinceData }) {
  const t = useT();
  return (
    <section className="cm-panel cm-section">
      <h2>{t("Posted hourly rates", "Taux horaires affichés")} · {provinceName(province)}</h2>
      <p>{t("Examples from individual job postings in CAD. Open a posting to check qualifications. Some postings may have closed.", "Exemples tirés d’offres d’emploi en dollars canadiens. Vérifiez les exigences dans chaque offre. Certaines offres peuvent être expirées.")}</p>
      <ul className="cm-postings" lang="en">
        {postings[province.id].map(job => (
          <li key={job.role}>
            <a href={job.url} target="_blank" rel="noopener noreferrer">
              <span>{job.employer}<small>{job.role}</small></span>
              <strong>{job.rates.map(rate => money(rate)).join("–")}/h</strong>
              <ArrowUpRight />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

function RegionalPay({ province, annual }: { province: ProvinceData; annual: boolean }) {
  const t = useT();
  const { regions, earlierMedian, median } = wages[province.id];
  return (
    <details className="cm-more cm-regions" key={province.id}>
      <summary>{t(`Regional wages in ${provinceName(province)}`, `Salaires par région · ${provinceName(province)}`)} ({regions.length})<ChevronDown /></summary>
      <table>
        <caption>{t("Regions with published figures only", "Régions dont les données sont publiées")}{annual ? t(" · Annual estimates", " · Estimations annuelles") : t(" · Hourly", " · Taux horaires")}</caption>
        <thead><tr>
          <th scope="col">{t("Region", "Région")}</th>
          <th scope="col">{t("Low", "Bas")}</th>
          <th scope="col">{t("Median", "Médiane")}</th>
          <th scope="col">{t("High", "Haut")}</th>
        </tr></thead>
        <tbody>
          {regions.map(row => (
            <tr key={row.name}>
              <th scope="row">{t(row.name, row.fr)}</th>
              <td>{money(row.low, annual)}</td>
              <td>{money(row.median, annual)}</td>
              <td>{money(row.high, annual)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        <strong>{t("Provincial hourly median", "Taux horaire médian provincial")}</strong>
        {" · 2019–20 "}{money(earlierMedian)}{" · 2024–25 "}{money(median)}
      </p>
      <p className="cm-note">{t("Job Bank changed occupation codes from 9243 to 92101. Values are in current dollars for each period.", "Le code de profession est passé de 9243 à 92101. Montants en dollars courants de chaque période.")}
        {["sk", "mb"].includes(province.id) && t(" The later estimate also uses a different statistical method.", " La méthode statistique a aussi changé.")}
      </p>
    </details>
  );
}

type SalaryChartProps = {
  map: CareerSelection;
  showOperators: () => void;
  setAnnual: (annual: boolean) => void;
};

export function SalaryChart({ map, showOperators, setAnnual }: SalaryChartProps) {
  const t = useT();
  const { annual } = map;
  if (map.track === "wqa" || map.level.id === "wqa") {
    return (
      <section className="cm-panel cm-section">
        <h2>Water Quality Analyst (WQA)</h2>
        <p>{t("Job Bank groups treatment plant operators separately. We could not verify a pay range specific to Ontario’s WQA certificate.", "Le Guichet-Emplois distingue les opérateurs d’installations de traitement. Nous n’avons pas pu vérifier de salaire propre au certificat WQA de l’Ontario.")}</p>
        <RegistryNote map={map} />
        <button className="cm-primary" type="button" onClick={showOperators}>{t("Compare operator wages", "Comparer les salaires des opérateurs")}</button>
      </section>
    );
  }
  const rows = [...PROVINCES.map(p => ({ id: p.id, title: provinceName(p) })), { id: "nat", title: "Canada" }];
  // Use a common axis with round dollar ticks. Bar endpoints are reported
  // low/high wages, and the dot is the actual median, not the midpoint.
  const max = Math.ceil(Math.max(...rows.map(row => wages[row.id].high)) / 20) * 20;
  return (
    <>
      <section className="cm-panel cm-section">
        <div className="cm-row">
          <h2>{t("Treatment plant operator pay", "Salaires des opérateurs d’installations de traitement")}</h2>
          <div role="group" className="cm-units" aria-label={t("Pay period", "Période de paie")}>
            <button type="button" aria-pressed={!annual} onClick={() => setAnnual(false)}>{t("Hourly", "Horaire")}</button>
            <button type="button" aria-pressed={annual} onClick={() => setAnnual(true)}>{t("Annual", "Annuel")}</button>
          </div>
        </div>
        <p>{t("Water and waste treatment plant operators across all certification levels. The bars show low and high wages. The dots mark the medians.", "Tous les niveaux de certification en traitement de l’eau et des déchets. Les bandes indiquent les salaires bas et hauts, les points les médianes.")}</p>
        <p className="cm-note">
          <a href={wageSource} target="_blank" rel="noopener noreferrer">{t("Job Bank · NOC 92101", "Guichet-Emplois · CNP 92101")}</a>
          {" · "}{t("2024–25 data, revised Nov 18, 2026", "Données de 2024–25, révisées le 18 nov. 2026")}
          {" · "}{annual ? t("CAD at 40 h/week × 52 weeks, before overtime.", "CAD, 40 h/sem. × 52 semaines, hors heures supplémentaires.") : t("CAD per hour", "CAD par heure")}
        </p>
        <ul className="cm-chart">
          {rows.map(({ id, title }) => {
            const { low, median, high } = wages[id];
            return (
              <li key={id} className={id === map.province.id ? "cm-selected" : undefined}>
                <strong>{title}</strong>
                <span className="cm-plot" aria-hidden="true">
                  <span style={{ left: `${low / max * 100}%`, width: `${(high - low) / max * 100}%` }} />
                  <i style={{ left: `${median / max * 100}%` }} />
                </span>
                <span className="cm-pay">
                  {t("Median", "Médiane")} {money(median, annual)}
                  <small>{money(low, annual)}–{money(high, annual)}</small>
                </span>
              </li>
            );
          })}
          <li className="cm-scale" aria-hidden="true">
            <div>{[0, 1, 2, 3, 4].map(i => (
              <span key={i} style={{ left: `${i * 25}%` }}>
                {annual ? money(max * i / 4, true) : `$${max * i / 4}`}
              </span>
            ))}</div>
          </li>
        </ul>
        <RegionalPay province={map.province} annual={annual} />
      </section>
      <EmployerPay province={map.province} />
    </>
  );
}
