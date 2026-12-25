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

// Never accept equipment copy, readings or a prompt supplied by the browser.
export const labInput = z
  .object({
    unit: z.custom<UnitId>(
      v => typeof v === "string" && unitIds.includes(v as UnitId)
    ),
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
  .strict();

export function labContext(focus: LabFocus) {
  const { unit, flow, phase, fault, part, us } = focus;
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
