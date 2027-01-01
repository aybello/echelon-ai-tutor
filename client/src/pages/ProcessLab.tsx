import { useGuideReturn } from "@/lib/guideReturn";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link, useSearch } from "wouter";
import {
  ArrowRight,
  ArrowLeft,
  Bookmark,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  ClipboardCheck,
  Droplets,
  FlaskConical,
  Gauge,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Waves,
  Wrench,
  X,
} from "lucide-react";
import QuizWorkspacePage from "@/components/QuizWorkspacePage";
import GuideStudyRecording from "@/components/GuideStudyRecording";
import { LabIdentityBoundary } from "@/components/processLab/LabIdentityBoundary";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useGuideProgress, useGuideOverview } from "@/hooks/useGuideProgress";
import { useT } from "@/lib/siteLanguage";
import { guideNavigation } from "@/lib/guideNavigation";
import { GUIDE_BY_ID } from "@/lib/guideRegistry";
import { guideSteps, labLink } from "@/lib/processLabLinks";
import { resolveCourseKey } from "@shared/courseRegistry";
import { isWaterCourse } from "@shared/trades";
import {
  incidents,
  lessonFor,
  paths,
  unitIds,
  plantFor,
  type PathKey,
  type UnitId,
  type Fault,
} from "@shared/processLab";
import { parts } from "@shared/processParts";
import {
  incidentMode,
  isNetwork,
  validMode,
  type Network,
  type Mode,
  type WaterMode,
  type SewerMode,
} from "@shared/municipality";
import NetworkExperiment from "@/components/municipality/NetworkExperiment";
import Scene from "@/components/processLab/Scene";
import Experiment from "@/components/processLab/Experiment";
import { Incident, Scenarios } from "@/components/processLab/Incident";
import "@/components/processLab/ProcessLab.css";

const Quiz = lazy(() => import("@/components/processLab/LabQuiz"));
const Tutor = lazy(() => import("@/components/AITutor"));
const localKey = "echelon_process_lab_v1";
function readLocal() {
  try {
    const stored = JSON.parse(localStorage.getItem(localKey) ?? "[]");
    if (Array.isArray(stored))
      return ["outfall", "saved-outfall", ...incidents.map(i => i.id)].filter(
        key => stored.includes(key)
      );
  } catch {}
  return [];
}
const numberFor = (key: UnitId, i: number) =>
  key === "digester" ? "S" : i + 1;
function lessonCourse(
  key: PathKey,
  unit: UnitId | undefined,
  us: boolean,
  entry?: string | null
) {
  const active = resolveCourseKey(entry ?? "");
  const track =
    key === "supply"
      ? "water-distribution"
      : key === "sewer"
        ? "wastewater-collection"
        : key === "water"
          ? "water-treatment"
          : key === "wastewater"
            ? "wastewater-treatment"
            : unit === "distribution"
              ? "water-distribution"
              : unit === "laboratory"
                ? "water-quality"
                : "wastewater-collection";
  // A related unit (e.g. tower storage) still belongs to the learner’s starting pass.
  if (
    active?.isActive &&
    isWaterCourse(active) &&
    ((active.provinceOrRegion === "united-states") === us ||
      active.examFamily === "western")
  )
    return active.courseKey;
  switch (track) {
    case "wastewater-collection":
      return us ? "us-ww-collection" : "class1-wastewater-coll";
    case "water-distribution":
      return us ? "us-class1-water-dist" : "class1-water-dist";
    case "wastewater-treatment":
      return us ? "us-ww-treatment" : "class1-ww";
    default:
      return us ? "us-class1-water" : "class1-water";
  }
}

export default function ProcessLab() {
  return <OperatorLab />;
}

export function OperatorLab({ initialNetwork }: { initialNetwork?: Network }) {
  const locationSearch = useSearch();
  // Wouter observes replaceState too. Keep the live simulation mounted for
  // our own position updates. External links and quiz history start a visit.
  const visit = useRef({ latest: locationSearch, initial: locationSearch, revision: 0 });
  if (visit.current.latest !== locationSearch) {
    visit.current = { latest: locationSearch, initial: locationSearch, revision: visit.current.revision + 1 };
  }
  const search = visit.current.initial;
  const params = new URLSearchParams(search);
  const raw = params.get("plant") ?? "";
  const start = unitIds.find(id => id === params.get("unit"));
  const first =
    initialNetwork ??
    (start
      ? plantFor(start)
      : isNetwork(raw) || raw === "field" || raw === "water"
        ? raw
        : "wastewater");
  const city = isNetwork(first);
  usePageMeta({
    title: initialNetwork === "supply"
      ? "Water Distribution | Operator lab | Echelon Institute"
      : initialNetwork === "sewer"
      ? "Wastewater Collection | Operator lab | Echelon Institute"
      : city
      ? "Municipal networks | Operator lab | Echelon Institute"
      : "Treatment processes | Operator lab | Echelon Institute",
    description: city
      ? "Explore water distribution and wastewater collection in one interactive 3D town. Inspect pipes, follow flow and investigate five simulated incidents."
      : "Explore water and wastewater treatment in 3D. Follow the flow, inspect equipment and investigate five simulated plant faults.",
    noindex: params.get("quiz") === "1" || (!!initialNetwork && !!search),
  });
  return (
    <Lab
      key={first + visit.current.revision}
      replacePosition={href => {
        const next = new URL(href, window.location.href);
        visit.current.latest = next.search.slice(1);
        window.history.replaceState(window.history.state, "", window.location.pathname + next.search + window.location.hash);
      }}
      search={search}
      first={first}
      start={start && first === plantFor(start) ? start : undefined}
    />
  );
}
function Lab({
  replacePosition,
  search,
  first,
  start,
}: {
  replacePosition: (href: string) => void;
  search: string;
  first: PathKey;
  start?: UnitId;
}) {
  const guideList = useGuideReturn();
  const t = useT(),
    params = new URLSearchParams(search);
  // A valid originating pass takes priority over the host and regional hints.
  const {
    isUS: us,
    link: originalLink,
    lab,
    settlingLab,
    turbidityLab,
    originCourse,
  } = guideNavigation(
    search,
    typeof window === "undefined" ? undefined : window.location.hostname
  );
  const [plant, setPlant] = useState<PathKey>(first);
  const city = isNetwork(plant);
  const context = new URLSearchParams(search);
  if (city && us)
    context.set(
      "stream",
      plant === "supply" ? "water-distribution" : "wastewater-collection"
    );
  const link =
    city && us
      ? guideNavigation(
          context.toString(),
          typeof window === "undefined" ? undefined : window.location.hostname
        ).link
      : originalLink;
  const savedMode =
    params.getAll("mode").length === 1 ? params.get("mode")! : "";
  const [supply, setSupply] = useState<WaterMode>(
    first === "supply" && validMode("supply", savedMode) ? savedMode : "normal"
  );
  const [sewer, setSewer] = useState<SewerMode>(
    first === "sewer" && validMode("sewer", savedMode) ? savedMode : "dry"
  );
  const mode: Mode = plant === "supply" ? supply : sewer;
  function changeMode(m: Mode) {
    if (validMode("supply", m)) setSupply(m);
    else setSewer(m);
  }
  const camera = useRef<{ az: number; el: number; zoom: number } | null>(null);
  const [unit, setUnit] = useState<UnitId | undefined>(start);
  const [selected, pick] = useState<number | null>(
    start && /^[0-3]$/.test(params.get("part") ?? "")
      ? Number(params.get("part"))
      : null
  );
  const [cut, setCut] = useState(true),
    [paused, pause] = useState(
      () =>
        typeof matchMedia !== "undefined" &&
        matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  const [highlight, highlightPin] = useState<number | null>(null);
  const [layer, setLayer] = useState(0),
    [flow, setFlow] = useState(6000);
  const [drop, trace] = useState(-1),
    [markers, mark] = useState<number[]>([]);
  const [fault, setFault] = useState<Fault>();
  const [phase, advance] = useState<0 | 1 | 2>(0);
  const [tutor, ask] = useState(false);
  const [local, setLocal] = useState(readLocal),
    [temporary, temp] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const active = incidents.find(i => i.id === fault);
  const simulation = city
    ? drop >= 0
      ? plant === "supply"
        ? "normal"
        : "dry"
      : active && validMode(plant, active.id)
        ? incidentMode(active.id, phase)
        : mode
    : undefined;
  const units: readonly UnitId[] = paths[plant];
  const steps = units.filter(id => id !== "digester");
  const tracing = drop >= 0;
  const route =
    markers.length === steps.length
      ? markers
      : steps.map((_, i) => (i + 0.5) / steps.length);
  const at = route.reduce(
    (best, x, i) =>
      Math.abs(x - drop) < Math.abs(route[best] - drop) ? i : best,
    0
  );
  const touring = tracing && drop < 1 && !paused;
  useEffect(() => {
    if (!touring) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) trace(d => Math.min(1, d + flow / 6000 / 700));
    }, 60);
    return () => clearInterval(timer);
  }, [touring, flow]);
  useEffect(() => {
    if (temporary) return;
    function refresh(e: StorageEvent) {
      if (e.key === localKey || e.key === null) setLocal(readLocal());
    }
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [temporary]);
  function remember(key: string, add: boolean) {
    const updated = (temporary ? local : readLocal()).filter(
      item => item !== key
    );
    if (add) updated.push(key);
    setLocal(updated);
    try {
      localStorage.setItem(localKey, JSON.stringify(updated));
    } catch {
      temp(true);
    }
  }
  const mapped = unit && guideSteps[unit];
  const guide = mapped?.[0] ?? "wastewater-treatment";
  const progress = useGuideProgress(
    guide,
    GUIDE_BY_ID[guide].stepCount,
    mapped?.[1]
  );
  const { guides, sessionOnly } = useGuideOverview();
  function done(id: UnitId) {
    const pair = guideSteps[id];
    return pair
      ? guides[pair[0]]?.completedStepIds.includes(pair[1])
      : local.includes(id);
  }
  const saved = mapped
    ? progress.isCurrentBookmarked
    : local.includes("saved-outfall");
  const completed = units.filter(done).length;
  const entry = originCourse?.courseKey;
  const course = lessonCourse(plant, unit, us, entry);
  const command = link("/command");
  const fromCommand = params.get("fromCommand") === "1";
  function url(id?: UnitId, index?: number) {
    const key = id ? plantFor(id) : plant;
    return (
      labLink(search, {
        unit: id,
        plant: key,
        us,
        course: entry ? lessonCourse(key, id, us, entry) : undefined,
        fromCommand,
      }) +
      (index == null ? "" : "&part=" + index) +
      (isNetwork(key) && validMode(key, mode) ? "&mode=" + mode : "")
    );
  }
  const back = url(unit, selected ?? undefined);
  const quiz = back + "&quiz=1";
  const lastPosition = useRef(back);
  useEffect(() => {
    if (lastPosition.current === back) return;
    lastPosition.current = back;
    replacePosition(back);
  }, [back, replacePosition]);
  function show(key: PathKey, id?: UnitId, event?: Fault) {
    setPlant(key);
    setUnit(id);
    setFault(event);
    advance(0);
    pick(null);
    highlightPin(null);
    if (!city || !isNetwork(key) || tracing) setLayer(0);
    setCut(true);
    trace(-1);
    ask(false);
    if (key !== plant) {
      mark([]);
      setFlow(6000);
    }
    top.current?.focus({ preventScroll: true });
    if (top.current && top.current.getBoundingClientRect().top < 0)
      top.current.scrollIntoView({ block: "start" });
  }
  function open(id: UnitId) {
    show(plantFor(id), id);
  }
  function investigate(id: Fault) {
    const incident = incidents.find(i => i.id === id)!;
    show(plantFor(incident.unit), incident.unit, id);
  }
  const rate = active ? (fault === "rain" ? 12000 : 6000) : flow;
  const labels = {
    water: t("Drinking water", "Eau potable"),
    wastewater: t("Wastewater", "Eaux usées"),
    supply: t("Distribution", "Distribution"),
    sewer: t("Collection", "Collecte"),
    field: t("Field & lab", "Terrain et labo"),
  };
  const loading = <p role="status">{t("Loading…", "Chargement…")}</p>;
  if (params.get("quiz") === "1")
    return (
      <Suspense fallback={loading}>
        <Quiz plant={plant} us={us} back={back} reviewHref={url} />
      </Suspense>
    );
  const idx = unit ? units.indexOf(unit) : -1;
  const [name, what, check, how] = lessonFor(unit ?? steps[at]);
  const part = unit && selected != null ? parts[unit][selected] : undefined;
  const focus = unit && {
    unit,
    part: selected ?? undefined,
    us,
    flow: rate,
    mode: active ? undefined : simulation,
    fault,
    phase: active ? phase : undefined,
  };
  const insight = (
    <div className="pl-info" lang="en">
      {part && (
        <button className="pl-text" onClick={() => pick(null)}>
          <ArrowLeft />
          {name}
        </button>
      )}
      <h2>{part?.[0] ?? name}</h2>
      <p>{part?.[1] ?? what}</p>
      <div className="pl-note">
        <b>
          <Gauge />
          {part ? "Operator check" : check}
        </b>
        {part?.[2] ?? how}
      </div>
    </div>
  );
  const tutorButton =
    resolveCourseKey(course)?.examFamily === "qc-state" ? (
      <span className="pl-count">
        {t(
          "Use your course for French tutoring.",
          "Consultez le tuteur dans votre cours."
        )}
      </span>
    ) : (
      <button className="pl-text pl-ask" onClick={() => ask(true)}>
        <Sparkles />
        {t("Ask AI Tutor", "Demander au tuteur IA")}
      </button>
    );
  const navigation = (
    <nav className="pl-nav" aria-label={t("Operator lab", "Laboratoire")}>
      <div className="pl-switch">
        {(city
          ? (["supply", "sewer"] as const)
          : (["wastewater", "water", "field"] as const)
        ).map((key, i) => {
          const Icon = city
            ? [Droplets, Waves][i]
            : [Waves, Droplets, Wrench][i];
          return (
            <button
              key={key}
              aria-pressed={plant === key}
              onClick={() => show(key)}
            >
              <Icon />
              {labels[key]}
            </button>
          );
        })}
      </div>
      {!active && (
        <Link className="pl-primary" href={quiz}>
          <ClipboardCheck />
          {t("Practice quiz", "Quiz")}
        </Link>
      )}
    </nav>
  );
  return (
    <QuizWorkspacePage
      currentPath="/process-lab"
      className={
        city ? "process-lab municipal-lab town-" + plant : "process-lab"
      }
      title={
        city
          ? t("Municipal networks", "Réseaux municipaux")
          : t("Treatment processes", "Procédés de traitement")
      }
      subtitle={t(
        "Study guides  /  Operator lab",
        "Guides  /  Laboratoire en anglais"
      )}
      navigation={navigation}
    >
      <div className="pl-body">
        <div
          className="pl-grid"
          tabIndex={-1}
          ref={top}
          aria-label={labels[plant]}
        >
          {plant === "field" && !unit ? (
            <div className="pl-field">
              {paths.field.map(id => (
                <button className="pl-card" key={id} onClick={() => open(id)}>
                  <img src={"/process-lab/" + id + ".webp"} alt="" />
                  <span lang="en">
                    {lessonFor(id)[0]}
                    <ArrowRight />
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <Scene
              key={unit ?? plant}
              plant={plant}
              unit={unit}
              selected={selected}
              frame={{
                cut,
                flow: rate,
                fault,
                paused,
                layer,
                drop,
                mode: simulation,
              }}
              camera={city && !unit ? camera : undefined}
              onPin={i => {
                if (unit) {
                  pick(i);
                  setCut(true);
                } else open(units[i]);
              }}
              onLayer={setLayer}
              onCut={value => {
                setCut(value);
                if (!value) pick(null);
              }}
              onPause={() => pause(!paused)}
              home={() => show(plant)}
              highlight={highlight}
              onHighlight={highlightPin}
              onMarkers={mark}
            />
          )}
          {active ? (
            <Incident
              key={active.id}
              incident={active}
              phase={phase}
              us={us}
              command={command}
              leave={() => {
                if (simulation) changeMode(simulation);
                show(plant, unit);
              }}
              advance={n => {
                advance(n);
                if (n === 2) remember(active.id, true);
              }}
            />
          ) : unit ? (
            <section className="pl-card pl-lesson">
              <div className="pl-row">
                <span className="pl-tag">
                  {unit === "digester"
                    ? t("Solids line", "Filière boues")
                    : labels[plant] + " · " + (idx + 1) + " / " + units.length}
                </span>
                <button
                  className="pl-icon"
                  aria-label={t("Bookmark unit", "Enregistrer l’unité")}
                  aria-pressed={saved}
                  onClick={() =>
                    mapped
                      ? progress.toggleBookmark(mapped[1])
                      : remember("saved-outfall", !saved)
                  }
                >
                  <Bookmark fill={saved ? "currentColor" : "none"} />
                </button>
              </div>
              {insight}
              <div className="pl-row">
                {tutorButton}
                {unit === "filters" && (
                  <Link href={turbidityLab}>
                    <FlaskConical aria-hidden />
                    {t("Check turbidity", "Vérifier la turbidité")}
                  </Link>
                )}
                {unit === "secondary" && (
                  <Link href={settlingLab}>
                    <FlaskConical aria-hidden />
                    {t("Test sludge settling", "Observer la décantation des boues")}
                  </Link>
                )}
                {unit === "contact" && (
                  <Link href={lab("residual")}>
                    <FlaskConical aria-hidden />
                    {t("Check chlorine residual", "Mesurer le chlore résiduel")}
                  </Link>
                )}
                {unit === "aeration" && (
                  <Link href={lab("oxygen")}>
                    <FlaskConical aria-hidden />
                    {t("Review DO and BOD₅", "Examiner l’OD et la DBO₅")}
                  </Link>
                )}
                {unit === "laboratory" && (
                  <Link href={lab("probes")}>
                    <FlaskConical aria-hidden />
                    {t("Check pH and conductivity", "Mesurer le pH et la conductivité")}
                  </Link>
                )}
                {(unit === "pump" ||
                  unit === "lift" ||
                  unit === "highlift") && (
                  <a
                    href={
                      link("/pumping", true, "cutaway") +
                      (entry ? "" : "&course=" + encodeURIComponent(course))
                    }
                  >
                    <Gauge />
                    {t("Pump station", "Station de pompage")}
                  </a>
                )}
                {mapped && (
                  <a href={link(GUIDE_BY_ID[guide].route, true, mapped[1])}>
                    <BookOpen />
                    {city
                      ? t("Study notes", "Fiche")
                      : t("Study guide", "Guide")}
                  </a>
                )}
              </div>
              <div className="pl-step">
                <button
                  className="pl-text"
                  aria-pressed={!!done(unit)}
                  onClick={() =>
                    mapped
                      ? progress.toggleComplete(mapped[1])
                      : remember(unit, !done(unit))
                  }
                >
                  <CircleCheck />
                  {done(unit)
                    ? t("Completed", "Terminé")
                    : t("Mark complete", "Terminer")}
                </button>
                <button
                  className="pl-icon"
                  aria-label={t("Previous unit", "Unité précédente")}
                  onClick={() => show(plant, units[idx - 1])}
                >
                  <ChevronLeft />
                </button>
                <button
                  className="pl-primary"
                  onClick={() => show(plant, units[idx + 1])}
                >
                  {idx + 1 === units.length
                    ? t("Overview", "Ensemble")
                    : units[idx + 1] === "digester"
                      ? t("Solids", "Boues")
                      : t("Next", "Suite")}
                  <ChevronRight />
                </button>
              </div>
            </section>
          ) : tracing ? (
            <section className="pl-card pl-lesson">
              <div className="pl-row">
                <span className="pl-tag">
                  {city
                    ? t("Network tour", "Circuit")
                    : t("Water route", "Trajet de l’eau")}{" "}
                  · {at + 1} / {steps.length}
                </span>
                <button
                  className="pl-text"
                  onClick={() => {
                    trace(-1);
                    setLayer(0);
                  }}
                >
                  <X />
                  {t("End tour", "Quitter")}
                </button>
              </div>
              <progress
                value={drop}
                max="1"
                aria-label={t("Drop position", "Position de la goutte")}
              />
              <div aria-live="polite">{insight}</div>
              <div className="pl-row pl-tour">
                <button
                  className="pl-icon"
                  disabled={at === 0}
                  onClick={() => trace(route[at - 1])}
                  aria-label={t("Previous stage", "Étape précédente")}
                >
                  <ChevronLeft />
                </button>
                <button
                  className="pl-text"
                  onClick={() => {
                    if (drop === 1) {
                      trace(0);
                      pause(false);
                    } else pause(!paused);
                  }}
                >
                  {drop === 1 ? (
                    <>
                      <RotateCcw />
                      {t("Replay", "Rejouer")}
                    </>
                  ) : paused ? (
                    <>
                      <Play />
                      {t("Resume", "Reprendre")}
                    </>
                  ) : (
                    <>
                      <Pause />
                      {t("Pause", "Pause")}
                    </>
                  )}
                </button>
                <button
                  className="pl-icon"
                  disabled={at === steps.length - 1}
                  onClick={() => trace(route[at + 1])}
                  aria-label={t("Next stage", "Étape suivante")}
                >
                  <ChevronRight />
                </button>
              </div>
              <button className="pl-primary" onClick={() => open(steps[at])}>
                {t("Inspect this unit", "Examiner cette unité")}
                <ArrowRight />
              </button>
            </section>
          ) : (
            <section className="pl-card pl-lesson">
              <div className="pl-row">
                <span className="pl-tag">{labels[plant]}</span>
                <span className="pl-count">
                  {completed} / {units.length} {t("complete", "terminés")}
                </span>
              </div>
              <h2>
                {city
                  ? plant === "supply"
                    ? t("From plant to tap", "De l’usine au robinet")
                    : t("From drain to station", "De la maison à la station")
                  : plant === "field"
                    ? t("Field equipment", "Équipement de terrain")
                    : t("Follow the water", "Suivez l’eau")}
              </h2>
              <p>
                {city
                  ? t(
                      "Select a number on the map to look inside.",
                      "Choisissez un numéro pour voir la coupe."
                    )
                  : t(
                      "Choose a unit to explore its working parts.",
                      "Choisissez une unité pour explorer ses composants."
                    )}
              </p>
              <div className="pl-stages">
                {units.map((id, i) => (
                  <button
                    key={id}
                    className={
                      (id === "digester" ? "solids " : "") +
                      (highlight === i ? "lit" : "")
                    }
                    onMouseEnter={() => highlightPin(i)}
                    onMouseLeave={() => highlightPin(null)}
                    onClick={() => open(id)}
                  >
                    <b>{numberFor(id, i)}</b>
                    <span lang="en">{lessonFor(id)[0]}</span>
                    {done(id) ? (
                      <CircleCheck aria-label={t("Complete", "Terminé")} />
                    ) : (
                      <ChevronRight />
                    )}
                  </button>
                ))}
              </div>
              {plant !== "field" ? (
                <button
                  className="pl-primary"
                  onClick={() => {
                    trace(0);
                    pause(false);
                    setLayer(city ? 0 : 1);
                  }}
                >
                  <Droplets />
                  {city
                    ? t("Trace the network", "Suivre le réseau")
                    : t("Follow a drop", "Suivre une goutte")}
                </button>
              ) : (
                <Link className="pl-primary" href={quiz}>
                  <ClipboardCheck />
                  {t("Test your knowledge", "Testez vos connaissances")}
                </Link>
              )}
            </section>
          )}
        </div>
        {active ? (
          <section className="pl-card pl-extra">
            {insight}
            {tutorButton}
          </section>
        ) : isNetwork(plant) ? (
          !tracing && (
            <NetworkExperiment
              network={plant}
              unit={unit}
              mode={mode}
              change={changeMode}
              open={open}
              us={us}
            />
          )
        ) : (
          plant !== "field" && (
            <Experiment plant={plant} flow={flow} us={us} onFlow={setFlow} />
          )
        )}
        {!active && (
          <Scenarios
            municipal={city}
            open={investigate}
            done={local}
            command={command}
          />
        )}
        <div className="pl-footer">
          <div className="pl-row">
            <Link href={link("/guides")} state={{ guideList }}>
              <ArrowLeft />
              {t("All study guides", "Tous les guides")}
            </Link>
            {city ? (
              <>
                <a
                  href={link(
                    plant === "supply"
                      ? "/distribution-guide"
                      : "/collection-guide",
                    true,
                    mapped?.[1]
                  )}
                >
                  <BookOpen />
                  {t("Guide and diagrams", "Guide et schémas")}
                </a>
                <a href={url(plant === "supply" ? "tower" : "screens")}>
                  {t("Treatment lab", "Laboratoire de traitement")}
                  <ArrowRight />
                </a>
              </>
            ) : (
              <a
                href={labLink(search, {
                  plant:
                    plant === "wastewater" ||
                    unit === "pump" ||
                    unit === "collection"
                      ? "sewer"
                      : "supply",
                  unit:
                    unit === "collection"
                      ? "gravity"
                      : unit === "pump"
                        ? "lift"
                        : unit === "distribution"
                          ? "mains"
                          : undefined,
                  us,
                  course: entry ?? undefined,
                })}
              >
                {t(
                  "Explore municipal networks",
                  "Explorer les réseaux municipaux"
                )}
                <ArrowRight />
              </a>
            )}
            {fromCommand && (
              <a href={command}>
                {t("Back to Command", "Retour à Command")}
                <ArrowRight />
              </a>
            )}
          </div>
          <LabIdentityBoundary onRetire={() => ask(false)}>
            <GuideStudyRecording
              topic={
                active?.title ??
                (unit ? name : "Operator lab · " + labels[plant])
              }
              preferredCourse={course}
              unitsCompleted={completed}
            />
            {tutor && focus && (
              <Suspense fallback={loading}>
                <Tutor
                  question={null}
                  userAnswer={null}
                  history={[]}
                  patternMode={false}
                  examType={course}
                  onClose={() => ask(false)}
                  lab={{
                    focus,
                    title: active?.title ?? name,
                    label: part?.[0] ?? name,
                    introduction: part?.[1] ?? active?.signal ?? what,
                  }}
                />
              </Suspense>
            )}
          </LabIdentityBoundary>
          <p>
            {temporary || sessionOnly
              ? t(
                  "Some progress is saved for this session only.",
                  "Certains progrès sont temporaires."
                )
              : t(
                  "Unit progress, bookmarks and scenario reviews are saved on this device.",
                  "Progrès, signets et scénarios enregistrés sur cet appareil."
                )}{" "}
            {t(
              "Training examples only. Follow your facility’s approved procedures.",
              "Exemples pédagogiques. Suivez les procédures de votre installation."
            )}
          </p>
        </div>
      </div>
    </QuizWorkspacePage>
  );
}
