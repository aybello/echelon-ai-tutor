// One process diagram for the four guide pages. On a wide screen the steps
// snake across four columns. On a phone they run down the page as a list, so
// every label is full-size text and nothing scrolls sideways.

import { type CSSProperties, useEffect, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { svgButtonProps } from "@/lib/svgButton";
import "./SnakeProcessMap.css";

export type SnakeStep = { id: string; num: number; label: string; icon: string; color: string; bg: string };

export type SnakeProcessMapProps = {
  steps: readonly SnakeStep[];
  /** What flows between each pair of steps: two short lines split by "\n". */
  pipeLabels: readonly string[];
  /** Where the last step leads, e.g. "Safe drinking water". */
  outcome: string;
  /** Accessible name of the diagram. */
  name: string;
  onStepClick: (stepId: string) => void;
  activeStepId?: string;
};

const COLS = 4;
const PAD = 16;
const HGAP = 92; // room for a connector label between two cards
const MIN_CARD = 132;
/** Below this width the four-column diagram cannot keep its labels readable. */
export const SNAKE_MIN_WIDTH = PAD * 2 + COLS * MIN_CARD + (COLS - 1) * HGAP;
const VGAP = 76;
const SH = 136;
const INK = "#0F172A";
const MUTED = "#475569";

/** Card width that fills the available width, within readable limits. */
export function snakeCardWidth(width: number): number {
  return Math.max(MIN_CARD, Math.min(176, Math.floor((width - PAD * 2 - HGAP * (COLS - 1)) / COLS)));
}

/** Split a step name over two lines when it is too long for one. */
export function snakeLabelLines(label: string): string[] {
  const words = label.split(" ");
  if (label.length <= 15 || words.length < 2) return [label];
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(" "), words.slice(mid).join(" ")];
}

function Snake({ steps, pipeLabels, outcome, onStepClick, activeStepId, width }: SnakeProcessMapProps & { width: number }) {
  const sw = snakeCardWidth(width);
  const totalW = PAD * 2 + COLS * sw + (COLS - 1) * HGAP;
  const rows = Math.ceil(steps.length / COLS);
  const totalH = PAD * 2 + rows * SH + (rows - 1) * VGAP + 30;
  const pos = (idx: number) => {
    const row = Math.floor(idx / COLS);
    const col = row % 2 === 0 ? idx % COLS : COLS - 1 - (idx % COLS);
    return { x: PAD + col * (sw + HGAP), y: PAD + row * (SH + VGAP), row };
  };
  const connectors = steps.slice(0, -1).map((step, i) => {
    const from = pos(i);
    const to = pos(i + 1);
    const [first = "", second = ""] = (pipeLabels[i] ?? "").split("\n");
    if (from.row === to.row) {
      const leftToRight = from.row % 2 === 0;
      const x1 = leftToRight ? from.x + sw : from.x;
      const x2 = leftToRight ? to.x : to.x + sw;
      const cy = from.y + SH / 2;
      return { id: step.id, color: step.color, first, second, d: `M${x1},${cy} L${x2},${cy}`, labelX: (x1 + x2) / 2, labelY: cy - 30 };
    }
    const x1 = from.x + sw / 2;
    const x2 = to.x + sw / 2;
    const midY = from.y + SH + VGAP / 2;
    return { id: step.id, color: step.color, first, second, d: `M${x1},${from.y + SH} L${x1},${midY} L${x2},${midY} L${x2},${to.y}`, labelX: (x1 + x2) / 2, labelY: midY - 1 };
  });
  const last = pos(steps.length - 1);

  return (
    <svg className="snake-map__svg" viewBox={`0 0 ${totalW} ${totalH}`} width={totalW} height={totalH} xmlns="http://www.w3.org/2000/svg">
      <defs>
        {connectors.map(c => (
          <marker key={c.id} id={`snake-arrow-${c.id}`} markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
            <path d="M0,0.5 L5,3 L0,5.5 Z" fill={c.color} />
          </marker>
        ))}
      </defs>

      {connectors.map(c => (
        <g key={c.id}>
          <path d={c.d} stroke="#E2E8F0" strokeWidth={7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d={c.d} stroke={c.color} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round"
            strokeDasharray="9 6" className="snake-map__pipe" markerEnd={`url(#snake-arrow-${c.id})`} opacity={0.82} />
          {c.first && (
            <g>
              <rect x={c.labelX - 43} y={c.labelY - 17} width={86} height={34} rx={10} fill="#fff" stroke={c.color} strokeWidth={1.2} />
              <text x={c.labelX} y={c.second ? c.labelY - 2 : c.labelY + 4} textAnchor="middle" fontSize={11} fill={INK} fontWeight={700}>{c.first}</text>
              {c.second && <text x={c.labelX} y={c.labelY + 11} textAnchor="middle" fontSize={11} fill={MUTED} fontWeight={600}>{c.second}</text>}
            </g>
          )}
        </g>
      ))}

      {steps.map((step, i) => {
        const { x, y } = pos(i);
        const active = activeStepId === step.id;
        const lines = snakeLabelLines(step.label);
        return (
          <g key={step.id} {...svgButtonProps(step.label, active, () => onStepClick(step.id))}
            className="snake-map__node process-label-button" transform={`translate(${x},${y})`}>
            {active && <rect x={-5} y={-5} width={sw + 10} height={SH + 10} rx={22} fill="none" stroke={step.color} strokeWidth={3} opacity={0.4} />}
            <rect className="snake-map__card" x={0} y={0} width={sw} height={SH} rx={18}
              fill={active ? step.bg : "#FFFFFF"} stroke={active ? step.color : "#E2E8F0"} strokeWidth={active ? 2.5 : 1.5} />
            <rect x={9} y={9} width={26} height={20} rx={10} fill={step.color} />
            <text x={22} y={23.5} textAnchor="middle" fontSize={12} fill="#fff" fontWeight={800}>{step.num}</text>
            <text x={sw / 2} y={60} textAnchor="middle" fontSize={30} aria-hidden>{step.icon}</text>
            {lines.map((line, n) => (
              <text key={n} x={sw / 2} y={(lines.length === 1 ? 88 : 81) + n * 16} textAnchor="middle" fontSize={13} fontWeight={700} fill={INK}>{line}</text>
            ))}
            <text x={sw / 2} y={SH - 10} textAnchor="middle" fontSize={11} fill={MUTED} fontWeight={600}>Open step →</text>
          </g>
        );
      })}

      <text x={last.x + sw / 2} y={last.y + SH + 22} textAnchor="middle" fontSize={12} fill="#047857" fontWeight={700}>→ {outcome}</text>
    </svg>
  );
}

function StepList({ steps, pipeLabels, outcome, onStepClick, activeStepId }: SnakeProcessMapProps) {
  return (
    <>
      <ol className="snake-map__list">
        {steps.map((step, i) => (
          <li key={step.id} style={{ "--tone": step.color, "--tint": step.bg } as CSSProperties}>
            <button type="button" className="snake-map__step" aria-pressed={activeStepId === step.id} onClick={() => onStepClick(step.id)}>
              <span className="snake-map__num">{step.num}</span>
              <span className="snake-map__icon" aria-hidden>{step.icon}</span>
              <span className="snake-map__label">{step.label}</span>
              <ChevronRight size={18} aria-hidden />
            </button>
            {i < steps.length - 1 && (
              <p className="snake-map__flow"><span aria-hidden>↓</span>{(pipeLabels[i] ?? "").replace("\n", " ")}</p>
            )}
          </li>
        ))}
      </ol>
      <p className="snake-map__outcome"><span aria-hidden>↓ </span>{outcome}</p>
    </>
  );
}

export default function SnakeProcessMap(props: SnakeProcessMapProps) {
  const box = useRef<HTMLDivElement>(null);
  // Start from the window so a phone never paints the wide diagram first.
  const [width, setWidth] = useState(() => (typeof window === "undefined" ? 1024 : Math.min(window.innerWidth - 48, 1152)));
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const measure = () => setWidth(Math.round(element.getBoundingClientRect().width));
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={box} className="snake-map" role="group" aria-label={props.name}>
      {width >= SNAKE_MIN_WIDTH ? <Snake {...props} width={width} /> : <StepList {...props} />}
    </div>
  );
}
