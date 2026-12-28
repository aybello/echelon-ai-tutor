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
import { combinedQuizContext, guideEditionGrade, supplyGuideContext } from "./guideNavigation";
import type { GuideId } from "./guideRegistry";

export const guideSteps: Partial<Record<UnitId, [GuideId, string]>> = {
  highlift: ["water-distribution", "pumping"],
  transmission: ["water-distribution", "transmission"],
  reservoir: ["water-distribution", "storage"],
  zones: ["water-distribution", "pressurezones"],
  mains: ["water-distribution", "distribution_mains"],
  backflow: ["water-distribution", "crossconnection"],
  service: ["water-distribution", "service"],
  sources: ["wastewater-collection", "sources"],
  lateral: ["wastewater-collection", "lateral"],
  gravity: ["wastewater-collection", "gravity_sewer"],
  manhole: ["wastewater-collection", "manholes"],
  lift: ["wastewater-collection", "liftstation"],
  force: ["wastewater-collection", "forcemain"],
  overflow: ["wastewater-collection", "cso"],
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
  // A dedicated municipal cutaway takes precedence over the field library example.
  const exact = [...unitIds]
    .reverse()
    .find(
      unit => guideSteps[unit]?.[0] === guide && guideSteps[unit]?.[1] === step
    );
  if (exact) return exact;
  switch (guide) {
    case "water-distribution":
      return "mains";
    case "wastewater-collection":
      return "gravity";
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
  if (stream === "collection") {
    const areas = [
      "sources",
      "lateral",
      "gravity",
      "overflow",
      "lift",
      "force",
      "manhole",
    ] as const;
    return /^[1-7]$/.test(area) ? areas[Number(area) - 1] : undefined;
  }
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
  const track = supplyGuideContext(active?.courseKey, search)?.stream ?? active?.track;
  if (active && track) {
    params.set("course", active.courseKey);
    if (
      us &&
      [
        "water-treatment",
        "water-distribution",
        "wastewater-treatment",
        "wastewater-collection",
      ].includes(track)
    ) {
      params.set("stream", track);
    }
  }
  const editionGrade = guideEditionGrade(active?.courseKey, search);
  if (editionGrade) params.set("editionGrade", editionGrade);
  if (options.fromCommand) params.set("fromCommand", "1");
  const stream =
    active?.courseKey === "oit-ww"
      ? "wastewater-treatment"
      : (track ?? (params.get("stream") as TrackType | null));
  const fallback = stream && !options.plant ? tracks[stream] : undefined;
  const unit = options.unit ?? fallback?.unit;
  if (unit) params.set("unit", unit);
  const plant = unit ? plantFor(unit) : (options.plant ?? fallback?.plant);
  if (plant) params.set("plant", plant);
  if (us && !active && (plant === "sewer" || plant === "supply")) {
    params.set(
      "stream",
      plant === "supply" ? "water-distribution" : "wastewater-collection"
    );
  }
  return params.size ? "/process-lab?" + params : "/process-lab";
}

const tracks: Partial<Record<TrackType, LabOptions>> = {
  "water-treatment": { plant: "water" },
  "wastewater-treatment": { plant: "wastewater" },
  "wastewater-collection": { plant: "sewer" },
  "water-distribution": { plant: "supply" },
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
  const supply = combinedQuizContext(course, path, search, typeof window === "undefined" ? undefined : window.location.hostname);
  let track = supply?.stream ?? course?.track;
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
  else if (track === "wastewater-collection") {
    if (/\b(lift stations?|wet wells?|pump stations?)\b/i.test(label))
      unit = "lift";
    else if (/\bforce mains?\b/i.test(label)) unit = "force";
    else if (/\b(manhole|manholes)\b/i.test(label)) unit = "manhole";
    else if (/\b(combined sewers?|CSO)\b/i.test(label)) unit = "overflow";
    else if (/\b(gravity sewer|gravity sewers|blockage)\b/i.test(label))
      unit = "gravity";
    else if (/\blaterals?\b/i.test(label)) unit = "lateral";
    else if (/\b(inflow|infiltration)\b/i.test(label)) unit = "sources";
  } else if (track === "wastewater-treatment") {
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
  } else if (track === "water-distribution" || track === "water-treatment" || track === "oit") {
    const distribution = track === "water-distribution";
    unit = drinkingWaterUnit(label, distribution);
    // Combined banks may ask about either system. Keep the original stream
    // for the return link even when the related equipment is in the other lab.
    if (!unit && supply) unit = drinkingWaterUnit(label, !distribution);
  }
  return labLink(supply ? new URLSearchParams(supply).toString() : search, {
    ...target,
    unit,
    course: course?.courseKey,
    us: guide || undefined,
  });
}

function drinkingWaterUnit(label: string, distribution: boolean): UnitId | undefined {
  let unit: UnitId | undefined;
  if (distribution) {
    if (/\b(backflow|cross.connection)\b/i.test(label)) unit = "backflow";
    else if (/\b(storage|reservoirs?|towers?)\b/i.test(label))
      unit = "reservoir";
    else if (/\b(pressure|PRV)\b/i.test(label)) unit = "zones";
    else if (/\b(transmission)\b/i.test(label)) unit = "transmission";
    else if (/\b(service connections?|meters?)\b/i.test(label))
      unit = "service";
    else if (/\b(pumping|pumps?)\b/i.test(label)) unit = "highlift";
    else if (/\b(mains?|hydrants?|isolation)\b/i.test(label)) unit = "mains";
  } else {
    if (/\bcoagulation\b/i.test(label)) unit = "rapid";
    else if (/\bflocculation\b/i.test(label)) unit = "floc";
    else if (/\bsedimentation\b/i.test(label)) unit = "settling";
    else if (/\b(filtration|backwash)\b/i.test(label)) unit = "filters";
    else if (/\b(chlorination|chlorine contact)\b/i.test(label))
      unit = "contact";
  }
  return unit;
}
