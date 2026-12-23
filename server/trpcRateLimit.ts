import type { RequestHandler } from "express";
import {
  aiTutorLimiter,
  authEmailLimiter,
  authLimiter,
  commandDebriefLimiter,
  contactLimiter,
  generalLimiter,
} from "./rateLimit";

export type TrpcRateLimitPolicy =
  | "ai"
  | "auth"
  | "command_debrief"
  | "contact"
  | "general";

function extractProcedures(rawUrl: string): string[] {
  const path = rawUrl.split("?", 1)[0] ?? "";
  const marker = "/api/trpc/";
  const markerIndex = path.indexOf(marker);
  const procedurePath = markerIndex >= 0
    ? path.slice(markerIndex + marker.length)
    : path.replace(/^\/+/, "");

  try {
    return decodeURIComponent(procedurePath)
      .split(",")
      .map(value => value.trim())
      .filter(Boolean);
  } catch {
    return procedurePath.split(",").map(value => value.trim()).filter(Boolean);
  }
}

function isProcedure(procedure: string, namespace: string): boolean {
  return procedure === namespace || procedure.startsWith(`${namespace}.`);
}

function isSignInProcedure(procedure: string): boolean {
  return procedure === "usTeam.requestCode" ||
    procedure === "usTeam.verifyCode" ||
    procedure === "auth.login" ||
    procedure === "referral.verifyCode" ||
    procedure === "dashboardAuth.sendOtp" ||
    procedure === "dashboardAuth.verifyOtp" ||
    isProcedure(procedure, "magicLink") ||
    isProcedure(procedure, "emailOtp");
}

/** One sign-in step per request, so a batch cannot carry many guesses as one. */
export function hasBatchedSignIn(rawUrl: string): boolean {
  return extractProcedures(rawUrl).filter(isSignInProcedure).length > 1;
}

/**
 * Select the strictest applicable policy for a normal or batched tRPC URL.
 * tRPC procedures use dotted names (for example tutor.chat), which Express
 * mount prefixes do not reliably match as path segments.
 */
export function getTrpcRateLimitPolicy(rawUrl: string): TrpcRateLimitPolicy {
  const procedures = extractProcedures(rawUrl);

  if (procedures.includes("referral.requestCode")) return "contact";

  if (procedures.some(procedure =>
    procedure === "incidentCommand.debrief" ||
    procedure === "incidentCommand.evaluateJudgment"
  )) return "command_debrief";

  if (procedures.some(procedure =>
    isProcedure(procedure, "tutor") || isProcedure(procedure, "incidentCommand")
  )) return "ai";

  if (procedures.some(procedure => isProcedure(procedure, "contact") || isProcedure(procedure, "municipal"))) return "contact";

  if (procedures.some(isSignInProcedure)) return "auth";

  return "general";
}

const limiterByPolicy: Record<TrpcRateLimitPolicy, RequestHandler> = {
  ai: aiTutorLimiter,
  auth: (req, res, next) => authLimiter(req, res, error => error ? next(error) : authEmailLimiter(req, res, next)),
  command_debrief: commandDebriefLimiter,
  contact: contactLimiter,
  general: generalLimiter,
};

export const trpcRateLimitDispatcher: RequestHandler = (req, res, next) => {
  const url = req.originalUrl || req.url;
  const policy = getTrpcRateLimitPolicy(url);
  if (policy === "auth" && hasBatchedSignIn(url)) {
    res.status(400).json({ error: "Send one sign-in request at a time." });
    return;
  }
  return limiterByPolicy[policy](req, res, next);
};
