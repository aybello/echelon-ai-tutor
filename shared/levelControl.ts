// One-second training model. All levels, VFD speeds and controller terms
// are percentages. Flow is L/s, current is mA. No plant I/O or site limits.
export type Fault = "normal" | "demand" | "bias" | "signal" | "trip";

export type Loop = {
  seconds: number;
  level: number; // independent reference (10 m full scale, 10,000 L)
  measured: number | null; // LT-101, null on lost signal
  current: number;
  speed: number;
  flow: number; // FIT-101
  demand: number; // delivered outlet flow, limited by water available
  setpoint: number;
  manual: number;
  output: number; // final VFD command after limits and permissives
  kp: number;
  ki: number;
  kd: number;
  mode: "auto" | "manual";
  fault: Fault;
  interlock: boolean;
  proportional: number;
  integral: number; // includes initial bias and manual tracking
  derivative: number;
};

export type Alarm = {
  id: string;
  severity: "warning" | "critical";
  title: string;
  detail: string;
};

type Patch = Partial<
  Pick<Loop, "setpoint" | "manual" | "kp" | "ki" | "kd" | "mode" | "fault">
>;

export function initial(): Loop {
  return {
    seconds: 0,
    level: 60,
    measured: 60,
    current: 13.6,
    speed: 40,
    flow: 40,
    demand: 40,
    setpoint: 60,
    manual: 40,
    output: 40,
    kp: 4,
    ki: 0.2,
    kd: 1,
    mode: "auto",
    fault: "normal",
    interlock: false,
    proportional: 0,
    integral: 40,
    derivative: 0,
  };
}

const clamp = (value: number, max = 100) => Math.min(max, Math.max(0, value));
const litresPerPoint = 100;
const outflow = (s: Loop) => (s.fault === "demand" ? 70 : 40);

// Two simulated reference inputs, 0 m and 10 m. The biased transmitter has
// a high zero (+1.6 mA) and compressed span (12.8 mA instead of 16 mA).
export function calibrationPoints(s: Loop): [number, number] {
  if (s.fault === "signal") return [0, 0];
  if (s.fault === "bias") return [5.6, 18.4];
  return [4, 20];
}

// Evaluate the controller on a fresh sample. A settings edit does not
// integrate elapsed time or create a derivative kick at a setpoint step.
function control(s: Loop, previous: Loop, tick: boolean): Loop {
  const measured =
    s.fault === "signal"
      ? null
      : s.fault === "bias"
        ? 10 + 0.8 * s.level
        : s.level;
  const current = measured === null ? 0 : 4 + measured * 0.16;
  const interlock = s.interlock || s.level >= 90;
  const inhibited =
    interlock || s.fault === "trip" || (s.mode === "auto" && measured === null);
  const error = measured === null ? 0 : s.setpoint - measured;
  const proportional = s.kp * error;
  const transferred = previous.mode !== s.mode;

  // Derivative on measured level with a one-sample low-pass filter. Discard
  // the old slope on sensor recalibration, tuning changes or loss of signal.
  let derivative = previous.derivative;
  if (
    inhibited ||
    s.mode === "manual" ||
    transferred ||
    measured === null ||
    previous.measured === null ||
    s.kd !== previous.kd ||
    (!tick && measured !== previous.measured)
  ) {
    derivative = 0;
  } else if (tick) {
    derivative = 0.5 * (derivative - s.kd * (measured - previous.measured));
  }

  let integral = previous.integral;
  if (s.mode === "manual" || transferred) {
    // Track the selected output for a bumpless return to automatic.
    integral =
      (s.mode === "manual" ? s.manual : previous.output) - proportional;
  } else if (tick && !inhibited) {
    const base = proportional + integral + derivative;
    const increment = s.ki * error;
    // Conditional integration up to the command limits. Integration in the
    // opposite direction remains available to unwind a saturated controller.
    integral +=
      increment > 0
        ? Math.min(increment, Math.max(0, 100 - base))
        : Math.max(increment, Math.min(0, -base));
  }

  const output = inhibited
    ? 0
    : s.mode === "manual"
      ? s.manual
      : clamp(proportional + integral + derivative);
  const speed = inhibited ? 0 : s.speed;
  const flow = speed; // illustrative linear drive-to-flow relation
  return {
    ...s,
    measured,
    current,
    interlock,
    proportional,
    integral,
    derivative,
    output,
    speed,
    flow,
    manual: s.mode === "auto" ? output : s.manual,
    demand: Math.min(outflow(s), s.level * litresPerPoint + flow),
  };
}

export function configure(s: Loop, patch: Patch): Loop {
  const next = { ...s };
  const limits = { setpoint: 100, manual: 100, kp: 12, ki: 1, kd: 8 };
  for (const key of Object.keys(limits) as (keyof typeof limits)[]) {
    const n = patch[key];
    if (typeof n === "number" && Number.isFinite(n))
      next[key] = clamp(n, limits[key]);
  }
  if (patch.mode === "manual" || patch.mode === "auto") next.mode = patch.mode;
  if (
    patch.fault &&
    ["normal", "demand", "signal", "trip", "bias"].includes(patch.fault)
  )
    next.fault = patch.fault;
  return control(next, s, false);
}

export function step(s: Loop): Loop {
  // VFD closes half the remaining speed gap per second. Integrate the
  // delivered flow over this interval before sampling the new level.
  const speed = (s.speed + s.output) / 2;
  const level = clamp(s.level + (speed - outflow(s)) / litresPerPoint);
  return control({ ...s, seconds: s.seconds + 1, speed, level }, s, true);
}

export function resetTrip(s: Loop): Loop {
  // Independent LSHH-101 has a latched action and a separate reset threshold.
  // Reset cannot clear an injected motor fault or force an invalid input good.
  return s.interlock && s.level < 85
    ? control({ ...s, interlock: false }, s, false)
    : s;
}

export function calibrate(s: Loop): Loop {
  return s.fault === "bias" ? configure(s, { fault: "normal" }) : s;
}

export function alarms(s: Loop): Alarm[] {
  const active: Alarm[] = [];
  if (s.interlock)
    active.push({
      id: "high-high",
      severity: "critical",
      title: "LSHH-101 · High-high trip",
      detail:
        s.level >= 85
          ? "The independent switch latched at 90%. The inlet stays off until the reference falls below 85% and the trip is reset."
          : "Level is below 85%. Check the cause and the requested inlet command before resetting the simulated trip.",
    });
  if (s.fault === "trip")
    active.push({
      id: "trip",
      severity: "critical",
      title: "P-101 · Drive trip",
      detail:
        "The drive is unavailable. Compare the flowmeter with the falling level. Clear the simulated drive fault to restore the drive.",
    });
  if (s.measured === null) {
    active.push({
      id: "signal",
      severity: "critical",
      title: "LT-101 · Signal lost",
      detail:
        "0 mA is outside the 4–20 mA range. Use the independent reference. Automatic filling is inhibited while the signal is invalid.",
    });
  } else {
    if (Math.abs(s.level - s.measured) >= 1.5)
      active.push({
        id: "bias",
        severity: "warning",
        title: "LT-101 · Reference mismatch",
        detail:
          "The indicated level differs from the reference by at least 1.5 percentage points. Check both transmitter endpoints.",
      });
    if (s.measured >= 80)
      active.push({
        id: "high",
        severity: "warning",
        title: "LT-101 · High level",
        detail:
          "Indicated level reached 80%. Check the reference, inlet command and outlet flow. The independent switch trips at 90% actual level.",
      });
    if (s.measured <= 30)
      active.push({
        id: "low",
        severity: "warning",
        title: "LT-101 · Low level",
        detail:
          "Indicated level is 30% or less. Compare the reference and both flows. Check pump availability, mode and setpoint.",
      });
  }
  return active;
}
