import { useEffect, useRef, useState } from "react";
import { Link, useSearch } from "wouter";
import {
  ArrowRight, ArrowUpRight, BookOpen, BriefcaseBusiness, Building2,
  ChartNoAxesColumn, Check, ChevronDown, ChevronRight, Clock3,
  FlaskConical, GraduationCap, Info, Layers, Link2, ListChecks, MapPin, Milestone,
  Route, Waves,
} from "lucide-react";
import SiteNav from "@/components/SiteNav";
import { usePageMeta } from "@/hooks/usePageMeta";
import { PROVINCE_STORAGE_KEY } from "@/hooks/useProvince";
import { useT, tr, useSiteLanguage } from "@/lib/siteLanguage";
import { PROVINCES, type CertLevel, type ProvinceData } from "@/lib/careerDataProvinces";
import {
  careerParams, careerSelection, preparationOptions,
  type CareerSelection, type CareerView,
} from "@/lib/careerMap";
import { EmployerPay, LevelMetrics, provinceName, SalaryChart } from "@/components/CareerPay";
import { ontarioHolders, registrySource } from "@/lib/careerWages";
import "@/styles/CareerMap.css";

type MapProps = {
  map: CareerSelection;
  select: (level: CertLevel) => void;
};

function experience(level: CertLevel) {
  return tr(...level.experience);
}

function education(level: CertLevel) {
  if (/^(class|level)3$/.test(level.id)) return tr("2 years of study", "2 ans d’études");
  if (/^(class|level)4$/.test(level.id)) return tr("4 years of study", "4 ans d’études");
}

function CopyLink({ query }: { query: string }) {
  const t = useT();
  const [status, setStatus] = useState<"ready" | "copied" | "manual">("ready");
  const link = typeof window === "undefined" ? "" : `${window.location.origin}/career?${query}`;
  useEffect(() => {
    if (status !== "copied") return;
    const timer = setTimeout(() => setStatus("ready"), 2200);
    return () => clearTimeout(timer);
  }, [status]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setStatus("copied");
    } catch {
      setStatus("manual");
    }
  }

  return (
    <div className="cm-share">
      <button type="button" onClick={copy} aria-live="polite">
        {status === "copied" ? <Check /> : <Link2 />}
        {status === "copied" ? t("Copied", "Copié") : t("Copy link", "Copier")}
      </button>
      {status === "manual" && (
        <input readOnly autoFocus value={link} aria-label={t("Copy this map link", "Copier ce lien")}
          onFocus={event => event.target.select()} onBlur={() => setStatus("ready")} />
      )}
    </div>
  );
}

function Requirements({ storageKey, level }: { storageKey: string; level: CertLevel }) {
  const t = useT();
  const [saved, setSaved] = useState(true);
  const [reviewed, setReviewed] = useState(() => {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
      if (Array.isArray(stored)) return level.requirements.filter(item => stored.includes(item));
    } catch { /* Start with an empty checklist if storage is unavailable. */ }
    return [];
  });

  function toggle(item: string) {
    const next = reviewed.includes(item) ? reviewed.filter(r => r !== item) : [...reviewed, item];
    setReviewed(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }

  const count = reviewed.length;
  const total = level.requirements.length;
  return (
    <section className="cm-requirements">
      <div className="cm-row">
        <h3><ListChecks />{t("Requirements to review", "Exigences à vérifier")}</h3>
        <span className="cm-progress" role="status">
          <progress value={count} max={total} aria-label={t("Review progress", "Progression")} />
          {t(`${count} of ${total} reviewed`, `${count} sur ${total} vérifiées`)}
        </span>
      </div>
      <ul lang="en">
        {level.requirements.map(item => (
          <li key={item}>
            <label>
              <input type="checkbox" checked={reviewed.includes(item)} onChange={() => toggle(item)} />
              {item}
            </label>
          </li>
        ))}
      </ul>
      <p className="cm-note">
        {saved ? t("Checks are saved in this browser only.", "Vos coches sont enregistrées dans ce navigateur seulement.")
          : t("Storage unavailable. Checks will reset when you leave this level.", "Stockage indisponible. Vos coches seront effacées en quittant ce niveau.")}
      </p>
    </section>
  );
}

function Preparation({ map }: { map: CareerSelection }) {
  const t = useT();
  const { province, level, track } = map;
  const options = preparationOptions(province, level, track);
  return (
    <section className="cm-preparation">
      <h3><BookOpen />{t("Exam preparation", "Préparation à l’examen")}</h3>
      <div className="cm-courses">
        {options.map(option => (
          <Link key={option.href} href={option.href}>
            <span lang="en">{option.label}</span>
            <small>{option.price}</small>
            <ArrowUpRight />
          </Link>
        ))}
        {!options.length && (
          <Link href={`/wpi?province=${province.id}`}>
            {t("Browse Western Canada courses", "Cours de l’Ouest canadien")}<ArrowUpRight />
          </Link>
        )}
      </div>
      {options.length > 0 && <p className="cm-note">{t("Prices are for individual practice passes in Canadian dollars.", "Tarifs des accès individuels en dollars canadiens.")}</p>}
    </section>
  );
}

function focusLevel() {
  requestAnimationFrame(() => {
    const heading = document.getElementById("cm-level-name");
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: "start" });
  });
}

function DetailPanel({ map, select }: MapProps) {
  const t = useT();
  const { province, level, operators, track } = map;
  const index = operators.indexOf(level);
  const next = index >= 0 ? operators[index + 1] : undefined;
  const storageKey = `echelon_career_review:${province.id}:${track}:${level.id}`;

  return (
    <article className="cm-panel cm-detail" aria-labelledby="cm-level-name">
      <div aria-live="polite" aria-atomic="true">
        <p className="cm-kicker">
          {provinceName(province)} <span>/</span> {index < 0
            ? t("Specialist path", "Voie spécialisée")
            : t(`Step ${index + 1} of ${operators.length}`, `Étape ${index + 1} sur ${operators.length}`)}
        </p>
        <h2 tabIndex={-1} id="cm-level-name" lang="en">{level.label}</h2>
      </div>
      <p className="cm-scope" lang="en">{level.canOperate}</p>
      <LevelMetrics map={map} />
      <Requirements key={storageKey} storageKey={storageKey} level={level} />
      <a className="cm-guide" href={province.certificationUrl} target="_blank" rel="noopener noreferrer">
        {t("Check provincial requirements", "Consulter les exigences provinciales")} <ArrowUpRight />
      </a>
      <div className="cm-next">
        <div>
          <h3><Milestone />{t("Next step", "Prochaine étape")}</h3>
          <p lang="en">{level.nextStep}</p>
        </div>
        {next && <button type="button" className="cm-primary" onClick={() => { select(next); focusLevel(); }}>
          {t("View", "Voir")} {next.short} <ArrowRight />
        </button>}
      </div>
      <Preparation map={map} />
      <details className="cm-more" key={level.id}>
        <summary>{t("About the role and certification", "Rôle et certification")}<ChevronDown /></summary>
        <p lang="en">{level.insight}</p>
        <h3>{t("Certification body", "Organisme de certification")}</h3>
        <p lang="en">{level.certBody}</p>
        <h3>{t("Regulation", "Réglementation")}</h3>
        <p lang="en">{level.regulation}</p>
      </details>
    </article>
  );
}

function CareerLadder({ map, select }: MapProps) {
  const t = useT();
  const { operators, level, specialist } = map;
  function step(item: CertLevel, i: number) {
    const isSpecialist = item.id === "wqa";
    const study = education(item);
    return (
      <button type="button" className="cm-step" key={item.id}
        aria-pressed={level === item} aria-label={`${item.label}, ${experience(item)}`}
        onClick={() => select(item)}>
        <span className="cm-node" aria-hidden="true">
          {isSpecialist ? <FlaskConical /> : i === 0 ? <GraduationCap /> : i}
        </span>
        <span className="cm-step-text">
          <strong lang="en">{item.label}</strong>
          <span>
            {item.id === "oit" && map.province.id === "on" ? t("No experience required", "Aucune expérience requise") : experience(item)}
            {item.id === "ss" && t(" · Optional", " · Facultatif")}
            {study && ` · ${study}`}
          </span>
        </span>
        <span className="cm-short" lang="en">{item.short}</span>
        <ChevronRight />
      </button>
    );
  }

  return (
    <div className="cm-ladder">
      <section className="cm-panel cm-path" aria-labelledby="cm-path-heading">
        <h2 id="cm-path-heading"><Route />{t("Certification path", "Parcours de certification")}</h2>
        <div className="cm-steps">
          {operators.map(step)}
          {specialist && (
            <div className="cm-specialist">
              <p className="cm-kicker">{t("Specialist path", "Voie spécialisée")}</p>
              {step(specialist, 0)}
            </div>
          )}
        </div>
      </section>
      <DetailPanel map={map} select={select} />
    </div>
  );
}

function Timeline({ map, select }: MapProps) {
  const t = useT();
  const { province, operators, specialist, level } = map;
  return (
    <>
      {operators.length > 0 && (
        <section className="cm-panel cm-section">
          <h2>{t("Operating experience", "Expérience d’exploitation")} · {provinceName(province)}</h2>
          <p>{t("Each level shows its own experience requirement. Years can overlap. Select a level to check the facility class, duties, training and possible substitutions.", "Chaque niveau indique l’expérience requise. Les années peuvent se chevaucher. Vérifiez la classe d’installation, les tâches, la formation et les substitutions possibles.")}</p>
          {province.id === "ab" && <p className="cm-note">{t("Small Systems is optional. You can apply directly for Level I if you qualify.", "Le certificat des petits réseaux est facultatif. Vous pouvez demander le niveau I directement si vous êtes admissible.")}</p>}
          <div className="cm-timeline">
            {operators.map((item, i) => (
              <button type="button" key={item.id} aria-pressed={item === level} onClick={() => { select(item); focusLevel(); }}>
                <span className="cm-node" aria-hidden="true">{i === 0 ? <GraduationCap /> : i}</span>
                <strong>{item.short}</strong>
                <span>{experience(item)}</span>
                {education(item) && <small>{education(item)}</small>}
              </button>
            ))}
          </div>
        </section>
      )}
      {specialist && (
        <section className="cm-panel cm-section">
          <button type="button" className="cm-wqa" aria-pressed={level === specialist} onClick={() => { select(specialist); focusLevel(); }}>
            <FlaskConical />{t("Specialist path", "Voie spécialisée")} · Water Quality Analyst (WQA)<ChevronRight />
          </button>
          <p>{t("Ontario issues a single WQA certificate for specified drinking water tests. Confirm eligibility with OWWCO, pass the exam and apply for the certificate.", "L’Ontario délivre un seul certificat WQA pour certaines analyses de l’eau potable. Vérifiez votre admissibilité, réussissez l’examen et demandez votre certificat.")}</p>
        </section>
      )}
      <DetailPanel map={map} select={select} />
    </>
  );
}

function Employers({ province }: { province: ProvinceData }) {
  const t = useT();
  return (
    <>
      <section className="cm-panel cm-section">
        <div className="cm-row">
          <h2>{t("Employers", "Employeurs")} · {provinceName(province)}</h2>
          <Link href="/jobs" className="cm-primary">{t("Browse jobs", "Voir les offres")} <ArrowRight /></Link>
        </div>
        <p>{t("Examples across all tracks in the province. Check the job board for current openings.", "Exemples pour toutes les filières de la province. Consultez les offres pour voir les postes vacants.")}</p>
        <div className="cm-employers" lang="en">
          {province.employers.map(employer => (
            <article key={employer.name}>
              <span className="cm-kicker"><Building2 />{employer.type}</span>
              <h3>{employer.name}</h3>
              <p>{employer.note}</p>
            </article>
          ))}
        </div>
      </section>
      <EmployerPay province={province} />
      {province.id === "on" && (
        <section className="cm-panel cm-section">
          <h2>{t("Ontario credential holders", "Titulaires de certificats en Ontario")}</h2>
          <dl className="cm-stats">
            {[
              ["all", t("Operators", "Opérateurs")],
              ["water", t("Water", "Eau potable")],
              ["wastewater", t("Wastewater", "Eaux usées")],
              ["wqa", "WQA"],
            ].map(([track, label]) => (
              <div key={track}>
                <dt>{label}</dt>
                <dd>{ontarioHolders(track, track === "wqa" ? "wqa" : "total").toLocaleString(t("en-CA", "fr-CA"))}</dd>
              </div>
            ))}
          </dl>
          <p className="cm-note">
            <a href={registrySource} target="_blank" rel="noopener noreferrer">{t("OWWCO register, Dec 18, 2026", "Registre de l’OWWCO, 18 déc. 2026")}</a>
            {" · "}{t("Distinct IDs with unexpired credentials in each group. People can appear in multiple groups. Employment status is unknown.", "Identifiants distincts par groupe avec certificat valide. Les groupes peuvent se chevaucher. Le statut d’emploi est inconnu.")}
          </p>
        </section>
      )}
      <section className="cm-panel cm-section cm-row">
        <h2>{t("Hiring or training a team?", "Vous recrutez ou formez une équipe?")}</h2>
        <Link href="/teams" className="cm-primary">{t("Explore team training", "Formation en équipe")} <ArrowRight /></Link>
        <Link href="/partnerships">{t("Partnerships", "Partenariats")} <ArrowRight /></Link>
      </section>
    </>
  );
}

function storedProvince() {
  try {
    return localStorage.getItem(PROVINCE_STORAGE_KEY);
  } catch {
    return null;
  }
}

function replaceMapParams(query: URLSearchParams) {
  // Keep any campaign parameters and fragments in the address bar, but out of shared links.
  const url = new URL(window.location.href);
  for (const key of ["province", "track", "level", "view", "pay"]) {
    const value = query.get(key);
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  if (url.href !== window.location.href) window.history.replaceState(window.history.state, "", url);
}

export default function CareerMap() {
  const t = useT();
  usePageMeta({
    title: t("Canadian Operator Career Map — OIT to Class 4", "Parcours des opérateurs au Canada"),
    description: t("Explore water and wastewater certification, salaries, timelines and employers in Ontario, BC, Alberta, Saskatchewan and Manitoba.", "Explorez les certifications, les salaires et les employeurs du secteur de l’eau dans cinq provinces canadiennes."),
    path: "/career",
    noindex: true,
  });
  const search = useSearch();
  const [preference] = useState(storedProvince);
  const map = careerSelection(new URLSearchParams(search), preference);
  const { province, track, tracks, view } = map;
  const query = careerParams(map).toString();
  const { language } = useSiteLanguage();
  // Visiting the map without choosing a province must leave an unsupported
  // site-wide preference (e.g. Nova Scotia) intact.
  const keepPreference = useRef(
    !!preference && !PROVINCES.some(p => p.id === preference.toLowerCase())
      && !PROVINCES.some(p => p.id === new URLSearchParams(search).get("province")?.toLowerCase())
  );

  useEffect(() => {
    replaceMapParams(new URLSearchParams(query));
  }, [query]);

  useEffect(() => {
    try {
      if (keepPreference.current) return;
      localStorage.setItem(PROVINCE_STORAGE_KEY, province.id);
    } catch { /* The URL still works in browsers with storage disabled. */ }
  }, [province.id]);

  const views = [
    { id: "ladder", title: t("Career ladder", "Parcours"), short: t("Ladder", "Voie"), Icon: Route },
    { id: "chart", title: t("Salary chart", "Salaires"), short: t("Salaries", "Paie"), Icon: ChartNoAxesColumn },
    { id: "timeline", title: t("Timeline", "Échéancier"), short: t("Timeline", "Étapes"), Icon: Clock3 },
    { id: "employers", title: t("Employers", "Employeurs"), short: t("Employers", "Emplois"), Icon: BriefcaseBusiness },
  ] as const;

  function update(changes: { province?: string; track?: string; view?: CareerView; level?: string; pay?: "hourly" | "annual" }) {
    const params = careerParams(map);
    if (changes.province) {
      keepPreference.current = false;
      params.delete("track");
      params.delete("level");
    }
    for (const [key, value] of Object.entries(changes)) params.set(key, value);
    replaceMapParams(careerParams(careerSelection(params, null)));
  }

  function select(level: CertLevel) {
    update({ level: level.id });
  }

  const employerView = view === "employers";
  return (
    <>
      <SiteNav currentPath="/career" />
      <div className="cm-map">
        <header className="cm-hero">
          <div className="cm-wrap">
            <div className="cm-art" aria-hidden="true">
              <img src="/teams-plant.webp" alt="" />
            </div>
            <div className="cm-kicker"><Waves />{t("Water & wastewater", "Eau potable et eaux usées")}</div>
            <h1>{t("Operator career map", "Parcours des opérateurs")}</h1>
            <p>{t("Explore certification requirements, compare pay and plan your next step.", "Comparez les salaires et les exigences pour planifier votre prochaine étape.")}</p>
            <div className="cm-filters">
              <label>
                <MapPin />
                <select aria-label="Province" value={province.id} onChange={event => update({ province: event.target.value })}>
                  {PROVINCES.map(p => <option key={p.id} value={p.id}>{provinceName(p)}</option>)}
                </select>
                <ChevronDown />
              </label>
              {!employerView && <label>
                <Layers />
                <select aria-label={t("Track", "Filière")} value={track} onChange={event => update({ track: event.target.value })}>
                  <option value="all">{t("All tracks", "Toutes les filières")}</option>
                  {tracks.map(item => (
                    <option key={item.id} value={item.id}>
                      {item.id === "water" ? t("Water", "Eau potable") : item.id === "wastewater" ? t("Wastewater", "Eaux usées") : t("WQA · Water Quality Analyst", "WQA · Analyste de la qualité de l’eau")}
                    </option>
                  ))}
                </select>
                <ChevronDown />
              </label>}
            </div>
          </div>
        </header>
        <div className="cm-toolbar">
          <div className="cm-wrap">
            <div className="cm-views" role="group" aria-label={t("Map views", "Vues du parcours")}>
              {views.map(({ id, title, short, Icon }) => (
                <button key={id} type="button" aria-pressed={view === id} aria-label={title}
                  onClick={() => update({ view: id })}>
                  <Icon /><span>{title}</span><span>{short}</span>
                </button>
              ))}
            </div>
            <CopyLink key={query} query={query} />
          </div>
        </div>
        <div className="cm-wrap cm-content">
          {language === "fr" && <p lang="fr" className="cm-note">Les fiches provinciales et les cours sont en anglais.</p>}
          {view === "ladder" && <CareerLadder map={map} select={select} />}
          {view === "chart" && (
            <SalaryChart map={map}
              showOperators={() => update({ track: "all", level: "oit" })}
              setAnnual={annual => update({ pay: annual ? "annual" : "hourly" })} />
          )}
          {view === "timeline" && <Timeline map={map} select={select} />}
          {employerView && <Employers province={province} />}
          {!employerView && (
            <div className="cm-authority">
              <Info />
              <p>{t("Use this map for planning. Confirm current requirements before applying.", "Utilisez ce parcours pour planifier vos démarches. Vérifiez les exigences en vigueur avant de postuler.")}
                <strong lang="en">{province.certBody}</strong>
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
