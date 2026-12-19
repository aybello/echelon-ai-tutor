import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
} from "lucide-react";
import { Link } from "wouter";
import { useT } from "@/lib/siteLanguage";
import { supportsWebGL2 } from "@/lib/webglSupport";

let scenePromise: Promise<typeof import("./HomepagePumpScene")> | undefined;
const loadPumpScene = () => (scenePromise ??= import("./HomepagePumpScene"));
const PumpScene = lazy(loadPumpScene);

// A failed WebGL driver or chunk should affect only the optional 3D layer.
class SceneBoundary extends Component<
  { children: ReactNode; onLost: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onLost();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function usePumpMotion(active: boolean) {
  const stage = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [load, setLoad] = useState(false);
  const [unsupported, setUnsupported] = useState(false);
  const [paused, setPaused] = useState(true);
  // Download while the homepage is opening, including on phones where the pump
  // starts below the fold. The observer still gates the actual WebGL renderer.
  useEffect(() => {
    if (active) void loadPumpScene().catch(() => { /* SceneBoundary owns visible failure. */ });
  }, [active]);
  useEffect(() => {
    const target = stage.current;
    if (!target) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setPaused(preference.matches);
    update();
    preference.addEventListener("change", update);
    const observer =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(([entry]) => setInView(entry.isIntersecting))
        : null;
    if (observer) observer.observe(target);
    else setInView(true);
    return () => {
      observer?.disconnect();
      preference.removeEventListener("change", update);
    };
  }, []);

  // Create the renderer only for the visible active preview. Its module can
  // already be ready; the drawing remains a genuine compatibility fallback.
  useEffect(() => {
    if (!active || !inView || load || unsupported) return;
    if (supportsWebGL2()) setLoad(true);
    else setUnsupported(true);
  }, [active, inView, load, unsupported]);

  return { stage, load, unsupported, inView, paused, setPaused };
}

// Small, selectable section drawing only for browsers without working WebGL.
function PumpDiagram({
  active,
  select,
}: {
  active: string;
  select: (id: string) => void;
}) {
  const part = (id: string) => ({
    onClick: () => select(id),
    "data-selected": active === id,
    "data-part": id,
  });
  return (
    <svg
      viewBox="0 0 460 200"
      className="pump-diagram"
      aria-hidden="true"
      stroke="#254869"
      strokeWidth="2"
      strokeLinejoin="round"
      fill="#b7cde2"
    >
      <path d="M70 172H409V184H70Z" />
      <g {...part("discharge")}>
        <path d="M159 88V20H188V88Z M151 13H196V25H151Z" />
      </g>
      <g {...part("shaft")}>
        <path d="M170 99H314V110H170Z M220 90H252V119H220Z M226 119V172H246V119Z" />
      </g>
      <g {...part("motor")} fill="#4275b6">
        <path d="M305 133V172H324V133 M366 133V172H385V133" />
        <rect x="280" y="65" width="124" height="79" rx="14" />
        <path d="M310 65V49H359V65M290 78H394M290 91H394M290 104H394M290 117H394M290 130H394" />
      </g>
      <g {...part("casing")} fill="#5086c3">
        <path d="M125 135L115 172H194L184 135Z" />
        <circle cx="154" cy="104" r="57" />
      </g>
      <g {...part("impeller")} fill="#f7c365">
        <circle cx="154" cy="104" r="43" />
        {Array.from({ length: 7 }, (_, i) => (
          <path
            key={i}
            d="M154 104Q154 75 179 72"
            fill="none"
            strokeWidth="5"
            transform={`rotate(${(i * 360) / 7} 154 104)`}
          />
        ))}
      </g>
      <g {...part("suction")}>
        <path d="M31 92H154V116H31Z M25 84H35V124H25Z" />
        <circle cx="154" cy="104" r="14" />
      </g>
      <path
        fill="#1757b8"
        stroke="none"
        pointerEvents="none"
        d="M46 101H77V95L91 104L77 113V107H46Z M170 60V42H165L173 31L182 42H177V60Z"
      />
    </svg>
  );
}

export default function HomepagePump({ active, us = false }: { active: boolean; us?: boolean }) {
  const t = useT();
  const parts = [
    {
      id: "impeller",
      label: t("Impeller", "Roue"),
      detail: t(
        `The spinning vanes transfer energy to the water, moving it out from the ${us ? "center" : "centre"}.`,
        "Les aubes en rotation transmettent de l’énergie à l’eau et la poussent du centre vers la périphérie."
      ),
    },
    {
      id: "casing",
      label: t("Volute casing", "Volute"),
      detail: t(
        "As the passage widens, water slows down and some of its kinetic energy becomes pressure energy.",
        "Le passage s’élargit et ralentit l’eau. Une partie de son énergie cinétique se transforme en pression."
      ),
    },
    {
      id: "discharge",
      label: t("Discharge", "Refoulement"),
      detail: t(
        "Water leaves the casing at higher pressure and enters the discharge pipe.",
        "L’eau quitte la volute à une pression plus élevée et entre dans la conduite de refoulement."
      ),
    },
    {
      id: "motor",
      label: t("Motor", "Moteur"),
      detail: t(
        "The motor converts electrical energy into rotation to drive the shaft.",
        "Le moteur transforme l’énergie électrique en mouvement de rotation pour entraîner l’arbre."
      ),
    },
    {
      id: "shaft",
      label: t("Shaft", "Arbre"),
      detail: t(
        "The shaft carries torque from the motor to the impeller. Misalignment can cause vibration.",
        "L’arbre transmet le couple du moteur à la roue. Un mauvais alignement peut causer des vibrations."
      ),
    },
    {
      id: "suction",
      label: t("Suction inlet", "Aspiration"),
      detail: t(
        `Water enters the ${us ? "center" : "centre"} of the impeller here. Too little inlet pressure can lead to cavitation.`,
        "L’eau entre ici au centre de la roue. Une pression insuffisante peut provoquer la cavitation."
      ),
    },
  ];
  const [index, setIndex] = useState(0);
  const [ready, setReady] = useState(false);
  const [lost, setLost] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  const onLost = useCallback(() => setLost(true), []);
  const { stage, load, unsupported, inView, paused, setPaused } = usePumpMotion(active);
  const showModel = ready && !lost;
  const showFallback = unsupported || lost;
  const current = parts[index];
  const select = (id: string) => {
    const i = parts.findIndex(part => part.id === id);
    if (i >= 0) setIndex(i);
  };
  const move = (delta: number) =>
    setIndex(i => (i + delta + parts.length) % parts.length);

  return (
    <div className="pump-preview">
      <div className="pump-preview__stage" ref={stage} data-pump-state={showFallback ? "unavailable" : showModel ? "ready" : "loading"} data-pump-motion={showModel && active && inView && !paused ? "running" : "paused"}>
        <h2>{t("Centrifugal pump", "Pompe centrifuge")}</h2>
        {showModel && (
          <button
            type="button"
            className="pump-preview__motion"
            onClick={() => setPaused(value => !value)}
            title={paused ? t("Resume rotation", "Reprendre la rotation") : t("Pause rotation to inspect a part", "Suspendre la rotation pour examiner une pièce")}
            aria-label={
              paused
                ? t("Play animation", "Lire l’animation")
                : t("Pause animation", "Suspendre l’animation")
            }
          >
            {paused ? <Play size={16} /> : <Pause size={16} />}
          </button>
        )}
        {showFallback && <PumpDiagram active={current.id} select={select} />}
        {!showModel && !showFallback && (
          <>
            {active && !posterFailed && (
              <div className="pump-preview__poster" aria-hidden="true">
                <img
                  src="/images/homepage-pump-first-frame-v1.webp"
                  width={2608}
                  height={1616}
                  alt=""
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  onError={() => setPosterFailed(true)}
                />
              </div>
            )}
            <div className={posterFailed ? "pump-preview__loading" : "pump-preview__status"} role="status">
              {posterFailed && <span className="pump-preview__loading-ring" aria-hidden="true" />}
              <span>{t("Preparing interactive pump", "Préparation de la pompe interactive")}</span>
            </div>
          </>
        )}
        {load && !lost && (
          <div
            className="pump-preview__canvas"
            aria-hidden="true"
            hidden={!active}
            style={{ visibility: showModel ? "visible" : "hidden" }}
          >
            <SceneBoundary onLost={onLost}>
              <Suspense fallback={null}>
                <PumpScene
                  view="cutaway"
                  activePart={current.id}
                  onSelectPart={select}
                  animate={showModel && active && inView && !paused}
                  onReady={onReady}
                  onLost={onLost}
                />
              </Suspense>
            </SceneBoundary>
          </div>
        )}
        <p aria-hidden={!showModel && !showFallback}>
          {t(
            showModel || showFallback ? "Select a part to see what it does" : "Preparing interactive pump",
            showModel || showFallback ? "Sélectionnez une pièce pour découvrir son rôle" : "Préparation de la pompe interactive"
          )}
        </p>
      </div>
      <div className="pump-preview__inspector">
        <div className="pump-preview__row">
          <div aria-live="polite" aria-atomic="true">
            <strong>{current.label}</strong>
            <span className="pump-preview__counter">
              0{index + 1} / 0{parts.length}
            </span>
            <p key={current.id}>{current.detail}</p>
          </div>
          <div className="pump-preview__step">
            <button
              type="button"
              onClick={() => move(-1)}
              aria-label={t("Previous part", "Pièce précédente")}
            >
              <ChevronLeft size={19} />
            </button>
            <button
              type="button"
              onClick={() => move(1)}
              aria-label={t("Next part", "Pièce suivante")}
            >
              <ChevronRight size={19} />
            </button>
          </div>
        </div>
        <Link
          href={`/equipment-lab/centrifugal-pump?part=${current.id}`}
          className="showcase-link"
        >
          {t("Open in Equipment Lab", "Ouvrir le labo (en anglais)")}{" "}
          <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
