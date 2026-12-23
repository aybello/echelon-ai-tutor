import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import type { Request, Response } from "express";
import { readVerifiedEmailFromRequest } from "./_core/emailSession";

/**
 * Custom key generator that uses the ipKeyGenerator helper from express-rate-limit
 * to properly handle IPv6 subnet collapsing (prevents bypass via IPv6 rotation).
 */
const keyGen = (req: any): string => {
  const ip = req.ip ?? "127.0.0.1";
  return ipKeyGenerator(ip);
};

/**
 * Crews study together behind one plant or office connection, and phone
 * networks put many people behind one address. A verified learner therefore
 * gets their own allowance; only visitors without a session share the
 * address allowance. The session is signature-checked, so a made-up cookie
 * falls back to the address and cannot buy a fresh allowance.
 */
const learnerKeys = new WeakMap<Request, Promise<string | null>>();
function learnerKey(req: Request): Promise<string | null> {
  let key = learnerKeys.get(req);
  if (!key) {
    key = readVerifiedEmailFromRequest(req).then(email => email && `learner:${email}`);
    learnerKeys.set(req, key);
  }
  return key;
}
const learnerOrAddress = async (req: Request): Promise<string> => await learnerKey(req) ?? keyGen(req);

/** Answer in the shape the tRPC browser client reads, one entry per batched call. */
function limited(message: string) {
  return (req: Request, res: Response) => {
    const url = req.originalUrl || req.url;
    const calls = (url.split("?", 1)[0] ?? "").replace(/%2c/gi, ",").split(",").length;
    const body = { error: { json: { message, code: -32029, data: { code: "TOO_MANY_REQUESTS", httpStatus: 429 } } } };
    res.status(429).json(/[?&]batch=1\b/.test(url) ? Array.from({ length: calls }, () => body) : body);
  };
}

/**
 * General API limiter for all /api/trpc routes, per minute: 300 for a signed-in
 * learner, 400 for all signed-out visitors on one address.
 */
export const generalLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: async req => await learnerKey(req) ? 300 : 400,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: learnerOrAddress,
  handler: limited("Too many requests. Please try again in a moment."),
});

/**
 * AI Tutor limiter: more restrictive since each call costs LLM tokens.
 * 15 requests per minute per signed-in learner, or per address without a session.
 */
export const aiTutorLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 15,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: learnerOrAddress,
  handler: limited("AI Tutor limit reached. Please wait a moment before sending another message."),
});

/**
 * Contact form / email submission limiter: prevent spam.
 * 5 requests per 15 minutes per IP.
 */
export const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: keyGen,
  handler: limited("Too many submissions. Please try again later."),
});

/**
 * Command debrief limiter: tighter because each debrief fans out to 2-4 LLM calls.
 * 5 requests per minute per signed-in learner, or per address without a session.
 */
export const commandDebriefLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: learnerOrAddress,
  handler: limited("Command debrief limit reached. Please wait before running another scenario."),
});

/**
 * Sign-in limiter per address. A crew of 25 must be able to request and enter
 * their codes in the same minute at the start of a training session.
 */
export const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: keyGen,
  handler: limited("Too many login attempts. Please try again in a moment."),
});

/** The one email address a sign-in request is about, batched or not. */
export function signInEmail(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  for (const entry of [body, ...Object.values(body)]) {
    const input = entry && typeof entry === "object" ? (entry as { json?: { email?: unknown } }).json : null;
    if (input && typeof input === "object" && typeof input.email === "string") return input.email.trim().toLowerCase();
  }
  return null;
}

/**
 * Sign-in limiter per email address, whatever connection it comes from. This is
 * what stops code guessing: each emailed code already allows only five tries.
 */
export const authEmailLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 15,
  standardHeaders: false,
  legacyHeaders: false,
  skip: req => !signInEmail(req.body),
  keyGenerator: req => `sign-in:${signInEmail(req.body)}`,
  handler: limited("Too many login attempts for this email. Please try again in ten minutes."),
});
