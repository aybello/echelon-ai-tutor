import {
  equipment,
  lessonTopics,
  operatingCases,
  topics,
} from "../shared/controlLesson";
import {
  briefs,
  details,
  describeTrial,
  viewNames,
  views,
} from "../shared/pumpLessons";
import {
  isNetwork,
  waterModes,
  sewerModes,
  validMode,
  networkFaults,
  networkReadings,
  networkNote,
  workedExample,
} from "../shared/municipality";
import { calculate, products } from "../shared/dosing";
import {
  chemicals,
  conditions,
  equipment as dosingEquipment,
} from "../shared/dosingLesson";
import { inventory, num, units } from "../shared/dosingUnits";
import { z } from "zod";
import {
  hydraulics,
  fmt,
  incidentReadings,
  incidents,
  lessonFor,
  plantFor,
  unitIds,
  validFlow,
  type LabFocus,
  type UnitId,
} from "../shared/processLab";
import { parts } from "../shared/processParts";

// Match the station sliders, including fractional ticks such as 0.012 mg/L.
function onSlider(value: number, step: number, min: number, max: number) {
  const tick = value / step;
  const nearest = Math.round(tick);
  return nearest >= min && nearest <= max && Math.abs(tick - nearest) < 1e-8;
}

const dosingInput = z
  .object({
    chemical: z.enum(chemicals),
    mode: z.enum(["auto", "manual"]),
    fault: z.enum(["normal", "air", "block", "weak", "empty"]),
    index: z
      .number()
      .int()
      .min(0)
      .max(dosingEquipment.length - 1)
      .optional(),
    flow: z.number().int().min(0).max(24000).multipleOf(100),
    dose: z.number().min(0),
    strength: z.number().positive(),
    density: z.number().min(1).max(1.6).multipleOf(0.01),
    fill: z.number().int().min(0).max(100),
    // Switching to manual copies the full-precision automatic command.
    manual: z.number().min(0).max(100),
  })
  .strict()
  .refine(s => {
    const p = products[s.chemical];
    return (
      onSlider(s.dose, p.dose / 50, 0, 150) &&
      onSlider(s.strength, p.strength / 100, 25, 150)
    );
  });

function dosingContext(s: z.infer<typeof dosingInput>, us: boolean) {
  const p = products[s.chemical];
  const r = calculate(s);
  const u = units(us);
  const fill = inventory(s);
  const [condition, lesson] = conditions[s.fault];
  const concentration = r.concentration * (s.fault === "weak" ? 0.75 : 1);
  const runtime =
    r.remaining === null ? "no drawdown" : num(r.remaining, 1) + " h to empty";
  return [
    "Chemical feed and dosing · simulated training station",
    p.solution,
    p.lesson,
    ...(s.index === undefined ? [] : dosingEquipment[s.index]),
    "Selected condition · " + condition,
    "Water flow " +
      u.water(s.flow) +
      ", target dose " +
      num(s.dose, 3) +
      " mg/L, target mass " +
      u.mass(r.active) +
      ".",
    "Stock " +
      num(s.strength, 3) +
      "% by mass at " +
      u.density(s.density) +
      ", nominal " +
      num(r.concentration) +
      " g/L, effective " +
      num(concentration) +
      " g/L.",
    "Required feed " +
      u.feed(r.required) +
      ", pump capacity " +
      u.feed(p.capacity) +
      ".",
    (s.mode === "manual"
      ? "Manual setting " + num(s.manual, 1) + "%"
      : "Flow paced") +
      ", pump command " +
      num(r.speed, 1) +
      "%, discharge pressure " +
      u.pressure(r.pressure) +
      ".",
    "Solution feed " +
      u.feed(r.feed) +
      ", delivered dose " +
      num(r.delivered, 3) +
      " mg/L.",
    "Day tank " +
      u.stock(fill * 10) +
      " of " +
      u.stock(1000) +
      ", " +
      runtime +
      ".",
    !s.flow
      ? "Zero water flow inhibits both modes. No chemical is added."
      : !fill
        ? conditions.empty[1]
        : !r.speed
          ? "The command is zero. The selected condition cannot be diagnosed from a stopped pump."
          : s.mode === "manual" && s.fault === "normal"
            ? "Manual holds the command as water flow changes. The dose target is for comparison only."
            : lesson,
    ...(r.limited
      ? [
          "The automatic command is capped at 100%. The calculated feed exceeds capacity.",
        ]
      : []),
    "Explain the simulated readings only. Distinguish applied dose from measured residual and treatment performance. Never recommend real doses, chemical handling, equipment changes or compliance decisions. Defer to approved facility procedures.",
  ].join("\n");
}

// Never accept equipment copy, readings or a prompt supplied by the browser.
export const labInput = z
  .object({
    unit: z.custom<UnitId>(
      v => typeof v === "string" && unitIds.includes(v as UnitId)
    ),
    dosing: dosingInput.optional(),
    control: z
      .object({
        mode: z.enum(["auto", "manual"]),
        fault: z.enum(["normal", "demand", "bias", "signal", "trip"]),
        index: z
          .number()
          .int()
          .min(0)
          .max(equipment.length - 1)
          .optional(),
        setpoint: z.number().int().min(0).max(100),
        interlock: z.boolean(),
        topic: z.enum(topics),
      })
      .strict()
      .optional(),
    pumping: z
      .object({
        mode: z.enum(["single", "parallel", "series"]),
        fault: z.enum(["none", "suction", "throttle", "trip"]),
        view: z.enum(views),
        speed: z.number().int().min(60).max(110),
        staticHead: z.number().int().min(0).max(40),
        index: z.number().int().min(0).max(5).optional(),
      })
      .strict()
      .optional(),
    part: z.number().int().min(0).max(3).optional(),
    flow: z.number().refine(validFlow),
    mode: z.enum([...waterModes, ...sewerModes]).optional(),
    fault: z
      .enum([
        "blower",
        "blanket",
        "rain",
        "breakthrough",
        "residual",
        ...networkFaults,
      ])
      .optional(),
    phase: z.union([z.literal(0), z.literal(1), z.literal(2)]).optional(),
    us: z.boolean(),
  })
  .strict()
  .refine(
    f =>
      f.dosing === undefined ||
      (f.unit === "laboratory" &&
        f.flow === 6000 &&
        f.control === undefined &&
        f.pumping === undefined &&
        f.part === undefined &&
        f.phase === undefined &&
        f.mode === undefined &&
        f.fault === undefined)
  );

export function labContext(focus: LabFocus) {
  const { unit, flow, phase, fault, part, us } = focus;
  if (focus.dosing !== undefined) {
    const parsed = labInput.safeParse(focus);
    return parsed.success && parsed.data.dosing
      ? dosingContext(parsed.data.dosing, us)
      : null;
  }
  if (focus.control) {
    if (
      unit !== "laboratory" ||
      flow !== 6000 ||
      part !== undefined ||
      phase !== undefined ||
      fault !== undefined ||
      focus.mode !== undefined ||
      focus.pumping !== undefined
    )
      return null;
    const c = focus.control;
    const device = c.index === undefined ? [] : equipment[c.index];
    if (
      !device ||
      !Object.hasOwn(lessonTopics, c.topic) ||
      !Object.hasOwn(operatingCases, c.fault)
    )
      return null;
    return [
      "Process control and instrumentation · simulated training station",
      lessonTopics[c.topic],
      ...device,
      "Inlet pump model. LT-101 scales 0–10 m to 4–20 mA. Physical high-high latch at 90%, reset below 85%.",
      "Selected simulation: " +
        operatingCases[c.fault] +
        ", " +
        c.mode +
        ", target " +
        c.setpoint +
        "%, latch " +
        (c.interlock ? "engaged" : "clear") +
        ".",
      "Use " +
        (us ? "US units (ft and US gpm)" : "SI units") +
        " for examples. No live readings are provided. Discuss this teaching model only. Never direct real equipment changes.",
    ].join("\n");
  }
  if (focus.pumping) {
    const s = focus.pumping;
    if (
      unit !== "pump" ||
      flow !== 6000 ||
      part !== undefined ||
      phase !== undefined ||
      fault !== undefined ||
      focus.mode !== undefined
    )
      return null;
    const item = s.index == null ? briefs[s.view] : details[s.view][s.index];
    if (!item) return null;
    return [
      "Pumping systems · " + viewNames[s.view],
      ...item,
      describeTrial(s, us),
      "Explain the visible example. No field instructions. Defer to approved procedures.",
    ].join("\n");
  }
  const path = plantFor(unit);
  if (isNetwork(path)) {
    if (
      flow !== 6000 ||
      (fault
        ? focus.mode !== undefined
        : !focus.mode || !validMode(path, focus.mode))
    )
      return null;
  } else if (focus.mode !== undefined) return null;
  const incident = incidents.find(i => i.unit === unit && i.id === fault);
  if (
    fault &&
    (!incident || phase == null || flow !== (fault === "rain" ? 12000 : 6000))
  )
    return null;
  if (!fault && phase !== undefined) return null;
  const [title, description, check, detail] = lessonFor(unit);
  const notes = [
    "",
    "The learner is exploring an educational 3D process model.",
    path + " / " + title,
    description,
    check,
    detail,
  ];
  if (part != null) {
    const component = parts[unit][part];
    if (!component) return null;
    notes.push("Selected component", ...component);
  }
  if (isNetwork(path) && focus.mode) {
    notes.push(
      "Municipal simulation",
      networkNote[focus.mode],
      ...networkReadings(focus.mode, us).map(([k, v]) => k + " " + v),
      workedExample(focus.mode, us)
    );
  }
  if (
    !isNetwork(path) &&
    path !== "field" &&
    !(fault === "rain" && phase === 0)
  ) {
    const h = hydraulics(path, flow, us);
    notes.push(
      "Illustrative forward flow " + fmt(h.q) + " " + h.qUnit,
      (path === "water" ? "Sedimentation" : "Secondary clarifier") +
        " area " +
        fmt(h.area) +
        " " +
        h.areaUnit +
        ", overflow rate " +
        fmt(h.rate) +
        " " +
        h.rateUnit,
      (path === "water" ? "Chlorine basin" : "Aeration basin") +
        " volume " +
        fmt(h.volume) +
        " " +
        h.volumeUnit +
        ", nominal time " +
        fmt(h.time) +
        " " +
        h.timeUnit +
        ". Excludes recycle and short-circuiting."
    );
  }
  if (incident) {
    notes.push(
      "Simulated incident",
      incident.title,
      incident.signal,
      ...incidentReadings(incident, us, phase)
    );
    if (phase !== 0) notes.push(incident.evidence);
    notes.push(
      phase === 2
        ? incident.review
        : (phase === 0 ? incident.decision : incident.response).question
    );
    if (phase !== 2)
      notes.push(
        "Coach the learner with questions. Do not select an answer for them or reveal unseen evidence."
      );
  }
  notes.push(
    "Use only the readings shown. Distinguish observations from hypotheses. Keep this educational. Do not issue operating instructions or infer compliance. Defer to the applicable approved facility procedure."
  );
  return notes.join("\n");
}
