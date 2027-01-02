import React, {
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import "./sketchPad.css";

export type Sketch = readonly (readonly (readonly [number, number])[])[];
type Stroke = Sketch[number];
type DrawingEvent = React.PointerEvent<SVGSVGElement>;

const MAX_STROKES = 128;
const MAX_STROKE_POINTS = 1_024;
const MAX_POINTS = 8_192;
const EMPTY: Stroke = [];

function isCoordinate(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 1
  );
}

export function isSketch(value: unknown): value is Sketch {
  if (!Array.isArray(value) || value.length > MAX_STROKES) return false;
  let total = 0;
  for (const stroke of value) {
    if (
      !Array.isArray(stroke) ||
      !stroke.length ||
      stroke.length > MAX_STROKE_POINTS
    )
      return false;
    total += stroke.length;
    if (total > MAX_POINTS) return false;
    for (const point of stroke) {
      if (
        !Array.isArray(point) ||
        point.length !== 2 ||
        !isCoordinate(point[0]) ||
        !isCoordinate(point[1])
      )
        return false;
    }
  }
  return true;
}

function coordinate(ratio: number) {
  return Math.round(Math.max(0, Math.min(1, ratio)) * 10_000) / 10_000;
}

function pointAt(event: DrawingEvent): Stroke[number] | null {
  const { left, top, width, height } =
    event.currentTarget.getBoundingClientRect();
  if (width <= 0 || height <= 0) return null;
  const x = coordinate((event.clientX - left) / width);
  const y = coordinate((event.clientY - top) / height);
  return isCoordinate(x) && isCoordinate(y) ? [x, y] : null;
}

// Consecutive coordinates after M are line segments. A zero-length segment
// with a round cap makes a single tap visible.
function path(stroke: Stroke) {
  return "M" + stroke.join(" ") + (stroke.length === 1 ? "h0" : "");
}

type Props = {
  value: Sketch;
  onChange: (next: Sketch) => void;
  readOnly?: boolean;
};

// Key by problem ID when reusing the pad across prompts.
export function SketchPad({ value, onChange, readOnly = false }: Props) {
  const hintId = useId();
  const [confirming, setConfirming] = useState(false);
  const [draft, setDraft] = useState<Stroke>(EMPTY);
  const active = useRef<{
    svg: SVGSVGElement;
    id: number;
    stroke: Stroke;
  } | null>(null);
  const saved = useMemo(
    () => (isSketch(value) ? value.map(path).join(" ") : null),
    [value]
  );
  const remaining =
    saved === null
      ? 0
      : MAX_POINTS - value.reduce((sum, line) => sum + line.length, 0);
  const limit = Math.min(remaining, MAX_STROKE_POINTS);
  const full = remaining < 1 || value.length >= MAX_STROKES;
  const enabled = !readOnly && !confirming && !full;

  const release = useCallback(() => {
    const current = active.current;
    active.current = null;
    if (current?.svg.hasPointerCapture(current.id)) {
      current.svg.releasePointerCapture(current.id);
    }
  }, []);

  // Reset on external replacement or locking, including during a drag.
  // Equivalent snapshots from a parent's timer tick can keep the live stroke.
  useLayoutEffect(() => {
    setDraft(EMPTY);
    setConfirming(false);
    return release;
  }, [saved, readOnly, release]);

  function begin(event: DrawingEvent) {
    if (!enabled || active.current || !event.isPrimary || event.button !== 0)
      return;
    const point = pointAt(event);
    if (!point) return;
    const svg = event.currentTarget;
    try {
      svg.setPointerCapture(event.pointerId);
    } catch {
      // The pointer may already have been cancelled by the platform.
      return;
    }
    const stroke = [point];
    active.current = { id: event.pointerId, svg, stroke };
    setDraft(stroke);
  }

  function move(event: DrawingEvent) {
    const current = active.current;
    if (
      !current ||
      current.id !== event.pointerId ||
      current.stroke.length >= limit
    )
      return;
    const point = pointAt(event);
    const last = current.stroke[current.stroke.length - 1];
    if (!point || (point[0] === last[0] && point[1] === last[1])) return;
    current.stroke = [...current.stroke, point];
    setDraft(current.stroke);
  }

  function finish(event: DrawingEvent) {
    const current = active.current;
    if (!current || current.id !== event.pointerId) return;
    const commit = enabled && event.type === "pointerup";
    if (commit) move(event);
    release();
    setDraft(EMPTY);
    if (commit) onChange([...value, current.stroke]);
  }

  if (saved === null) return <p role="alert">This sketch is unavailable.</p>;

  const count = value.length === 1 ? "1 stroke" : value.length + " strokes";
  const status = confirming
    ? "Clear all strokes?"
    : full
      ? "Sketch limit reached. Undo a stroke to make room."
      : draft.length === limit
        ? "Stroke limit reached. Lift to finish."
        : count;

  return (
    <div className="pe-sketch" role="group" aria-label="Sketch">
      {!readOnly && (
        <p id={hintId} className="pe-sketch__hint">
          Draw with a finger, pen or mouse. You can also describe your sketch
          and its labels in the answer field.
        </p>
      )}
      <svg
        className="pe-sketch__sheet"
        data-drawable={enabled}
        viewBox="0 0 1 1"
        preserveAspectRatio="none"
        role="img"
        aria-label={"Sketch, " + count}
        aria-describedby={readOnly ? undefined : hintId}
        onPointerDown={begin}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={finish}
        onLostPointerCapture={finish}
      >
        {saved && <path d={saved} vectorEffect="non-scaling-stroke" />}
        {draft.length > 0 && (
          <path d={path(draft)} vectorEffect="non-scaling-stroke" />
        )}
      </svg>
      {!readOnly && (
        <div className="pe-sketch__controls">
          <span role="status">{status}</span>
          <button
            type="button"
            disabled={!value.length || draft.length > 0}
            onClick={() => {
              setConfirming(false);
              onChange(confirming ? [] : value.slice(0, -1));
            }}
          >
            {confirming ? "Clear all" : "Undo"}
          </button>
          <button
            type="button"
            disabled={!value.length || draft.length > 0}
            onClick={() => setConfirming(!confirming)}
          >
            {confirming ? "Cancel" : "Clear"}
          </button>
        </div>
      )}
    </div>
  );
}
