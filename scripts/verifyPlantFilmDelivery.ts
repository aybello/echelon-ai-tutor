import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { SITE_ORIGINS } from "../shared/sitePolicy";
import { plantTourIds } from "../shared/plantTourRoutes";
import { filmSource } from "../client/src/plantTours/media";

const permitted = new Set([
  SITE_ORIGINS.CA,
  "https://d36hbw14aib5lz.cloudfront.net",
]);

// A 200 response alone could be an HTML fallback. Require seek support and
// inspect the MP4 header, never download entire hosted movies or log signed URLs.
async function verifyFilm(path: string, read: typeof fetch) {
  let target = new URL(path, SITE_ORIGINS.CA);
  const signal = AbortSignal.timeout(15_000);
  for (let hop = 0; hop <= 3; hop++) {
    assert(
      permitted.has(target.origin) && !target.username && !target.password,
      "unexpected media origin"
    );
    const response = await read(target.href, {
      credentials: "omit",
      signal,
      headers: { Range: "bytes=0-15" },
      redirect: "manual",
    });
    try {
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const next = response.headers.get("location");
        assert(next, "redirect without location");
        target = new URL(next, target);
        continue;
      }
      assert.equal(response.status, 206, "expected partial content");
      assert.match(
        response.headers.get("content-type") ?? "",
        /^video\/mp4(?:;|$)/i
      );
      assert.match(
        response.headers.get("content-range") ?? "",
        /^bytes 0-15\/[1-9]\d+$/
      );
      assert(response.body, "empty response");
      const reader = response.body.getReader();
      const header = Buffer.alloc(16);
      let offset = 0;
      try {
        while (offset < header.length) {
          const { value, done } = await reader.read();
          assert(!done, "truncated header");
          header.set(value, offset);
          offset += value.length;
        }
      } finally {
        await reader.cancel();
      }
      assert.equal(
        header.toString("ascii", 4, 8),
        "ftyp",
        "missing MP4 file type"
      );
      return;
    } finally {
      if (response.body && !response.body.locked) await response.body.cancel();
    }
  }
  throw new Error("too many redirects");
}

export async function verifyPlantFilmDelivery(
  read: typeof fetch = fetch,
  base = "/manus-storage/public/plant-tours/films-v1"
) {
  assert(base.trim(), "Interactive-only deployment, no film base supplied");
  const verified: string[] = [];
  for (const id of plantTourIds) {
    for (const edition of ["original", "cutaway"] as const) {
      try {
        const path = filmSource(base.replace(/\/+$/, ""), id, edition);
        await verifyFilm(path, read);
        verified.push(path.split("/").pop()!);
      } catch (error) {
        // Suppress all response headers, storage tokens and unknown network errors.
        const reason =
          error instanceof assert.AssertionError
            ? error.message.split("\n")[0]
            : "request failed";
        throw new Error(`${id} ${edition}: ${reason}`);
      }
    }
  }
  return verified;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  verifyPlantFilmDelivery(fetch, process.env.VITE_PLANT_FILM_BASE)
    .then(files =>
      console.log(`Verified range playback headers for ${files.length} films.`)
    )
    .catch(error => {
      console.error(error.message);
      process.exitCode = 1;
    });
}
