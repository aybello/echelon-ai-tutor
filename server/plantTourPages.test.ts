import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { classifyAppRoute } from "../shared/appRoutes";
import { galleryPath, plantTourIds, tourPath } from "../shared/plantTourRoutes";
import { tourStart } from "../client/src/plantTours/media";
import { readTime, tours } from "../client/src/plantTours/library";
import { plantTourPages } from "./plantTourPages";
import { META_MAP, regionalPageMeta, injectSeoIntoTemplate } from "./pageSsr";
import { buildDynamicSitemap } from "./blogSsr";
import { funnelAnalyticsRouter } from "./routers/funnelAnalyticsRouter";
import { trackEvent } from "./analytics";
import type { TrpcContext } from "./_core/context";

vi.mock("./db", () => ({ getDb: async () => null }));
vi.mock("./analytics", () => ({ trackEvent: vi.fn() }));

const origin = "https://echeloninstitute.ca";
const template = readFileSync("client/index.html", "utf8");
const films = plantTourPages(s => s, "/films");

describe("Public plant tour discovery", () => {
  it("includes precisely the known titles in the gallery and the Canadian sitemap", async () => {
    expect(JSON.parse(readFileSync("client/public/manus-routes.json", "utf8")).routes)
      .toContainEqual({ path: "/plant-tours/:slug" });
    expect([...plantTourIds].sort()).toEqual(tours.map(t => t.id).sort());
    const ca = await buildDynamicSitemap("echeloninstitute.ca");
    const us = await buildDynamicSitemap("echelonpass.com");
    const gallery = META_MAP.get(galleryPath)!.bodyHtml!;
    const enabled = Boolean(META_MAP.get(tourPath(plantTourIds[0]))!.sitemapVideo);
    expect(ca.match(/<video:video>/g) ?? []).toHaveLength(enabled ? 22 : 0);
    expect(us).not.toContain("<video:video>");
    for (const id of plantTourIds) {
      const path = tourPath(id);
      expect(gallery).toContain(`href="${path}"`);
      expect(classifyAppRoute(path + "?t=3").kind).toBe("public");
      expect(ca.split(`<loc>${origin}${path}</loc>`)).toHaveLength(2);
      expect(us).not.toContain(path + "</loc>");
      expect(META_MAP.get(path)!.bodyHtml).toContain("English transcript");
    }
    expect(classifyAppRoute("/plant-tours/missing").kind).toBe("not-found");
    expect(classifyAppRoute("/plant-tours/audio/booth.mp3").kind).toBe("not-found");
  });

  it.each(tours)("renders the media and all chapter cues before JavaScript for $id", tour => {
    const path = tourPath(tour.id);
    const meta = films.find(item => item.path === path)!;
    const html = injectSeoIntoTemplate(template, regionalPageMeta(meta, "echelonpass.com"));
    const json = JSON.parse(html.match(/data-ssr-schema>(.*?)<\/script>/)![1]);
    expect(json).toMatchObject({
      "@type": "VideoObject", url: origin + path,
      contentUrl: origin + "/films/cutaway-" + tour.id + ".mp4",
      thumbnailUrl: origin + "/plant-tours/cutaways/" + tour.id + ".webp",
      name: tour.title, description: tour.summary, uploadDate: tour.uploaded,
    });
    expect(Date.parse(json.uploadDate)).toBeGreaterThan(0);
    expect(meta.sitemapVideo).toContain(`<video:content_loc>${json.contentUrl}</video:content_loc>`);
    expect(regionalPageMeta(meta, "echeloninstitute.ca", "t=12").bodyHtml).toContain(".mp4#t=12");
    expect(meta.bodyHtml).not.toContain("#t=12");
    expect(html).toContain(`<link rel="canonical" href="${json.url}"`);
    expect(html).toContain(`property="og:image" content="${json.thumbnailUrl}"`);
    expect(html).toContain(`<video controls playsinline preload="metadata" poster="/plant-tours/cutaways/${tour.id}.webp" src="/films/cutaway-${tour.id}.mp4"`);
    expect(html).toContain(tour.practice.question);
    expect(html).toContain(tour.practice.answer);
    expect(html).toContain(tour.source);
    expect(tour.practice.answerFr.length).toBeGreaterThan(20);
    const lab = "/equipment-lab/" + tour.practice.equipment;
    expect(html).toContain(`href="${lab}"`);
    expect(classifyAppRoute(lab).kind).toBe("public");
    expect(json.hasPart).toHaveLength(tour.stages.length);
    tour.stages.forEach((stage, i) => {
      const chapter = json.hasPart[i];
      const url = new URL(chapter.url);
      expect(url.pathname).toBe(path);
      const start = tourStart(url.searchParams.get("t"), tour.duration);
      expect(start).toBe(chapter.startOffset);
      expect(chapter.endOffset).toBeGreaterThan(start);
      expect(readTime(tour, start).stage.title).toBe(stage.title);
      const text = stage.captions.map(c => c.text).join(" ");
      expect(json.transcript).toContain(text);
      expect(meta.bodyHtml).toContain(text);
      expect(meta.bodyHtml).toContain(`href="${path}${url.search}"`);
    });
  });

  it("advertises audio only when films are disabled and ignores invalid timestamps", () => {
    for (const page of plantTourPages(s => s, "")) {
      expect(page.bodyHtml).toContain("<audio controls");
      expect(page.sitemapVideo).toBeUndefined();
      expect(page.bodyHtml).not.toContain("<video");
      expect(JSON.parse(page.jsonLd!)["@type"]).toBe("AudioObject");
      expect(page.jsonLd).not.toContain(".mp4");
    }
    for (const value of [null, "-5", "60", "999", "Infinity", "hello"])
      expect(tourStart(value, 60)).toBe(0);
  });

  it("counts watch activity without identity, unknown slugs or arbitrary metadata", async () => {
    const caller = funnelAnalyticsRouter.createCaller({ user: { id: 25 } } as TrpcContext);
    const input = { event: "plant_tour_engagement", action: "started", tourId: "kennedy" } as const;
    await caller.track(input);
    expect(trackEvent).toHaveBeenCalledWith(input.event, { extra: { action: "started", tourId: "kennedy" } });
    for (const extra of [{ tourId: "arbitrary" }, { visitorId: "unwanted" }, { action: "quiz_started" }]) {
      await expect(caller.track({ ...input, ...extra } as typeof input)).rejects.toBeDefined();
    }
    expect(trackEvent).toHaveBeenCalledTimes(1);
  });
});
