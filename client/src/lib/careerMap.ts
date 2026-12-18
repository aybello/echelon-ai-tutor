import { formatProductPrice, getActiveIndividualProductByKey, PRODUCT_STUDY_PATHS } from "@shared/products";
import { PROVINCES, TRACKS, type CertLevel, type ProvinceData } from "./careerDataProvinces";

export type CareerView = "ladder" | "chart" | "timeline" | "employers";

function findProvince(value: string | null) {
  return PROVINCES.find(p => p.id === value?.toLowerCase() || p.name.toLowerCase() === value?.toLowerCase());
}

// Resolve the province first. A shared URL may contain a level or specialist
// track that doesn't exist in the selected province.
export function careerSelection(params: URLSearchParams, preference: string | null) {
  const province = findProvince(params.get("province")) ?? findProvince(preference) ?? PROVINCES[0];
  const tracks = TRACKS.filter(t => province.levels.some(l => l.tracks.includes(t.id)));
  const track = tracks.find(t => t.id === params.get("track"))?.id ?? "all";
  const levels = province.levels.filter(l => track === "all" || l.tracks.includes(track));
  const operators = levels.filter(l => l.id !== "wqa");
  const specialist = levels.find(l => l.id === "wqa");
  const level = levels.find(l => l.id === params.get("level")) ?? levels[0];
  const requested = params.get("view");
  const view: CareerView = requested === "chart" || requested === "timeline" || requested === "employers" ? requested : "ladder";
  const annual = view === "chart" && level.id !== "wqa" && params.get("pay") === "annual";
  // A supported link is explicit; otherwise an unsupported site preference
  // must survive the map's Ontario fallback, including reloads and remounts.
  const keepPreference = !!preference && !findProvince(preference) && !findProvince(params.get("province"));
  return { province, tracks, track, levels, operators, specialist, level, view, annual, keepPreference };
}

export type CareerSelection = ReturnType<typeof careerSelection>;

export function careerParams({ province, track, level, view, annual }: CareerSelection) {
  const params = new URLSearchParams({ province: province.id });
  if (track !== "all") params.set("track", track);
  params.set("level", level.id);
  if (view !== "ladder") params.set("view", view);
  if (annual) params.set("pay", "annual");
  return params;
}

export function careerLiveParams(map: CareerSelection) {
  const params = careerParams(map);
  // Copied links stay explicit. The live URL must not promote this implicit
  // fallback to an explicit province on the next visit.
  if (map.keepPreference) params.delete("province");
  return params;
}

export function readCareerPreference(storageKey: string) {
  try {
    return localStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

export function saveCareerPreference(storageKey: string, map: CareerSelection) {
  try {
    if (!map.keepPreference) localStorage.setItem(storageKey, map.province.id);
  } catch { /* The URL still works in browsers with storage disabled. */ }
}

// Collection has a different catalogue suffix in Ontario and WPI. Prices
// and destinations come from the catalogue, never from the URL or a label.
export function preparationOptions(province: ProvinceData, level: CertLevel, track: string) {
  const ontario = province.id === "on";
  const number = /^(?:class|level)([1-4])$/.exec(level.id)?.[1];
  const base = ontario ? `class${number}` : `wpi-class${number}`;
  const courses = level.id === "wqa" ? [
    { key: "wqa", track: "wqa", label: "WQA" },
  ] : number ? [
    { key: `${base}-water`, track: "water", label: "Water treatment" },
    { key: `${base}-water-dist`, track: "water", label: "Water distribution" },
    { key: ontario ? `${base}-ww` : `${base}-wastewater`, track: "wastewater", label: "Wastewater treatment" },
    { key: ontario ? `${base}-wastewater-coll` : `${base}-water-coll`, track: "wastewater", label: "Wastewater collection" },
  ] : ontario && level.id === "oit" ? [
    { key: "oit", track: "water", label: "Water OIT" },
    { key: "oit-ww", track: "wastewater", label: "Wastewater OIT" },
  ] : [];

  return courses.flatMap(course => {
    if (track !== "all" && track !== course.track) return [];
    const product = getActiveIndividualProductByKey(course.key);
    const path = PRODUCT_STUDY_PATHS[course.key]?.quizPath;
    if (!product || !path) return [];
    return [{ label: course.label, href: `${path}?province=${province.id}`, price: formatProductPrice(product) }];
  });
}
