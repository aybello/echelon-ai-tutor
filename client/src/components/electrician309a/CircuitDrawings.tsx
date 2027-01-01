import React, { useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useT } from "@/lib/siteLanguage";
import "./CircuitDrawings.css";

/**
 * Circuit drawings for Electrician 309A questions.
 *
 * Each drawing is laid out at a natural size (one unit is one CSS pixel) with
 * labels of 13 units or more, so text stays readable at every screen width.
 * Parts are drawn over continuous wires: a part clears the wire behind it, so
 * its terminals always meet the conductor.
 */

// ---------------------------------------------------------------- primitives

type At = { x: number; y: number };
/** `v` turns a two-terminal part so that it sits on a vertical wire. */
type Part = At & { v?: boolean };

const place = ({ x, y, v }: Part, turn = 0) => `translate(${x} ${y}) rotate(${(v ? 90 : 0) + turn})`;

/** Conductor through a list of points, for example "20,40 80,40 80,90". */
function W({ p, kind = "line" }: { p: string; kind?: "line" | "dash" | "bus" | "thin" }) {
  return <polyline className={`cd-${kind}`} points={p} />;
}

/** Joined connection. */
function Dot({ x, y }: At) {
  return <circle className="cd-solid" cx={x} cy={y} r="4" />;
}

/** Open terminal. */
function Term({ x, y }: At) {
  return <circle className="cd-body" cx={x} cy={y} r="4" />;
}

/** Numbered test point, sitting on the conductor it names. */
function Point({ x, y, n }: At & { n: number }) {
  return (
    <g data-test-point={n}>
      <circle className="cd-point" cx={x} cy={y} r="11" />
      <text className="cd-point-number" x={x} y={y + 4.5} textAnchor="middle">{n}</text>
    </g>
  );
}

function T({ x, y, at = "middle", small, sign, fault, children }: At & {
  at?: "start" | "middle" | "end"; small?: boolean; sign?: boolean; fault?: boolean; children: string;
}) {
  return (
    <text className={fault ? "cd-fault-label" : sign ? "cd-sign" : small ? "cd-small" : undefined} x={x} y={y} textAnchor={at}>{children}</text>
  );
}

/** NEMA contact: two bars, with a slash when it is normally closed. */
function Contact({ nc, ...at }: Part & { nc?: boolean }) {
  return (
    <g transform={place(at)}>
      <rect className="cd-gap" x="-5" y="-4" width="10" height="8" />
      <path className="cd-line" d="M-5,-10V10M5,-10V10" />
      {nc && <path className="cd-line" d="M-10,10L10,-10" />}
    </g>
  );
}

/** Momentary pushbutton: bar held off the terminals (NO) or across them (NC). */
function Pushbutton({ nc, ...at }: Part & { nc?: boolean }) {
  return (
    <g transform={place(at)}>
      <rect className="cd-gap" x="-14" y="-4" width="28" height="8" />
      <path className="cd-line" d={nc ? "M-19,5.5H19M0,5.5V-20" : "M-19,-10H19M0,-10V-24"} />
      <circle className="cd-body" cx="-14" cy="0" r="4" />
      <circle className="cd-body" cx="14" cy="0" r="4" />
    </g>
  );
}

/** Two-position switch or disconnect. Closed, its blade rests against the far terminal, so it does not pass for plain wire. */
function Switch({ closed, ...at }: Part & { closed?: boolean }) {
  return (
    <g transform={place(at)}>
      <rect className="cd-gap" x="-14" y="-4" width="28" height="8" />
      <path className="cd-line" d={closed ? "M-14,0L19,-5" : "M-14,0L11,-14"} />
      <circle className="cd-body" cx="-14" cy="0" r="3.5" />
      <circle className="cd-body" cx="14" cy="0" r="3.5" />
    </g>
  );
}

/** Circuit breaker. */
function Breaker(at: Part) {
  return (
    <g transform={place(at)}>
      <rect className="cd-gap" x="-13" y="-4" width="26" height="8" />
      <path className="cd-line" d="M-14,-6Q0,-19 14,-6" />
      <circle className="cd-body" cx="-13" cy="0" r="3" />
      <circle className="cd-body" cx="13" cy="0" r="3" />
    </g>
  );
}

function Fuse(at: Part) {
  return (
    <g transform={place(at)}>
      <rect className="cd-body" x="-16" y="-6" width="32" height="12" />
      <path className="cd-thin" d="M-16,0H16" />
    </g>
  );
}

/** Thermal overload heater: two interlocking hooks. */
function Heater(at: Part) {
  return (
    <g transform={place(at)}>
      <rect className="cd-gap" x="-13" y="-4" width="26" height="8" />
      <path className="cd-line" d="M-14,0A8,8 0 0 1 2,0M14,0A8,8 0 0 1 -2,0" />
    </g>
  );
}

/** Relay or contactor coil. */
function Coil({ x, y, name }: At & { name: string }) {
  return (
    <g>
      <circle className="cd-body" cx={x} cy={y} r="18" />
      <T x={x} y={y + 5}>{name}</T>
    </g>
  );
}

function Motor({ x, y }: At) {
  return (
    <g>
      <circle className="cd-body" cx={x} cy={y} r="28" />
      <T x={x} y={y + 5}>M</T>
    </g>
  );
}

function Luminaire({ x, y }: At) {
  return (
    <g>
      <circle className="cd-body" cx={x} cy={y} r="16" />
      <path className="cd-line" d={`M${x - 11.3},${y - 11.3}l22.6,22.6M${x + 11.3},${y - 11.3}l-22.6,22.6`} />
    </g>
  );
}

function Resistor(at: Part) {
  return (
    <g transform={place(at)}>
      <rect className="cd-gap" x="-21" y="-4" width="42" height="8" />
      <path className="cd-line" d="M-21,0L-17.5,-8L-10.5,8L-3.5,-8L3.5,8L10.5,-8L17.5,8L21,0" />
    </g>
  );
}

function Capacitor(at: Part) {
  return (
    <g transform={place(at)}>
      <rect className="cd-gap" x="-4" y="-4" width="8" height="8" />
      <path className="cd-line" d="M-4,-13V13M9,-13Q-1,0 9,13M4,0H9" />
    </g>
  );
}

/** Battery, with its positive (long) plate on the first terminal. */
function Battery(at: Part) {
  return (
    <g transform={place(at)}>
      <rect className="cd-gap" x="-10" y="-4" width="20" height="8" />
      <path className="cd-line" d="M-10,-15V15M-3.5,-8V8M3.5,-15V15M10,-8V8" />
    </g>
  );
}

/** Diode conducting from its first terminal to its second. */
function Diode({ turn = 0, ...at }: Part & { turn?: number }) {
  return (
    <g transform={place(at, turn)}>
      <path className="cd-solid" d="M-8,-9L8,0L-8,9Z" />
      <path className="cd-line" d="M8,-10V10" />
    </g>
  );
}

/** Winding between two points. Loops bulge to the left of the direction of travel. */
function Winding({ from, to, loops = 4 }: { from: [number, number]; to: [number, number]; loops?: number }) {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const size = Math.hypot(dx, dy) / loops;
  return (
    <g transform={`translate(${from[0]} ${from[1]}) rotate(${Math.atan2(dy, dx) * 180 / Math.PI})`}>
      <path className="cd-line" d={`M0,0${`a${size / 2},${size / 2} 0 0 1 ${size},0`.repeat(loops)}`} />
    </g>
  );
}

/** Connection to earth. The stem starts at x, y. */
function Ground({ x, y }: At) {
  return <path className="cd-line" d={`M${x},${y}v10M${x - 14},${y + 10}h28M${x - 9},${y + 16}h18M${x - 4},${y + 22}h8`} />;
}

/** Block with one to three centred lines of text. */
function Block({ x, y, w, h, lines = [], plain }: At & { w: number; h: number; lines?: string[]; plain?: boolean }) {
  return (
    <g>
      <rect className={plain ? "cd-body" : "cd-block"} x={x} y={y} width={w} height={h} rx="3" />
      {lines.map((line, i) => (
        <T key={line} x={x + w / 2} y={y + h / 2 + 5 + (i - (lines.length - 1) / 2) * 17}>{line}</T>
      ))}
    </g>
  );
}

/** Dashed outline: an enclosure, or a part containing other parts. */
function Outline({ x, y, w, h }: At & { w: number; h: number }) {
  return <rect className="cd-dash" x={x} y={y} width={w} height={h} rx="6" />;
}

/** Arrowhead pointing along `turn` degrees (0 is right, 90 is down). */
function Head({ x, y, turn = 0, measure }: At & { turn?: number; measure?: boolean }) {
  return <path className={measure ? "cd-measure-head" : "cd-solid"} transform={`translate(${x} ${y}) rotate(${turn})`} d="M0,0L-10,-5V5Z" />;
}

// ------------------------------------------------------------------ drawings

type Drawing = {
  id: string;
  title: string;
  /** Every connection in words, stated as drawn. Never says what it means for a question. */
  description: string;
  width: number;
  height: number;
  /** True when conductors cross without joining. */
  crossings?: boolean;
  art: ReactNode;
};

const poles = (xs: number[], draw: (x: number, i: number) => ReactNode) => xs.map((x, i) => <g key={x}>{draw(x, i)}</g>);

const DRAWINGS: readonly Drawing[] = [
  {
    id: "E01",
    title: "Three-wire start-stop control, 120 V",
    description:
      "A 120 volt control circuit drawn as one line down the page, from L1 at the top to N at the bottom. In order from L1: test point 1, Stop button PB1 (normally closed), test point 2, Start button PB2 (normally open), test point 3, coil M, test point 4, overload contact OL (normally closed), test point 5, then N. Seal-in contact M-1 (normally open) is connected in parallel with Start button PB2, from the point 2 side to the point 3 side.",
    width: 300,
    height: 468,
    art: (
      <>
        <W p="60,22 250,22" /><W p="60,448 250,448" />
        <W p="130,22 130,448" />
        <W p="130,156 210,156 210,232 130,232" />
        <Dot x={130} y={22} /><Dot x={130} y={448} /><Dot x={130} y={156} /><Dot x={130} y={232} />
        <T x={50} y={27} at="end">L1</T><T x={50} y={453} at="end">N</T>
        <Point x={130} y={52} n={1} />
        <Pushbutton nc v x={130} y={92} /><T x={108} y={89} at="end">Stop</T><T x={108} y={106} at="end">PB1</T>
        <Point x={130} y={132} n={2} />
        <Pushbutton v x={130} y={194} /><T x={108} y={191} at="end">Start</T><T x={108} y={208} at="end">PB2</T>
        <Contact v x={210} y={194} /><T x={228} y={199} at="start">M-1</T>
        <Point x={130} y={258} n={3} />
        <Coil x={130} y={300} name="M" />
        <Point x={130} y={342} n={4} />
        <Contact nc v x={130} y={380} /><T x={108} y={385} at="end">OL</T>
        <Point x={130} y={418} n={5} />
      </>
    ),
  },
  {
    id: "E02",
    title: "Forward-reverse control, 120 V",
    description:
      "A 120 volt control circuit from L1 at the top to N at the bottom. Stop button PB1 (normally closed) leads from L1 to test point 1, which feeds two rungs drawn side by side down the page. Rung 1: forward button FWD PB2 (normally open) with seal-in contact F-1 (normally open) in parallel, test point 2, interlock contact R-2 (normally closed), test point 3, coil F. Rung 2: reverse button REV PB3 (normally open) with seal-in contact R-1 (normally open) in parallel, test point 4, interlock contact F-2 (normally closed), test point 5, coil R. The far sides of coils F and R join at test point 6, then pass through overload contact OL (normally closed) to N.",
    width: 300,
    height: 514,
    art: (
      <>
        <W p="48,22 272,22" /><W p="48,494 272,494" />
        <W p="132,22 132,128" /><W p="132,402 132,494" />
        <W p="60,128 204,128 204,402 60,402 60,128" />
        {[60, 204].map(x => <g key={x}><W p={`${x},152 ${x + 54},152 ${x + 54},228 ${x},228`} /><Dot x={x} y={152} /><Dot x={x} y={228} /></g>)}
        <Dot x={132} y={22} /><Dot x={132} y={128} /><Dot x={132} y={402} /><Dot x={132} y={494} />
        <T x={38} y={27} at="end">L1</T><T x={38} y={499} at="end">N</T>
        <Pushbutton nc v x={132} y={62} /><T x={110} y={59} at="end">Stop</T><T x={110} y={76} at="end">PB1</T>
        <Point x={132} y={102} n={1} />
        <Pushbutton v x={60} y={190} /><T x={42} y={187} at="end">FWD</T><T x={42} y={204} at="end">PB2</T>
        <Contact v x={114} y={190} /><T x={131} y={195} at="start">F-1</T>
        <Point x={60} y={252} n={2} />
        <Contact nc v x={60} y={290} /><T x={42} y={295} at="end">R-2</T>
        <Point x={60} y={328} n={3} />
        <Coil x={60} y={368} name="F" />
        <Pushbutton v x={204} y={190} /><T x={186} y={187} at="end">REV</T><T x={186} y={204} at="end">PB3</T>
        <Contact v x={258} y={190} /><T x={275} y={195} at="start">R-1</T>
        <Point x={204} y={252} n={4} />
        <Contact nc v x={204} y={290} /><T x={186} y={295} at="end">F-2</T>
        <Point x={204} y={328} n={5} />
        <Coil x={204} y={368} name="R" />
        <Point x={132} y={428} n={6} />
        <Contact nc v x={132} y={464} /><T x={110} y={469} at="end">OL</T>
      </>
    ),
  },
  {
    id: "E03",
    title: "Reversing starter power circuit",
    description:
      "Three supply lines L1, L2 and L3 feed two three-pole contactors, F and R, in parallel. Through contactor F, L1 connects to T1, L2 to T2 and L3 to T3. Through contactor R, L1 connects to T3, L2 to T2 and L3 to T1. After the two contactors join, each conductor passes through an overload heater marked OL, then T1, T2 and T3 connect to motor M.",
    width: 284,
    height: 424,
    crossings: true,
    art: (
      <>
        {poles([36, 74, 112], (x, i) => <T x={x} y={18}>{`L${i + 1}`}</T>)}
        <W p="36,26 36,376 46,376" /><W p="74,26 74,350" /><W p="112,26 112,376 102,376" />
        <W p="112,50 240,50 240,238 36,238" />
        <W p="74,70 202,70 202,218 74,218" />
        <W p="36,90 164,90 164,198 112,198" />
        <Dot x={112} y={50} /><Dot x={74} y={70} /><Dot x={36} y={90} />
        <Dot x={112} y={198} /><Dot x={74} y={218} /><Dot x={36} y={238} />
        <W kind="dash" p="36,144 112,144" /><W kind="dash" p="164,144 240,144" />
        {poles([36, 74, 112, 164, 202, 240], x => <Contact v x={x} y={144} />)}
        <T x={134} y={149}>F</T><T x={264} y={149}>R</T>
        {poles([36, 74, 112], (x, i) => <><Heater v x={x} y={284} /><T x={x + 5} y={330} at="start">{`T${i + 1}`}</T></>)}
        <T x={140} y={289}>OL</T>
        <Motor x={74} y={376} />
      </>
    ),
  },
  {
    id: "E04",
    title: "Three-way switching, 120 V",
    description:
      "The 120 volt hot conductor runs from the panel to the common terminal of three-way switch S1. Traveller A and traveller B run between S1 and three-way switch S2. The common terminal of S2 connects to the switch leg, which runs to luminaire LT. The neutral runs from LT back to the panel. As drawn, the blade of S1 touches traveller A and the blade of S2 touches traveller A.",
    width: 284,
    height: 246,
    art: (
      <>
        <W p="36,172 36,76 60,76" />
        <W p="106,52 178,52" /><W p="106,100 178,100" />
        <W p="224,76 254,76 254,216 64,216" />
        <W p="60,76 102,54" /><W p="224,76 182,54" />
        {[[60, 76], [106, 52], [106, 100], [178, 52], [178, 100], [224, 76]].map(([x, y]) => <Term key={`${x}-${y}`} x={x} y={y} />)}
        <T x={60} y={40}>S1</T><T x={224} y={40}>S2</T>
        <T x={142} y={42}>A</T><T x={142} y={120}>B</T>
        <Luminaire x={254} y={168} /><T x={230} y={173} at="end">LT</T>
        <T x={246} y={139} at="end">Switch leg</T>
        <Block x={8} y={172} w={62} h={62} lines={["Panel", "120 V"]} />
        <T x={44} y={150} at="start">Hot</T>
        <T x={150} y={208}>Neutral</T>
      </>
    ),
  },
  {
    id: "E05",
    title: "Three-way and four-way switching",
    description:
      "The hot conductor runs from the panel to the common terminal of three-way switch S1. Travellers A and B run from S1 to four-way switch S3. Travellers C and D run from S3 to three-way switch S2. The common terminal of S2 connects to the switch leg, which runs to luminaire LT, and the neutral returns from LT to the panel. As drawn, S3 is straight through, joining A to C and B to D. The blade of S1 touches traveller A and the blade of S2 touches traveller C.",
    width: 300,
    height: 246,
    art: (
      <>
        <W p="24,172 24,76 34,76" />
        <W p="72,52 112,52" /><W p="72,100 112,100" />
        <W p="160,52 200,52" /><W p="160,100 200,100" />
        <W p="238,76 272,76 272,216 64,216" />
        <W p="34,76 68,54" /><W p="238,76 204,54" />
        <rect className="cd-dash" x="100" y="36" width="72" height="80" rx="6" />
        <W p="112,52 160,52" /><W p="112,100 160,100" />
        {[[34, 76], [72, 52], [72, 100], [112, 52], [112, 100], [160, 52], [160, 100], [200, 52], [200, 100], [238, 76]].map(([x, y]) => <Term key={`${x}-${y}`} x={x} y={y} />)}
        <T x={34} y={40}>S1</T><T x={136} y={28}>S3</T><T x={238} y={40}>S2</T>
        <T x={87} y={42}>A</T><T x={87} y={120}>B</T><T x={185} y={42}>C</T><T x={185} y={120}>D</T>
        <Luminaire x={272} y={172} /><T x={248} y={177} at="end">LT</T>
        <T x={264} y={144} at="end">Switch leg</T>
        <Block x={8} y={172} w={62} h={62} lines={["Panel"]} />
        <T x={32} y={150} at="start">Hot</T>
        <T x={160} y={208}>Neutral</T>
      </>
    ),
  },
  {
    id: "E06",
    title: "Three-wire 120/240 V single-phase supply",
    description:
      "A transformer secondary has end terminals X1 and X2 and centre tap X0. Three conductors run from X1, X0 and X2 to the panel. The neutral conductor from X0 has test point 1 between X0 and the panel. Beyond the panel, load A connects between the X1 line and the neutral, load B connects between the neutral and the X2 line, and load C connects across X1 and X2.",
    width: 300,
    height: 236,
    art: (
      <>
        <W p="8,58 20,58" /><W p="8,198 20,198" />
        <Winding from={[20, 58]} to={[20, 198]} loops={8} />
        <W p="34,56 34,200" /><W p="39,56 39,200" />
        <Winding from={[53, 198]} to={[53, 58]} loops={8} />
        <Term x={8} y={58} /><Term x={8} y={198} />
        <W p="53,58 266,58 266,198 53,198" />
        <W p="53,128 204,128" /><W p="204,58 204,198" />
        <Dot x={53} y={128} /><Dot x={204} y={58} /><Dot x={204} y={128} /><Dot x={204} y={198} />
        <T x={68} y={48}>X1</T><T x={68} y={119}>X0</T><T x={68} y={218}>X2</T>
        <T x={105} y={107}>Neutral</T>
        <Point x={105} y={128} n={1} />
        <Outline x={136} y={34} w={32} h={188} /><T x={152} y={26}>Panel</T>
        <Term x={152} y={58} /><Term x={152} y={128} /><Term x={152} y={198} />
        <Block plain x={176} y={79} w={56} h={28} lines={["Load A"]} />
        <Block plain x={176} y={149} w={56} h={28} lines={["Load B"]} />
        <Block plain x={238} y={114} w={56} h={28} lines={["Load C"]} />
      </>
    ),
  },
  {
    id: "E07",
    title: "600 V delta to 208Y/120 V transformer",
    description:
      "A three-phase transformer in a metal case. The 600 volt primary windings are connected in delta with corners H1, H2 and H3. The 208Y/120 volt secondary windings run from X1, X2 and X3 to a common star point, X0. A conductor from X0 has three connections: the system bonding jumper to the transformer case, the grounding conductor to an electrode, and the neutral N, which leaves the transformer.",
    width: 300,
    height: 322,
    art: (
      <>
        <Outline x={6} y={28} w={268} h={206} />
        {/* N and the grounding conductor pass through the case. Only the jumper joins it. */}
        <rect className="cd-gap" x="268" y="187" width="12" height="18" /><rect className="cd-gap" x="190" y="228" width="20" height="12" /><T x={14} y={20} at="start">Case</T>
        <Winding from={[68, 88]} to={[112, 164]} /><Winding from={[112, 164]} to={[24, 164]} /><Winding from={[24, 164]} to={[68, 88]} />
        <Term x={68} y={88} /><Term x={112} y={164} /><Term x={24} y={164} />
        <T x={68} y={74}>H1</T><T x={112} y={187}>H2</T><T x={24} y={187}>H3</T>
        <W p="200,132 200,278" /><W p="200,196 294,196" /><W p="200,196 168,196 168,234" />
        <Winding from={[200, 66]} to={[200, 132]} />
        <Winding from={[200, 132]} to={[244, 164]} /><Winding from={[156, 164]} to={[200, 132]} />
        <Term x={200} y={66} /><Term x={244} y={164} /><Term x={156} y={164} />
        <Dot x={200} y={132} /><Dot x={200} y={196} /><Dot x={168} y={234} />
        <T x={200} y={54}>X1</T><T x={252} y={169} at="start">X2</T><T x={152} y={187}>X3</T>
        <T x={186} y={126} at="end">X0</T>
        <T x={286} y={188}>N</T>
        <T x={160} y={219} at="end">System bonding jumper</T>
        <T x={212} y={256} at="start">Grounding</T><T x={212} y={273} at="start">conductor</T>
        <Ground x={200} y={278} /><T x={224} y={300} at="start">Electrode</T>
      </>
    ),
  },
  {
    id: "E08",
    title: "Six-lead motor windings",
    description:
      "Two connections of the same motor, which has three windings with leads 1 and 4, 2 and 5, and 3 and 6. The wye connection is drawn first: leads 4, 5 and 6 are joined together, and supply lines L1, L2 and L3 connect to leads 1, 2 and 3. The delta connection is drawn beneath it: leads 1 and 6 are joined, leads 2 and 4 are joined, and leads 3 and 5 are joined. Supply lines L1, L2 and L3 connect to those three joints in the same order.",
    width: 284,
    height: 474,
    art: (
      <>
        <T x={10} y={20} at="start">Wye</T><T x={10} y={37} at="start">connection</T>
        <g transform="translate(38 -28)">
          <W p="104,54 104,84" /><W p="104,140 104,174" /><W p="133,191 104,174 75,191" /><W p="182,219 182,240" /><W p="26,219 26,240" />
          <Winding from={[104, 84]} to={[104, 140]} /><Winding from={[182, 219]} to={[133, 191]} /><Winding from={[26, 219]} to={[75, 191]} />
          {[[104, 84], [104, 140], [182, 219], [133, 191], [26, 219], [75, 191]].map(([x, y]) => <Term key={`${x}-${y}`} x={x} y={y} />)}
          <Dot x={104} y={174} />
          <T x={104} y={48}>L1</T><T x={182} y={256}>L2</T><T x={26} y={256}>L3</T>
          <T x={92} y={89}>1</T><T x={92} y={145}>4</T><T x={194} y={216}>2</T><T x={142} y={184}>5</T><T x={14} y={216}>3</T><T x={66} y={184}>6</T>
        </g>
        <W kind="thin" p="10,240 274,240" />
        <T x={10} y={262} at="start">Delta</T><T x={10} y={279} at="start">connection</T>
        <g transform="translate(-188 212)">
          <W p="330,54 330,84" /><W p="400,205 400,240" /><W p="260,205 260,240" />
          <W p="341,103 330,84 319,103" /><W p="389,186 400,205 378,205" /><W p="282,205 260,205 271,186" />
          <Winding from={[389, 186]} to={[341, 103]} /><Winding from={[282, 205]} to={[378, 205]} /><Winding from={[319, 103]} to={[271, 186]} />
          {[[341, 103], [319, 103], [389, 186], [378, 205], [282, 205], [271, 186]].map(([x, y]) => <Term key={`${x}-${y}`} x={x} y={y} />)}
          <Dot x={330} y={84} /><Dot x={400} y={205} /><Dot x={260} y={205} />
          <T x={330} y={48}>L1</T><T x={400} y={256}>L2</T><T x={260} y={256}>L3</T>
          <T x={356} y={103}>1</T><T x={305} y={103}>6</T><T x={404} y={184}>4</T><T x={376} y={226}>2</T><T x={284} y={226}>5</T><T x={256} y={184}>3</T>
        </g>
      </>
    ),
  },
  {
    id: "E09",
    title: "Nine-lead dual-voltage wye motor",
    description:
      "Two connections of the same nine-lead wye motor. Windings 1 to 4, 2 to 5 and 3 to 6 have both ends brought out. The windings on leads 7, 8 and 9 meet at an internal star point. The high-voltage connection is drawn first: leads 4 and 7 are joined, leads 5 and 8 are joined, and leads 6 and 9 are joined. Supply lines L1, L2 and L3 connect to leads 1, 2 and 3. The low-voltage connection is drawn beneath it: supply line L1 connects to leads 1 and 7, L2 connects to leads 2 and 8, and L3 connects to leads 3 and 9. Leads 4, 5 and 6 are joined together.",
    width: 300,
    height: 518,
    art: (
      <>
        <T x={150} y={18}>High-voltage connection</T>
        {poles([60, 150, 240], (x, i) => (
          <>
            <T x={x} y={46}>{`L${i + 1}`}</T>
            <W p={`${x},52 ${x},72`} /><W p={`${x},120 ${x},148`} /><W p={`${x},196 ${x},212`} />
            <Winding from={[x, 72]} to={[x, 120]} /><Winding from={[x, 148]} to={[x, 196]} />
            <Term x={x} y={72} /><Term x={x} y={120} /><Term x={x} y={148} />
            <T x={x - 14} y={77}>{`${i + 1}`}</T><T x={x - 14} y={125}>{`${i + 4}`}</T><T x={x - 14} y={153}>{`${i + 7}`}</T>
          </>
        ))}
        <W p="60,212 240,212" /><Dot x={150} y={212} />
        <T x={150} y={234} small>Internal star point</T>
        <W kind="thin" p="10,250 290,250" />
        <T x={150} y={274}>Low-voltage connection</T>
        <W p="60,296 240,296" /><Dot x={150} y={296} />
        {poles([60, 150, 240], (x, i) => (
          <>
            <W p={`${x},296 ${x},314`} /><W p={`${x},362 ${x},414`} /><W p={`${x},462 ${x},478`} />
            <Winding from={[x, 314]} to={[x, 362]} /><Winding from={[x, 414]} to={[x, 462]} />
            <W p={`${x - 32},388 ${x},388`} /><Dot x={x} y={388} /><T x={x - 46} y={393}>{`L${i + 1}`}</T>
            <Term x={x} y={314} /><Term x={x} y={362} /><Term x={x} y={414} />
            <T x={x - 14} y={319}>{`${i + 4}`}</T><T x={x - 14} y={367}>{`${i + 1}`}</T><T x={x - 14} y={419}>{`${i + 7}`}</T>
          </>
        ))}
        <W p="60,478 240,478" /><Dot x={150} y={478} />
        <T x={150} y={500} small>Internal star point</T>
      </>
    ),
  },
  {
    id: "E10",
    title: "Ground-fault path",
    description:
      "A supply transformer secondary has a hot conductor and a neutral conductor running to a service box. In the service box the hot passes through branch breaker CB, and a neutral-to-case bond joins the neutral to the metal case. Ground electrode G connects at the service. The hot conductor continues from CB down to a metal motor frame, where a fault marked F joins the hot conductor to the frame. A bonding conductor runs from the motor frame back to the service case. The supply neutral runs from the service back to the transformer.",
    width: 300,
    height: 404,
    art: (
      <>
        <W p="100,12 100,28" /><W p="210,12 210,28" /><Term x={100} y={12} /><Term x={210} y={12} />
        <Winding from={[210, 28]} to={[100, 28]} loops={6} /><W p="98,42 212,42" /><W p="98,47 212,47" />
        <Winding from={[100, 61]} to={[210, 61]} loops={6} />
        <T x={8} y={40} at="start">Supply</T><T x={8} y={57} at="start">transformer</T>
        <rect className="cd-line" x="52" y="116" width="204" height="110" rx="6" />
        <rect className="cd-line" x="52" y="296" width="172" height="94" rx="6" />
        {[[100, 116], [210, 116], [100, 226], [100, 296]].map(([x, y]) => <rect key={`${x}-${y}`} className="cd-gap" x={x - 7} y={y - 3} width="14" height="6" />)}
        <W p="100,61 100,322" /><W p="210,61 210,160 280,160 280,188" />
        <T x={90} y={95} at="end">Hot</T><T x={220} y={95} at="start">Neutral</T>
        <Breaker v x={100} y={160} /><T x={84} y={165} at="end">CB</T>
        <Dot x={210} y={160} /><Dot x={256} y={160} /><T x={232} y={152}>Bond</T>
        <T x={170} y={210}>Service box</T>
        <Ground x={280} y={188} /><T x={280} y={228}>G</T>
        <W p="160,226 160,296" /><Dot x={160} y={226} /><Dot x={160} y={296} />
        <T x={170} y={266} at="start">Bonding conductor</T>
        <path className="cd-fault" d="M100,327L90,349L109,353L97,387" /><path className="cd-fault" d="M91,377L97,388L107,381" />
        <Term x={100} y={322} />
        <T x={124} y={370} fault>F</T>
        <T x={134} y={340} at="start">Motor frame</T>
      </>
    ),
  },
  {
    id: "E11",
    title: "Variable frequency drive",
    description:
      "Supply lines L1, L2 and L3 enter a rectifier. The rectifier output is a two-conductor DC bus with terminals DC+ and DC-. Capacitor bank C connects across the bus between DC+ and DC-. The bus feeds an inverter, whose outputs T1, T2 and T3 run to motor M. A keypad and control terminals block connects to the inverter by a control link.",
    width: 300,
    height: 428,
    art: (
      <>
        {poles([90, 130, 170], (x, i) => <><T x={x} y={18}>{`L${i + 1}`}</T><W p={`${x},24 ${x},46`} /></>)}
        <Block x={66} y={46} w={128} h={56} />
        <T x={130} y={66}>Rectifier</T><W p="108,84 152,84" /><Diode x={130} y={84} />
        <W p="90,102 90,196" /><W p="170,102 170,196" /><W p="90,152 170,152" />
        <Dot x={90} y={152} /><Dot x={170} y={152} /><Term x={90} y={122} /><Term x={170} y={122} />
        <T x={78} y={127} at="end">DC+</T><T x={182} y={127} at="start">DC-</T>
        <W kind="thin" p="218,104 226,104 226,194 218,194" /><T x={236} y={154} at="start">DC bus</T>
        <Capacitor x={130} y={152} /><T x={130} y={182}>C</T>
        <Block x={66} y={196} w={128} h={80} /><T x={130} y={216}>Inverter</T>
        <g transform="translate(-161 145)">
          <path className="cd-line" d="M276,100H287M287,88V112M292,88V112M292,94L306,84V78M292,106L306,116V124" />
          <path className="cd-solid" d="M306,116L296,114L301,107Z" />
        </g>
        <W p="90,276 90,340 104,340" /><W p="130,276 130,314" /><W p="170,276 170,340 156,340" />
        {poles([90, 130, 170], (x, i) => <T x={x + 6} y={298} at="start">{`T${i + 1}`}</T>)}
        <Motor x={130} y={340} />
        <W kind="dash" p="194,236 250,236 250,386" />
        <Block plain x={42} y={386} w={216} h={34} lines={["Keypad and control terminals"]} />
      </>
    ),
  },
  {
    id: "E12",
    title: "Fire alarm initiating loop",
    description:
      "Two conductors leave the control panel zone terminals, marked + and -. Connected across the pair in parallel, in order from the panel, are smoke detector SD1, smoke detector SD2 and manual station MS1. End-of-line resistor EOL connects across the pair after MS1, the last device. Test point 1 is on the + conductor between the panel and SD1. Test point 2 is on the + conductor between SD2 and MS1.",
    width: 300,
    height: 342,
    art: (
      <>
        <W p="80,70 80,308 220,308 220,70" />
        <Block x={44} y={10} w={212} h={60} lines={["Control", "panel"]} />
        <Term x={80} y={70} /><Term x={220} y={70} /><T x={80} y={59} sign>+</T><T x={220} y={59} sign>-</T>
        <Point x={80} y={101} n={1} />
        {[[136, "SD1"], [186, "SD2"], [258, "MS1"]].map(([y, name]) => (
          <g key={name}><W p={`80,${y} 220,${y}`} /><Dot x={80} y={+y} /><Dot x={220} y={+y} /><Block plain x={124} y={+y - 17} w={52} h={34} lines={[`${name}`]} /></g>
        ))}
        <Point x={80} y={222} n={2} />
        <Resistor x={150} y={308} /><T x={150} y={334}>EOL</T>
      </>
    ),
  },
  {
    id: "E13",
    title: "PLC input and output wiring",
    description:
      "A 24 volt DC supply has a + conductor and a - conductor. At input module I, normally open pushbutton PB connects from + to input I0. Three-wire PNP sensor PX connects to + and to -, and its output wire goes to input I1. The input common COM returns to -. At output module Q, relay output Q0 is a contact fed from 120 volt L, and it feeds contactor coil M, which returns to 120 volt N. Transistor output Q1 is fed from + and feeds 24 volt DC solenoid SV, which returns to -. A diode is connected across SV, with its cathode at the Q1 end.",
    width: 300,
    height: 440,
    art: (
      <>
        <W p="84,30 20,30 20,276 60,276" /><W p="216,30 284,30 284,276 168,276" />
        <Block x={84} y={8} w={132} h={44} lines={["24 V DC", "supply"]} />
        <T x={72} y={22} sign>+</T><T x={228} y={22} sign>-</T>
        <W p="20,104 156,104" /><Dot x={20} y={104} />
        <Pushbutton x={84} y={104} /><T x={84} y={74}>PB</T>
        <W p="20,150 60,150" /><Dot x={20} y={150} /><W p="106,164 156,164" />
        <W p="83,192 83,212 284,212" /><Dot x={284} y={212} />
        <Block plain x={60} y={136} w={46} h={56} lines={["PX", "PNP"]} />
        <Block x={156} y={82} w={98} h={112} /><T x={205} y={74}>Input module I</T>
        <T x={168} y={109} at="start">I0</T><T x={168} y={169} at="start">I1</T><T x={243} y={139} at="end">COM</T>
        <W p="254,134 284,134" /><Dot x={284} y={134} />
        <Term x={156} y={104} /><Term x={156} y={164} /><Term x={254} y={134} />
        <Block x={60} y={244} w={108} h={176} /><T x={114} y={236}>Output module Q</T>
        <path className="cd-line" d="M60,276H88L100,262M92,262H126M109,262V252M118,262L130,276H168" />
        <path className="cd-solid" d="M130,276L120,272L127,265Z" />
        <T x={114} y={300}>Q1</T>
        <Term x={60} y={276} /><Term x={168} y={276} />
        <W p="186,276 186,318 264,318 264,276" /><Dot x={186} y={276} /><Dot x={264} y={276} />
        <Coil x={225} y={276} name="SV" /><Diode x={225} y={318} turn={180} />
        <W p="168,352 262,352" /><W p="168,396 262,396" />
        <W p="168,352 132,352 132,369" /><W p="168,396 132,396 132,379" /><W p="122,369 142,369" /><W p="122,379 142,379" />
        <T x={112} y={379} at="end">Q0</T>
        <Coil x={216} y={396} name="M" /><T x={220} y={430} small>Contactor coil</T>
        <Term x={168} y={352} /><Term x={168} y={396} /><Term x={262} y={352} /><Term x={262} y={396} />
        <T x={272} y={357} at="start">L</T><T x={272} y={401} at="start">N</T><T x={272} y={379}>120 V</T>
      </>
    ),
  },
  {
    id: "E14",
    title: "One-line diagram",
    description:
      "From the top, the utility supply feeds main breaker M. Current transformers CT on the same line connect to a meter. The line then feeds the 600 V bus. Feeder breaker F1 runs from the bus to motor control centre MCC. Feeder breaker F2 runs from the bus to transformer T1, marked 600-208Y/120 V. The secondary of T1 feeds 208 V main breaker P, then the bus of panel LP. Branch breaker B1 connects to the LP bus.",
    width: 284,
    height: 502,
    art: (
      <>
        <W p="142,40 142,172" />
        <circle className="cd-body" cx="142" cy="26" r="14" /><path className="cd-line" d="M134,26q4,-8 8,0t8,0" />
        <T x={164} y={31} at="start">Utility supply</T>
        <Breaker v x={142} y={70} /><T x={166} y={75} at="start">M</T>
        <W p="150,104 212,104" /><W p="150,132 212,132" />
        <Winding from={[150, 104]} to={[150, 132]} loops={2} /><T x={130} y={123} at="end">CT</T>
        <circle className="cd-body" cx="214" cy="118" r="20" /><T x={240} y={123} at="start">Meter</T>
        <W kind="bus" p="16,172 268,172" /><T x={20} y={162} at="start">600 V bus</T>
        <W p="66,172 66,240" /><Breaker v x={66} y={206} /><T x={90} y={211} at="start">F1</T>
        <Block plain x={30} y={240} w={72} h={34} lines={["MCC"]} />
        <W p="200,172 200,296" /><Breaker v x={200} y={206} /><T x={224} y={211} at="start">F2</T>
        <Winding from={[224, 296]} to={[176, 296]} /><Winding from={[176, 314]} to={[224, 314]} />
        <T x={234} y={310} at="start">T1</T><T x={164} y={310} at="end">600-208Y/120 V</T>
        <W p="200,314 200,408" /><Breaker v x={200} y={352} /><T x={224} y={357} at="start">P</T><T x={184} y={357} at="end">208 V</T>
        <Outline x={124} y={390} w={148} h={80} /><T x={114} y={434} at="end">LP</T>
        <W kind="bus" p="142,408 254,408" />
        <W p="200,408 200,490" /><Breaker v x={200} y={438} /><T x={224} y={443} at="start">B1</T>
        <Head x={200} y={496} turn={90} />
      </>
    ),
  },
  {
    id: "E15",
    title: "Grid-tied solar",
    description:
      "A one-line diagram drawn down the page. PV strings S1 and S2 each pass through their own string fuse into a combiner, where they join. The combiner output runs through the DC disconnect to the inverter. The inverter output runs through the AC disconnect to a back-fed breaker on the bus of the service panel. The service panel bus connects to the utility meter and then to the utility. The disconnects are drawn with the open switch symbol.",
    width: 300,
    height: 508,
    art: (
      <>
        {[[70, "S1"], [150, "S2"]].map(([x, name]) => (
          <g key={name}>
            <W p={`${x},38 ${x},132`} />
            <rect className="cd-body" x={+x - 23} y="8" width="46" height="30" /><path className="cd-thin" d={`M${+x - 23},8l23,14l23,-14`} />
            <Fuse v x={+x} y={80} />
          </g>
        ))}
        <T x={37} y={28} at="end">S1</T><T x={183} y={28} at="start">S2</T>
        <T x={172} y={77} at="start">String</T><T x={172} y={94} at="start">fuses</T>
        <Outline x={46} y={114} w={128} h={36} /><T x={184} y={137} at="start">Combiner</T>
        <W p="70,132 150,132" /><W p="110,132 110,490" /><Dot x={110} y={132} />
        <Switch v x={110} y={180} /><T x={138} y={177} at="start">DC</T><T x={138} y={194} at="start">disconnect</T>
        <Block x={70} y={210} w={80} h={60} /><W kind="thin" p="70,270 150,210" /><T x={90} y={229}>DC</T><T x={130} y={262}>AC</T>
        <T x={160} y={245} at="start">Inverter</T>
        <Switch v x={110} y={300} /><T x={138} y={297} at="start">AC</T><T x={138} y={314} at="start">disconnect</T>
        <Outline x={24} y={330} w={174} h={86} /><T x={208} y={378} at="start">Service panel</T>
        <Breaker v x={110} y={360} /><T x={138} y={357} at="start">Back-fed</T><T x={138} y={374} at="start">breaker</T>
        <W kind="bus" p="44,398 178,398" />
        <circle className="cd-body" cx="110" cy="446" r="20" /><T x={110} y={451} small>kWh</T><T x={140} y={451} at="start">Utility meter</T>
        <Head x={110} y={498} turn={90} /><T x={126} y={496} at="start">Utility</T>
      </>
    ),
  },
  {
    id: "E16",
    title: "Online double-conversion UPS",
    description:
      "Inside the UPS, the normal input feeds a rectifier-charger, then a DC bus with a battery connected to it, then an inverter, then the output to the critical load. This path is drawn down the page. A static bypass switch connects from the bypass input to the UPS output. A separate manual maintenance bypass, MBP, runs around the outside of the whole unit, from the bypass input to the output conductor at the critical load. MBP is drawn with the open switch symbol.",
    width: 300,
    height: 486,
    art: (
      <>
        <W p="66,30 66,436" /><W p="222,30 222,306 66,306" /><W p="222,50 276,50 276,380 66,380" />
        <Term x={66} y={30} /><Term x={222} y={30} /><Dot x={222} y={50} /><Dot x={66} y={306} /><Dot x={66} y={380} />
        <T x={66} y={18}>Normal input</T><T x={222} y={18}>Bypass input</T>
        <Outline x={12} y={68} w={244} h={274} /><T x={144} y={90}>UPS</T>
        <Block x={26} y={86} w={80} h={48} lines={["Rectifier-", "charger"]} />
        <W p="66,168 146,168" /><Dot x={66} y={168} /><T x={76} y={159} at="start">DC bus</T>
        <Battery x={152} y={168} /><T x={152} y={202}>Battery</T>
        <Block x={26} y={210} w={80} h={38} lines={["Inverter"]} />
        <T x={144} y={278}>Static bypass switch</T>
        <rect className="cd-body" x="114" y="290" width="60" height="32" rx="3" />
        <g transform="translate(144 299) scale(.62)"><path className="cd-line" d="M-48,11V0H48V23H-48V11" /><Diode x={0} y={0} /><Diode x={0} y={23} turn={180} /><path className="cd-line" d="M8,0L18,-8M-8,23L-18,31" /></g>
        <Switch x={170} y={380} /><T x={170} y={404}>MBP</T><T x={178} y={422} small>Manual maintenance bypass</T>
        <Block plain x={26} y={432} w={80} h={46} lines={["Critical", "load"]} />
      </>
    ),
  },
  {
    id: "E17",
    title: "Capacitor-start single-phase motor",
    description:
      "Supply conductors L and N feed two parallel paths. The first path is the run winding, connected directly from L to N. The second path, in order from L, is centrifugal switch CS, test point 1, capacitor C and the start winding, ending at N. CS is drawn closed.",
    width: 284,
    height: 262,
    art: (
      <>
        <W p="20,32 206,32 206,172" /><W p="20,244 206,244 206,228" /><W p="92,32 92,104" /><W p="92,172 92,244" />
        <Term x={20} y={32} /><Term x={20} y={244} /><T x={20} y={20}>L</T><T x={20} y={232}>N</T>
        <Dot x={92} y={32} /><Dot x={92} y={244} />
        <Winding from={[92, 104]} to={[92, 172]} loops={5} /><T x={108} y={134} at="start">Run</T><T x={108} y={151} at="start">winding</T>
        <Switch closed v x={206} y={64} /><T x={222} y={69} at="start">CS</T>
        <Point x={206} y={104} n={1} />
        <Capacitor v x={206} y={142} /><T x={228} y={147} at="start">C</T>
        <Winding from={[206, 172]} to={[206, 228]} loops={4} /><T x={222} y={197} at="start">Start</T><T x={222} y={214} at="start">winding</T>
      </>
    ),
  },
  {
    id: "E18",
    title: "24 V heating and cooling control",
    description:
      "A 120/24 volt transformer has secondary terminals R and C. R feeds three thermostat switches, each drawn open. The heat switch connects R to W, which feeds heat relay HR. The cool switch connects R to Y, which runs to the outdoor unit and passes through high-pressure switch HPS (drawn closed) to contactor coil CC. The fan switch connects R to G, which feeds fan relay FR. The far sides of HR, CC and FR all return to C.",
    width: 300,
    height: 402,
    art: (
      <>
        <W p="36,12 36,28" /><W p="136,12 136,28" /><Term x={36} y={12} /><Term x={136} y={12} />
        <Winding from={[136, 28]} to={[36, 28]} loops={6} /><W p="34,41 138,41" /><W p="34,46 138,46" />
        <Winding from={[36, 60]} to={[136, 60]} loops={6} /><T x={152} y={41} at="start">120/24 V</T>
        <Outline x={10} y={98} w={264} h={96} /><T x={222} y={90}>Thermostat</T>
        <W p="36,60 36,380" /><W p="36,118 228,118 228,380" /><W p="106,118 106,380" />
        <W p="136,60 288,60 288,380 36,380" />
        <Dot x={36} y={118} /><Dot x={106} y={118} /><Dot x={106} y={380} /><Dot x={228} y={380} />
        <Term x={36} y={98} /><T x={50} y={89}>R</T><Term x={154} y={60} /><T x={154} y={81}>C</T>
        {[[36, "Heat", "W"], [106, "Cool", "Y"], [228, "Fan", "G"]].map(([x, job, name]) => (
          <g key={name}><Switch v x={+x} y={154} /><T x={+x + 18} y={159} at="start" small>{`${job}`}</T><Term x={+x} y={194} /><T x={+x + 10} y={212} at="start">{`${name}`}</T></g>
        ))}
        <Outline x={74} y={222} w={126} h={138} /><T x={114} y={348} at="start">Outdoor unit</T>
        <g transform="translate(106 248) rotate(90)">
          <rect className="cd-gap" x="-14" y="-4" width="28" height="8" />
          <path className="cd-line" d="M-14,0L18,-5M0,-2V10M-10,18a10,8 0 0 1 20,0Z" />
          <circle className="cd-body" cx="-14" cy="0" r="3.5" /><circle className="cd-body" cx="14" cy="0" r="3.5" />
        </g>
        <T x={124} y={253} at="start">HPS</T>
        <Coil x={36} y={304} name="HR" /><Coil x={106} y={304} name="CC" /><Coil x={228} y={304} name="FR" />
      </>
    ),
  },
  {
    id: "E19",
    title: "4-20 mA loop",
    description:
      "A single series loop. From the + terminal of the 24 volt DC supply, the conductor runs through test point 1 to two-wire transmitter TX, then through test point 2 to the controller input, where it passes through resistor RL, 250 ohm, and returns to the - terminal of the supply.",
    width: 300,
    height: 216,
    art: (
      <>
        <W p="40,80 40,42 210,42 210,174 40,174 40,136" />
        <Block x={8} y={80} w={64} h={56} lines={["24 V DC", "supply"]} />
        <T x={54} y={73} sign>+</T><T x={54} y={154} sign>-</T>
        <Point x={70} y={42} n={1} />
        <Block plain x={94} y={24} w={52} h={36} lines={["TX"]} />
        <Point x={168} y={42} n={2} />
        <Outline x={188} y={22} w={106} h={170} /><T x={241} y={210}>Controller input</T>
        <Resistor v x={210} y={108} /><T x={226} y={104} at="start">RL</T><T x={226} y={121} at="start">250 ohm</T>
      </>
    ),
  },
  {
    id: "E20",
    title: "Conduit offset",
    description:
      "A conduit run is level, bends up at the first bend mark, slopes past an obstruction, then bends back to level at the second bend mark. Both bends have the same angle, marked A. Dimension D is the offset depth, measured at right angles from the centre line of one level section to the centre line of the other. Dimension L is the distance between the two bend marks, measured along the sloping section. Dashed lines mark the centre line of the conduit and carry the lower one on to the right. The drawing is not to scale.",
    width: 300,
    height: 198,
    art: (
      <g transform="translate(-36 -38)">
        <W kind="dash" p="86,178 326,178" />
        <rect className="cd-hatch" x="226" y="136" width="62" height="70" /><T x={257} y={224}>Obstruction</T>
        <polyline points="46,178 86,178 216,103 290,103" fill="none" stroke="#0f172a" strokeWidth="16" strokeLinejoin="round" />
        <polyline points="44,178 86,178 216,103 292,103" fill="none" stroke="#fff" strokeWidth="12" strokeLinejoin="round" />
        {/* Centre line: A and D are both measured from it. */}
        <W kind="dash" p="86,178 216,103 326,103" />
        <path className="cd-measure" d="M90,186L66,144M220,111L196,69M78,148.8L195,81.3M312,112V170" />
        <Head measure x={71.6} y={152.5} turn={150} /><Head measure x={201.6} y={77.5} turn={-30} />
        <Head measure x={312} y={103} turn={-90} /><Head measure x={312} y={178} turn={90} />
        <T x={128} y={104}>L</T><T x={326} y={146}>D</T>
        <path className="cd-measure" d="M142,178A56,56 0 0 0 134.5,150" /><T x={156} y={170}>A</T>
      </g>
    ),
  },
  {
    id: "E21",
    title: "Power triangle",
    description:
      "A right-angled triangle. The horizontal base is real power in kW. The vertical side, rising from the right-hand end of the base, is reactive power in kvar. The sloping side, joining the left-hand end of the base to the top of the vertical side, is apparent power in kVA. The angle between kW and kVA is marked with the Greek letter theta.",
    width: 284,
    height: 222,
    art: (
      <g transform="translate(0 -24)">
        <path className="cd-line" d="M28,196H204V52ZM188,196V180H204" />
        <path className="cd-measure" d="M72,196A44,44 0 0 0 62,168" /><T x={84} y={187}>θ</T>
        <T x={116} y={218}>kW</T><T x={116} y={236} small>Real power</T>
        <T x={214} y={118} at="start">kvar</T><T x={214} y={136} at="start" small>Reactive</T><T x={214} y={152} at="start" small>power</T>
        <T x={104} y={104} at="end">kVA</T><T x={104} y={88} at="end" small>Apparent power</T>
      </g>
    ),
  },
  {
    id: "E22",
    title: "Wye-delta starter power circuit",
    description:
      "Supply lines L1, L2 and L3 each split into two paths. One path passes through line contactor 1M to motor leads 1, 2 and 3. The other path leaves ahead of 1M and passes through delta contactor 2M, which connects L1 to lead 6, L2 to lead 4 and L3 to lead 5 when closed. The motor windings run from lead 1 to lead 4, lead 2 to lead 5 and lead 3 to lead 6. With 1M and 2M both closed, lead 1 is joined to lead 6, lead 2 to lead 4 and lead 3 to lead 5. Wye contactor S has three poles, which join leads 4, 5 and 6 together when closed. All the contacts are drawn open.",
    width: 300,
    height: 372,
    crossings: true,
    art: (
      <>
        {poles([30, 70, 110], (x, i) => (
          <>
            <T x={x} y={18}>{`L${i + 1}`}</T>
            <W p={`${x},26 ${x},164`} /><W p={`${x},222 ${x},356`} />
            <Winding from={[x, 164]} to={[x, 222]} /><Term x={x} y={164} /><Term x={x} y={222} />
            <T x={x - 12} y={169}>{`${i + 1}`}</T><T x={x - 12} y={227}>{`${i + 4}`}</T>
          </>
        ))}
        <W p="110,40 248,40 248,290 70,290" /><W p="70,58 210,58 210,272 30,272" /><W p="30,76 172,76 172,254 110,254" />
        {[[110, 40], [70, 58], [30, 76], [110, 254], [30, 272], [70, 290]].map(([x, y]) => <Dot key={`${x}-${y}`} x={x} y={y} />)}
        <W kind="dash" p="30,116 110,116" /><W kind="dash" p="172,116 248,116" /><W kind="dash" p="30,324 110,324" />
        {poles([30, 70, 110], x => <><Contact v x={x} y={116} /><Contact v x={x} y={324} /></>)}
        {poles([172, 210, 248], x => <Contact v x={x} y={116} />)}
        <T x={140} y={121}>1M</T><T x={278} y={121}>2M</T><T x={132} y={329}>S</T>
        <W p="30,356 110,356" /><Dot x={70} y={356} />
      </>
    ),
  },
];

/** Id, title and full text description of every drawing, E01 to E22. */
export const CIRCUIT_DRAWINGS: ReadonlyArray<{ id: string; title: string; description: string }> =
  DRAWINGS.map(({ id, title, description }) => ({ id, title, description }));

const BY_ID = new Map(DRAWINGS.map(drawing => [drawing.id, drawing]));

export function hasCircuitDrawing(id: string | null | undefined): boolean {
  return id != null && BY_ID.has(id);
}

/**
 * One circuit drawing. `compact` hides the visible title and keeps the drawing
 * at its natural size, for use beside a question that already names the circuit.
 */
export function CircuitDrawing({ id, compact = false }: { id: string; compact?: boolean }) {
  const t = useT();
  const key = useId();
  const scroller = useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = useState(false);
  const drawing = BY_ID.get(id);

  // The region takes a tab stop only while part of the drawing is out of view.
  useLayoutEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const measure = () => setScrolls(element.scrollWidth > element.clientWidth + 1);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [id]);

  if (!drawing) return null;
  const { title, description, width, height, crossings, art } = drawing;
  const titleId = `${key}-title`;
  const descriptionId = `${key}-description`;

  return (
    <figure className={`circuit-drawing${compact ? " is-compact" : ""}`} data-circuit-drawing={id}>
      <figcaption id={titleId} lang="en" className={compact ? "circuit-drawing-hidden" : "circuit-drawing-title"}>{title}</figcaption>
      <div
        ref={scroller}
        className="circuit-drawing-scroll"
        role="region"
        aria-label={`${t("Circuit drawing", "Schéma de circuit")}: ${title}`}
        tabIndex={scrolls ? 0 : undefined}
      >
        <svg
          className="circuit-drawing-svg"
          viewBox={`0 0 ${width} ${height}`}
          style={{ "--cd-width": `${width}px` } as CSSProperties}
          role="img"
          aria-labelledby={titleId}
          aria-describedby={descriptionId}
        >
          {art}
        </svg>
      </div>
      <p id={descriptionId} lang="en" className="circuit-drawing-hidden">{description}</p>
      {scrolls && (
        <p className="circuit-drawing-note">{t("Scroll sideways to see the whole drawing.", "Faites défiler vers le côté pour voir tout le schéma.")}</p>
      )}
      {crossings && (
        <p className="circuit-drawing-note">{t("A dot marks a joined connection. Lines that cross with no dot are not joined.", "Un point indique une connexion. Les lignes qui se croisent sans point ne sont pas reliées.")}</p>
      )}
    </figure>
  );
}
