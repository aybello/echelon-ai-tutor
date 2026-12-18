import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { useT } from "@/lib/siteLanguage";
import { supportsWebGL2 } from "@/lib/webglSupport";
import type { mountWaterworks } from "./teamsWaterworksScene";

export default function TeamsWaterworks() {
  const t = useT();
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ReturnType<typeof mountWaterworks> | null>(null);
  const drag = useRef<{ pointer: number; x: number } | null>(null);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const node = canvas.current;
    if (!node || !supportsWebGL2()) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let disposed = false;
    const applyMotion = () => setPlaying(!motion.matches);
    const release = () => {
      scene.current?.dispose();
      scene.current = null;
      setReady(false);
    };
    motion.addEventListener("change", applyMotion);
    node.addEventListener("webglcontextlost", release);
    import("./teamsWaterworksScene")
      .then(({ mountWaterworks }) => {
        if (disposed) return;
        scene.current = mountWaterworks(node);
        applyMotion();
        setReady(true);
      })
      .catch(() => {
        if (!disposed) release();
      });
    return () => {
      disposed = true;
      motion.removeEventListener("change", applyMotion);
      node.removeEventListener("webglcontextlost", release);
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);
  useEffect(() => {
    scene.current?.play(playing);
  }, [ready, playing]);

  return (
    <div
      className="teams-waterworks"
      role="group"
      aria-label={t("Water treatment plant", "Usine de traitement de l’eau")}
    >
      {/* A render of the initial camera view also covers browsers without WebGL. */}
      {!ready && <img className="teams-poster" src="/teams-plant.webp" alt="" />}
      <canvas
        ref={canvas}
        aria-hidden="true"
        data-ready={ready}
        onPointerDown={e => {
          if (!ready || !e.isPrimary || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { pointer: e.pointerId, x: e.clientX };
          scene.current?.dragStart();
        }}
        onPointerMove={e => {
          if (drag.current?.pointer !== e.pointerId) return;
          scene.current?.drag(e.clientX - drag.current.x);
          drag.current.x = e.clientX;
        }}
        onLostPointerCapture={e => {
          if (drag.current?.pointer !== e.pointerId) return;
          drag.current = null;
          scene.current?.dragEnd();
        }}
      />
      {ready && (
        <div className="teams-orbit">
          <button
            type="button"
            onClick={() => scene.current?.turn(window.matchMedia("(prefers-reduced-motion: reduce)").matches)}
            aria-label={t("Turn plant", "Faire pivoter l’usine")}
          >
            <RotateCcw size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setPlaying(p => !p)}
            aria-label={
              playing ? t("Pause rotation", "Suspendre la rotation") : t("Start rotation", "Lancer la rotation")
            }
          >
            {playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
          </button>
        </div>
      )}
    </div>
  );
}
