import {
  initial,
  step,
  configure,
  alarms,
  resetTrip,
  calibrate,
  type Loop,
  type Fault,
} from "@shared/levelControl";
import { operatingCases } from "@shared/controlLesson";
export type Patch = Parameters<typeof configure>[1];
type Entry = { time: number; text: string; kind: "alarm" | "clear" | "action" };
export type Run = { samples: Loop[]; acknowledged: string[]; events: Entry[] };
export type Action =
  | { type: "tick"; count: number }
  | { type: "set"; patch: Patch }
  | { type: "start"; fault?: Fault }
  | { type: "ack"; id: string }
  | { type: "tripReset" }
  | { type: "calibrate" }
  | { type: "response"; delta: number };
export const current = (run: Run) => run.samples[run.samples.length - 1];
const event = (
  s: Loop,
  text: string,
  kind: Entry["kind"] = "action"
): Entry => ({ time: s.seconds, text, kind });
function add(run: Run, s: Loop, action?: string): Run {
  const prev = current(run);
  const active = alarms(s);
  const before = alarms(prev);
  const events = [
    ...active
      .filter(a => !before.some(b => a.id === b.id))
      .map(a => event(s, a.title, "alarm")),
    ...before
      .filter(b => !active.some(a => a.id === b.id))
      .map(b => event(s, b.title + " cleared", "clear")),
    ...(action ? [event(s, action)] : []),
  ];
  return {
    samples:
      s.seconds === prev.seconds
        ? [...run.samples.slice(0, -1), s]
        : [...run.samples.slice(-120), s],
    acknowledged: run.acknowledged.filter(id => active.some(a => a.id === id)),
    events: events.length
      ? [...events, ...run.events].slice(0, 60)
      : run.events,
  };
}
export function start(fault: Fault = "normal"): Run {
  const base = initial();
  const run: Run = {
    samples: [base],
    acknowledged: [],
    events: [event(base, "Automatic control started at 60%")],
  };
  return fault === "normal"
    ? run
    : add(run, configure(base, { fault }), operatingCases[fault] + " applied");
}
export function reduce(run: Run, a: Action): Run {
  const s = current(run);
  switch (a.type) {
    case "start":
      return start(a.fault);
    case "tick": {
      let result = run;
      for (let i = 0; i < a.count; i++)
        result = add(result, step(current(result)));
      return result;
    }
    case "set": {
      const n = configure(s, a.patch);
      const action =
        n.fault !== s.fault
          ? operatingCases[n.fault] + " selected"
          : n.mode !== s.mode
            ? (n.mode === "auto" ? "Automatic" : "Manual") + " mode"
            : n.setpoint !== s.setpoint
              ? "Setpoint changed to " + n.setpoint + "%"
              : n.manual !== s.manual && n.mode === "manual"
                ? "Manual command " + pct(n.manual)
                : undefined;
      return add(run, n, action);
    }
    case "response": {
      const setpoint = Math.max(0, Math.min(100, s.setpoint + a.delta));
      if (s.mode !== "auto" || locked(s) || setpoint === s.setpoint) return run;
      return add(
        run,
        configure(s, { setpoint }),
        "Setpoint changed to " + setpoint + "%"
      );
    }
    case "ack": {
      const alarm = alarms(s).find(v => v.id === a.id);
      if (!alarm || run.acknowledged.includes(a.id)) return run;
      return {
        ...run,
        acknowledged: [...run.acknowledged, a.id],
        events: [event(s, alarm.title + " acknowledged"), ...run.events].slice(
          0,
          60
        ),
      };
    }
    case "tripReset": {
      const n = resetTrip(s);
      return n === s ? run : add(run, n, "High-high latch reset");
    }
    case "calibrate": {
      const n = calibrate(s);
      return n === s ? run : add(run, n, "LT-101 calibration restored");
    }
  }
}
// The opening trace is a simulated setpoint test. Every point uses the same
// one-second solver as the running panel, including the initial steady state.
export function startup(): Run {
  const base = {
    ...initial(),
    setpoint: 50,
    level: 50,
    measured: 50,
    current: 12,
  };
  let run: Run = {
    samples: [base],
    acknowledged: [],
    events: [event(base, "Automatic control started at 50%")],
  };
  run = reduce(run, { type: "tick", count: 12 });
  run = reduce(run, { type: "response", delta: 10 });
  return reduce(run, { type: "tick", count: 48 });
}
export const clock = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, "0") +
  ":" +
  String(n % 60).padStart(2, "0");
export const rate = (n: number, us: boolean) =>
  (n * (us ? 15.85032314 : 1)).toFixed(us ? 0 : 1) + (us ? " gpm" : " L/s");
export const length = (percent: number, us: boolean) =>
  (percent * (us ? 0.32808399 : 0.1)).toFixed(2) + (us ? " ft" : " m");
export const pct = (n: number | null) =>
  n === null ? "No signal" : n.toFixed(1) + "%";
export const locked = (s: Loop) =>
  s.interlock ||
  s.fault === "trip" ||
  (s.mode === "auto" && s.measured === null);
