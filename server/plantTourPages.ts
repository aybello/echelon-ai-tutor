import { galleryPath, tourPath } from "../shared/plantTourRoutes";
import { findEquipment } from "../shared/equipmentRegistry";
import tours from "../client/src/plantTours/tours.json" with { type: "json" };
import { formatTime, tourMedia, tourStart } from "../client/src/plantTours/media";
import type { PageMeta } from "./pageSsr";

declare const __PLANT_FILM_BASE__: string;
const filmBase = (typeof __PLANT_FILM_BASE__ === "string"
  ? __PLANT_FILM_BASE__
  : process.env.VITE_PLANT_FILM_BASE ?? "").trim().replace(/\/+$/, "");

type Escape = (text: string) => string;

export function tourIndexHtml(escape: Escape) {
  return '<ul>' + tours.map(tour =>
    `<li><a href="${tourPath(tour.id)}">${escape(tour.title)}</a> · ${escape(tour.name)}</li>`
  ).join("") + '</ul>';
}

// Native media can open a clip even when the application bundle is unavailable.
// Only the validated numeric offset is reflected in the response.
export function selectTourChapter(meta: PageMeta, search: string) {
  const tour = tours.find(t => tourPath(t.id) === meta.path);
  if (!tour) return;
  const at = tourStart(new URLSearchParams(search).get("t"), tour.duration);
  if (at) meta.bodyHtml = meta.bodyHtml?.replace(/(<(?:video|audio) [^>]*src="[^"]+)"/, (_, src) => src + "#t=" + at + '"');
}

export function plantTourPages(escape: Escape, base = filmBase): PageMeta[] {
  return tours.map(tour => {
    const { path, cover, src, chapters, schema } = tourMedia(tour, base);
    const lab = findEquipment(tour.practice.equipment)!;
    const media = base
      ? `<video controls playsinline preload="metadata" poster="${cover}" src="${escape(src)}" style="width:100%;aspect-ratio:16/9" aria-label="${escape(tour.title)}"></video>`
      : `<img src="${cover}" alt="${escape(tour.name)}" style="width:100%"><audio controls preload="metadata" src="${src}"></audio>`;
    return {
      path,
      title: `${tour.title} | 3D plant tour | Echelon Institute`,
      h1: tour.title,
      description: tour.summary,
      image: schema.thumbnailUrl,
      changefreq: "monthly",
      priority: "0.7",
      jsonLd: JSON.stringify(schema),
      sitemapVideo: base ? `
    <video:video>
      <video:thumbnail_loc>${escape(schema.thumbnailUrl)}</video:thumbnail_loc>
      <video:title>${escape(tour.title)}</video:title>
      <video:description>${escape(tour.summary)}</video:description>
      <video:content_loc>${escape(schema.contentUrl)}</video:content_loc>
      <video:duration>${Math.ceil(tour.duration)}</video:duration>
      <video:publication_date>${tour.uploaded}</video:publication_date>
    </video:video>` : undefined,
      bodyHtml: `
        <p>${escape(tour.name)} · ${escape(tour.city)}, ${tour.province} · ${formatTime(tour.duration)} · English narration</p>
        ${media}
        <p>${escape(tour.summary)}</p>
        <h2>Chapters and English transcript</h2>
        ${chapters.map(c => `<h3><a href="${c.href}">${formatTime(c.startOffset)} · ${escape(c.title)}</a></h3><p>${escape(c.text)}</p>`).join("")}
        <h2>Check your understanding</h2>
        <p>${escape(tour.practice.question)}</p>
        <details><summary>Show explanation</summary><p>${escape(tour.practice.answer)}</p></details>
        <p><a href="/equipment-lab/${lab.slug}">Related 3D model · ${escape(lab.shortTitle)}</a></p>
        <h2>Sources</h2>
        <p><a href="${escape(tour.source)}">${escape(tour.sourceLabel)}</a>
        ${tour.source2 ? ` · <a href="${escape(tour.source2)}">${escape(tour.sourceLabel2!)}</a>` : ""}</p>
        <p>Independent educational illustration. The featured utility has not commissioned or endorsed this tour. Follow your facility’s approved procedures.</p>
        <p><a href="${galleryPath}">All Canadian plant tours</a></p>`,
    };
  });
}
