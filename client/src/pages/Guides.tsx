import { ArrowRight, Bookmark, Box, Beaker, Waves, FlaskConical, TestTubes, Activity, Gauge, Building2, CheckCircle2, ChevronDown, Clock3, Search } from "lucide-react";
import { useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { useGuideReturn, type GuideReturn } from "@/lib/guideReturn";
import { Link, useLocation, useSearch } from "wouter";
import SiteFooter from "@/components/SiteFooter";
import GuideIcon from "@/components/GuideIcon";
import LandingNav from "@/components/LandingNav";
import TeamsWaterworks from "@/components/TeamsWaterworks";
import USPageLayout from "@/components/USPageLayout";
import { useGuideOverview } from "@/hooks/useGuideProgress";
import { GUIDE_BY_ID, GUIDE_REGISTRY, GUIDE_STEPS } from "@/lib/guideRegistry";
import { guideUnit, labLink } from "@/lib/processLabLinks";
import { guideNavigation } from "@/lib/guideNavigation";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useT } from "@/lib/siteLanguage";
import "./Guides.css";

export default function Guides() {
  const t = useT();
  usePageMeta({
    title: t("Interactive Process Guides for Water Operators", "Guides interactifs des procédés pour opérateurs"),
    description: t("Explore water and wastewater processes. Save your place, check your understanding and find related exam practice.", "Explorez les procédés de traitement de l’eau, enregistrez votre progression et exercez-vous. Les guides sont en anglais."),
  });
  const context = useSearch();
  const [, navigate] = useLocation();
  const { link, lab, settlingLab, turbidityLab, isUS, originCourse } = guideNavigation(context, typeof window === "undefined" ? undefined : window.location.hostname);
  const { guides, sessionOnly } = useGuideOverview();
  const prior = useGuideReturn();
  const [search, setSearch] = useState(prior?.search ?? "");
  const [saved, setSaved] = useState(prior?.saved ?? false);
  const library = useRef<HTMLElement>(null);
  const [arrival] = useState(prior);

  // Replacing the current entry keeps Back useful without adding a stop per keystroke.
  function remember(guideList: GuideReturn) {
    window.history.replaceState({ ...window.history.state, guideList }, "");
  }
  function filter(text: string, savedOnly: boolean) {
    setSearch(text);
    setSaved(savedOnly);
    remember({ search: text, saved: savedOnly });
  }
  function resultLink(target: string) {
    return {
      "data-guide-return": target,
      onClick: (event: MouseEvent<HTMLAnchorElement>) => {
        // Wouter passes only ordinary clicks here. Modified clicks still open
        // the guide independently. Bind both entries to the same position.
        const anchor = event.currentTarget;
        if (event.defaultPrevented || anchor.origin !== window.location.origin) return;
        event.preventDefault();
        const guideList = { search, saved, target, offset: anchor.getBoundingClientRect().top };
        remember(guideList);
        navigate(anchor.pathname + anchor.search + anchor.hash, { state: { guideList } });
      },
    };
  }
  useLayoutEffect(() => {
    if (!arrival?.target) return;
    const frame = requestAnimationFrame(() => {
      const item = Array.from(library.current?.querySelectorAll<HTMLElement>("[data-guide-return]") ?? [])
        .find(el => el.dataset.guideReturn === arrival.target);
      const control = item ?? library.current?.querySelector<HTMLInputElement>('input[type="search"]');
      if (!control) return;
      const group = control.closest("details");
      if (group) group.open = true;
      control.focus({ preventScroll: true });
      const y = Math.max(100, Math.min(arrival.offset ?? innerHeight / 3, innerHeight - 100));
      window.scrollBy({ top: control.getBoundingClientRect().top - y, behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [arrival]);
  const query = search.trim().toLowerCase();
  const filtered = saved || !!query;
  const activities = [
    {
      label: t("Run a jar test", "Lancer un essai en bécher"),
      href: link("/lab"), icon: FlaskConical,
      description: t("Compare alum doses in six jars.", "Comparez les doses d’alun dans six béchers."),
      topics: "water coagulation flocculation six-jar test alum dose turbidity alun turbidité béchers",
    },
    {
      label: t("Test sludge settling", "Observer la décantation des boues"),
      href: settlingLab, icon: Beaker,
      description: t("Watch activated sludge settle and calculate the sludge volume index (SVI).", "Observez la décantation des boues activées et calculez l’indice de boues."),
      topics: "wastewater activated sludge settling test settleability secondary clarifier sludge volume index svi sv30 mlss eaux usées boues activées indice de boues ivb",
    },
    {
      label: t("Check turbidity", "Vérifier la turbidité"),
      href: turbidityLab, icon: Waves,
      description: t("Check a meter, compare two vials and interpret filter trends.", "Vérifiez le turbidimètre et comparez les échantillons de filtration."),
      topics: "nephelometer néphélomètre turbidity filter duplicate rpd ntu quality control turbidité turbidimètre",
    },
    {
      label: t("Check chlorine residual", "Mesurer le chlore résiduel"),
      href: lab("residual"), icon: TestTubes,
      description: t("Measure free and total chlorine, then investigate a mismatch with SCADA.", "Comparez le chlore libre et total aux valeurs du système SCADA."),
      topics: "DPD colorimeter colour free combined total chlorine residual demand chloramine chlore combiné colorimètre",
    },
    {
      label: t("Review DO and BOD₅", "Examiner l’OD et la DBO₅"),
      href: lab("oxygen"), icon: Activity,
      description: t("Compare oxygen readings and decide whether a BOD₅ result can be reported.", "Comparez les mesures d’oxygène et évaluez la validité du résultat de DBO₅."),
      topics: "dissolved oxygen biochemical oxygen demand BOD5 BOD 5 dilution DO wastewater aeration oxygène dissous demande biochimique DBO5",
    },
    {
      label: t("Check pH and conductivity", "Mesurer le pH et la conductivité"),
      href: lab("probes"), icon: Gauge,
      description: t("Calibrate a meter, check its response and compare readings at the same temperature.", "Étalonnez un appareil, vérifiez sa réponse et comparez les mesures à la même température."),
      topics: "electrode buffer pH calibration specific conductance EC µS/cm probe cell sonde conductimètre conductivité étalonnage tampon électrode",
    },
  ].filter(({ label, description, topics }) => !saved &&
    `lab sampling laboratoire échantillonnage ${label} ${description} ${topics}`.toLowerCase().includes(query));
  const total = GUIDE_REGISTRY.reduce((sum, g) => sum + g.stepCount, 0);
  const complete = GUIDE_REGISTRY.reduce((sum, g) => sum + (guides[g.id]?.completedStepIds.length ?? 0), 0);
  const bookmarks = GUIDE_REGISTRY.reduce((sum, g) => sum + (guides[g.id]?.bookmarkedStepIds.length ?? 0), 0);
  const recent = GUIDE_REGISTRY.filter(g => guides[g.id]?.lastStepId)
    .sort((a, b) => (guides[b.id]?.lastVisitedAt ?? "").localeCompare(guides[a.id]?.lastVisitedAt ?? ""))[0];
  const last = recent && guides[recent.id]?.lastStepId;
  function destinationFor(guide: typeof GUIDE_REGISTRY[number], step?:string){
    if(guide.id!=="water-distribution" && guide.id!=="wastewater-collection")return link(guide.route,!!step,step);
    return labLink(context,{us:isUS,course:originCourse?.courseKey,plant:guide.id==="water-distribution"?"supply":"sewer",unit:step?guideUnit(guide.id,step):undefined});
  }
  const results = GUIDE_REGISTRY.flatMap(guide => {
    const record = guides[guide.id];
    const available = Object.entries(GUIDE_STEPS[guide.id]).filter(([id]) => !saved || record?.bookmarkedStepIds.includes(id));
    const matches = available.filter(([, { label }]) => label.toLowerCase().includes(query));
    const guideMatches = [guide.title, guide.metric, guide.description, ...guide.topics].join(" ").toLowerCase().includes(query);
    const steps = matches.length || !guideMatches ? matches : available;
    return steps.length ? [{ guide, record, steps }] : [];
  });
  const body = <main ref={library} className="guide-library">
    <header className="guide-library-hero"><div className="guide-library-shell">
      <div>
        <div className="guide-library-kicker">{t("Operator study guides", "Guides d’étude pour opérateurs")}</div>
        <h1>{t("Follow the flow.", "Suivez le parcours de l’eau.")} <span>{t("Learn the process.", "Comprenez le procédé.")}</span></h1>
        <p>{t("Trace water through the plant, inspect the equipment and test your understanding one step at a time.", "Explorez l’usine et son équipement, puis vérifiez vos connaissances à chaque étape. Les guides sont en anglais.")}</p>
        {recent && last ? <div className="guide-library-resume">
          <Link {...resultLink("recent")} href={recent.id==="water-distribution"||recent.id==="wastewater-collection"?destinationFor(recent,last):link(recent.route,true)} className="guide-library-cta">{t("Continue learning", "Reprendre l’étude")} <ArrowRight size={17} aria-hidden /></Link>
          <div lang="en"><strong>{recent.title}</strong><span>{GUIDE_STEPS[recent.id][last].label}</span></div>
        </div> : <a className="guide-library-cta" href="#guide-catalogue">{t("Explore all guides", "Explorer les guides")} <ArrowRight size={17} aria-hidden /></a>}
        <div className="guide-library-progress">
          <progress value={complete} max={total} aria-label={t("Completed topics", "Sujets terminés")} />
          <span>{t(`${complete} of ${total} topics complete`, complete === 1 ? `1 sujet terminé sur ${total}` : `${complete} sujets terminés sur ${total}`)} · {sessionOnly ? t("Until this page reloads", "Jusqu’au rechargement") : t("Saved on this device", "Enregistrés sur cet appareil")}</span>
        </div>
      </div>
      <div className="guide-library-model">
        <TeamsWaterworks />
        <div>
          <Link {...resultLink("lab")} href={labLink(context, { us: isUS, course: originCourse?.courseKey })}>
            <Box size={18} aria-hidden />{t("Explore the 3D process lab", "Explorer le laboratoire 3D (en anglais)")}
          </Link>
        </div>
        <Link {...resultLink("clarifier")} href={link(GUIDE_BY_ID["wastewater-treatment"].route, true, "secondary")}>
          {t("How does a clarifier separate solids?", "Comment un clarificateur sépare-t-il les solides ?")} <ArrowRight size={16} aria-hidden />
        </Link>
      </div>
    </div></header>
    <section id="guide-catalogue" aria-labelledby="guide-heading" className="guide-library-shell">
      <div className="guide-library-controls">
        <h2 id="guide-heading">{t("Process guides", "Guides des procédés")}</h2>
        <label><Search aria-hidden size={18} />
          <input type="search" value={search} maxLength={150} onChange={e => filter(e.target.value, saved)}
            aria-label={t("Search guides and topics", "Rechercher des guides et des sujets")}
            placeholder={t("Find a topic or guide", "Chercher un sujet en anglais")} />
        </label>
        <button type="button" aria-pressed={saved} onClick={() => filter(search, !saved)}>
          <Bookmark size={16} aria-hidden fill={saved ? "currentColor" : "none"} />{t("Saved", "Enregistrés")} ({bookmarks})
        </button>
      </div>
      <div role="status" className="guide-library-status">
        {filtered && t(`Showing ${results.length} of ${GUIDE_REGISTRY.length} guides`, `${results.length} guides sur ${GUIDE_REGISTRY.length}`)}
        {filtered && activities.length > 0 && (activities.length === 1
          ? t(" · 1 lab activity", " · 1 activité de laboratoire")
          : t(` · ${activities.length} lab activities`, ` · ${activities.length} activités de laboratoire`))}
        {filtered && <button type="button" onClick={() => filter("", false)}>{t("Show all", "Tout afficher")}</button>}
        {!results.length && !activities.length && <p>{saved && !bookmarks
          ? t("Use the bookmark button in a guide to save a topic here.", "Utilisez le signet dans un guide pour enregistrer un sujet ici.")
          : t("Try another topic, such as filtration or SCADA.", "Essayez un autre sujet, comme filtration ou SCADA.")}</p>}
      </div>
      <div className="guide-library-grid">
        {results.map(({ guide, record, steps }) => {
          const count = record?.completedStepIds.length ?? 0;
          const municipal=guide.id==="water-distribution"||guide.id==="wastewater-collection";
          const destination = municipal?destinationFor(guide,record?.lastStepId??undefined):link(guide.route, !!record?.lastStepId);
          return <article key={guide.id} className="guide-library-card">
            <div className="guide-library-meta">
              <span style={{ background: guide.softAccent, color: guide.accent }}><GuideIcon guideId={guide.id} size={23} /></span>
              {count > 0 && <span><CheckCircle2 size={15} aria-hidden /> {count}/{guide.stepCount}</span>}
              {municipal&&<span><Box size={15} aria-hidden/>3D</span>}
              <span><Clock3 size={15} aria-hidden /> {guide.estimatedMinutes} min</span>
            </div>
            <h3 lang="en"><Link {...resultLink(guide.id)} href={destination}>{guide.title}</Link></h3>
            <p lang="en">{guide.description}</p>
            <details key={query + saved} open={filtered || undefined}>
              <summary>{t(`Topics (${steps.length})`, `Sujets (${steps.length})`)} <ChevronDown size={16} aria-hidden /></summary>
              {steps.map(([id, step]) => <Link {...resultLink(guide.id + ":" + id)} href={destinationFor(guide,id)} key={id}>
                <span lang="en">{step.label}</span>
                {record?.completedStepIds.includes(id) && <CheckCircle2 size={16} aria-label={t("Completed", "Terminé")} />}
                {record?.bookmarkedStepIds.includes(id) && <Bookmark size={15} fill="currentColor" aria-label={t("Saved", "Enregistré")} />}
              </Link>)}
            </details>
            <Link {...resultLink(guide.id + ":open")} className="guide-library-open" href={destination}>
              {count === guide.stepCount ? t("Review guide", "Réviser le guide") : record?.lastStepId ? t("Continue guide", "Continuer le guide") : t("Start guide", "Commencer le guide")}
              <span className="sr-only"> {guide.title}</span> <ArrowRight size={16} aria-hidden />
            </Link>
          </article>;
        })}
      </div>
      {activities.length > 0 && <section className="guide-labs" aria-labelledby="guide-lab-heading">
        <h2 id="guide-lab-heading">{t("Lab & sampling", "Laboratoire et échantillonnage")}</h2>
        <p>{t("Choose a bench to practise a measurement, interpret the results and take the quiz.", "Choisissez un poste pour mesurer, interpréter les résultats et répondre au quiz. Exercices en anglais.")}</p>
        <div className="guide-labs-grid">
          {activities.map(({href, label, icon: Icon, description}) => (
            <article key={href}>
              <span><Icon size={21} aria-hidden /></span>
              <h3><Link {...resultLink(href)} href={href}>{label} <ArrowRight size={16} aria-hidden /></Link></h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>}
      <aside className="guide-library-team">
        <Building2 size={28} aria-hidden />
        <div><h2>{t("Training your crew?", "Vous formez votre équipe ?")}</h2>
          <p>{t("Use a guide for a shift discussion, then check course practice results to see where operators need support.", "Discutez d’un guide en équipe et consultez les résultats des exercices pour cibler les besoins de formation.")}</p></div>
        <Link href={isUS ? "/us/teams" : "/teams"}>{t("Explore Teams", "Découvrir Équipes")} <ArrowRight size={16} aria-hidden /></Link>
      </aside>
    </section>
  </main>;
  return isUS ? <USPageLayout>{body}</USPageLayout>
    : <><LandingNav currentPath="/guides" />{body}<SiteFooter /></>;
}
