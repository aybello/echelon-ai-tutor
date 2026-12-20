import { serviceFetch, serviceJson, requireServiceSuccess } from "../../server/_core/outboundHttp";

export type FilmStorageConfig = { baseUrl: string; apiKey: string };

async function presign(config: FilmStorageConfig, operation: "put" | "get", key: string) {
  const endpoint = new URL(`v1/storage/presign/${operation}`, config.baseUrl.replace(/\/+$/, "") + "/");
  endpoint.searchParams.set("path", key);
  const response = await serviceFetch(endpoint, {
    headers: { Authorization: `Bearer ${config.apiKey}` },
  }, { service: "storage", timeoutMs: 15_000, retryRead: true });
  requireServiceSuccess(response, "storage");
  const { url } = await serviceJson<{ url: string }>(response, "storage");
  const target = new URL(url);
  if (target.protocol !== "https:" || target.username || target.password) {
    throw new Error("Invalid storage transfer URL");
  }
  return target;
}

export async function putPlantFilm(config: FilmStorageConfig, key: string, bytes: Buffer) {
  if (!/^public\/plant-tours\/films-v1\/[a-z0-9-]+\.mp4$/.test(key) || !bytes.length) {
    throw new Error("Invalid public plant film");
  }
  const upload = await presign(config, "put", key);
  const response = await serviceFetch(upload, {
    method: "PUT",
    headers: { "Content-Type": "video/mp4" },
    body: new Uint8Array(bytes),
  }, { service: "storage", timeoutMs: 60_000 });
  requireServiceSuccess(response, "storage");

  const download = await presign(config, "get", key);
  const end = Math.min(1023, bytes.length - 1);
  const checked = await serviceFetch(download, {
    headers: { Range: `bytes=0-${end}` },
  }, { service: "storage", timeoutMs: 20_000, maxResponseBytes: 1024, retryRead: true });
  if (
    checked.status !== 206 ||
    checked.headers.get("content-type")?.split(";")[0] !== "video/mp4" ||
    checked.headers.get("content-range") !== `bytes 0-${end}/${bytes.length}` ||
    !Buffer.from(await checked.arrayBuffer()).equals(bytes.subarray(0, end + 1))
  ) {
    throw new Error("Uploaded film is not correctly delivered with byte-range support");
  }
}
