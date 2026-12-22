import type { Request } from "express";
import { hostnameFromAuthority } from "../shared/sitePolicy";

/**
 * The managed ingress can replace Host with an internal service address.
 * Only use this for public document rendering. Never use it for authentication,
 * redirects, payment authority or outbound links containing private tokens.
 */
export function publicDocumentHost(req: Request): string | undefined {
  const direct = hostnameFromAuthority(req.headers.host);
  if (req.app.get("trust proxy") !== 1) return direct;

  // Published ingress overwrites this header. A present but invalid original
  // authority must not fall back to another, potentially conflicting header.
  const original = req.headers["x-original-host"];
  if (original !== undefined) {
    return typeof original === "string"
      ? hostnameFromAuthority(original)
      : undefined;
  }

  if (direct) return direct;
  const forwarded = req.headers["x-forwarded-host"];
  // Cloud Preview has no X-Original-Host. Accept only one exact public authority,
  // rejecting ambiguous chains, URLs, nonstandard ports and external hosts.
  return typeof forwarded === "string"
    ? hostnameFromAuthority(forwarded)
    : undefined;
}
