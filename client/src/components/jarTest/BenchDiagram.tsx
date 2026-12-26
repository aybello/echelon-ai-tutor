import { useId } from "react";
import { evaluate, waters, type JarSettings } from "@shared/jarTest";

// A static elevation for devices that cannot create a WebGL context.
// The glass is transparent, so the shaft and paddle sit behind the liquid.
export default function BenchDiagram({
  settings,
  phase,
  selected,
}: {
  settings: JarSettings;
  phase: number;
  selected: number;
}) {
  const id = useId().replace(/:/g, "");
  const paint = (name: string) => `url(#${id}-${name})`;
  const { jars } = evaluate(settings);
  const raw = waters.find(w => w.id === settings.water)!.ntu;
  const raised = phase >= 2;
  return (
    <svg
      className="jt-diagram"
      aria-hidden="true"
      width="100%"
      height="100%"
      viewBox="0 0 820 320"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={`${id}-steel`}>
          <stop stopColor="#4a657d" />
          <stop offset=".17" stopColor="#b7cedb" />
          <stop offset=".38" stopColor="#fff" />
          <stop offset=".72" stopColor="#99b1c2" />
          <stop offset="1" stopColor="#395774" />
        </linearGradient>
        <linearGradient id={`${id}-housing`} x2="0" y2="1">
          <stop stopColor="#355472" />
          <stop offset=".13" stopColor="#203f60" />
          <stop offset="1" stopColor="#0a233d" />
        </linearGradient>
        <linearGradient id={`${id}-aluminum`} x2="0" y2="1">
          <stop stopColor="#f1f9fe" />
          <stop offset=".18" stopColor="#ccdae6" />
          <stop offset=".85" stopColor="#91a8ba" />
          <stop offset="1" stopColor="#627d94" />
        </linearGradient>
        <linearGradient id={`${id}-glass`}>
          <stop stopColor="#4b828e" stopOpacity=".4" />
          <stop offset=".05" stopColor="white" stopOpacity=".55" />
          <stop offset=".15" stopColor="white" stopOpacity=".07" />
          <stop offset=".74" stopColor="white" stopOpacity="0" />
          <stop offset=".93" stopColor="#307885" stopOpacity=".18" />
          <stop offset="1" stopColor="#e5ffff" stopOpacity=".75" />
        </linearGradient>
        <linearGradient id={`${id}-depth`} x2="0" y2="1">
          <stop stopColor="#fff" stopOpacity=".35" />
          <stop offset=".55" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#5b4328" stopOpacity=".17" />
        </linearGradient>
        <g id={`${id}-stand`}>
          <rect x="-7" y="61" width="14" height="204" fill={paint("steel")} />
          <rect
            x="-11"
            y="242"
            width="22"
            height="22"
            rx="3"
            fill={paint("steel")}
          />
          <rect x="-15" y="261" width="30" height="5" rx="2" fill="#456078" />
          <path d="M-11 247H11M-11 259H11" stroke="#607b90" />
        </g>
        <g id={`${id}-motor`}>
          <rect
            x="-16"
            y="9"
            width="32"
            height="18"
            rx="6"
            fill={paint("housing")}
          />
          <rect
            x="-21"
            y="14"
            width="42"
            height="21"
            rx="3"
            fill={paint("steel")}
          />
          <path
            d="M-21 18H21M-21 22H21M-21 26H21M-21 30H21"
            stroke="#476174"
            strokeWidth="1.8"
          />
          <rect x="-25" y="31" width="50" height="5" rx="1.5" fill="#152e46" />
          <rect
            x="-15"
            y="83"
            width="30"
            height="10"
            rx="3"
            fill={paint("steel")}
          />
          <rect
            x="-8"
            y="92"
            width="16"
            height="8"
            rx="2"
            fill={paint("housing")}
          />
          <path d="M-7 97H7" stroke="#7ea7bb" />
        </g>
        <g id={`${id}-screw`}>
          <circle r="3.5" fill={paint("steel")} stroke="#102e48" />
          <path d="M-1.7 1.7L1.7 -1.7" stroke="#2b4357" />
        </g>
        <path
          id={`${id}-beaker`}
          d="M-46 117V250C-46 267 46 267 46 250V117Q0 132 -46 117Z"
        />
        <path id={`${id}-fill`} d="M-44 149V248C-44 263 44 263 44 248V149Z" />
      </defs>

      {/* Support rails, feet and brushed metal platform. */}
      <ellipse
        cx="410"
        cy="302"
        rx="382"
        ry="12"
        fill="#1d3958"
        opacity=".11"
      />
      {[46, 774].map(x => (
        <g key={x} transform={`translate(${x} 0)`}>
          <rect x="-12" y="295" width="35" height="11" rx="3" fill="#172c41" />
          <use href={`#${id}-stand`} />
        </g>
      ))}
      <path d="M27 255H793L807 275H13Z" fill="#d9e7ef" stroke="#8ca9be" />
      <rect
        x="13"
        y="273"
        width="794"
        height="24"
        rx="4"
        fill={paint("aluminum")}
        stroke="#7893aa"
      />
      <path d="M19 277H801" stroke="white" opacity=".8" />
      <path d="M19 293H801" stroke="#5f7f98" />
      <path d="M19 42L30 31H790L801 42Z" fill="#516f8a" />
      <rect
        x="18"
        y="39"
        width="784"
        height="47"
        rx="5"
        fill={paint("housing")}
      />
      <path d="M19 79H801" stroke="#19c3b2" strokeWidth="3" />
      <path d="M27 42H793" stroke="#6e8ba2" />
      {[38, 782].map(x => (
        <g key={x}>
          <use href={`#${id}-screw`} x={x} y="59" />
          <use href={`#${id}-screw`} x={x} y="285" />
        </g>
      ))}

      {jars.map((jar, index) => {
        const active = selected === index;
        const progress = phase === 3 ? 1 : phase === 2 ? 0.6 : 0;
        const removed = progress * jar.settled;
        const sediment = removed * (4 + 8 * Math.min(1, raw / 120));
        const turbidity = raw * (1 - removed);
        const cloud = turbidity / (turbidity + 12);
        const particles = Math.round(18 * cloud);
        const size = phase === 0 ? 0.8 : 0.9 + 2.3 * jar.floc;

        return (
          <g key={index} transform={`translate(${110 + index * 120} 0)`}>
            <use href={`#${id}-motor`} />
            <rect
              x="-25"
              y="46"
              width="50"
              height="27"
              rx="7"
              fill={active ? "#0076a7" : "#0a2138"}
              stroke={active ? "#5ce8ff" : "#46627e"}
              strokeWidth={active ? 2 : 1}
            />
            <text
              y="66"
              fill="#fff"
              textAnchor="middle"
              fontFamily="system-ui, sans-serif"
              fontSize="18"
              fontWeight="700"
            >
              {index + 1}
            </text>

            <ellipse cy="261" rx="52" ry="9" fill="#385771" opacity=".2" />
            {active && (
              <g fill="none" stroke="#009de0">
                <rect
                  x="-54"
                  y="103"
                  width="108"
                  height="167"
                  rx="16"
                  strokeWidth="7"
                  opacity=".12"
                />
                <rect
                  x="-54"
                  y="103"
                  width="108"
                  height="167"
                  rx="16"
                  strokeWidth="2.5"
                />
              </g>
            )}
            <use href={`#${id}-beaker`} fill="#eaf9ff" fillOpacity=".42" />
            <ellipse
              cy="117"
              rx="46"
              ry="8"
              fill="#dbeef6"
              fillOpacity=".25"
              stroke="#7e9bab"
              strokeWidth="1.5"
            />
            <rect
              x="-2.8"
              y="99"
              width="5.6"
              height={raised ? 40 : 127}
              fill={paint("steel")}
            />
            <g transform={`translate(0 ${raised ? 135 : 222})`}>
              <path
                d="M-27 -8H27V8H-27Z"
                stroke="#4f7084"
                fill={paint("aluminum")}
              />
              <path d="M-25 -6H25" stroke="#f5ffff" />
              <rect
                x="-5"
                y="-9"
                width="10"
                height="18"
                rx="2"
                fill={paint("steel")}
              />
              <circle r="1.8" fill="#385268" />
            </g>

            <use href={`#${id}-fill`} fill="#9fe4e2" fillOpacity=".58" />
            <use
              href={`#${id}-fill`}
              fill="#c98937"
              fillOpacity={cloud * 0.92}
            />
            <use href={`#${id}-fill`} fill={paint("depth")} />
            <ellipse cy="149" rx="44" ry="6" fill="#b4ebee" />
            <ellipse cy="149" rx="44" ry="6" fill="#e6b76b" opacity={cloud} />
            {!raised && (
              <rect
                x="-2.8"
                y="141"
                width="5.6"
                height="9"
                fill={paint("steel")}
              />
            )}
            <path
              d="M-40 151Q0 159 40 151"
              fill="none"
              stroke="white"
              opacity=".85"
            />
            {Array.from({ length: particles }, (_, n) => (
              <circle
                key={n}
                cx={((n * 31 + index * 13) % 79) - 39}
                cy={161 + ((n * 19 + n * n * 11 + index * 17) % 76)}
                r={size * (0.55 + ((n * 7) % 13) / 19)}
                fill="#815122"
                opacity={0.35 + 0.35 * jar.floc}
              />
            ))}
            {sediment > 0 && (
              <path
                d={`M-44 248C-44 263 44 263 44 248v-${sediment}q-44 12 -88 0Z`}
                fill="#986331"
                opacity={Math.min(1, removed * 1.7)}
              />
            )}
            <use
              href={`#${id}-beaker`}
              fill={paint("glass")}
              stroke="#6b96a8"
              strokeWidth="1.6"
            />
            <path
              d="M-39 129V242M37 128V217"
              stroke="white"
              strokeWidth="3"
              opacity=".65"
              strokeLinecap="round"
            />
            <path
              d="M-46 117Q0 132 46 117"
              stroke="#f5ffff"
              strokeWidth="2"
              fill="none"
            />
            <path
              d="M31 151h-14M31 161h-7M31 171h-7M31 181h-7M31 191h-7M31 201h-14M31 211h-7M31 221h-7M31 231h-7M31 241h-7"
              stroke="#315e6f"
              strokeWidth="1.5"
              opacity=".8"
            />
          </g>
        );
      })}
    </svg>
  );
}
