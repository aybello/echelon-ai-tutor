import { useEffect, useState, useRef, useLayoutEffect } from "react";
import {
  Box,
  ArrowLeft,
  RotateCcw,
  Rotate3D,
  Pause,
  Play,
  Maximize2,
  Minimize2,
  Plus,
  Minus,
  Route,
} from "lucide-react";
import { isNetwork } from "@shared/municipality";
import { useT } from "@/lib/siteLanguage";
import { supportsWebGL2 } from "@/lib/webglSupport";
import {
  type UnitId,
  type PathKey,
  paths,
  lessonFor,
} from "@shared/processLab";
import { parts } from "@shared/processParts";
import { posterPins } from "./posters";
import type { Frame, mount } from "./renderer";

type Props = {
  stationLabel?: string;
  inspected?: number[];
  rig?: {
    view: import("@shared/pumpLessons").View | "twin" | "skid";
    name: string;
    labels: string[];
    anchors: [number, number][];
  };
  camera?: { current: { az: number; el: number; zoom: number } | null };
  plant: PathKey;
  unit?: UnitId;
  selected: number | null;
  frame: Frame;
  onPin: (index: number) => void;
  onLayer: (index: number) => void;
  onPause: () => void;
  onCut: (cut: boolean) => void;
  home: () => void;
  highlight: number | null;
  onHighlight: (index: number | null) => void;
  onMarkers: (markers: number[]) => void;
};
export default function Scene({
  stationLabel,
  inspected,
  plant,
  rig,
  camera,
  unit,
  selected,
  frame,
  onPin,
  onLayer,
  onPause,
  onCut,
  home,
  highlight,
  onHighlight,
  onMarkers,
}: Props) {
  const t = useT(),
    canvas = useRef<HTMLCanvasElement>(null),
    panel = useRef<HTMLDivElement>(null);
  const api = useRef<ReturnType<typeof mount> | null>(null);
  const [status, setStatus] = useState<"loading" | "still" | "live">("loading");
  const [large, expand] = useState(false);
  const full = useRef<HTMLButtonElement>(null);
  const latest = useRef(frame);
  const labels = rig
    ? rig.labels
    : unit
      ? parts[unit].map(row => row[0])
      : paths[plant].map(id => lessonFor(id)[0]);
  const live = status === "live";
  const still = unit ?? (plant === "field" ? undefined : plant);
  useLayoutEffect(() => {
    latest.current = frame;
    api.current?.update(frame);
  }, [frame]);
  useEffect(() => {
    const cv = canvas.current!;
    let cancelled = false;
    const fallback = () => {
      if (!cancelled) {
        api.current?.destroy();
        api.current = null;
        setStatus("still");
      }
    };
    if (!supportsWebGL2()) {
      fallback();
      return;
    }
    cv.addEventListener("webglcontextlost", fallback);
    const view = rig?.view;
    Promise.all([
      import("./renderer"),
      view && view !== "twin" && view !== "skid"
        ? import("../pumping/models")
        : null,
      view === "twin" ? import("../instrumentation/twin") : null,
      view === "skid" ? import("../dosing/skid") : null,
    ])
      .then(([{ mount }, assembly, simulation, dosing]) => {
        if (cancelled) return;
        const scene = mount(
          cv,
          plant,
          unit,
          latest.current,
          camera,
          view && view !== "twin" && view !== "skid" && assembly
            ? assembly.models[view]()
            : undefined,
          simulation?.twin(),
          dosing?.skid()
        );
        api.current = scene;
        if (scene.markers) onMarkers(scene.markers);
        setStatus("live");
      })
      .catch(fallback);
    return () => {
      cancelled = true;
      cv.removeEventListener("webglcontextlost", fallback);
      api.current?.destroy();
      api.current = null;
    };
  }, [unit, plant, onMarkers, camera, rig?.view]);
  useEffect(() => {
    if (!large) return;
    const el = panel.current!,
      before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    full.current?.focus();
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") expand(false);
      if (e.key === "Tab") {
        const items = Array.from(
          el.querySelectorAll<HTMLElement>('button,canvas[tabindex="0"]')
        ).filter(item => item.getClientRects().length);
        if (e.shiftKey && document.activeElement === items[0]) {
          e.preventDefault();
          items.at(-1)?.focus();
        } else if (!e.shiftKey && document.activeElement === items.at(-1)) {
          e.preventDefault();
          items[0]?.focus();
        }
      }
    }
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      document.body.style.overflow = before;
    };
  }, [large]);
  const choose = (i: number) => {
    expand(false);
    onPin(i);
  };
  const pauseText = frame.paused
    ? t("Play animation", "Lancer l’animation")
    : t("Pause animation", "Pause");
  const zoomText = large
    ? t("Exit expanded view", "Réduire")
    : t("Expand view", "Agrandir");
  const tracing = frame.drop >= 0;
  const municipal = isNetwork(plant);
  const networkTitle =
    plant === "supply"
      ? t("Water distribution", "Distribution d’eau")
      : t("Wastewater collection", "Collecte des eaux usées");
  const legend =
    plant === "supply"
      ? [
          [t("Trunk", "Adduction"), "#0c4eb3"],
          [t("Local", "Local"), "#008dde"],
        ]
      : [
          [t("Gravity", "Gravité"), "#007268"],
          [t("Force main", "Refoulement"), "#963cb2"],
          [t("Combined", "Unitaire"), "#c4670b"],
        ];
  return (
    <section
      className="pl-card pl-visual"
      aria-label={t("Interactive equipment", "Équipement interactif")}
    >
      <div
        className={"pl-scene" + (large ? " is-expanded" : "")}
        ref={panel}
        role={large ? "dialog" : undefined}
        aria-modal={large || undefined}
        aria-label={large ? zoomText : undefined}
      >
        <div className="pl-top">
          {stationLabel || rig ? (
            <b>
              <Box />
              {stationLabel ?? rig?.name}
            </b>
          ) : unit ? (
            <button className="pl-icon" onClick={home}>
              <ArrowLeft />
              {plant === "field"
                ? t("Library", "Bibliothèque")
                : t("Overview", "Ensemble")}
            </button>
          ) : (
            <b>
              <Box />
              {municipal
                ? t("Millbrook · 3D map", "Millbrook · Plan 3D")
                : t("Plant overview", "Vue d’ensemble")}
            </b>
          )}
          <div>
            {live && (
              <>
                <button
                  className="pl-icon"
                  title={pauseText}
                  aria-label={pauseText}
                  onClick={onPause}
                >
                  {frame.paused ? <Play /> : <Pause />}
                </button>
                <button
                  className="pl-icon"
                  aria-label={t("Reset view", "Réinitialiser la vue")}
                  title={t("Reset view", "Réinitialiser la vue")}
                  onClick={() => api.current?.reset()}
                >
                  <RotateCcw />
                </button>
              </>
            )}
            <button
              ref={full}
              className="pl-icon"
              aria-label={zoomText}
              title={zoomText}
              onClick={() => expand(!large)}
            >
              {large ? <Minimize2 /> : <Maximize2 />}
            </button>
          </div>
        </div>
        <div className="pl-view">
          {!live && (
            <img
              src={
                "/process-lab/" +
                (rig ? "rig" + rig.view : (unit ?? plant)) +
                ".webp"
              }
              alt={
                rig
                  ? rig.name
                  : unit
                    ? lessonFor(unit)[0]
                    : municipal
                      ? networkTitle
                      : plant === "water"
                        ? "Drinking water plant"
                        : "Wastewater plant"
              }
            />
          )}
          {status === "still" && still && !tracing && (
            <div className="pl-poster">
              {(rig?.anchors ?? posterPins[still]).map(([x, y], i) => (
                <button
                  key={i}
                  className={
                    "pl-pin" +
                    (inspected?.includes(i) ? " is-seen" : "") +
                    (!unit && plant === "wastewater" && i === 6
                      ? " solids"
                      : "") +
                    (highlight === i ? " lit" : "")
                  }
                  aria-label={labels[i]}
                  title={labels[i]}
                  lang="en"
                  aria-pressed={unit ? selected === i : undefined}
                  style={{
                    left: (x / 884) * 100 + "%",
                    top: (y / 514) * 100 + "%",
                  }}
                  onClick={() => choose(i)}
                >
                  {!unit && plant === "wastewater" && i === 6 ? "S" : i + 1}
                </button>
              ))}
            </div>
          )}
          <canvas
            ref={canvas}
            role="img"
            tabIndex={live ? 0 : -1}
            aria-label={t(
              "3D model. Drag or use arrow keys to turn. Home resets the view.",
              "Modèle 3D. Glissez ou utilisez les flèches pour tourner. La touche Début réinitialise la vue."
            )}
          />
          {labels.map((label, i) => (
            <button
              data-pin
              lang="en"
              key={i}
              title={label}
              aria-label={label}
              aria-pressed={unit ? selected === i : undefined}
              className={
                "pl-pin" +
                (inspected?.includes(i) ? " is-seen" : "") +
                (!unit && plant === "wastewater" && i === 6 ? " solids" : "") +
                (highlight === i ? " lit" : "")
              }
              style={{
                display:
                  !live || tracing || (unit && !frame.cut) ? "none" : undefined,
              }}
              onMouseEnter={() => onHighlight(i)}
              onMouseLeave={() => onHighlight(null)}
              onClick={() => choose(i)}
            >
              {!unit && plant === "wastewater" && i === 6 ? "S" : i + 1}
            </button>
          ))}
        </div>
        <div className="pl-under">
          <span>
            {live ? (
              <>
                <Rotate3D />
                {t("Drag to rotate", "Glissez pour tourner")}
              </>
            ) : status === "loading" ? (
              t("Loading 3D…", "Chargement…")
            ) : municipal || rig || stationLabel ? (
              t("Reference view · normal conditions", "Vue fixe · état normal")
            ) : (
              t("Still view · select a part", "Vue fixe · choisissez un repère")
            )}
          </span>
          {live && (
            <div className="pl-zoom">
              <button
                className="pl-icon"
                aria-label={t("Zoom out", "Zoom arrière")}
                onClick={() => api.current?.zoom(-0.14)}
              >
                <Minus />
              </button>
              <button
                className="pl-icon"
                aria-label={t("Zoom in", "Zoom avant")}
                onClick={() => api.current?.zoom(0.14)}
              >
                <Plus />
              </button>
            </div>
          )}
        </div>
      </div>
      {unit ? (
        <div className="pl-parts">
          {live && (
            <div className="pl-switch">
              <button aria-pressed={frame.cut} onClick={() => onCut(true)}>
                <Box />
                {t("Cutaway", "Coupe")}
              </button>
              <button aria-pressed={!frame.cut} onClick={() => onCut(false)}>
                {t("Exterior", "Extérieur")}
              </button>
            </div>
          )}
          <div className="pl-tabs">
            {labels.map((name, i) => (
              <button
                lang="en"
                key={name}
                aria-pressed={i === selected}
                onClick={() => choose(i)}
                onMouseEnter={() => onHighlight(i)}
                onMouseLeave={() => onHighlight(null)}
              >
                {i + 1}. {name}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="pl-trace">
          <Route />
          {municipal ? (
            <>
              {tracing ? (
                <span>
                  {t(
                    "Guided route · Includes branches and separate sites",
                    "Visite guidée · Branches et sites distincts"
                  )}
                </span>
              ) : live ? (
                [
                  t("Network", "Réseau"),
                  t("Underground", "Sous-sol"),
                  t("Streets", "Rues"),
                ].map((s, i) => (
                  <button
                    key={s}
                    aria-pressed={frame.layer === i}
                    onClick={() => onLayer(i)}
                  >
                    {s}
                  </button>
                ))
              ) : (
                <span>
                  {t(
                    "Reference map · normal conditions",
                    "Plan de référence · état normal"
                  )}
                </span>
              )}
              {(frame.layer !== 2 || !live) && (
                <span className="town-key">
                  {legend.map(([name, color]) => (
                    <span key={name}>
                      <i style={{ background: color }} />
                      {name}
                    </span>
                  ))}
                </span>
              )}
            </>
          ) : plant === "wastewater" && live && !tracing ? (
            [
              t("All paths", "Tous"),
              t("Water", "Eau"),
              t("Return sludge", "Boues de retour"),
              t("Solids to digestion", "Vers la digestion"),
            ].map((s, i) => (
              <button
                key={s}
                aria-pressed={frame.layer === i}
                onClick={() => onLayer(frame.layer === i ? 0 : i)}
              >
                {i > 0 && <i />}
                {s}
              </button>
            ))
          ) : (
            <span>
              {tracing
                ? t(
                    "Water route · illustrative travel time",
                    "Parcours de l’eau · durée illustrative"
                  )
                : plant === "water"
                  ? t(
                      "Blue pipes connect the intake to the distribution network.",
                      "Les conduites bleues relient la prise d’eau au réseau."
                    )
                  : t(
                      "Blue carries water. Amber returns sludge. Brown carries solids to digestion.",
                      "Bleu pour l’eau, orange pour les boues de retour, brun pour les boues vers la digestion."
                    )}
            </span>
          )}
        </div>
      )}
    </section>
  );
}
