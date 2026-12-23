import { galleryPath, tourPath } from "../../../shared/plantTourRoutes";
import { SITE_ORIGINS } from "../../../shared/sitePolicy";
import type { PlantTour, Edition } from "./library";

export const poster = (id: string, edition: Edition = "interactive") =>
  `${galleryPath}/${edition === "cutaway" ? "cutaways" : "posters"}/${id}.webp`;
export const filmSource = (filmBase: string, id: string, edition: Exclude<Edition, "interactive">) =>
  `${filmBase}/${edition === "cutaway" ? "cutaway-" : ""}${id}.mp4`;
export const narration = (id: string) => `${galleryPath}/audio/${id}.mp3`;
export const fallback = (model: string) => `${galleryPath}/models/${model}.webp`;
export const formatTime = (s: number) =>
  Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");

export function tourStart(value: string | null, duration: number) {
  const seconds = Number(value);
  return Number.isFinite(seconds) && seconds > 0 && seconds < duration ? seconds : 0;
}

function absolute(path: string) {
  return new URL(path, SITE_ORIGINS.CA).href;
}

// A deployment can intentionally ship interactive models and narration only.
// Only describe a film when the player actually offers it.
export function tourMedia(tour: PlantTour, filmBase: string) {
  const path = tourPath(tour.id);
  const url = absolute(path);
  const src = filmBase ? filmSource(filmBase, tour.id, "cutaway") : narration(tour.id);
  const cover = poster(tour.id, filmBase ? "cutaway" : "interactive");
  const chapters = tour.stages.map(stage => ({
    ...stage,
    startOffset: Math.ceil(stage.start),
    href: path + "?t=" + Math.ceil(stage.start),
    text: stage.captions.map(cue => cue.text).join(" "),
  }));
  const schema = {
    "@context": "https://schema.org",
    "@type": filmBase ? "VideoObject" : "AudioObject",
    url,
    name: tour.title,
    description: tour.summary,
    thumbnailUrl: absolute(cover),
    contentUrl: absolute(src),
    duration: "PT" + Math.ceil(tour.duration) + "S",
    inLanguage: "en-CA",
    isAccessibleForFree: true,
    publisher: { "@type": "Organization", name: "Echelon Institute" },
    transcript: chapters.map(c => c.text).join(" "),
    ...(filmBase && {
      uploadDate: tour.uploaded,
      hasPart: chapters.map((chapter, index) => ({
        "@type": "Clip",
        name: chapter.title,
        startOffset: chapter.startOffset,
        endOffset: chapters[index + 1]?.startOffset ?? Math.ceil(tour.duration),
        url: absolute(chapter.href),
      })),
    }),
  };
  return { path, cover, src, chapters, schema };
}
