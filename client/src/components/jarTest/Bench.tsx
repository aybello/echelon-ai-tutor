import { useEffect, useRef, useState } from "react";
import { Box, RotateCcw, RotateCw, ScanLine } from "lucide-react";
import { supportsWebGL2 } from "@/lib/webglSupport";
import type { JarSettings } from "@shared/jarTest";
import type { mountBench } from "./bench3d";
import BenchDiagram from "./BenchDiagram";

export default function Bench({
  settings,
  time,
  phase,
  selected,
  choose,
}: {
  settings: JarSettings;
  time: number;
  phase: number;
  selected: number;
  choose: (n: number) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const engine = useRef<ReturnType<typeof mountBench> | null>(null);
  const [mode, setMode] = useState<"load" | "3D" | "diagram">("load");
  const [yaw, turn] = useState(0.19);
  const [elevation, tilt] = useState(0.264);
  const start = useRef<{
    x: number;
    y: number;
    yaw: number;
    elevation: number;
  } | null>(null);
  const picker = useRef(choose);
  const view = { settings, time, selected, yaw, elevation };
  const current = useRef(view);
  useEffect(() => {
    picker.current = choose;
    current.current = view;
    engine.current?.render(view);
  });
  useEffect(() => {
    const canvas = ref.current!;
    let alive = true;
    const fail = () => {
      engine.current?.dispose();
      engine.current = null;
      if (alive) setMode("diagram");
    };
    if (!supportsWebGL2()) {
      fail();
      return;
    }
    const observer = new ResizeObserver(() =>
      engine.current?.render(current.current)
    );
    canvas.addEventListener("webglcontextlost", fail);
    import("./bench3d")
      .then(({ mountBench }) => {
        if (!alive) return;
        engine.current = mountBench(canvas, n => picker.current(n));
        observer.observe(canvas);
        engine.current.render(current.current);
        setMode("3D");
      })
      .catch(() => {
        if (alive) fail();
      });
    return () => {
      alive = false;
      canvas.removeEventListener("webglcontextlost", fail);
      observer.disconnect();
      fail();
    };
  }, []);
  const limit = (v: number) => Math.max(-1.05, Math.min(1.05, v));
  return (
    <div className="jt-visual">
      <div className="jt-toolbar">
        <span>
          <Box />
          {mode === "diagram" ? "Bench diagram" : "Jar tester"} · 6 × 1 L
        </span>
        {mode === "3D" && (
          <div>
            <button
              aria-label="Turn bench left"
              className="pl-icon"
              onClick={() => turn(a => limit(a - 0.21))}
            >
              <RotateCcw />
            </button>
            <button
              aria-label="Face bench forward"
              className="pl-icon"
              onClick={() => {
                turn(0);
                tilt(0.15);
              }}
            >
              <ScanLine />
            </button>
            <button
              aria-label="Turn bench right"
              className="pl-icon"
              onClick={() => turn(a => limit(a + 0.21))}
            >
              <RotateCw />
            </button>
          </div>
        )}
      </div>
      <div className="jt-stage">
        {mode !== "3D" && (
          <BenchDiagram settings={settings} phase={phase} selected={selected} />
        )}
        <canvas
          ref={ref}
          aria-label="Jar tester. Use arrow keys to change the view or select a jar below."
          tabIndex={mode === "3D" ? 0 : -1}
          style={{ opacity: mode === "3D" ? 1 : 0 }}
          onPointerDown={e => {
            if (mode !== "3D" || !e.isPrimary) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            start.current = { x: e.clientX, y: e.clientY, yaw, elevation };
          }}
          onPointerMove={e => {
            if (!start.current || !e.isPrimary) return;
            const s = start.current;
            turn(limit(s.yaw + (s.x - e.clientX) * 0.006));
            tilt(
              Math.max(
                0.07,
                Math.min(0.64, s.elevation + (e.clientY - s.y) * 0.005)
              )
            );
          }}
          onPointerCancel={() => (start.current = null)}
          onPointerUp={e => {
            if (!start.current || !e.isPrimary) return;
            if (
              Math.hypot(
                e.clientX - start.current.x,
                e.clientY - start.current.y
              ) < 5
            )
              engine.current?.pick(e.clientX, e.clientY);
            start.current = null;
          }}
          onKeyDown={e => {
            if (!e.key.startsWith("Arrow")) return;
            e.preventDefault();
            if (e.key === "ArrowLeft" || e.key === "ArrowRight")
              turn(a => limit(a + (e.key === "ArrowLeft" ? -0.14 : 0.14)));
            else
              tilt(a =>
                Math.max(
                  0.07,
                  Math.min(0.64, a + (e.key === "ArrowUp" ? 0.075 : -0.075))
                )
              );
          }}
        />
      </div>
      <div className="jt-hint">
        {mode === "3D"
          ? "Drag to rotate · Select a jar to inspect"
          : "Select a jar below to inspect"}
      </div>
    </div>
  );
}
