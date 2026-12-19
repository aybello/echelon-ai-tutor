import data from "./tours.json";

export type PlantTour = (typeof data)[number];
export const tours: PlantTour[] = data;
export const galleryPath = "/plant-tours";
export type Edition = "cutaway" | "original" | "interactive";
export const filmBase = (import.meta.env.VITE_PLANT_FILM_BASE || "").trim().replace(/\/+$/, "");
export function currentEdition(requested: string | null, base = filmBase): Edition {
  if (!base || requested === "interactive") return "interactive";
  return requested === "original" ? "original" : "cutaway";
}
export const poster = (id: string, edition: Edition = "interactive") =>
  `${galleryPath}/${edition === "cutaway" ? "cutaways" : "posters"}/${id}.webp`;
export const filmUrl = (id: string, edition: Exclude<Edition, "interactive">) =>
  `${filmBase}/${edition === "cutaway" ? "cutaway-" : ""}${id}.mp4`;
export const narration = (id: string) => `${galleryPath}/audio/${id}.mp3`;
export const fallback = (model: string) => `${galleryPath}/models/${model}.webp`;
export const formatTime = (s: number) =>
  Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
export const provinces: Record<string, [string, string]> = {
  AB: ["Alberta", "Alberta"],
  BC: ["British Columbia", "Colombie-Britannique"],
  MB: ["Manitoba", "Manitoba"],
  NB: ["New Brunswick", "Nouveau-Brunswick"],
  NL: ["Newfoundland and Labrador", "Terre-Neuve-et-Labrador"],
  NS: ["Nova Scotia", "Nouvelle-Écosse"],
  ON: ["Ontario", "Ontario"],
  PE: ["Prince Edward Island", "Île-du-Prince-Édouard"],
  QC: ["Québec", "Québec"],
  SK: ["Saskatchewan", "Saskatchewan"],
};
export function readTime(tour: PlantTour, time: number) {
  const index = Math.max(
    0,
    tour.stages.findLastIndex(s => s.start <= time)
  );
  const stage = tour.stages[index];
  const caption = stage.captions.findLast(c => c.at <= time)?.text ?? stage.captions[0].text;
  return { index, stage, caption };
}
function normalize(x: string) {
  return x
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’.-]/g, "");
}
export function filterTours(query: string, province: string, stream: string) {
  const words = normalize(query).trim().split(/\s+/);
  return tours.filter(tour => {
    if (stream && (tour.water ? "water" : "waste") !== stream) return false;
    if (province && tour.province !== province) return false;
    if (!query.trim()) return true;
    const text = normalize(
      [
        tour.name,
        tour.title,
        tour.titleFr,
        tour.summary,
        tour.summaryFr,
        tour.city,
        tour.province,
        ...provinces[tour.province],
        ...tour.stages.flatMap(s => [s.title, s.label, s.note, s.captions.map(c => c.text).join(" ")]),
      ].join(" ")
    );
    return words.every(w => text.includes(w));
  });
}
