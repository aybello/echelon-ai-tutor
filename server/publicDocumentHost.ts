import type { Request } from "express";
import { hostnameFromAuthority } from "../shared/sitePolicy";

/**
 * The managed ingress can replace Host with an internal service address.
 * Only use this for public document rendering. Never use it for authentication,
 * redirects, payment authority or outbound links containing private tokens.
 */
export function publicDocumentHost(req: Request): string | undefined {
  const direct = hostnameFromAuthority(req.headers.host);
  if (direct || req.app.get("trust proxy") !== 1) return direct;
  const forwarded = req.headers["x-forwarded-host"];
  // A proxy must overwrite this field with one exact public authority. Reject
  // ambiguous chains, URLs, nonstandard ports and arbitrary external hosts.
  return typeof forwarded === "string"
    ? hostnameFromAuthority(forwarded)
    : undefined;
}
