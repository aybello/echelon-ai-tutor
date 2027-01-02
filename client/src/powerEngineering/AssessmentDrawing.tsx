import {
  type ReactNode,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Maximize, Minus, Plus } from "lucide-react";
import type { assessmentFigure } from "../../../server/powerEngineering/assessmentFigure";
import "./assessmentDrawing.css";

type Loader = (
  signal: AbortSignal
) => Promise<ReturnType<typeof assessmentFigure>>;
type Props = { scopeKey: string; load: Loader; children?: ReactNode };
type Picture = {
  url: string;
  description: string;
  ratio: number;
  onError: () => void;
};
const scales = [1, 1.5, 2, 3, 4];

// The host binds the key to the learner, grant, paper, version and item.
// A changed key replaces the subtree before the next frame, even mid-load.
export function AssessmentDrawing({ scopeKey, ...props }: Props) {
  if (!scopeKey.trim()) return null;
  return <Drawing key={scopeKey} {...props} />;
}

function Drawing({ load, children }: Omit<Props, "scopeKey">) {
  const [attempt, retry] = useState(0);
  const [picture, setPicture] = useState<Picture | "error" | null>(null);
  const status = useRef<HTMLDivElement>(null);
  // An unrelated parent render (e.g. the exam clock) must not restart the load.
  const request = useEffectEvent(load);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let url: string | undefined;
    function release() {
      if (url) URL.revokeObjectURL(url);
      url = undefined;
    }
    function fail() {
      if (signal.aborted) return;
      controller.abort();
      release();
      setPicture("error");
    }
    // An offline transport can remain pending even after abort. Expire both
    // the request and the decode, and ignore either if it finishes late.
    const timeout = window.setTimeout(fail, 15000);
    async function open() {
      try {
        const { image, description } = await request(signal);
        if (signal.aborted) return;
        if (
          !description.trim() ||
          !(image instanceof Uint8Array) ||
          ![137, 80, 78, 71, 13, 10, 26, 10].every((b, i) => image[i] === b)
        )
          throw new Error("Incomplete drawing");
        url = URL.createObjectURL(
          new Blob([new Uint8Array(image)], { type: "image/png" })
        );
        const probe = new Image();
        probe.src = url;
        await probe.decode();
        if (!signal.aborted && url)
          setPicture({
            url,
            description,
            ratio: probe.naturalWidth / probe.naturalHeight,
            onError: fail,
          });
      } catch {
        fail();
      } finally {
        window.clearTimeout(timeout);
      }
    }
    void open();
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
      release();
    };
  }, [attempt]);
  return (
    <>
      <div className="pe-drawing" ref={status} tabIndex={-1}>
        {picture === "error" ? (
          <div className="pe-drawing-status">
            <p role="alert">The drawing could not be loaded.</p>
            <button
              type="button"
              onClick={() => {
                status.current?.focus({ preventScroll: true });
                setPicture(null);
                retry(previous => previous + 1);
              }}
            >
              Try again
            </button>
          </div>
        ) : picture ? (
          <Viewer picture={picture} />
        ) : (
          <div className="pe-drawing-status" role="status">
            Loading drawing…
          </div>
        )}
      </div>
      {picture && picture !== "error" ? children : null}
    </>
  );
}

function Viewer({ picture }: { picture: Picture }) {
  const id = useId();
  const [level, setLevel] = useState(0);
  const pane = useRef<HTMLDivElement>(null);
  const center = useRef<[number, number]>([0.5, 0.5]);
  const scale = scales[level];
  function resize(next: number) {
    const box = pane.current;
    if (!box || next < 0 || next >= scales.length || next === level) return;
    center.current = [
      (box.scrollLeft + box.clientWidth / 2) / box.scrollWidth,
      (box.scrollTop + box.clientHeight / 2) / box.scrollHeight,
    ];
    setLevel(next);
  }
  useLayoutEffect(() => {
    const box = pane.current!;
    const [x, y] = center.current;
    box.scrollLeft = level ? x * box.scrollWidth - box.clientWidth / 2 : 0;
    box.scrollTop = level ? y * box.scrollHeight - box.clientHeight / 2 : 0;
  }, [level]);
  return (
    <figure>
      <figcaption>
        <strong>Drawing</strong>
        <div role="group" aria-label="Drawing size">
          <button
            type="button"
            aria-label="Zoom out"
            aria-disabled={!level}
            onClick={() => resize(level - 1)}
          >
            <Minus aria-hidden />
          </button>
          <output aria-label="Zoom level">{scale * 100}%</output>
          <button
            type="button"
            aria-label="Zoom in"
            aria-disabled={level === scales.length - 1}
            onClick={() => resize(level + 1)}
          >
            <Plus aria-hidden />
          </button>
          <button
            type="button"
            aria-label="Fit drawing"
            onClick={() => resize(0)}
          >
            <Maximize aria-hidden />
            Fit
          </button>
        </div>
      </figcaption>
      <div
        className="pe-drawing-view"
        ref={pane}
        tabIndex={0}
        role="region"
        aria-label="Drawing viewport"
      >
        <img
          src={picture.url}
          onError={picture.onError}
          alt="Assessment drawing"
          aria-describedby={id}
          style={{
            width: `min(${scale * 100}%, calc(var(--pe-view-height) * ${picture.ratio * scale}))`,
          }}
        />
      </div>
      <details>
        <summary>Drawing description</summary>
        <p id={id}>{picture.description}</p>
      </details>
    </figure>
  );
}
