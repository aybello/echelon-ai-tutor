import { useId, useState } from "react";
import type { PracticeVisual } from "../lib/practiceVisual";

type Basin = Extract<PracticeVisual["model"], { kind: "detention" }>;
type Point = [number, number, number];
type Pixel = [number, number];

export default function QuizBasin({
  model,
  moving,
}: {
  model: Basin;
  moving: boolean;
}) {
  const id = useId().replace(/[^a-z0-9]/gi, "");
  const paint = (name: string) => `url(#${id}-${name})`;
  const [angle, setAngle] = useState(29);
  const dimensions = model.dimensions;
  // An orthographic projection of the wetted box. Limit very long or shallow
  // aspect ratios so that all three dimensions stay legible on a phone.
  const L = 320;
  const W = dimensions
    ? Math.min(220, Math.max(92, (L * dimensions.width) / dimensions.length))
    : 154;
  const H = dimensions
    ? Math.min(102, Math.max(55, (L * dimensions.depth) / dimensions.length))
    : 82;
  const yaw = (angle * Math.PI) / 180;
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const scale = Math.min(
    420 / (L * c + W * s),
    232 / (H + 0.46 * (L * s + W * c))
  );
  const project = ([x, y, z]: Point): Pixel => [
    292 + scale * ((x - L / 2) * c - (y - W / 2) * s),
    173 + scale * (0.46 * ((x - L / 2) * s + (y - W / 2) * c) - (z - H / 2)),
  ];
  const points = (...vertices: Point[]) =>
    vertices.map(vertex => project(vertex).join(",")).join(" ");
  function dimension(from: Point, to: Point, offset: Pixel, label: string) {
    const [x, y] = project(from),
      [u, v] = project(to);
    const [a, b] = offset;
    const w = 16 + label.length * 8.2;
    return (
      <g>
        <path
          d={`M${x},${y} l${a},${b} l${u - x},${v - y} l${-a},${-b}`}
          stroke="#5983a8"
          fill="none"
          strokeWidth="1.25"
        />
        <g fill="#285780">
          <circle cx={x + a} cy={y + b} r="2.6" />
          <circle cx={u + a} cy={v + b} r="2.6" />
        </g>
        <g transform={`translate(${(x + u) / 2 + a} ${(y + v) / 2 + b})`}>
          <rect
            x={-w / 2}
            y="-13"
            width={w}
            height="26"
            rx="6"
            fill="white"
            stroke="#c4d7e9"
          />
          <text
            textAnchor="middle"
            y="5"
            fill="#113a65"
            fontSize="15"
            fontWeight="650"
          >
            {label}
          </text>
        </g>
      </g>
    );
  }
  function pipe(x: number) {
    const [a, b] = project([x, W / 2, H * 0.57]);
    const slope = (Math.atan2(0.46 * s, c) * 180) / Math.PI;
    return (
      <g transform={`translate(${a} ${b}) rotate(${slope})`}>
        <rect
          x="-32"
          y="-10"
          width="64"
          height="20"
          rx="2"
          fill={paint("steel")}
        />
        {[-20, 10].map(t => (
          <rect
            key={t}
            x={t}
            y="-14"
            width="5"
            height="28"
            rx="2"
            fill={paint("steel")}
            stroke="#516c81"
          />
        ))}
        <path
          d="M-9,-4 L-3,0 -9,4 M-2,-4 L4,0 -2,4"
          fill="none"
          stroke="#fff"
          strokeWidth="2.4"
        />
      </g>
    );
  }
  return (
    <>
      <svg
        className="pv-basin"
        viewBox="0 0 580 350"
        role="img"
        aria-label={`Basin with a working volume of ${model.volume} and steady flow of ${model.flow}`}
      >
        <defs>
          <linearGradient id={id + "-steel"} x2="0" y2="1">
            <stop stopColor="#395a78" />
            <stop offset=".26" stopColor="#9cb6c9" />
            <stop offset=".5" stopColor="#648298" />
            <stop offset="1" stopColor="#284662" />
          </linearGradient>
          <linearGradient id={id + "-side"} x2=".1" y2="1">
            <stop stopColor="#54cee5" />
            <stop offset=".85" stopColor="#168cbb" />
            <stop offset="1" stopColor="#0874a6" />
          </linearGradient>
          <linearGradient id={id + "-top"} x2="1" y2=".8">
            <stop stopColor="#12a2c8" />
            <stop offset=".48" stopColor="#78e0ec" />
            <stop offset="1" stopColor="#24accd" />
          </linearGradient>
          <filter
            id={id + "-blur"}
            x="-20%"
            y="-20%"
            width="140%"
            height="150%"
          >
            <feGaussianBlur stdDeviation="7" />
          </filter>
        </defs>
        <polygon
          points={points(
            [-7, -7, -14],
            [L + 7, -7, -14],
            [L + 7, W + 7, -14],
            [-7, W + 7, -14]
          )}
          fill="#3c7098"
          opacity=".23"
          filter={paint("blur")}
        />
        {pipe(-16)}
        <polygon
          points={points(
            [-9, -9, 0],
            [L + 9, -9, 0],
            [L + 9, W + 9, 0],
            [-9, W + 9, 0]
          )}
          fill="#c0d0df"
          stroke="#6f8ea9"
          strokeWidth="1.2"
        />
        <polygon
          points={points(
            [-9, W + 9, 0],
            [L + 9, W + 9, 0],
            [L + 9, W + 9, -9],
            [-9, W + 9, -9]
          )}
          fill="#829eb8"
        />
        <polygon
          points={points(
            [L + 9, W + 9, 0],
            [L + 9, -9, 0],
            [L + 9, -9, -9],
            [L + 9, W + 9, -9]
          )}
          fill="#486680"
        />
        <polygon
          points={points([0, 0, 0], [L, 0, 0], [L, 0, H + 12], [0, 0, H + 12])}
          fill="#85a3ba"
        />
        <polygon
          points={points([0, 0, 0], [0, W, 0], [0, W, H + 12], [0, 0, H + 12])}
          fill="#abc0d0"
        />
        <polygon
          points={points([0, 0, H], [L, 0, H], [L, W, H], [0, W, H])}
          fill={paint("top")}
        />
        {Array.from({ length: 7 }, (_, i) => (
          <polyline
            key={i}
            points={points(
              [0, ((i + 1) * W) / 8, H],
              [L, ((i + 1) * W) / 8, H]
            )}
            stroke="white"
            opacity={i % 2 ? 0.55 : 0.3}
            strokeWidth="1.8"
            fill="none"
            strokeDasharray="22 18 5 12 15 22"
            strokeLinecap="round"
            className={moving ? "pv-stream" : undefined}
          />
        ))}
        {[0.25, 0.5, 0.75].map(t => (
          <polyline
            key={t}
            points={points(
              [L * t - 14, W * 0.5 - 12, H],
              [L * t, W * 0.5, H],
              [L * t - 14, W * 0.5 + 12, H]
            )}
            fill="none"
            stroke="white"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
        <polygon
          points={points([0, W, 0], [L, W, 0], [L, W, H], [0, W, H])}
          fill={paint("side")}
        />
        <polygon
          points={points([L, 0, 0], [L, W, 0], [L, W, H], [L, 0, H])}
          fill="#127fac"
        />
        {Array.from({ length: 6 }, (_, j) => (
          <polyline
            key={j}
            points={points(
              [0, W, (H * (j + 0.5)) / 6],
              [L, W, (H * (j + 0.5)) / 6]
            )}
            fill="none"
            opacity=".48"
            stroke="#bcf6ff"
            strokeWidth="1.6"
            strokeDasharray="12 23 32 34"
            strokeDashoffset={j * 27}
            className={moving ? "pv-stream" : undefined}
          />
        ))}
        {(
          [
            [0, W],
            [L, W],
            [L, 0],
          ] as const
        ).map(([x, y]) => (
          <polyline
            key={x + y}
            points={points([x, y, 0], [x, y, H + 12])}
            stroke="#7799ad"
            strokeWidth="6"
          />
        ))}
        <polyline
          points={points([0, W, H], [L, W, H], [L, 0, H])}
          fill="none"
          stroke="#baf4ff"
          strokeWidth="2"
        />
        <polygon
          points={points(
            [0, 0, H + 12],
            [L, 0, H + 12],
            [L, W, H + 12],
            [0, W, H + 12]
          )}
          fill="none"
          stroke="#476580"
          strokeWidth="7"
          strokeLinejoin="round"
        />
        <polygon
          points={points(
            [0, 0, H + 14],
            [L, 0, H + 14],
            [L, W, H + 14],
            [0, W, H + 14]
          )}
          fill="none"
          stroke="#d6e3ec"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        {pipe(L + 23)}
        {dimensions && (
          <>
            {dimension(
              [0, W, 0],
              [L, W, 0],
              [-9, 27],
              dimensions.length + " " + dimensions.unit
            )}
            {dimension(
              [L, W, 0],
              [L, 0, 0],
              [24, 22],
              dimensions.width + " " + dimensions.unit
            )}
            {dimension(
              [0, W, 0],
              [0, W, H],
              [-41, -3],
              dimensions.depth + " " + dimensions.unit
            )}
          </>
        )}
      </svg>
      <label className="pv-angle">
        Rotate view
        <input
          type="range"
          min={16}
          max={68}
          value={angle}
          onChange={e => setAngle(Number(e.target.value))}
          aria-valuetext={angle + " degrees"}
        />
      </label>
    </>
  );
}
