import { useEffect, useRef, useState } from "react";
import { supportsWebGL2 } from "@/lib/webglSupport";

type Renderer<View, Hit> = {
  render: (view: View) => void;
  pick: (x: number, y: number) => Hit;
  dispose: () => void;
};

/** Keep the instrument and readings in React. The lazy 3D view is optional. */
export function useBenchRenderer<View, Hit>(
  view: View,
  load: () => Promise<
    (canvas: HTMLCanvasElement, initial: View) => Renderer<View, Hit>
  >,
) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<"loading" | "diagram" | "3D">("loading");
  const latest = useRef(view);
  const draw = useRef<(() => void) | null>(null);
  const pick = useRef<((x: number, y: number) => Hit | undefined) | null>(null);
  useEffect(() => {
    latest.current = view;
    draw.current?.();
  });
  useEffect(() => {
    const element = canvas.current!;
    let stopped = false;
    let renderer: Renderer<View, Hit> | undefined;
    let resize: ResizeObserver | undefined;

    function stop() {
      if (stopped) return;
      stopped = true;
      draw.current = null;
      pick.current = null;
      element.removeEventListener("webglcontextlost", fallback);
      try {
        resize?.disconnect();
      } catch {
        // Continue cleanup even when the observer has failed.
      }
      try {
        renderer?.dispose();
      } catch {
        // A lost context can also throw while releasing the scene.
      }
    }
    function fallback() {
      if (stopped) return;
      stop();
      setMode("diagram");
    }
    function render() {
      if (stopped) return;
      try {
        renderer?.render(latest.current);
      } catch {
        fallback();
      }
    }
    async function start() {
      if (!supportsWebGL2()) return fallback();
      element.addEventListener("webglcontextlost", fallback);
      const mount = await load();
      if (stopped) return;
      renderer = mount(element, latest.current);
      if (stopped) {
        // Context loss during construction happened before the assignment.
        renderer.dispose();
        return;
      }
      resize = new ResizeObserver(render);
      resize.observe(element);
      draw.current = render;
      pick.current = (x, y) => {
        try {
          return renderer!.pick(x, y);
        } catch {
          fallback();
          return undefined;
        }
      };
      render();
      if (!stopped) setMode("3D");
    }
    start().catch(fallback);
    return stop;
  }, [load]);
  return {
    canvas,
    mode,
    hitTest: (x: number, y: number) => pick.current?.(x, y),
  };
}
