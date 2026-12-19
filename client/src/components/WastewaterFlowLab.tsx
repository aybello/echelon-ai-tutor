import { useId, useState } from "react";
import { RotateCcw } from "lucide-react";
import "./WastewaterFlowLab.css";

type Stream = "wastewater-treatment" | "wastewater-collection";
const basinGallons = 200_000;
const dropGallons = 1_200;
const minutes = 5;
const number = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });

export function basinHours(mgd: number) {
  if (!Number.isFinite(mgd) || mgd <= 0) throw new RangeError("Flow must be positive.");
  return basinGallons * 24 / (mgd * 1_000_000);
}

export function wetWellFlow(inflowGpm: number) {
  if (!Number.isFinite(inflowGpm) || inflowGpm < 0) throw new RangeError("Inflow must be nonnegative.");
  const net = dropGallons / minutes;
  return { net, discharge: net + inflowGpm };
}

function Streamline({ path, speed }: { path: string; speed: number }) {
  const dash = 2 + Math.min(speed * 6, 14);
  return <path key={speed} d={path} className="ww-fl-trace" fill="none" stroke="white"
    strokeWidth="2.7" strokeLinecap="round" strokeDasharray={dash + " " + (24 - dash)}
    style={{ animationDuration: Math.min(1.2, 0.56 / speed) + "s" }} />;
}

function FlowSection({ flow, pump }: { flow: number; pump?: ReturnType<typeof wetWellFlow> }) {
  const treatment = !pump;
  const id = useId();
  const paint = (name: string) => 'url(#' + id + '-' + name + ')';
  const outlet = treatment ? "M287 83H349" : "M240 110V44Q240 31 253 31H349";
  const inlet = treatment ? "M11 83H73" : "M11 36H82";
  const level = treatment ? 60 : 93;
  return <svg className="ww-fl-scene" viewBox="0 0 360 160" role="img" aria-labelledby={id + "-title"}>
    <title id={id + "-title"}>{treatment
      ? "Basin cross section. Equal inlet and outlet flow keep 200,000 gallons in use."
      : "Wet well cross section. The shaded band marks 1,200 gallons removed from storage. Any incoming water also passes through the pump."}</title>
    <defs>
      <linearGradient id={id + "-water"} x1="0" y1="0" x2="0.2" y2="1">
        <stop stopColor="#15a7bb"/><stop offset="0.5" stopColor="#0b759d"/><stop offset="1" stopColor="#10518c"/>
      </linearGradient>
      <linearGradient id={id + "-wall"} x2="0" y2="1">
        <stop stopColor="#f9fcff"/><stop offset="1" stopColor="#b7cede"/>
      </linearGradient>
      <pattern id={id + "-hatch"} width="7" height="7" patternUnits="userSpaceOnUse">
        <path d="M-1 1L1 -1M0 7L7 0M6 8L8 6" stroke="#51b4c4" opacity=".33"/>
      </pattern>
    </defs>
    <ellipse cx="180" cy="144" rx="154" ry="7" fill="#accada" opacity=".32"/>
    {/* A cutaway wall, safety rail and submerged depth marks. */}
    <g strokeLinejoin="round">
      <path d="M53 36L70 24H307V133L293 145H53Z" fill="#bdd5e5" stroke="#779bb6"/>
      <path d="M65 41H294V134H65Z" fill="#e5f2f7"/>
      <path d="M53 36L70 24H307L293 36Z" fill="white" stroke="#9db9cf"/>
      <path d="M80 26V9H215V26M80 16H215M125 9V26M170 9V26" fill="none" stroke="#65849c" strokeWidth="2"/>
      <path d="M57 36H66V134H281V36H293V145H53V36Z" fill={paint("wall")} stroke="#779bb6" strokeWidth="1.3"/>
      <path d="M293 37L307 24V133L293 145Z" fill="#83a5bf" stroke="#779bb6"/>
    </g>
    {!treatment && <>
      <path d="M66 54H281V94H66Z" fill="#d1f5f3"/>
      <path d="M66 54H281V94H66Z" fill={paint("hatch")}/>
      <path d="M66 54H281" stroke="#047565" strokeDasharray="5 3" strokeWidth="1.7"/>
      <path d="M107 58V88M102 82L107 88L112 82" stroke="#047565" strokeWidth="2" fill="none"/>
      <text x="165" y="79" fill="#0a485a">{number(dropGallons)} gal</text>
    </>}
    <g transform={"translate(0 " + level + ")"}>
      <rect x="66" width="215" height={134 - level} fill={paint("water")}/>
      <path d="M66 0H281" stroke="#0d8599" strokeWidth="2"/>
      <path d="M70 3H102M107 3H125M157 3H197M229 3H268" stroke="#90edf6" strokeWidth="1.7" strokeLinecap="round"/>
      <path d="M81 16H95M108 11H114M216 18H224M187 26H200" stroke="#68d6e2" opacity=".55" strokeWidth="2"/>
    </g>
    <path d="M272 49H281M275 59H281M272 69H281M275 79H281M272 89H281M275 99H281M272 109H281M275 119H281"
      stroke="#51768e" strokeWidth="1.6"/>
    {treatment ? <>
      <text x="173" y="94" fill="white">{number(basinGallons)} gal</text>
      <path d="M91 114H249M242 107L249 114L242 121" fill="none" stroke="#73daed" strokeWidth="2.5"/>
      <Streamline path="M91 114H245" speed={flow / 1.6}/>
    </> : <>
      {flow > 0 && <g>
        <path d="M76 36H83Q91 36 91 50V94" fill="none" stroke="#208dd3" strokeWidth="10"/>
        <Streamline path="M76 36H83Q91 36 91 50V94" speed={flow / 100}/>
        <path d="M77 96Q83 89 91 95Q100 89 104 96" fill="none" stroke="white" strokeWidth="2"/>
      </g>}
      <path d="M207 132H247M212 130V108H234V130" stroke="#163e5d" strokeWidth="4" fill="#295a78"/>
      <rect x="211" y="84" width="23" height="28" rx="5" fill={paint("wall")} stroke="#244a65" strokeWidth="2"/>
      <path d="M217 89V101M223 89V101M229 89V101" stroke="#62849a" strokeWidth="2"/>
    </>}
    <g fill="none" strokeLinejoin="round">
      <path d={inlet} stroke="#284d71" strokeWidth="17"/>
      <path d={inlet} stroke={flow ? "#1d79d8" : "#c5d5e3"} strokeWidth="11"/>
      {flow > 0 && <Streamline path={inlet} speed={flow / (treatment ? 1.6 : 100)}/>}
      <path d={outlet} stroke="#244d65" strokeWidth="17"/>
      <path d={outlet} stroke="#008981" strokeWidth="11"/>
      <Streamline path={outlet} speed={pump ? pump.discharge / 300 : flow / 1.6}/>
      {flow > 0 && <path d={treatment ? "M29 78L35 83L29 88" : "M29 31L35 36L29 41"} stroke="white" strokeWidth="2.6"/>}
      <path d={treatment ? "M331 78L337 83L331 88" : "M331 26L337 31L331 36"} stroke="white" strokeWidth="2.6"/>
    </g>
    {!treatment && <>
      <circle cx="223" cy="114" r="14" fill="#f6fdff" stroke="#244a65" strokeWidth="3"/>
      <circle cx="223" cy="114" r="3.5" fill="#006f72"/>
      <path d="M223 114Q220 107 226 105M223 114Q230 111 232 117M223 114Q226 121 220 123M223 114Q216 117 214 111"
        stroke="#006f72" strokeWidth="3" fill="none" strokeLinecap="round"/>
    </>}
    <text x="28" y={treatment ? 64 : 20} fill="#1757b8">In</text>
    <text x="333" y={treatment ? 64 : 60} fill="#04655e">Out</text>
  </svg>;
}

function Example({ treatment }: { treatment: boolean }) {
  const initial = treatment ? 1.6 : 60;
  const [flow, setFlow] = useState(initial);
  const inputId = useId();
  const unit = treatment ? "MGD" : "gpm";
  const pump = treatment ? undefined : wetWellFlow(flow);
  const result = pump ? pump.discharge : basinHours(flow);
  return <figure className="ww-fl">
    <figcaption>
      <div><span>Flow lab</span><strong>{treatment ? "Basin detention time" : "Wet well drawdown"}</strong></div>
      <button type="button" aria-label="Reset example" title="Reset example" onClick={() => setFlow(initial)}>
        <RotateCcw size={17} aria-hidden="true"/>
      </button>
    </figcaption>
    <div className="ww-fl-body">
      <div className="ww-fl-art"><FlowSection pump={pump} flow={flow}/></div>
      <div className="ww-fl-control">
        <div><label htmlFor={inputId}>{treatment ? "Basin inflow" : "Continuing inflow"}</label>
          <b>{number(flow)} {unit}</b></div>
        <input id={inputId} type="range" min={treatment ? 0.4 : 0} max={treatment ? 3.2 : 240}
          step={treatment ? 0.1 : 10} value={flow}
          aria-valuetext={number(flow) + (treatment ? " million gallons per day" : " gallons per minute")}
          onChange={e => setFlow(e.currentTarget.valueAsNumber)}/>
        <output htmlFor={inputId} aria-atomic="true">
          {treatment ? "Ideal detention time" : "Pump discharge"}
          <strong>{number(result)} {treatment ? "hr" : "gpm"}</strong>
        </output>
      </div>
    </div>
    <div className="ww-fl-work">
      {!pump ? <>
        <div>Time = working volume ÷ flow</div>
        <strong>({number(basinGallons)} gal ÷ {number(flow * 1_000_000)} gal/day) × 24 hr/day {Number(result.toFixed(2)) === result ? "=" : "≈"} {number(result)} hr</strong>
        <span>MGD means million gallons per day. At steady flow and fixed volume, doubling flow halves the ideal detention time.</span>
      </> : <>
        <div>Net drawdown = {number(dropGallons)} gal ÷ {minutes} min = {pump.net} gpm</div>
        <strong>Pump flow = {pump.net} + {flow} = {pump.discharge} gpm</strong>
        <span>The shaded band shows the drop in storage. One pump also removes any steady inflow. Compare the rates in gallons per minute (gpm) with inflow set to zero.</span>
      </>}
    </div>
  </figure>;
}

export default function WastewaterFlowLab({ stream }: { stream: Stream }) {
  return <Example key={stream} treatment={stream === "wastewater-treatment"}/>;
}
