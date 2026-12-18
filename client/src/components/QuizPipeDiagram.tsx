import React, { useId } from "react";

interface PipeProps {
  diameter: number;
  length?: number;
  flow?: number;
  moving: boolean;
}

// Orthographic end faces all share the same foreshortening. The axial cut
// exposes the full water column without suggesting an open-channel surface.
const ratio = 0.55;
const radius = 43;
const bore = 36;
const span = 307;
const bolts = Array.from({ length: 12 }, (_, i) => {
  const angle = ((i + 0.5) * Math.PI) / 6;
  return { x: Math.cos(angle) * 50.5 * ratio, y: Math.sin(angle) * 50.5 };
});

function sleeve(x: number, width: number, r: number) {
  const arc = `a${r * ratio} ${r} 0 0 1 0`;
  return `M${x} ${-r} h${width} ${arc} ${2 * r} h${-width} ${arc} ${-2 * r}Z`;
}

export default function QuizPipeDiagram({
  diameter,
  length,
  flow,
  moving,
}: PipeProps) {
  const id = "pipe" + useId().replace(/[^a-z0-9_-]/gi, "");
  if (length == null && flow == null) return null;
  const paint = (name: string) => `url(#${id}-${name})`;
  const volume = length != null;
  const measurement = volume ? `${length} m` : `${flow} m³/s`;
  const quantity = volume ? "Length" : "Flow rate";
  const travel = id + "-travel";
  const flange = (x: number) => (
    <g transform={`translate(${x} 0)`}>
      <path d={sleeve(0, 15, 58)} fill={paint("steel")} stroke="#31465c" />
      <path d="M3 -58h11M3 58h11" stroke="#b6c5d3" />
      <ellipse
        cx="0"
        cy="0"
        rx={58 * ratio}
        ry="58"
        fill={paint("face")}
        stroke="#50627c"
      />
      <ellipse rx={56.5 * ratio} ry="56.5" fill="none" stroke="#ebf5ff" />
      <ellipse
        rx={45 * ratio}
        ry="45"
        fill="none"
        stroke="#62758b"
        strokeWidth="2"
      />
      {bolts.map(({ x: bx, y }, i) => (
        <g key={i} transform={`translate(${bx} ${y}) scale(${ratio} 1)`}>
          <circle r="5.2" fill="#43586d" />
          <path d="M-7 -3.8H2L4 0 2 3.8H-7Z" fill={paint("steel")} />
          <path
            d="M-10 0l2-3.8h4l2 3.8-2 3.8h-4Z"
            fill={paint("face")}
            stroke="#334862"
          />
          <circle cx="-6" r="1.6" fill="#4b617b" />
        </g>
      ))}
    </g>
  );

  return (
    <svg
      viewBox="0 0 440 240"
      width="100%"
      role="img"
      aria-label={`Full pipe cutaway. Inside diameter ${diameter} m. ${quantity} ${measurement}. Schematic, not to scale.`}
      style={{
        display: "block",
        maxWidth: 440,
        margin: "auto",
        height: "auto",
        fontFamily: "inherit",
      }}
    >
      <defs>
        <linearGradient id={id + "-steel"} x2="0" y2="1">
          <stop stopColor="#aabccc" />
          <stop offset=".07" stopColor="#ecf4fe" />
          <stop offset=".19" stopColor="#a3b6ca" />
          <stop offset=".31" stopColor="#fff" />
          <stop offset=".47" stopColor="#9caec2" />
          <stop offset=".66" stopColor="#617a97" />
          <stop offset=".86" stopColor="#2c415b" />
          <stop offset=".96" stopColor="#536d88" />
          <stop offset="1" stopColor="#8499aa" />
        </linearGradient>
        <linearGradient id={id + "-face"} x1="0" y1="0" x2=".75" y2="1">
          <stop stopColor="#fff" />
          <stop offset=".48" stopColor="#c0cede" />
          <stop offset="1" stopColor="#8297ae" />
        </linearGradient>
        <linearGradient id={id + "-water"} x2="0" y2="1">
          <stop stopColor="#1483b3" />
          <stop offset=".19" stopColor="#5bdbf3" />
          <stop offset=".38" stopColor="#23b9dd" />
          <stop offset=".77" stopColor="#0b75ba" />
          <stop offset="1" stopColor="#10488c" />
        </linearGradient>
        <radialGradient id={id + "-shadow"}>
          <stop stopColor="#2a4568" stopOpacity=".27" />
          <stop offset="1" stopColor="#507299" stopOpacity="0" />
        </radialGradient>
        <clipPath id={id + "-cut"}>
          <path d="M57 -32H269C239 -22 239 22 269 32H57C87 22 87 -22 57 -32Z" />
        </clipPath>
      </defs>
      {moving && flow != null && (
        <style>{`
        @media (prefers-reduced-motion: no-preference) {
          .${travel} { animation: ${travel} 3.6s linear infinite; }
          @keyframes ${travel} { to { transform: translateX(60px); } }
        }
      `}</style>
      )}
      <g transform="translate(71 134) rotate(-11)">
        <ellipse cx="154" cy="58" rx="204" ry="21" fill={paint("shadow")} />
        {flange(span - 15)}
        <path
          d={sleeve(0, span - 15, radius)}
          fill={paint("steel")}
          stroke="#425b77"
        />
        <path d="M42 -43H280M42 -40H277" stroke="#f5fbff" opacity=".75" />
        <path
          d="M56 -35H271C244 -27 244 27 271 35H56C82 25 82 -25 56 -35Z"
          fill="#d8eafa"
          stroke="#415875"
        />
        <g clipPath={paint("cut")}>
          <rect
            x="56"
            y={-bore}
            width="216"
            height={bore * 2}
            fill={paint("water")}
          />
          <g stroke="#d7fbff" opacity=".55" strokeLinecap="round">
            <path d="M56 -24H271M71 23H271" />
            <path
              d="M71 -20H116M140 -20H171M222 -20H262M97 18H172M205 18H230"
              strokeWidth="2"
            />
          </g>
          <g className={travel}>
            {[-17, 43, 103, 163, 223].map(x => (
              <g key={x} transform={`translate(${x})`} fill="#fff">
                <path d="M-17 -2H4V-8L18 0 4 8V2H-17Z" />
                <circle cx="-12" cy="12" r="1.8" opacity=".5" />
                <circle cx="9" cy="-14" r="1.5" opacity=".7" />
              </g>
            ))}
          </g>
        </g>
        {flange(0)}
        <ellipse
          rx={radius * ratio}
          ry={radius}
          fill={paint("steel")}
          stroke="#e6eff8"
        />
        <ellipse
          rx={bore * ratio + 1}
          ry={bore + 1}
          fill={paint("water")}
          stroke="#254e73"
          strokeWidth="2"
        />
        <ellipse
          rx={bore * ratio - 1}
          ry={bore - 1}
          fill="none"
          stroke="#9ee7fa"
        />
        <path d="M0 -35V35" stroke="white" strokeWidth="2" />
        <path d="M0 -36L-4 -25H4ZM0 36L-4 25H4Z" fill="white" />
        {volume && (
          <g stroke="#37577d" fill="#37577d">
            <path d="M0 61V79M307 61V79M0 73H307" />
            <path d="M0 73L10 70V76ZM307 73L297 70V76Z" />
          </g>
        )}
      </g>
      <g fill="none" stroke="#3c618c" strokeWidth="1.5">
        <path d="M64 99L55 57H74" />
        <circle cx="64" cy="99" r="2.5" fill="#fff" />
        <path d={volume ? "M317 161L327 177H362" : "M246 116L268 177H362"} />
        <circle
          cx={volume ? 317 : 246}
          cy={volume ? 161 : 116}
          r="3.5"
          fill="white"
        />
      </g>
      <g textAnchor="middle" fontSize="16" fontWeight="550" fill="#355173">
        <text x="83" y="21">
          Inside diameter
        </text>
        <text x="353" y="199">
          {quantity}
        </text>
        <g fill="#103653" fontSize="21" fontWeight="700">
          <text x="83" y="46">
            {diameter} m
          </text>
          <text x="353" y="225">
            {measurement}
          </text>
        </g>
      </g>
      <text x="13" y="232" fontSize="14" fill="#536b83">
        Schematic
      </text>
    </svg>
  );
}
