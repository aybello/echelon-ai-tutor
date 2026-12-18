import { useId } from "react";

/** Section through the inlet, wet well and pressurized discharge. */
export default function CollectionLiftStation() {
  const prefix = useId();
  const id = (name: string) => `${prefix}-${name}`;
  const paint = (name: string) => `url(#${id(name)})`;

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 340 145"
      width="100%"
      preserveAspectRatio="xMidYMid meet"
      style={{ display: "block", height: "auto" }}
    >
      <defs>
        <linearGradient id={id("earth")} x2="0" y2="1">
          <stop stopColor="#9e8068" />
          <stop offset=".23" stopColor="#dfb58a" />
          <stop offset="1" stopColor="#b18a70" />
        </linearGradient>
        <linearGradient id={id("concrete")} x2=".15" y2="1">
          <stop stopColor="#536784" />
          <stop offset=".38" stopColor="#95aac2" />
          <stop offset="1" stopColor="#445b79" />
        </linearGradient>
        <linearGradient id={id("water")} x2="0" y2="1">
          <stop stopColor="#36c6ee" />
          <stop offset=".65" stopColor="#1381ce" />
          <stop offset="1" stopColor="#144790" />
        </linearGradient>
        <linearGradient id={id("motor")}>
          <stop stopColor="#0a315e" />
          <stop offset=".18" stopColor="#247bc1" />
          <stop offset=".31" stopColor="#48a9e0" />
          <stop offset=".55" stopColor="#166ab6" />
          <stop offset=".85" stopColor="#08396b" />
          <stop offset="1" stopColor="#071f4e" />
        </linearGradient>
        <linearGradient id={id("steel")}>
          <stop stopColor="#426285" />
          <stop offset=".26" stopColor="#f5ffff" />
          <stop offset=".48" stopColor="#b0cfe4" />
          <stop offset=".78" stopColor="#577699" />
          <stop offset="1" stopColor="#384966" />
        </linearGradient>
        <linearGradient id={id("main")} x2="0" y2="1">
          <stop stopColor="#194678" />
          <stop offset=".2" stopColor="#40a4e6" />
          <stop offset=".34" stopColor="#79d3fc" />
          <stop offset=".55" stopColor="#2987d0" />
          <stop offset="1" stopColor="#0b396f" />
        </linearGradient>
        <linearGradient id={id("sewer")} x2="0" y2="1">
          <stop stopColor="#617690" />
          <stop offset=".14" stopColor="#e5eff7" />
          <stop offset=".35" stopColor="#ffffff" />
          <stop offset=".68" stopColor="#9baec3" />
          <stop offset="1" stopColor="#536481" />
        </linearGradient>
        <pattern id={id("gravel")} width="43" height="26" patternUnits="userSpaceOnUse">
          <path fill="#794e43" opacity=".29" d="m4 6 3-2 4 2-2 2H5Zm23 11 3-1 2 2-4 1ZM13 22l1-2 3 1-2 2Z" />
          <path fill="#ffe0b2" opacity=".64" d="m13 14 2-2 5 1-1 2Zm22-9 2-1 3 1-1 2Z" />
          <path stroke="#895e4e" opacity=".5" d="m2 17 2-1m19-9h2m10 16 2-1" />
        </pattern>
        <g id={id("tree")}>
          <ellipse cx="4" cy="-1" rx="10" ry="2.7" fill="#276451" opacity=".36" />
          <path d="M0 0v-10" stroke="#745647" strokeWidth="2" />
          <path d="M-7-10Q-8-16 0-25q6 5 8 14 1 7-8 7-7 0-7-6" fill="#16805f" />
          <path d="M0-25q-7 8-7 15 0 4 6 5 5-7 1-20" fill="#2eb27b" />
          <path d="M0-25q-5 6-6 13 5-2 6-13" fill="#88d979" />
        </g>
        <g id={id("hatch")}>
          <path d="M0 0h38l20-9v-2H20L0-2Z" fill="#4e6988" />
          <path d="M0-2h38l20-9H20Z" fill="#becfe2" stroke="#6886a4" strokeWidth=".8" />
          <path d="M3-3h33l16-7H20Z" fill="#dfedfa" />
          <path d="m19-2 20-9M5-3h6m18 0h6m-9-4h5" stroke="#587897" strokeWidth="1.2" />
        </g>
        <g id={id("pump")}>
          <ellipse cx="4" cy="0" rx="18" ry="3.8" fill="#051d50" opacity=".5" />
          {/* Guide rails, flexible supply cable and discharge elbow. */}
          <path d="M-6-60v53M5-60v53" stroke="#415479" strokeWidth="2.7" />
          <path d="M-6.5-60v53M4.5-60v53" stroke="#deefff" strokeWidth="1" />
          <path d="M-13-60q-2 10 2 18t7 15" fill="none" stroke="#132d51" strokeWidth="1.6" />
          <path d="M5-7h9q6 0 6-6v-35" fill="none" stroke="#123461" strokeWidth="7.6" />
          <path d="M5-7h9q6 0 6-6v-35" fill="none" stroke="#3295df" strokeWidth="5.5" />
          <path d="M5-9h9q4 0 4-4v-35" fill="none" stroke="#91ddff" strokeWidth="1.3" />
          <path d="M16-39h8l1 3-2 3h-6l-2-3Z" fill={paint("steel")} stroke="#264768" />
          <path d="M15-46h10m-10 6h10m-10 8h10m-10 12h10" stroke="#14355d" strokeWidth="2" />
          <path d="M16-43h8m-4 0 6-3" stroke="#ff973c" strokeWidth="2.6" strokeLinecap="round" />
          {/* Motor and volute with a gap under the intake. */}
          <path d="M-8 0v-7H8v7M-5-28v-2q0-2 2-2h6q2 0 2 2v2" fill="none" stroke="#102751" strokeWidth="2.6" />
          <rect x="-8" y="-28" width="16" height="20" rx="3" fill={paint("motor")} stroke="#102c5d" />
          <ellipse cy="-27" rx="7.5" ry="2.3" fill="#60c0f4" />
          <path d="M-6-21v8m3-8v8m3-8v8m3-8v8m3-8v8" stroke="#082e62" opacity=".75" strokeWidth="1.3" />
          <path d="M-10-8q0-4 10-4t11 4v3q-1 3-11 3t-10-3Z" fill={paint("motor")} stroke="#0a2855" />
          <path d="M-8-24q8 2 16 0M-10-9q8 2 19 0" fill="none" stroke="#f4af47" strokeWidth="1.7" />
          <path d="M-6-6h5" stroke="#8ecff5" strokeLinecap="round" />
        </g>
      </defs>

      <rect width="340" height="145" fill="#EAF2FE" />
      {/* A shallow axonometric projection keeps both pumps visible at sidebar size. */}
      <g transform="matrix(1 .1 0 1 0 0)">
        <path d="M8 108h277l49-22v6l-48 22H19Z" fill="#c5d6ed" />
        <path d="M8 30h278v79H8Z" fill={paint("earth")} />
        <path d="M8 72q34-6 78 4t137-3l63 3v33H8Z" fill="#ad8067" opacity=".35" />
        <path d="M8 96q32-8 80-4t120-1l78 4v14H8Z" fill="#996f5f" opacity=".5" />
        <path d="M8 30h278v79H8Z" fill={paint("gravel")} />
        <path d="M286 30 334 8v79l-48 22Z" fill="#996d56" />
        <path d="M286 76l48-25v36l-48 22Z" fill="#805747" opacity=".57" />
        <path d="M286 30 334 8v79l-48 22Z" fill={paint("gravel")} opacity=".7" />
        <path d="M8 29h278l48-22v4l-48 22H8Z" fill="#538e62" />
        <path d="M8 29h278l48-22H56Z" fill="#91cf88" />
        <path d="M230 29h50l48-22h-50Z" fill="#deecf2" />
        <path d="M235 29h40l48-22h-40Z" fill="#536984" />
        <path d="M235 29h40v6h-40Z" fill="#314763" />
        <path d="m255 29 48-22" stroke="#fff8cd" strokeWidth="1.4" strokeDasharray="9 6" />
        <path d="m239 29 48-22m-16 22 48-22" stroke="#b7cbe1" strokeWidth=".7" />
        <use href={`#${id("tree")}`} transform="translate(69 15) scale(.72)" />
        <use href={`#${id("tree")}`} transform="translate(48 24)" />
        <use href={`#${id("tree")}`} transform="translate(80 24) scale(.62)" />
        <use href={`#${id("tree")}`} transform="translate(268 9) scale(.9)" />

        {/* Reinforced wet well, access slab and electrical cabinet. */}
        <path d="M86 29h140v82H86Z" fill="#91a4bf" />
        <path d="M88 31h136v78H88Z" fill="#d8e6f1" />
        <path d="M96 36h120v66H96Z" fill={paint("concrete")} />
        <path d="M96 36h26v54l-26 12Z" fill="#405979" />
        <path d="M96 36h120v5H111L96 48Z" fill="#15294e" opacity=".45" />
        <path d="M86 29h140l35-16H121Z" fill="#eff7ff" stroke="#98adc4" />
        <path d="M86 29h140v6H86Z" fill="#bacfe1" />
        <use href={`#${id("hatch")}`} x="105" y="27" />
        <use href={`#${id("hatch")}`} x="158" y="27" />
        <path d="M106 23v-9q0-5 4-5t4 5" fill="none" stroke="#3d526f" strokeWidth="3.5" />
        <ellipse cx="106" cy="23" rx="4" ry="1.4" fill="#6c819e" />
        <path d="M212 19h25l10-4h-28Z" fill="#839ebb" opacity=".55" />
        <path d="M212 19h19l8-4V-2l-8 3h-19Z" fill="#546c8a" />
        <path d="M212 19V1h19v18Z" fill="#edf6ff" stroke="#96acc1" />
        <path d="M212 1l8-3h19l-8 3Z" fill="#fff" />
        <path d="M215 4h8v4h-8Z" fill="#344f71" />
        <circle cx="227" cy="6" r="1.35" fill="#28bb78" />
        <path d="M216 12h8m-8 2h8m3-4v4" stroke="#6f89a7" strokeWidth="1.2" />

        {/* Inlet and free water surface. */}
        <path d="M96 67h120v35H96Z" fill={paint("water")} />
        <path d="M96 67l26-12h94v12Z" fill="#6fdefb" />
        <path d="M96 102l26-12h94v12Z" fill="#073878" opacity=".5" />
        <path d="M9 43 108 46v13L9 56Z" fill="#3d384b" opacity=".4" />
        <path d="M7 41 108 44v13L7 54Z" fill={paint("sewer")} stroke="#53677d" strokeWidth=".7" />
        <ellipse cx="7" cy="47.5" rx="3.3" ry="6.5" fill="#234265" stroke="#b8ccdb" strokeWidth="1.5" />
        <path d="M5 48h4q-2 8-4 0" fill="#55ccf7" />
        {[30, 70, 93].map((x) => (
          <path key={x} transform={`translate(${x} ${x * .03})`} d="M0 41h4v13H0Z" fill={paint("sewer")} stroke="#526987" strokeWidth=".8" />
        ))}
        <ellipse cx="108" cy="50.5" rx="3" ry="6.4" fill="#193858" stroke="#d4e4ef" />
        <ellipse cx="116" cy="62" rx="10" ry="2.7" fill="#ccf9ff" />
        <path d="M106 51h4q8 1 10 11h-8q-2-5-5-6Z" fill="#249ddd" />
        <path d="M107 51q8 0 11 11m-9-8q4 2 5 6m-7 3h4" stroke="#f1ffff" strokeWidth="1.3" fill="none" />
        <path d="M101 66h24m13-5h22m10 3h14m8-6h16m-58 12h13m-58 3h5m-9 3h3" stroke="#bff6ff" strokeLinecap="round" strokeWidth="1.15" />

        <use href={`#${id("pump")}`} x="130" y="96" />
        <use href={`#${id("pump")}`} x="181" y="96" />
        <path d="M96 67h120v35H96Z" fill="#0284d8" opacity=".12" />
        <g fill="#a3eeff">
          <circle cx="110" cy="81" r="1" />
          <circle cx="113" cy="77" r=".75" />
          <circle cx="115" cy="86" r=".75" />
          <circle cx="162" cy="79" r=".9" />
          <circle cx="165" cy="82" r=".6" />
        </g>
        <path d="M96 67h120" stroke="#b5f6ff" opacity=".75" />
        {/* Both risers join a common pressure main above the wet well water line. */}
        <path d="M226 47h62l21-10h-83Z" fill="#744a3f" opacity=".32" />
        <path d="M150 48q0-8 8-8h171" fill="none" stroke="#243e61" strokeWidth="8.6" />
        <path d="M150 48q0-8 8-8h171" fill="none" stroke="#2484d4" strokeWidth="6.5" />
        <path d="M148.5 48q0-9.5 9.5-9.5h171" fill="none" stroke="#9ee5ff" strokeWidth="1.5" />
        <path d="M201 48v-8" stroke="#2484d4" strokeWidth="6.5" />
        <path d="M199.5 48v-7" stroke="#9ee5ff" strokeWidth="1.5" />
        {[162, 195, 207, 222, 271, 309].map((x) => (
          <rect key={x} x={x} y="35" width="4" height="10" rx=".7" fill={paint("main")} stroke="#183a68" strokeWidth=".9" />
        ))}
        <ellipse cx="329" cy="40" rx="2.2" ry="4" fill="#0c2d50" stroke="#649dd0" />
      </g>
    </svg>
  );
}
