import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, MoveHorizontal, Pause, Play, RotateCcw } from "lucide-react";
import { useT } from "@/lib/siteLanguage";
import { supportsWebGL2 } from "@/lib/webglSupport";
import type { mountCutaway } from "./cutaway";

export default function ClarifierExample() {
  const t = useT();
  const [selected, setSelected] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const player = useRef<ReturnType<typeof mountCutaway> | null>(null);
  const drag = useRef<{ id: number; x: number } | null>(null);

  useEffect(() => {
    const node = canvas.current;
    if (!node || !window.IntersectionObserver || !window.ResizeObserver) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let disposed = false;
    function stop() {
      player.current?.dispose();
      player.current = null;
      setReady(false);
    }
    function sync() { setPlaying(!motion.matches); }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || disposed) return;
      observer.disconnect();
      if (!supportsWebGL2()) return;
      import("./cutaway").then(({ mountCutaway }) => {
        if (disposed) return;
        player.current = mountCutaway(node);
        motion.addEventListener("change", sync);
        sync();
        setReady(true);
      }).catch(() => { if (!disposed) stop(); });
    }, { rootMargin: "160px" });
    observer.observe(node);
    node.addEventListener("webglcontextlost", stop);
    return () => {
      disposed = true;
      observer.disconnect();
      node.removeEventListener("webglcontextlost", stop);
      motion.removeEventListener("change", sync);
      player.current?.dispose();
      player.current = null;
    };
  }, []);
  useEffect(() => { player.current?.play(playing); }, [playing, ready]);

  useEffect(() => { player.current?.select(selected); }, [selected, ready]);

  const parts = [
    {
      name: t("Centre feedwell", "Puits d’alimentation central"),
      text: t("Water enters at the centre. The feedwell slows the flow and spreads it evenly so particles can settle.",
        "L’eau entre au centre. Le puits ralentit et répartit le débit pour limiter les turbulences qui gênent la décantation."),
      left: "50%", top: "43%",
    },
    {
      name: t("Settling zone", "Zone de décantation"),
      text: t("As water moves slowly outwards, heavier particles sink to the bottom under gravity.",
        "À mesure que l’eau se déplace vers le bord, les particules plus lourdes tombent au fond sous l’effet de la gravité."),
      left: "26%", top: "59%",
    },
    {
      name: t("Sludge scrapers", "Racleurs de boues"),
      text: t("Watch the orange blades sweep settled solids towards the centre of the tank floor for sludge removal.",
        "Les lames orange ramènent les matières décantées vers le centre du fond du bassin, où les boues sont évacuées."),
      left: "64%", top: "74%",
    },
    {
      name: t("Overflow weir", "Déversoir périphérique"),
      text: t("Clarified water flows over the toothed edge into a channel that carries it to the next treatment stage.",
        "L’eau clarifiée passe par-dessus le rebord dentelé et rejoint une goulotte qui l’achemine vers la prochaine étape du traitement."),
      left: "82%", top: "27%",
    },
  ];
  const part = parts[selected];
  const description = t("Cutaway of a circular clarifier showing a central inlet, settled solids below the water and an outlet at the rim.",
    "Coupe d’un décanteur circulaire avec une entrée centrale, des boues au fond et une sortie en périphérie.");
  const playLabel = playing ? t("Pause animation", "Suspendre l’animation") : t("Play animation", "Démarrer l’animation");
  const resetLabel = t("Reset view", "Réinitialiser la vue");
  return (
    <figure className="about-example" aria-labelledby="clarifier-label">
      <div className="about-figure-header">
        <h3 id="clarifier-label">{t("Inside a clarifier", "Dans un décanteur")}</h3>
        {ready && <div className="about-buttons">
          <button type="button" aria-label={resetLabel} title={resetLabel} onClick={() => player.current?.reset()}>
            <RotateCcw aria-hidden="true" />
          </button>
          <button type="button" aria-label={playLabel} title={playLabel} onClick={() => setPlaying(!playing)}>
            {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
          </button>
        </div>}
      </div>
      <div className="about-figure-image" role="group" aria-labelledby="clarifier-label">
        {!ready && <img src="/images/about-cutaway.webp" width="1200" height="750" loading="lazy" alt={description} />}
        <canvas ref={canvas} tabIndex={ready ? 0 : -1} aria-hidden={!ready} role="img"
          aria-label={description + " " + t("Use the left and right arrows to rotate.", "Utilisez les flèches gauche et droite pour tourner.")}
          onKeyDown={e => {
            if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
            e.preventDefault();
            player.current?.rotate((e.key === "ArrowLeft" ? -1 : 1) * e.currentTarget.clientWidth / 16);
          }}
          onPointerDown={e => {
            if (!ready || !e.isPrimary || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { id: e.pointerId, x: e.clientX };
          }}
          onPointerMove={e => {
            if (drag.current?.id !== e.pointerId) return;
            player.current?.rotate(e.clientX - drag.current.x);
            drag.current.x = e.clientX;
          }}
          onLostPointerCapture={() => { drag.current = null; }}
        />
        {parts.map(({ left, top, name }, index) => (
          <button key={index} style={{ left, top }} type="button" aria-pressed={index === selected}
            aria-label={`${index + 1}. ${name}`} onClick={() => setSelected(index)}>
            <span>{index + 1}</span>
          </button>
        ))}
      </div>
      <p className="about-hint">
        {ready && <><MoveHorizontal aria-hidden="true" />{t("Drag to rotate", "Glissez pour tourner")}<span>·</span></>}
        {t("Select a number", "Choisissez un numéro")}
      </p>
      <figcaption>
        <div className="about-part">
          <strong aria-live="polite" aria-atomic="true">{selected + 1}. {part.name}</strong>
          <div className="about-buttons">
            <button type="button" aria-label={t("Previous part", "Élément précédent")}
              onClick={() => setSelected((selected + parts.length - 1) % parts.length)}>
              <ChevronLeft aria-hidden="true" />
            </button>
            <button type="button" aria-label={t("Next part", "Élément suivant")}
              onClick={() => setSelected((selected + 1) % parts.length)}>
              <ChevronRight aria-hidden="true" />
            </button>
          </div>
        </div>
        <p aria-live="polite">{part.text}</p>
      </figcaption>
    </figure>
  );
}
