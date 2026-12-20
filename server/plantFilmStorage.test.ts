import { afterEach, describe, expect, it, vi } from "vitest";
import { putPlantFilm } from "../scripts/lib/plantFilmStorage";

const config = { baseUrl: "https://storage.echelon.test/", apiKey: "test-only-storage-key" };
const key = "public/plant-tours/films-v1/saskatoon-recovery.mp4";
const bytes = Buffer.from("test-film-bytes");

function transport(status = 206, contentType = "video/mp4", body: Buffer = bytes) {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string | URL, init?: RequestInit) => {
    const target = String(url);
    calls.push({ url: target, init });
    if (target.includes("/presign/put")) return Response.json({ url: "https://upload.echelon.test/film" });
    if (target.includes("/presign/get")) return Response.json({ url: "https://download.echelon.test/film" });
    if (init?.method === "PUT") return new Response(null, { status: 200 });
    return new Response(new Uint8Array(body), { status, headers: {
      "content-type": contentType,
      "content-range": `bytes 0-${bytes.length - 1}/${bytes.length}`,
    } });
  }));
  return calls;
}

afterEach(() => vi.unstubAllGlobals());

describe("public plant film storage delivery", () => {
  it("uses current presign APIs, sends exact MP4 bytes and verifies ranged playback", async () => {
    const calls = transport();
    await putPlantFilm(config, key, bytes);
    expect(calls).toHaveLength(4);
    expect(new URL(calls[0].url).pathname).toBe("/v1/storage/presign/put");
    expect(new URL(calls[0].url).searchParams.get("path")).toBe(key);
    expect(new Headers(calls[0].init?.headers).get("Authorization")).toBe("Bearer test-only-storage-key");
    expect(calls[1].init?.method).toBe("PUT");
    expect(Buffer.from(calls[1].init?.body as Uint8Array)).toEqual(bytes);
    expect(new Headers(calls[1].init?.headers).get("Content-Type")).toBe("video/mp4");
    expect(new Headers(calls[1].init?.headers).has("Authorization")).toBe(false);
    expect(new URL(calls[2].url).pathname).toBe("/v1/storage/presign/get");
    expect(new Headers(calls[3].init?.headers).get("Range")).toBe(`bytes=0-${bytes.length - 1}`);
    expect(new Headers(calls[3].init?.headers).has("Authorization")).toBe(false);
  });

  it.each([[403, "application/xml"], [200, "video/mp4"], [206, "text/html"]])(
    "does not accept a failed or unusable media response (%s, %s)",
    async (status, contentType) => {
      transport(status as number, contentType as string);
      await expect(putPlantFilm(config, key, bytes)).rejects.toThrow();
    }
  );

  it("rejects changed delivered bytes even when headers say video", async () => {
    transport(206, "video/mp4", Buffer.alloc(bytes.length));
    await expect(putPlantFilm(config, key, bytes)).rejects.toThrow();
  });

  it("rejects private and unrelated keys before any transfer", async () => {
    const calls = transport();
    await expect(putPlantFilm(config, "private/plant-tours/example.mp4", bytes)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });
});
