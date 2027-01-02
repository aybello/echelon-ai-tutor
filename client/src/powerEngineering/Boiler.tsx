import { useId, useState } from "react";

const points = [
  [
    "Steam drum",
    "Steam separates from the returning mixture above the water line. Liquid feeds the downcomer and steam leaves through the top outlet.",
  ],
  [
    "Downcomer",
    "Denser water flows down this unheated pipe. Its column weighs more than the mixture in the risers, driving circulation.",
  ],
  [
    "Lower drum",
    "The lower drum distributes water to the heated tubes. Solids can settle here. The blowdown connection is at the low point.",
  ],
  [
    "Heated risers",
    "Heat forms bubbles in the tubes. This lighter mixture of water and steam rises to the steam drum. More steam by volume lowers the average density.",
  ],
] as const;

export function BoilerDrawing({ active = -1 }: { active?: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const fill = (id: string) => "url(#" + uid + id + ")";
  const blue = "#1261b0",
    hot = "#ad4816",
    edge = "#153559";
  return (
    <svg
      viewBox="0 0 356 396"
      role="img"
      aria-labelledby={uid + "title " + uid + "desc"}
      className="pe-boiler"
    >
      <title id={uid + "title"}>Natural circulation water-tube boiler</title>
      <desc id={uid + "desc"}>
        Feedwater enters the upper drum. Water descends at left to the lower
        drum and rises through heated tubes at right. Steam leaves at the top. A
        blowdown connection is shown below the lower drum.
      </desc>
      <defs>
        <linearGradient id={uid + "drum"} x2="0" y2="1">
          <stop stopColor="#b5cde4" />
          <stop offset=".15" stopColor="#fff" />
          <stop offset=".6" stopColor="#edf5fd" />
          <stop offset="1" stopColor="#91aed3" />
        </linearGradient>
        <linearGradient id={uid + "water"} x2="0" y2="1">
          <stop stopColor="#92d2ff" />
          <stop offset="1" stopColor="#3189d9" />
        </linearGradient>
        <linearGradient id={uid + "tubes"} x2="0" y2="1">
          <stop stopColor="#ffe4ad" />
          <stop offset=".7" stopColor="#ffac59" />
          <stop offset="1" stopColor="#83c2ff" />
        </linearGradient>
        <pattern
          id={uid + "grid"}
          width="16"
          height="16"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="1" cy="1" r=".75" fill="#b9cde0" />
        </pattern>
        <marker
          id={uid + "flow"}
          markerWidth="7"
          markerHeight="7"
          orient="auto"
          refX="6"
          refY="3.5"
        >
          <path d="M0 0L7 3.5L0 7Z" fill={blue} />
        </marker>
      </defs>
      <rect width="356" height="396" fill={fill("grid")} />
      <g stroke={edge} strokeWidth="2">
        <path fill="#a8d5ff" d="M23 85H99V95H23" />
        <path fill="#f2f7fc" d="M206 20V74H218V20" />
        <path fill="#9ec9f8" d="M159 345V381H169V345" />
        <path d="M152 358L176 372V358L152 372Z" fill="white" />
        <path d="M94 94V303Q94 323 119 323" fill="none" strokeWidth="19" />
        <path
          d="M94 94V303Q94 323 119 323"
          fill="none"
          strokeWidth="15"
          stroke="#74b9f3"
        />
        <path
          d="M145 146H278V293H145Z"
          fill="#fff3e1"
          stroke="#daad7a"
          strokeDasharray="4 3"
        />
        {[158, 184, 210, 236].map(x => (
          <g key={x}>
            <path
              d={`M${x} 104V268Q${x} 291 ${x - 15} 308`}
              strokeWidth="15"
              fill="none"
            />
            <path
              d={`M${x} 104V268Q${x} 291 ${x - 15} 308`}
              strokeWidth="11"
              stroke={fill("tubes")}
              fill="none"
            />
            <path d={`M${x} 239v-25m-4 6l4-7 4 7`} stroke={hot} fill="none" />
            {[135, 156, 183, 196].map((y, i) => (
              <circle
                key={y}
                cx={x + (i % 2 ? 1 : -1)}
                cy={y}
                r={4 - i * 0.6}
                fill="#fff9e8"
                stroke="#b36420"
                strokeWidth=".85"
              />
            ))}
          </g>
        ))}
        <rect
          x="69"
          y="57"
          width="210"
          height="62"
          rx="31"
          fill={fill("drum")}
        />
        <path
          d="M76 88Q86 81 99 88T122 88T145 88T168 88T191 88T214 88T237 88T272 88A24 24 0 0 1 248 112H100A24 24 0 0 1 76 88Z"
          stroke={blue}
          strokeWidth="1"
          fill={fill("water")}
        />
        <rect
          x="87"
          y="301"
          width="171"
          height="46"
          rx="23"
          fill={fill("drum")}
        />
        <rect
          x="94"
          y="308"
          width="157"
          height="32"
          rx="16"
          stroke={blue}
          strokeWidth="1"
          fill={fill("water")}
        />
        <path
          d="M263 267C244 254 263 248 258 238Q268 243 268 252L273 246Q282 261 263 267"
          fill="#ee7422"
          stroke="#ba4814"
          strokeWidth="1"
        />
      </g>
      <g fill="none" stroke={blue} strokeWidth="2" markerEnd={fill("flow")}>
        <path d="M26 90H58" />
        <path d="M212 54V21" />
        <path d="M94 150V185" />
        <path d="M94 236V271" />
        <path d="M104 324H126" />
      </g>
      <g fill={edge} fontSize="14" fontWeight="600">
        <text x="222" y="31">
          Steam out
        </text>
        <text x="5" y="73">
          Feedwater
        </text>
        <text x="122" y="78">
          Steam drum
        </text>
        <text
          x="11"
          y="214"
          transform="rotate(-90 11 214)"
          textAnchor="middle"
          dx="0"
          dy="24"
        >
          Downcomer
        </text>
        <text
          x="304"
          y="195"
          transform="rotate(90 304 195)"
          textAnchor="middle"
        >
          Heated risers
        </text>
        <text x="138" y="329">
          Lower drum
        </text>
        <text x="184" y="372">
          Blowdown
        </text>
        <text x="282" y="280" fill={hot}>
          Furnace
        </text>
      </g>
      {[
        [174, 39],
        [62, 209],
        [72, 324],
        [270, 193],
      ].map(([x, y], i) => (
        <g key={i}>
          {i === active && <circle cx={x} cy={y} r="18" fill="#cae3ff" />}
          <circle
            cx={x}
            cy={y}
            r="12"
            stroke={edge}
            strokeWidth="1.3"
            fill={i === active ? "#1757b8" : "white"}
          />
          <text
            x={x}
            y={y + 5}
            textAnchor="middle"
            fill={i === active ? "white" : edge}
            fontSize="14"
            fontWeight="700"
          >
            {i + 1}
          </text>
        </g>
      ))}
    </svg>
  );
}

export function Boiler() {
  const [active, select] = useState(0);
  return (
    <div className="pe-layout">
      <figure className="pe-panel pe-figure">
        <BoilerDrawing active={active} />
        <figcaption>
          <span>Water</span>
          <span>Water + steam</span>
          <span>Steam</span>
        </figcaption>
      </figure>
      <section className="pe-panel pe-explore">
        <h3>Follow the flow</h3>
        <p>
          Heating creates a density difference that keeps water circulating
          through the tubes.
        </p>
        <div className="pe-steps">
          {points.map(([name, detail], i) => (
            <div key={name}>
              <button
                aria-expanded={active === i}
                onClick={() => select(active === i ? -1 : i)}
                type="button"
              >
                <b aria-hidden="true">{i + 1}</b>
                {name}
                <span aria-hidden>{i === active ? "−" : "+"}</span>
              </button>
              {active === i && <p>{detail}</p>}
            </div>
          ))}
        </div>
        <small>
          Flow diagram for study. Fittings and safeguards are omitted.
        </small>
      </section>
    </div>
  );
}
