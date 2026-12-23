import { expect, it } from "vitest";
import manifest from "../scripts/plant-films.json";
import { verifyPlantFilmDelivery } from "../scripts/verifyPlantFilmDelivery";

it("requires a seekable MP4 header for every listed edition, following only the configured CDN", async () => {
  const files = await verifyPlantFilmDelivery(async (url, options) => {
    expect(options?.headers).toEqual({ Range: "bytes=0-15" });
    expect(options?.redirect).toBe("manual");
    if (String(url).includes("/manus-storage/"))
      return Response.redirect("https://d36hbw14aib5lz.cloudfront.net/file");
    return new Response("0000ftypisom0000", {
      status: 206,
      headers: {
        "Content-Type": "video/mp4",
        "Content-Range": "bytes 0-15/50000",
      },
    });
  });
  expect(files.sort()).toEqual(Object.keys(manifest).sort());
});

it("stops at missing files, wrong formats, and unexpected redirect targets", async () => {
  for (const response of [
    new Response("missing", { status: 404 }),
    new Response("<!DOCTYPE html>"),
    new Response("not video", {
      status: 206,
      headers: {
        "Content-Type": "video/mp4",
        "Content-Range": "bytes 0-15/50000",
      },
    }),
    Response.redirect("https://unexpected.invalid/"),
  ]) {
    let calls = 0;
    await expect(
      verifyPlantFilmDelivery(async () => {
        calls++;
        return response;
      })
    ).rejects.toThrow(/original/);
    expect(calls).toBe(1);
  }
});
