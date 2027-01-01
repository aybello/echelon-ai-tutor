import { resolveCourseKey } from "./courseRegistry";
import { isWaterCourse } from "./trades";
import { withUSStudyContext } from "./usStudyContext";

export interface EquipmentFocus {
  slug: string;
  partId: string;
}

// A bank topic is the durable practice filter. These rules choose a visual aid,
// never a replacement topic, course or entitlement. Specific terms win first.
const matches: [RegExp, string, string][] = [
  [
    /\b(cavitation|npsh[ar]?|suction (head|pressure|lift))\b/i,
    "centrifugal-pump",
    "suction",
  ],
  [
    /\b(backflow|backsiphonage|back siphonage|backpressure|cross connections?|rpz)\b/i,
    "backflow-preventer",
    "zone",
  ],
  [
    /\b(belt (filter )?press(es)?|sludge dewatering|cake solids)\b/i,
    "belt-filter-press",
    "rollers",
  ],
  [
    /\b(anaerobic digest\w*|biogas|digester[s]?)\b/i,
    "anaerobic-digester",
    "tank",
  ],
  [
    /\b(positive displacement|progressive cavity|progressing cavity)\b/i,
    "positive-displacement-pump",
    "rotor",
  ],
  [
    /\b(membranes?|microfiltration|ultrafiltration|transmembrane|hollow fib[er]+s?)\b/i,
    "membrane-filtration",
    "fibres",
  ],
  [
    /\b(chemical (feed|addition|dos\w*)|metering pumps?|dosing pumps?)\b/i,
    "chemical-dosing-system",
    "meter",
  ],
  [/\b(ozone|ozonation)\b/i, "ozone-generator", "contact"],
  [
    /\b(dissolved air flotation|daf|floatation|flotation)\b/i,
    "dissolved-air-flotation",
    "release",
  ],
  [
    /\b((sludge|gravity|solids) thicken\w*|thickeners?)\b/i,
    "sludge-thickener",
    "blanket",
  ],
  [
    /\b(air compressors?|compressed air|instrument air)\b/i,
    "air-compressor",
    "receiver",
  ],
  [
    /\b(lift stations?|sewage pumping stations?|wet wells?|pump(ing)? stations?)\b/i,
    "lift-station",
    "wet-well",
  ],
  [/\b(pressure reduc\w+|prvs?)\b/i, "pressure-reducing-valve", "pilot"],
  [/\b(uv|ultraviolet)\b/i, "uv-reactor", "sleeves"],
  [
    /\b(chlorin(ation|e contact|e residual)|contact time|contact tanks?|ct calculations?)\b/i,
    "chlorine-contact-tank",
    "baffles",
  ],
  [/\b(grit( removal| chambers?)?)\b/i, "grit-chamber", "grit-hopper"],
  [/\b(bar screens?|screening|screenings|headworks)\b/i, "bar-screen", "bars"],
  [/\b(weirs?|surface overflow rate)\b/i, "circular-clarifier", "weir"],
  [
    /\b(clarif\w+|sedimentation|settling tanks?)\b/i,
    "circular-clarifier",
    "feedwell",
  ],
  [/\b(return activated sludge|ras)\b/i, "aeration-basin", "ras-line"],
  [
    /\b(activated sludge|aeration|dissolved oxygen|diffusers?)\b/i,
    "aeration-basin",
    "diffuser-grid",
  ],
  [/\b(backwash\w*|underdrains?)\b/i, "rapid-gravity-filter", "underdrain"],
  [
    /\b(granular media|rapid (sand|gravity) filters?|filtration)\b/i,
    "rapid-gravity-filter",
    "media",
  ],
  [/\bimpellers?\b/i, "centrifugal-pump", "impeller"],
  [/\b(pump(s|ing)?|centrifugal pumps?)\b/i, "centrifugal-pump", "suction"],
];

export function equipmentCourse(key?: string | null) {
  const course = key && resolveCourseKey(key);
  return course &&
    course.isActive &&
    course.examFamily !== "qc-state" &&
    isWaterCourse(course)
    ? course
    : undefined;
}

export function equipmentFocus(
  text?: string | null
): EquipmentFocus | undefined {
  if (typeof text !== "string") return;
  const normal = text.replace(/[-‐‑–]/g, " ");
  const match = matches.find(([pattern]) => pattern.test(normal));
  return match ? { slug: match[1], partId: match[2] } : undefined;
}

export function lessonLink(
  courseKey: string | undefined,
  topic: string | undefined,
  question?: string,
  search = ""
) {
  const course = equipmentCourse(courseKey);
  const focus = equipmentFocus(question) ?? equipmentFocus(topic);
  if (!course || !topic?.trim() || topic.length > 255 || !focus) return;
  const params = new URLSearchParams({
    course: course.courseKey,
    topic,
    part: focus.partId,
  });
  const path =
    focus.slug === "circular-clarifier"
      ? "/equipment-lab?" + params + "#clarifier"
      : "/equipment-lab/" + focus.slug + "?" + params;
  return { ...focus, href: withUSStudyContext(path, course.courseKey, search) };
}

export function studyRoute(
  slug: string,
  defaultPractice: string,
  search: string
) {
  const query = new URLSearchParams(search);
  const source = equipmentCourse(query.get("course"));
  const course = source ?? equipmentCourse(defaultPractice.slice(1));
  const requested = query.get("topic");
  const topic =
    source && requested?.trim() && requested.length <= 255 ? requested : null;
  const params = new URLSearchParams({ fromLab: slug });
  if (topic) params.set("topic", topic);
  const practice = (course?.quizPath ?? defaultPractice) + "?" + params;
  return {
    topic,
    course,
    practice: withUSStudyContext(practice, course?.courseKey, search),
  };
}

export function planLink(
  courseKey: string,
  topic: string | null,
  search: string
) {
  const params = new URLSearchParams({ course: courseKey });
  if (topic) params.set("reviewTopic", topic);
  return withUSStudyContext("/dashboard?" + params, courseKey, search);
}
