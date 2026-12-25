import {
  resolveCourseKey,
  type CourseEntry,
  type TrackType,
} from "@shared/courseRegistry";
import { readUSStudyContext } from "@shared/usStudyContext";
import {
  regionalDiscoverySearch,
  siteForHostname,
} from "../../../shared/sitePolicy";
import {
  plantFor,
  unitIds,
  type PathKey,
  type UnitId,
} from "../../../shared/processLab";
import type { GuideId } from "./guideRegistry";

export const guideSteps: Partial<Record<UnitId, [GuideId, string]>> = {
  screens: ["wastewater-treatment", "screening"],
  primary: ["wastewater-treatment", "primary"],
  aeration: ["wastewater-treatment", "biological"],
  secondary: ["wastewater-treatment", "secondary"],
  uv: ["wastewater-treatment", "disinfection"],
  digester: ["wastewater-treatment", "sludge"],
  intake: ["drinking-water", "intake"],
  rapid: ["drinking-water", "coagulation"],
  floc: ["drinking-water", "flocculation"],
  settling: ["drinking-water", "sedimentation"],
  filters: ["drinking-water", "filtration"],
  contact: ["drinking-water", "disinfection"],
  tower: ["drinking-water", "distribution"],
  pump: ["wastewater-collection", "liftstation"],
  collection: ["wastewater-collection", "gravity_sewer"],
  distribution: ["water-distribution", "distribution_mains"],
  laboratory: ["instrumentation", "instruments"],
};

export function guideUnit(guide: GuideId, step: string): UnitId {
  const exact = unitIds.find(
    unit => guideSteps[unit]?.[0] === guide && guideSteps[unit]?.[1] === step
  );
  if (exact) return exact;
  switch (guide) {
    case "water-distribution":
      return step === "storage" ? "tower" : "distribution";
    case "wastewater-collection":
      return step === "forcemain" ? "pump" : "collection";
    case "pumping-systems":
      return "pump";
    case "chemical-feed":
      return step === "chlorine" ? "contact" : "rapid";
    case "instrumentation":
      return "laboratory";
    case "wastewater-treatment":
      return "aeration";
    case "drinking-water":
      return "intake";
  }
}

/** Mirrors the study note illustrations in WastewaterLessonDiagram. */
export function wastewaterUnit(
  stream: "treatment" | "collection",
  area: string
): UnitId | undefined {
  if (stream === "collection")
    return area === "5" || area === "6" ? "pump" : "collection";
  switch (area) {
    case "2":
      return "screens";
    case "3":
    case "5":
      return "aeration";
    case "4":
      return "secondary";
    case "6":
      return "digester";
    case "7":
      return "primary";
  }
}

type LabOptions = {
  unit?: UnitId;
  plant?: PathKey;
  course?: string;
  us?: boolean;
  fromCommand?: boolean;
};

// Study context is advisory. Never carry a question, session, arbitrary URL,
// state edition key or unvalidated query through to another learner tool.
export function labLink(search: string, options: LabOptions = {}): string {
  const source = new URLSearchParams(search);
  for (const key of ["state", "country", "stream"]) {
    if (source.getAll(key).length > 1) source.delete(key);
  }
  const course = resolveCourseKey(options.course ?? "");
  const active =
    course?.isActive && course.track !== "construction-electrician"
      ? course
      : undefined;
  const usHost =
    typeof window !== "undefined" &&
    siteForHostname(window.location.hostname)?.region === "US";
  const us =
    active?.provinceOrRegion === "united-states" ||
    ((!active || active.examFamily === "western") &&
      (options.us ?? (usHost || readUSStudyContext(source.toString()).isUS)));
  const params = new URLSearchParams(
    us ? regionalDiscoverySearch("/guides", source.toString()) : ""
  );
  if (us) params.set("country", "US");
  if (active) {
    params.set("course", active.courseKey);
    if (
      us &&
      [
        "water-treatment",
        "water-distribution",
        "wastewater-treatment",
        "wastewater-collection",
      ].includes(active.track)
    ) {
      params.set("stream", active.track);
    }
  }
  if (options.fromCommand) params.set("fromCommand", "1");
  const stream =
    active?.courseKey === "oit-ww"
      ? "wastewater-treatment"
      : (active?.track ?? (params.get("stream") as TrackType | null));
  const fallback = stream && !options.plant ? tracks[stream] : undefined;
  const unit = options.unit ?? fallback?.unit;
  if (unit) params.set("unit", unit);
  const plant = unit ? plantFor(unit) : (options.plant ?? fallback?.plant);
  if (plant) params.set("plant", plant);
  return params.size ? "/process-lab?" + params : "/process-lab";
}

const tracks: Partial<Record<TrackType, LabOptions>> = {
  "water-treatment": { plant: "water" },
  "wastewater-treatment": { plant: "wastewater" },
  "wastewater-collection": { unit: "collection" },
  "water-distribution": { unit: "distribution" },
  "water-quality": { unit: "laboratory" },
  oit: { plant: "water" },
};

// Post-answer feedback only. A bank topic may narrow the view but neither
// the question nor a learner's answer is put in the link.
export function practiceLabLink(
  search: string,
  course: CourseEntry | undefined,
  path: string,
  topic?: string
) {
  let track = course?.track;
  const guide = path === "/us/courses";
  if (!track && guide) {
    if (new URLSearchParams(search).getAll("stream").length !== 1) return;
    const stream = new URLSearchParams(
      regionalDiscoverySearch("/guides", search)
    ).get("stream");
    if (stream) track = stream as TrackType;
  }
  if (course?.courseKey === "oit-ww") track = "wastewater-treatment";
  const target = track && tracks[track];
  if (!target || (course && !course.isActive)) return;
  const label = topic ?? "";
  let unit = target.unit;
  if (/\b(laboratory|lab testing|sample analysis)\b/i.test(label))
    unit = "laboratory";
  else if (
    track === "wastewater-collection" &&
    /\b(lift stations?|wet wells?)\b/i.test(label)
  )
    unit = "pump";
  else if (track === "wastewater-treatment") {
    if (/\b(screening|grit removal|headworks)\b/i.test(label)) unit = "screens";
    else if (/\bprimary (clarification|treatment)\b/i.test(label))
      unit = "primary";
    else if (/\bsecondary clarif/i.test(label)) unit = "secondary";
    else if (
      /\b(activated sludge|biological treatment|aeration)\b/i.test(label)
    )
      unit = "aeration";
    else if (/\b(digestion|biosolids)\b/i.test(label)) unit = "digester";
    else if (/\b(uv|ultraviolet)\b/i.test(label)) unit = "uv";
  } else if (track === "water-treatment" || track === "oit") {
    if (/\bcoagulation\b/i.test(label)) unit = "rapid";
    else if (/\bflocculation\b/i.test(label)) unit = "floc";
    else if (/\bsedimentation\b/i.test(label)) unit = "settling";
    else if (/\b(filtration|backwash)\b/i.test(label)) unit = "filters";
    else if (/\b(chlorination|chlorine contact)\b/i.test(label))
      unit = "contact";
  }
  return labLink(search, {
    ...target,
    unit,
    course: course?.courseKey,
    us: guide || undefined,
  });
}
