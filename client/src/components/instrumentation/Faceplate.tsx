import { useState, type Dispatch } from "react";
import {
  Activity,
  ArrowDownUp,
  Bell,
  Check,
  ChevronDown,
  CircleCheck,
  Gauge,
  History,
  Minus,
  Plus,
  Radar,
  SlidersHorizontal,
  TriangleAlert,
  Waves,
  X,
} from "lucide-react";
import {
  alarms,
  calibrationPoints,
  type Fault,
  type Loop,
} from "@shared/levelControl";
import { equipment, operatingCases } from "@shared/controlLesson";
import {
  current,
  length,
  locked,
  pct,
  rate,
  clock,
  type Run,
  type Action,
  type Patch,
} from "./console";

type PanelProps = { s: Loop; send: Dispatch<Action>; us: boolean };
export function Faceplate({ s, send, us }: PanelProps) {
  const active = alarms(s),
    bad = active.some(a => a.severity === "critical");
  const auto = s.mode === "auto";
  const change = (patch: Patch) => send({ type: "set", patch });
  const value = auto ? s.setpoint : s.manual;
  const label = auto ? "Level setpoint" : "Manual speed";
  const setValue = (v: number) =>
    change(auto ? { setpoint: v } : { manual: v });
  return (
    <section className="ic-panel pl-card" aria-label="Level controller">
      <div className="ic-dark">
        <div className="ic-flex ic-panel-title">
          <strong>
            <Activity /> LIC-101
          </strong>
          <span
            className={
              "ic-chip " + (bad ? "critical" : active.length ? "warn" : "")
            }
          >
            <i />
            {bad ? "Alarm" : active.length ? "Warning" : "Normal"}
          </span>
        </div>
        <div className="ic-digital">
          <div>
            <span>Indicated level</span>
            <strong>
              {s.measured === null ? "—" : s.measured.toFixed(1)}
              <small>{s.measured === null ? "Lost" : "%"}</small>
            </strong>
          </div>
          <div className="ic-indicator">
            <span> LT-101</span>
            <b>{s.current.toFixed(2)} mA</b>
            <span>
              {s.measured === null ? "Bad quality" : length(s.measured, us)}
            </span>
          </div>
        </div>
        <div className="ic-bar" aria-hidden>
          <div style={{ width: (s.measured ?? 0) + "%" }} />
          <i style={{ left: s.setpoint + "%" }} />
        </div>
        <div className="ic-flex ic-ticks">
          <span>0%</span>
          <span>Target {s.setpoint}%</span>
          <span>100%</span>
        </div>
      </div>
      <div className="ic-inset">
        <div className="ic-modes" role="group" aria-label="Control mode">
          {(["auto", "manual"] as const).map(m => (
            <button
              key={m}
              aria-pressed={s.mode === m}
              onClick={() => change({ mode: m })}
            >
              {m === "auto" ? <Radar /> : <SlidersHorizontal />}
              {m === "auto" ? "Auto" : "Manual"}
            </button>
          ))}
        </div>
        <div className="ic-flex">
          <label htmlFor="ic-sp">{label}</label>
          <div className="ic-stepper">
            <button
              aria-label={"Lower " + label}
              disabled={value <= 0}
              onClick={() => setValue(Math.max(0, Math.round(value) - 1))}
            >
              <Minus />
            </button>
            <b>{Number(value.toFixed(1))}%</b>
            <button
              aria-label={"Raise " + label}
              disabled={value >= 100}
              onClick={() => setValue(Math.min(100, Math.round(value) + 1))}
            >
              <Plus />
            </button>
          </div>
        </div>
        <input
          id="ic-sp"
          type="range"
          min="0"
          max="100"
          step="1"
          value={value}
          onChange={e => setValue(+e.target.value)}
          aria-valuetext={pct(value)}
        />
        <div className="ic-flex ic-output">
          <span>
            Drive command <b>{pct(s.output)}</b>
          </span>
          <span>
            {s.measured === null
              ? "Invalid PV"
              : auto
                ? "Error " + (s.setpoint - s.measured).toFixed(1) + " pp"
                : "Manual control"}
          </span>
        </div>
        <div className="ic-select">
          <label htmlFor="ic-incident">Simulate a condition</label>
          <select
            id="ic-incident"
            value={s.fault}
            onChange={e => change({ fault: e.target.value as Fault })}
          >
            {Object.entries(operatingCases).map(([id, name]) => (
              <option value={id} key={id}>
                {id === "normal" ? "Normal operation" : name}
              </option>
            ))}
          </select>
          <ChevronDown />
        </div>
      </div>
    </section>
  );
}
export function Meters({
  s,
  us,
  pick,
}: {
  s: Loop;
  us: boolean;
  pick: (i: number) => void;
}) {
  const values = [
    [
      3,
      "Actual level",
      length(s.level, us),
      pct(s.level) + " reference",
      Waves,
    ],
    [1, "Inlet flow", rate(s.flow, us), "FIT-101", Activity],
    [4, "Outlet flow", rate(s.demand, us), "HV-102", ArrowDownUp],
    [
      0,
      "Pump speed",
      pct(s.speed),
      locked(s) ? "Inhibited" : s.speed > 0.05 ? "Running" : "At rest",
      Gauge,
    ],
  ] as const;
  return (
    <div className="ic-meters">
      {values.map(([i, k, v, info, Icon]) => (
        <button key={k} onClick={() => pick(i)}>
          <span>
            <Icon />
            {k}
          </span>
          <strong>{v}</strong>
          <small>{info}</small>
        </button>
      ))}
    </div>
  );
}

export function EquipmentNote({
  part,
  setPart,
  s,
  us,
}: {
  part: number;
  setPart: (v: number | null) => void;
  s: Loop;
  us: boolean;
}) {
  const [code, name, desc, tip] = equipment[part];
  const now = [
    pct(s.speed),
    rate(s.flow, us),
    s.measured == null ? "Signal lost" : s.current.toFixed(2) + " mA",
    length(s.level, us),
    rate(s.demand, us),
    pct(s.output),
    s.interlock ? "Latched" : "Ready",
  ];
  return (
    <section className="ic-note pl-card">
      <div className="ic-flex">
        <span className="ic-code">
          {code} · {now[part]}
        </span>
        <button
          className="pl-icon"
          aria-label="Close inspection"
          onClick={() => setPart(null)}
        >
          <X />
        </button>
      </div>
      <h2>{name}</h2>
      <p>
        {us && part === 3
          ? "At full scale this tank holds about 2,642 US gallons in 32.81 ft. Each percentage point stores about 26.4 gallons. Compare this reference with the level transmitter."
          : desc}
      </p>
      <div className="ic-flex">
        <p>
          <b>Try this. </b>
          {us && part === 3
            ? "A net inflow of 158.5 gpm over ten seconds adds about one percentage point."
            : tip}
        </p>
        <button className="pl-text" onClick={() => setPart((part + 1) % 7)}>
          Next instrument →
        </button>
      </div>
    </section>
  );
}
export function AlarmPanel({
  run,
  send,
  calibration,
  log,
  show,
}: {
  log: boolean;
  show: (v: boolean) => void;
  run: Run;
  send: Dispatch<Action>;
  calibration: () => void;
}) {
  const s = current(run),
    live = alarms(s);
  return (
    <section className="ic-alarms pl-card" aria-label="Alarms and event log">
      <div className="ic-flex">
        <h2>
          <Bell />
          Alarms <span>{live.length}</span>
        </h2>
        <button className="pl-text" onClick={() => show(!log)}>
          <History />
          {log ? "Active alarms" : "Event log"}
        </button>
      </div>
      {log ? (
        <ol className="ic-log">
          {run.events.map((e, i) => (
            <li key={i} data-kind={e.kind}>
              <time>{clock(e.time)}</time>
              {e.text}
            </li>
          ))}
        </ol>
      ) : !live.length ? (
        <div className="ic-clear">
          <CircleCheck />
          <b>No active alarms</b>
          <p>
            {s.fault === "demand"
              ? s.mode === "manual"
                ? "Demand rose, but manual output stays fixed. Compare inlet and outlet flows to predict how the level will change."
                : "Outlet demand increased. Watch how the controller adjusts inlet flow."
              : s.fault === "bias"
                ? "A single reading near mid-scale can hide sensor drift. Test both endpoints to check the span."
                : "Try Sensor drift to see a transmitter disagree with the independent level reference."}
          </p>
          {s.fault === "bias" ? (
            <button className="pl-text" onClick={calibration}>
              Check calibration →
            </button>
          ) : (
            <button
              className="pl-text"
              onClick={() => send({ type: "set", patch: { fault: "bias" } })}
            >
              Simulate sensor drift →
            </button>
          )}
        </div>
      ) : (
        live.map(a => (
          <div className="ic-alarm" data-kind={a.severity} key={a.id}>
            <b>
              <TriangleAlert />
              {a.title}
            </b>
            <p>{a.detail}</p>
            <div className="ic-flex">
              <button
                className="pl-text"
                disabled={run.acknowledged.includes(a.id)}
                onClick={() => send({ type: "ack", id: a.id })}
              >
                <Check />
                {run.acknowledged.includes(a.id)
                  ? "Acknowledged"
                  : "Acknowledge"}
              </button>
              {a.id === "high-high" ? (
                <button
                  className="pl-text"
                  disabled={s.level >= 85}
                  onClick={() => send({ type: "tripReset" })}
                >
                  Reset trip
                </button>
              ) : a.id === "bias" ? (
                <button className="pl-text" onClick={calibration}>
                  Check calibration →
                </button>
              ) : a.id === "trip" || a.id === "signal" ? (
                <button
                  className="pl-text"
                  onClick={() =>
                    send({ type: "set", patch: { fault: "normal" } })
                  }
                >
                  Clear fault
                </button>
              ) : null}
            </div>
          </div>
        ))
      )}
    </section>
  );
}

export function Calibration({
  s,
  send,
  us,
  corrected,
}: PanelProps & { corrected: boolean }) {
  const [values, check] = useState<number[]>([]);

  const points = calibrationPoints(s);
  const simulate = () => send({ type: "set", patch: { fault: "bias" } });
  return (
    <section className="pl-card ic-notes ic-cal">
      <div className="ic-flex">
        <h2>
          <Gauge />
          Two-point calibration
        </h2>
        <span className="ic-code">LT-101</span>
      </div>
      <p>
        Compare two isolated test inputs with the 4–20 mA span. This bench
        exercise leaves the simulated tank running.
      </p>
      <figure className="ic-span">
        <svg
          viewBox="0 0 310 124"
          role="img"
          aria-label={
            values.length === 2
              ? "Reference rises from 4 to 20 milliamps. Test results are " +
                points[0].toFixed(2) +
                " and " +
                points[1].toFixed(2) +
                " milliamps."
              : "Reference rises from 4 mA at zero input to 20 mA at full scale. Run both tests to compare the endpoints."
          }
        >
          {[0, 4, 12, 20].map(v => (
            <g key={v}>
              <path
                d={`M42 ${100 - v * 4.25}H288`}
                stroke="#d0deef"
                strokeDasharray={v ? "3 3" : undefined}
              />
              <text x="34" y={104 - v * 4.25} textAnchor="end">
                {v}
              </text>
            </g>
          ))}
          <text x="42" y="118">
            0%
          </text>
          <text x="288" y="118" textAnchor="end">
            100%
          </text>
          <path
            d="M46 83L284 15"
            stroke="#2860cf"
            strokeWidth="2.5"
            fill="none"
          />
          {values.length === 2 && (
            <path
              d={`M46 ${100 - points[0] * 4.25}L284 ${100 - points[1] * 4.25}`}
              stroke="#b3530b"
              strokeWidth="2"
              strokeDasharray="5 4"
            />
          )}
          {values.map(i => (
            <circle
              key={i}
              cx={i ? 284 : 46}
              cy={100 - points[i] * 4.25}
              r="5"
              fill="#b3530b"
              stroke="white"
              strokeWidth="1.6"
            />
          ))}
        </svg>
        <figcaption>
          <span>Reference · mA</span>
          <span>Measured · mA</span>
        </figcaption>
      </figure>
      {points.map((v, i) => (
        <div key={i} className="ic-cal-row">
          <span>
            <b>
              {i ? "Full scale" : "Zero"} · {length(i * 100, us)}
            </b>
            Expected {i ? "20.00" : "4.00"} mA
          </span>
          {values.includes(i) ? (
            <strong>{v.toFixed(2)} mA</strong>
          ) : (
            <button
              className="pl-text"
              onClick={() => check(prev => [...prev, i])}
            >
              {i ? "Test span" : "Test zero"}
            </button>
          )}
        </div>
      ))}
      <div role="status">
        {s.fault === "signal" ? (
          <p>
            Both references need a valid signal. Clear the signal fault first.
          </p>
        ) : values.length === 2 ? (
          <p>
            {s.fault === "bias"
              ? "Zero is 1.60 mA high. The measured span is 12.80 mA, so both zero and span need correction."
              : "Both endpoints agree. This test alone cannot establish linearity between them."}
          </p>
        ) : (
          <p>
            {corrected
              ? "Correction applied. Check both points again."
              : "Test both endpoints before adjusting the transmitter."}
          </p>
        )}
      </div>
      {s.fault === "bias" ? (
        <button
          className="pl-primary"
          disabled={values.length !== 2}
          onClick={() => {
            send({ type: "calibrate" });
            check([]);
          }}
        >
          Apply simulated correction
        </button>
      ) : s.fault === "signal" ? (
        <button
          className="pl-text"
          onClick={() => send({ type: "set", patch: { fault: "normal" } })}
        >
          Restore simulated signal
        </button>
      ) : (
        <button className="pl-text" onClick={simulate}>
          Introduce sensor drift →
        </button>
      )}
    </section>
  );
}

export function Tuning({ s, send }: PanelProps) {
  const terms = [
    ["kp", "Proportional gain", 12, 0.5, s.proportional, ""],
    ["ki", "Integral gain", 1, 0.05, s.integral, "/s"],
    ["kd", "Derivative gain", 8, 0.5, s.derivative, " s"],
  ] as const;
  return (
    <section className="pl-card ic-notes ic-tune">
      <div className="ic-flex">
        <h2>
          <SlidersHorizontal />
          Tune LIC-101
        </h2>
        <button
          className="pl-text"
          onClick={() =>
            send({ type: "set", patch: { kp: 4, ki: 0.2, kd: 1 } })
          }
        >
          Reset gains
        </button>
      </div>
      {terms.map(([key, label, max, step, contrib, unit]) => (
        <div key={key}>
          <div className="ic-flex">
            <label htmlFor={"ic-" + key}>{label}</label>
            <strong>
              {s[key]}
              {unit}
            </strong>
          </div>
          <input
            id={"ic-" + key}
            type="range"
            min="0"
            max={max}
            step={step}
            value={s[key]}
            onChange={e =>
              send({ type: "set", patch: { [key]: +e.target.value } })
            }
          />
          <div className="ic-output">
            {key === "ki"
              ? "I + tracking bias"
              : key === "kd"
                ? "Filtered D"
                : "P"}{" "}
            · {contrib.toFixed(2)} points
          </div>
        </div>
      ))}
      <p>
        {locked(s)
          ? "Automatic response is inhibited. Check the alarm panel."
          : s.mode === "manual"
            ? "Manual mode tracks the selected command. Switch to Auto to test the gains."
            : "Step the setpoint and compare the response in the historian."}
      </p>
      <button
        className="pl-primary"
        disabled={s.mode !== "auto" || locked(s)}
        onClick={() =>
          send({ type: "response", delta: s.setpoint >= 80 ? -10 : 10 })
        }
      >
        {s.setpoint >= 80 ? "Lower" : "Raise"} target by 10 points
      </button>
    </section>
  );
}
