import { useState } from "react";
import {
  Activity,
  ArrowRight,
  BookOpen,
  Cable,
  Calculator,
  CheckCircle2,
  ChevronRight,
  CircuitBoard,
  Database,
  Droplets,
  Gauge,
  Monitor,
  Network,
  RotateCcw,
  Waves,
} from "lucide-react";
import "./Reference.css";

const topics = [
  { name: "Flow", icon: Gauge },
  { name: "Level", icon: Waves },
  { name: "Water quality", icon: Droplets },
];

const devices = [
  {
    group: 0,
    name: "Magnetic flowmeter",
    tag: "FIT-101",
    use: "Full pipes carrying conductive liquids",
    how: "A conductive liquid moving through a magnetic field generates a voltage across two electrodes. The meter converts velocity to volume per unit time using the pipe area.",
    limit:
      "The pipe must run full. Check the meter’s minimum conductivity and grounding requirements.",
    fault:
      "Air can interrupt electrode contact. Compare an erratic signal with pump status, tank level and an independent flow check.",
    clue: "For a fixed bore, doubling the average velocity doubles flow.",
  },
  {
    group: 0,
    name: "Ultrasonic flowmeter",
    tag: "Transit time",
    use: "Temporary checks on a pressurised main",
    how: "Sound crosses the pipe in both directions. A pulse travelling with the liquid arrives sooner than a pulse travelling against it. The time difference reveals velocity.",
    limit:
      "A clamp-on transducer needs good acoustic contact. Enter pipe and lining dimensions correctly and follow the specified straight-run requirements.",
    fault:
      "Bubbles or solids can weaken the signal. Check signal strength, coupling and full-pipe conditions before attributing a drop to the pump.",
    clue: "Transit time measures a time difference. A Doppler meter uses reflections from moving particles or bubbles.",
  },
  {
    group: 0,
    name: "Venturi meter",
    tag: "Differential pressure",
    use: "Measuring flow through a fixed restriction",
    how: "Liquid speeds up through a narrow throat and its static pressure falls. Comparing upstream and throat pressures gives the differential pressure.",
    limit:
      "Use the correct fluid density and throat geometry. Some pressure recovers downstream, so the measured differential exceeds the permanent loss.",
    fault:
      "A plugged pressure tap can freeze or distort the reading. Compare the two pressure signals and review the differential during a known flow change.",
    clue: "At fixed density and geometry, four times the differential pressure gives twice the flow.",
  },
  {
    group: 0,
    name: "Rotameter",
    tag: "Variable area",
    use: "Local indication of a small feed or sample flow",
    how: "Upward flow lifts a float inside a tapered tube. The gap around the float widens until drag and buoyancy balance its weight. Read the specified edge of the float at eye level.",
    limit:
      "A gravity rotameter needs a vertical tube and a scale matched to the liquid. Density and viscosity affect the reading.",
    fault:
      "Scale or debris can leave a float stuck in place. Verify against an independent volume and time measurement under the approved procedure.",
    clue: "The tube area varies with float height. Use the calibrated scale for the actual fluid.",
  },
  {
    group: 1,
    name: "Ultrasonic level",
    tag: "LT-101",
    use: "Non-contact measurement above a tank or wet well",
    how: "The transducer times an echo from the surface. Multiply travel time by sound speed and divide by two to find the air gap. Subtract the gap from the mounting height above the datum.",
    limit:
      "Keep the highest surface outside the sensor’s blind zone. Air temperature affects sound speed.",
    fault:
      "Foam, condensation or a false echo can bias the value or cause signal loss. Verify with an independent level indication and inspect echo quality.",
    clue: "When level rises, the air gap shrinks and the echo returns sooner.",
  },
  {
    group: 1,
    name: "Hydrostatic level",
    tag: "Pressure",
    use: "Measuring depth below foam in an open vessel",
    how: "A vented transmitter compares pressure at its diaphragm with atmospheric pressure. Divide this gauge pressure by liquid density and gravitational acceleration to find depth above the diaphragm.",
    limit:
      "Account for sensor height and liquid density. A sealed vessel also needs compensation for gas pressure above the liquid.",
    fault:
      "A blocked vent can cause readings to drift with weather. Compare the transmitter with an independent depth reading and check the vent condition.",
    clue: "Denser liquid produces higher pressure at the same depth.",
  },
  {
    group: 1,
    name: "Float switch",
    tag: "LSHH-101",
    use: "Independent high-high indication",
    how: "Buoyancy moves a float and changes an electrical contact at a defined point. In this station, the high-high switch has its own protective input, separate from the continuous transmitter.",
    limit:
      "One switch provides a discrete state. It cannot indicate exact depth or rate of rise. The reset point can differ from the trip point.",
    fault:
      "Rags or a fouled hinge can obstruct travel. Treat disagreement with another sensor seriously and follow the approved protection test procedure.",
    clue: "A switch can return to normal while the protective trip remains latched.",
  },
  {
    group: 2,
    name: "Turbidimeter",
    tag: "Scattered light",
    use: "Tracking particle breakthrough after filtration",
    how: "A nephelometer measures light scattered by particles, often at 90° to the incident beam. The optical method determines the reporting unit, such as NTU or FNU.",
    limit:
      "Particle size, colour and optical geometry affect scattering. Turbidity cannot be converted to a unique suspended-solids concentration.",
    fault:
      "Bubbles, a dirty cell or unstable sample flow can create a spike. Check the process promptly, compare a representative sample and verify the instrument against a suitable standard.",
    clue: "Water can appear clear and still contain pathogens. Turbidity alone cannot demonstrate disinfection.",
  },
  {
    group: 2,
    name: "Chlorine analyser",
    tag: "Amperometric",
    use: "Continuous monitoring of a disinfectant residual",
    how: "A target chlorine species reacts at an electrode, producing a current related to its concentration. The method and conditioning determine whether the instrument reports free or total chlorine.",
    limit:
      "Control sample flow and check pH and temperature compensation. For free chlorine, increasing pH shifts the balance from hypochlorous acid toward hypochlorite.",
    fault:
      "A fouled membrane or loss of sample flow can bias the reading. Compare promptly with an approved grab test for the same residual, location and sampling time.",
    clue: "Free and total residual are different measurements. Match the analyser and comparison test.",
  },
  {
    group: 2,
    name: "pH electrode",
    tag: "Glass membrane",
    use: "Checking acid–base conditions during treatment",
    how: "The potential between a glass sensing electrode and a reference depends on hydrogen ion activity. The meter converts the voltage to pH using calibration buffers.",
    limit:
      "Temperature changes the electrode response. Automatic temperature compensation corrects slope, while sample chemistry can also change with temperature.",
    fault:
      "A dry bulb, deposits or a blocked reference junction can slow response. Check fresh buffers bracketing the expected pH and review slope and offset.",
    clue: "A drop of one pH unit corresponds to a tenfold increase in hydrogen ion activity.",
  },
  {
    group: 2,
    name: "Dissolved oxygen",
    tag: "Optical probe",
    use: "Monitoring oxygen available in an aeration basin",
    how: "Oxygen shortens the lifetime of light emitted by a sensor coating after excitation. The probe uses this response and temperature compensation to estimate dissolved oxygen.",
    limit:
      "Pressure, salinity and temperature affect saturation. Probe location must represent the mixed basin. A reading near a diffuser may be unrepresentative.",
    fault:
      "Biofilm can slow the response. Check the coating, compare at the same location with a verified instrument and review calibration history.",
    clue: "A result in mg/L is a concentration. Percent saturation compares it with equilibrium at the local conditions.",
  },
] as const;

type Device = (typeof devices)[number];
const rounded = (n: number) =>
  n.toLocaleString("en-US", { maximumSignificantDigits: 6 });

function example(device: Device, n: number, us: boolean) {
  const pct = n / 100;
  const flow = (us ? 1000 : 100) * pct;
  const unit = us ? " US gpm" : " L/s";
  switch (device.tag) {
    case "FIT-101":
      return [
        "Pipe velocity",
        rounded(pct * 2 * (us ? 3.28084 : 1)) + (us ? " ft/s" : " m/s"),
        us ? "Flow in a 9.84 in bore" : "Flow in a 250 mm bore",
        rounded(1000 * Math.PI * 0.125 ** 2 * pct * 2 * (us ? 15.850323 : 1)) +
          unit,
      ];
    case "Transit time":
      return [
        "Flow",
        rounded(flow) + unit,
        "Time difference",
        n === 0 ? "Zero" : n < 35 ? "Small" : n < 70 ? "Moderate" : "Large",
      ];
    case "Differential pressure":
      return [
        "Differential pressure",
        rounded((us ? 16 : 100) * pct) + (us ? " psi" : " kPa"),
        "Flow at fixed density",
        rounded((us ? 1000 : 100) * Math.sqrt(pct)) + unit,
      ];
    case "Variable area":
      return [
        "Sample flow",
        rounded(5 * pct) + (us ? " US gpm" : " L/min"),
        "Float position",
        n === 0 ? "Seated" : n < 35 ? "Low" : n < 70 ? "Mid tube" : "High",
      ];
    case "LT-101":
      return [
        "Depth",
        rounded(10 * pct * (us ? 3.28084 : 1)) + (us ? " ft" : " m"),
        us ? "Echo · 36.09 ft mount, 1,125 ft/s" : "Echo · 11 m mount, 343 m/s",
        rounded((2000 * (11 - 10 * pct)) / 343) + " ms",
      ];
    case "Pressure":
      return [
        "Fresh water depth",
        rounded(10 * pct * (us ? 3.28084 : 1)) + (us ? " ft" : " m"),
        "Gauge pressure",
        rounded(98.1 * pct * (us ? 0.145038 : 1)) + (us ? " psi" : " kPa"),
      ];
    case "LSHH-101":
      return [
        "Rising level",
        n + "%",
        "High-high contact at 90%",
        n >= 90 ? "Tripped" : "Normal",
      ];
    case "Scattered light":
      return [
        "Turbidity standard",
        rounded(pct) + " NTU",
        "Scattering in this range",
        n === 0 ? "Baseline" : n < 35 ? "Low" : n < 70 ? "Moderate" : "High",
      ];
    case "Amperometric":
      return [
        "pH",
        rounded(6 + 3 * pct),
        "HOCl share · pKa 7.5",
        rounded(100 / (1 + 10 ** (6 + 3 * pct - 7.5))) + "%",
      ];
    case "Glass membrane":
      return [
        "Sample pH",
        rounded(5 + 4 * pct),
        "H⁺ activity vs pH 7",
        rounded(10 ** (2 - 4 * pct)) + "×",
      ];
    case "Optical probe":
      return [
        "Dissolved oxygen",
        rounded(10 * pct) + " mg/L",
        "If saturation is 10 mg/L",
        n + "%",
      ];
  }
}

// Physical principles are illustrated separately from the running station.
// The controls and adjacent text provide the same information without colour.
function InstrumentSketch({ device, n }: { device: Device; n: number }) {
  const y = 92 - 0.72 * n;
  const floatY = 90 - 0.64 * n;
  const tag = device.tag;
  const blue = "#1255a2",
    wet = "#a2e0fb",
    steel = "#355577",
    teal = "#08796e";
  const concentration =
    tag === "Amperometric"
      ? 1 / (1 + 10 ** (6 + 0.03 * n - 7.5))
      : tag === "Glass membrane"
        ? 1 - n / 100
        : n / 100;
  return (
    <svg
      aria-hidden="true"
      className="inst-ref-sketch"
      viewBox="0 0 136 108"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
    >
      {device.group === 1 ? (
        <>
          <path d="M16 14V96H120V14" stroke={steel} strokeWidth={4} />
          <rect x={18} y={y} width={100} height={94 - y} fill={wet} />
          <path d={`M19 ${y}h98`} stroke={blue} />
          {[20, 38, 56, 74, 92].map(t => (
            <path key={t} d={`M103 ${t}h9`} stroke={steel} />
          ))}
          {tag === "LT-101" && (
            <>
              <path d="M52 11H84L79 17H57Z" stroke={steel} fill={blue} />
              <path
                d={`M61 19L68 ${y}L75 19`}
                stroke={teal}
                strokeDasharray="3 4"
              />
            </>
          )}
          {tag === "Pressure" && (
            <>
              <path d="M39 8V86" stroke={steel} />
              <rect x={32} y={80} width={14} height={12} fill={steel} rx={3} />
              <path d={`M76 ${y}V92M71 ${y}h10M71 92h10`} stroke={teal} />
            </>
          )}
          {tag === "LSHH-101" && (
            <>
              <path d="M19 27H116" stroke="#b95905" strokeDasharray="3 4" />
              <path
                d={`M27 26L63 ${n >= 90 ? 18 : 42}`}
                stroke={steel}
                strokeWidth={4}
              />
              <ellipse
                cx={64}
                cy={n >= 90 ? 18 : 42}
                rx={13}
                ry={9}
                fill={n >= 90 ? "#bb4305" : "#fff"}
                stroke={steel}
              />
            </>
          )}
        </>
      ) : device.group === 0 ? (
        tag === "Variable area" ? (
          <>
            <path d="M36 13L53 96H83L100 13Z" fill={wet} stroke={steel} />
            {[25, 41, 57, 73, 89].map(t => (
              <path key={t} d={`M${100 - t * 0.2} ${t}h-8`} stroke={steel} />
            ))}
            <path d={`M64 104h8V${floatY + 10}h-8Z`} fill={teal} />
            <path d={`M54 ${floatY}h28l-7 10H61Z`} fill={blue} stroke={steel} />
          </>
        ) : (
          <>
            <path
              d={
                tag === "Differential pressure"
                  ? "M5 24h26l21 16h22l33-16h24v60h-24L74 68H52L31 84H5"
                  : "M5 24h126v60H5"
              }
              fill={wet}
              stroke={steel}
              strokeWidth={3}
            />
            {tag === "Differential pressure" && (
              <path d="M22 24V11H63V39" stroke={blue} />
            )}
            {tag === "Transit time" && (
              <path
                d="M26 21L106 87M106 21L26 87"
                stroke={teal}
                strokeDasharray="3 4"
              />
            )}
            {tag === "FIT-101" && (
              <>
                <path d="M48 16h40M48 92h40" stroke={blue} strokeWidth={8} />
                <path d="M68 26v56" stroke={teal} strokeDasharray="3 4" />
                <circle cx="68" cy="26" r="5" fill={steel} />
                <circle cx="68" cy="82" r="5" fill={steel} />
              </>
            )}
            {n > 0 && (
              <path
                d={`M13 54h${12 + n * 0.9}m-7 -7l7 7-7 7`}
                stroke={blue}
                strokeWidth={4}
              />
            )}
          </>
        )
      ) : (
        <>
          <path d="M17 18V96H119V18" stroke={steel} strokeWidth={4} />
          <rect x="19" y="33" width="98" height="61" fill={wet} />
          {tag === "Scattered light" ? (
            <>
              <path d="M9 68H108" stroke={blue} strokeWidth={4} />
              <path d="M68 68V11" stroke={teal} strokeWidth={1 + n * 0.06} />
              <rect x={55} y={6} width={26} height={12} rx={4} fill={steel} />
            </>
          ) : (
            <>
              <rect
                x={58}
                y={10}
                width={20}
                height={57}
                fill="#f9fcff"
                stroke={steel}
                rx={5}
              />
              <path
                d="M60 19h16M60 25h16M60 67Q68 85 76 67"
                stroke={blue}
                strokeWidth={3}
              />
            </>
          )}
          {Array.from({ length: Math.round(concentration * 22) }, (_, i) => (
            <circle
              key={i}
              cx={24 + ((i * 31) % 87)}
              cy={39 + ((i * 29) % 50)}
              r={2.4}
              fill={teal}
            />
          ))}
        </>
      )}
    </svg>
  );
}

export function InstrumentLibrary({ us }: { us: boolean }) {
  const [device, select] = useState<Device>(devices[0]);
  const [n, setN] = useState(50);
  const [input, value, name, result] = example(device, n, us);
  return (
    <section className="inst-ref-card">
      <header>
        <h2>
          <Gauge aria-hidden />
          Instrument library
        </h2>
        <span>11 devices</span>
      </header>
      <div
        className="inst-ref-nav"
        role="group"
        aria-label="Instrument families"
      >
        {topics.map(({ name, icon: Icon }, i) => (
          <button
            key={name}
            type="button"
            aria-pressed={device.group === i}
            onClick={() => {
              select(devices.find(item => item.group === i)!);
              setN(50);
            }}
          >
            <Icon aria-hidden />
            {name}
          </button>
        ))}
      </div>
      <div className="inst-ref-library">
        <div
          className="inst-ref-list"
          role="group"
          aria-label="Choose an instrument"
        >
          {devices
            .filter(item => item.group === device.group)
            .map(item => (
              <button
                type="button"
                key={item.tag}
                aria-pressed={item === device}
                onClick={() => {
                  select(item);
                  setN(50);
                }}
              >
                {item.name}
                <ChevronRight aria-hidden />
              </button>
            ))}
        </div>
        <article aria-label={device.name}>
          <div className="inst-ref-label">{device.tag}</div>
          <h3>{device.use}</h3>
          <p>{device.how}</p>
          <div className="inst-ref-demo inst-ref-principle">
            <InstrumentSketch device={device} n={n} />
            <label>
              {input}
              <strong>{value}</strong>
              <input
                aria-label={input}
                type="range"
                min="0"
                max="100"
                value={n}
                aria-valuetext={value}
                onChange={e => setN(+e.target.value)}
              />
            </label>
            <output>
              {name}
              <strong>{result}</strong>
            </output>
          </div>
          <div className="inst-ref-facts">
            <p>
              <b>Measurement limits</b>
              {device.limit}
            </p>
            <p>
              <b>What can go wrong</b>
              {device.fault}
            </p>
          </div>
          <p className="inst-ref-take">
            <CheckCircle2 aria-hidden />
            {device.clue}
          </p>
        </article>
      </div>
    </section>
  );
}

const path = [
  {
    name: "Sensor",
    icon: Gauge,
    title: "LT-101 measures the surface",
    body: "The level transmitter converts a physical distance to an electrical signal. In this example, 60% level corresponds to 13.6 mA.",
    check:
      "If the indicated level differs from a local reference, verify the reference and the signal before changing the control settings.",
  },
  {
    name: "Input",
    icon: Cable,
    title: "The input card scales the current",
    body: "The analogue input converts the loop current to a digital value. The configured endpoints map 4–20 mA to 0–100% of tank height.",
    check:
      "A signal at 0 mA is outside this working span. Check signal quality before treating it as a process value.",
  },
  {
    name: "PLC",
    icon: CircuitBoard,
    title: "LIC-101 compares level with target",
    body: "The programmable logic controller reads inputs, executes the level control and protection logic, then updates its outputs. The speed command goes locally to the variable-frequency drive on P-101.",
    check:
      "A low level can call for more flow while a trip blocks the drive. Compare the level error, drive command and measured inflow.",
  },
  {
    name: "Network",
    icon: Network,
    title: "The network carries tagged data",
    body: "The supervisory system receives readings, status and event data. A remote terminal unit (RTU) can gather signals at a distant site and send them over a communications link.",
    check:
      "The local controller may continue operating during a communications fault. Use the approved fallback procedure to confirm its state.",
  },
  {
    name: "SCADA",
    icon: Database,
    title: "The server records events and trends",
    body: "Supervisory control and data acquisition (SCADA) gathers tagged values for operator displays and alarm processing. A historian stores selected values over time at configured intervals or changes.",
    check:
      "A trend can miss a short event between samples. Check time alignment, data quality and the event log.",
  },
  {
    name: "HMI",
    icon: Monitor,
    title: "The operator sees the process",
    body: "The human–machine interface displays values, modes, alarms and trends. An authorised change to the target travels back to the controller, where local logic determines the output.",
    check:
      "Check the latest timestamp and signal quality before using a displayed value. Acknowledging an alarm records awareness, while clearing its cause requires a separate response.",
  },
];

export function SignalPath() {
  const [active, set] = useState(0);
  const item = path[active];
  return (
    <section className="inst-ref-card">
      <header>
        <h2>
          <Activity aria-hidden />
          Trace the signal
        </h2>
        <span>Example at 60% level</span>
      </header>
      <div
        className="inst-ref-path"
        role="group"
        aria-label="SCADA signal path"
      >
        {path.map(({ name, icon: Icon }, i) => (
          <button
            key={name}
            type="button"
            aria-pressed={active === i}
            onClick={() => set(i)}
          >
            <Icon aria-hidden />
            {i + 1} · {name}
            {i < path.length - 1 && <ArrowRight aria-hidden />}
          </button>
        ))}
      </div>
      <article aria-live="polite">
        <h3>{item.title}</h3>
        <p>{item.body}</p>
        <p className="inst-ref-take">
          <CheckCircle2 aria-hidden />
          {item.check}
        </p>
      </article>
    </section>
  );
}

const review = [
  [
    "Match the meter to the application",
    "A magnetic meter needs enough conductivity. A clamp-on transit-time meter needs a sound path through the pipe and liquid. Across a Venturi, flow varies with the square root of differential pressure at fixed density.",
  ],
  [
    "Separate distance from depth",
    "At 343 m/s, an echo returning in 0.020 s travelled 6.86 m in total. Its one-way air gap is 3.43 m. With the sensor face 11 m above the floor, depth is 11 − 3.43 = 7.57 m.",
  ],
  [
    "Check the sample before adjusting the process",
    "Compare like with like. Match the sampling point and method, allow for sample transport time, check instrument status and verify the process independently. Apply site and jurisdiction requirements to any compliance decision.",
  ],
  [
    "Predict the controller response",
    "Proportional action responds to current error. Integral action accumulates error and can remove a persistent offset if the actuator has enough authority. Derivative action responds to the rate of change and can amplify measurement noise.",
  ],
  [
    "Distinguish four control modes",
    "Manual mode lets the operator request output. Automatic mode follows feedback. In cascade control, the outer loop sets the inner loop’s target. Ratio control keeps one quantity proportional to another, such as feed rate relative to water flow.",
  ],
  [
    "Read an alarm sequence",
    "Prioritise consequences and time to respond using the site alarm plan. Acknowledge, verify actual conditions and follow the approved response. A trip can stay latched after the alarm condition clears. Check all reset requirements first.",
  ],
];

const presets = [
  { name: "Level", si: [0, 10, "m"], us: [0, 32.8084, "ft"] },
  { name: "Flow", si: [0, 100, "L/s"], us: [0, 1000, "US gpm"] },
  { name: "Pressure", si: [-50, 150, "kPa"], us: [-5, 15, "psi"] },
] as const;

export function ExamNotes({ us }: { us: boolean }) {
  const [index, choose] = useState(0);
  const [reverse, flip] = useState(false);
  const [lo, hi, unit] = presets[index][us ? "us" : "si"];
  const [lower, low] = useState(String(lo)),
    [upper, high] = useState(String(hi)),
    [signal, read] = useState("12");
  const a = Number(lower),
    b = Number(upper),
    x = Number(signal);
  const rangeValid =
    [lower, upper].every(
      v => v.trim() && Number.isFinite(+v) && Math.abs(+v) <= 1e6
    ) && b > a;
  const start = reverse ? a : 4,
    end = reverse ? b : 20;
  const valid =
    rangeValid &&
    signal.trim() !== "" &&
    Number.isFinite(x) &&
    x >= start &&
    x <= end;
  const fraction = valid ? (x - start) / (end - start) : 0;
  const answer = reverse ? 4 + fraction * 16 : a + fraction * (b - a);
  const label = reverse ? unit : "mA",
    answerUnit = reverse ? "mA" : unit;
  function preset(i: number) {
    const [l, h] = presets[i][us ? "us" : "si"];
    choose(i);
    low(String(l));
    high(String(h));
    read("12");
    flip(false);
  }
  return (
    <div className="inst-ref-stack">
      <section className="inst-ref-card">
        <header>
          <h2>
            <Calculator aria-hidden />
            4–20 mA calculator
          </h2>
          <button type="button" onClick={() => preset(index)}>
            <RotateCcw aria-hidden />
            Reset range
          </button>
        </header>
        <p>
          Use a linear transmitter with a rising output. The 4 mA live zero
          leaves 16 mA of usable span.
        </p>
        <div className="inst-ref-nav" role="group" aria-label="Signal examples">
          {presets.map(({ name }, i) => (
            <button
              type="button"
              key={name}
              aria-pressed={index === i}
              onClick={() => preset(i)}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="inst-ref-inputs">
          <label>
            Lower limit ({unit})
            <input
              type="number"
              step="any"
              value={lower}
              onChange={e => low(e.target.value)}
            />
          </label>
          <label>
            Upper limit ({unit})
            <input
              type="number"
              step="any"
              value={upper}
              onChange={e => high(e.target.value)}
            />
          </label>
          <label>
            {reverse ? "Reading" : "Signal"} ({label})
            <input
              type="number"
              step="any"
              value={signal}
              onChange={e => read(e.target.value)}
            />
          </label>
          <button
            type="button"
            onClick={() => {
              read(
                valid
                  ? String(answer)
                  : reverse
                    ? "12"
                    : rangeValid
                      ? String((a + b) / 2)
                      : ""
              );
              flip(!reverse);
            }}
          >
            Solve for {label}
          </button>
        </div>
        <div className="inst-ref-demo">
          {valid ? (
            <>
              <label>
                {rounded(100 * fraction)}% of span
                <input
                  aria-label="Position in signal span"
                  type="range"
                  min={0}
                  max={100}
                  step={0.1}
                  value={fraction * 100}
                  onChange={e =>
                    read(
                      String(
                        +(
                          start +
                          (end - start) * (+e.target.value / 100)
                        ).toFixed(8)
                      )
                    )
                  }
                />
                <span>
                  {reverse
                    ? "4 + fraction × 16"
                    : "Lower limit + fraction × range"}
                </span>
              </label>
              <output>
                Calculated reading
                <strong>
                  {rounded(answer)} {answerUnit}
                </strong>
              </output>
            </>
          ) : (
            <p role="alert">
              {!rangeValid
                ? "Enter two limits between −1,000,000 and 1,000,000. The upper limit must exceed the lower one."
                : !reverse && signal !== "" && x === 0
                  ? "Zero current falls outside the working range. Verify the process and check the loop for a fault."
                  : "Enter a value between " +
                    start +
                    " and " +
                    end +
                    " " +
                    label +
                    "."}
            </p>
          )}
        </div>
        {valid && (
          <p>
            Fraction = ({rounded(x)} − {rounded(start)}) ÷ ({rounded(end)} −{" "}
            {rounded(start)}) = {rounded(fraction)}. The result uses the
            unrounded fraction.
          </p>
        )}
      </section>
      <section className="inst-ref-card">
        <header>
          <h2>
            <BookOpen aria-hidden />
            Exam review
          </h2>
          <span>6 key concepts</span>
        </header>
        {review.map(([title, body]) => (
          <details key={title}>
            <summary>{title}</summary>
            <p>{body}</p>
          </details>
        ))}
      </section>
    </div>
  );
}
