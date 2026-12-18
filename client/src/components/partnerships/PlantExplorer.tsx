import { Box, Maximize2, Minimize2, Pause, Play, Plus, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { supportsWebGL2 } from "@/lib/webglSupport";
import { useT } from "@/lib/siteLanguage";
import type { mountPlant, Station, View } from "./plantScene";
import "./PlantExplorer.css";

const stations: Station[] = ["clarifier", "filters", "pumps"];
const views: View[] = ["plant", ...stations];

export default function PlantExplorer() {
  const t = useT();
  const host = useRef<HTMLDivElement>(null);
  const expandButton = useRef<HTMLButtonElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const markers = useRef<Partial<Record<Station, HTMLButtonElement>>>({});
  const player = useRef<ReturnType<typeof mountPlant> | null>(null);
  const drag = useRef<{ id: number; x: number } | null>(null);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [view, setView] = useState<View>("plant");
  const names = {
    plant: t("Plant", "Usine"),
    clarifier: t("Clarifier", "Décanteur"),
    filters: t("Filters", "Filtres"),
    pumps: t("Pumps", "Pompes"),
  };
  const details = {
    plant: t(
      "Drag to rotate or choose a part of the plant.",
      "Faites pivoter l’usine ou sélectionnez un équipement."
    ),
    clarifier: t(
      "The bridge turns the scraper below the surface, drawing settled solids toward the centre.",
      "Le pont entraîne le racleur immergé qui ramène les matières décantées vers le centre."
    ),
    filters: t(
      "Water passes through the filter beds, which trap fine particles left after settling.",
      "L’eau traverse les lits filtrants qui retiennent les particules fines après la décantation."
    ),
    pumps: t(
      "The exposed impeller spins inside the pump, moving water from the centre to the outer casing.",
      "La roue visible tourne dans la pompe et entraîne l’eau du centre vers la volute."
    ),
  };
  const sceneTitle = t("Interactive water treatment plant", "Usine interactive de traitement de l’eau");
  const expandLabel = expanded
    ? t("Close expanded view", "Réduire la vue")
    : t("Expand plant", "Agrandir l’usine");
  const motionLabel = playing
    ? t("Pause animation", "Suspendre l’animation")
    : t("Play animation", "Démarrer l’animation");

  useEffect(() => {
    const node = canvas.current;
    if (!node || !supportsWebGL2()) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let disposed = false;
    const stop = () => {
      player.current?.dispose();
      player.current = null;
      setReady(false);
      setExpanded(false);
    };
    const sync = () => {
      player.current?.play(!motion.matches, motion.matches);
      setPlaying(!motion.matches);
    };
    motion.addEventListener("change", sync);
    node.addEventListener("webglcontextlost", stop);
    import("./plantScene")
      .then(({ mountPlant }) => {
        if (disposed) return;
        player.current = mountPlant(node, markers.current as Record<Station, HTMLButtonElement>);
        sync();
        setReady(true);
      })
      .catch(() => {
        if (!disposed) stop();
      });
    return () => {
      disposed = true;
      node.removeEventListener("webglcontextlost", stop);
      motion.removeEventListener("change", sync);
      player.current?.dispose();
      player.current = null;
    };
  }, []);
  useEffect(() => {
    player.current?.play(playing, window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, [ready, playing]);

  useEffect(() => {
    if (!expanded || !host.current) return;
    expandButton.current?.focus({ preventScroll: true });
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const siblings: HTMLElement[] = [];
    for (
      let node: HTMLElement | null = host.current;
      node && node !== document.body;
      node = node.parentElement
    ) {
      for (const sibling of Array.from(node.parentElement?.children ?? [])) {
        if (sibling !== node && sibling instanceof HTMLElement && !sibling.inert) {
          sibling.inert = true;
          siblings.push(sibling);
        }
      }
    }
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExpanded(false);
    };
    document.addEventListener("keydown", close);
    return () => {
      document.body.style.overflow = previous;
      siblings.forEach(node => (node.inert = false));
      document.removeEventListener("keydown", close);
      expandButton.current?.focus({ preventScroll: true });
    };
  }, [expanded]);

  function select(next: View) {
    setView(next);
    player.current?.select(next);
  }

  return (
    <div className="plant-area">
      <div
        className="plant-explorer"
        ref={host}
        data-expanded={expanded}
        data-ready={ready}
        data-detail={view !== "plant"}
        role={expanded ? "dialog" : "group"}
        aria-label={sceneTitle}
        aria-modal={expanded || undefined}
      >
        <div className="plant-stage">
          {!ready && (
            <img
              src="/images/partnerships-plant.webp"
              width="1536"
              height="1024"
              fetchPriority="high"
              alt={t(
                "A treatment plant with a circular clarifier, filter beds and a cutaway pump room.",
                "Une usine de traitement avec un décanteur circulaire, des filtres et une salle de pompage en coupe."
              )}
            />
          )}
          <canvas
            ref={canvas}
            aria-hidden="true"
            onPointerDown={e => {
              if (!e.isPrimary || e.button !== 0 || !ready) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { id: e.pointerId, x: e.clientX };
              player.current?.drag(true);
            }}
            onPointerMove={e => {
              if (drag.current?.id !== e.pointerId) return;
              player.current?.rotate(e.clientX - drag.current.x);
              drag.current.x = e.clientX;
            }}
            onLostPointerCapture={e => {
              if (drag.current?.id !== e.pointerId) return;
              drag.current = null;
              player.current?.drag(false);
            }}
          />
          {stations.map(key => (
            <button
              key={key}
              type="button"
              className="plant-marker"
              ref={node => {
                if (node) markers.current[key] = node;
              }}
              hidden={!ready || view !== "plant"}
              aria-label={t("Zoom in on ", "Agrandir la vue · ") + names[key]}
              onClick={e => {
                e.currentTarget
                  .closest(".plant-explorer")
                  ?.querySelector<HTMLButtonElement>('[data-view="' + key + '"]')
                  ?.focus({ preventScroll: true });
                select(key);
              }}
            >
              <Plus aria-hidden="true" />
              <span>{names[key]}</span>
            </button>
          ))}
        </div>
        {ready && (
          <>
            <div
              className="plant-controls"
              onKeyDown={event => {
                if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                event.preventDefault();
                player.current?.rotate(
                  ((event.key === "ArrowLeft" ? 1 : -1) * (canvas.current?.clientWidth ?? 0)) / 20
                );
              }}
            >
              <div className="plant-views" role="group" aria-label={t("Camera views", "Vues de la caméra")}>
                {views.map(key => (
                  <button
                    type="button"
                    key={key}
                    data-view={key}
                    aria-pressed={key === view}
                    onClick={() => select(key)}
                  >
                    {key === "plant" && <Box aria-hidden="true" />}
                    {names[key]}
                  </button>
                ))}
              </div>
              <div className="plant-tools">
                <button
                  type="button"
                  title={motionLabel}
                  aria-label={motionLabel}
                  onClick={() => setPlaying(p => !p)}
                >
                  {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
                </button>
                <button
                  type="button"
                  ref={expandButton}
                  title={expandLabel}
                  aria-label={expandLabel}
                  onClick={() => setExpanded(e => !e)}
                >
                  {expanded ? <Minimize2 aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}
                </button>
              </div>
            </div>
            <div className="plant-caption" aria-live="polite" aria-atomic="true">
              {view === "plant" && <RotateCcw aria-hidden="true" />}
              <span>{details[view]}</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
