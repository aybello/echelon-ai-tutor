import { randomUUID } from 'node:crypto';
import type { Request, Response } from 'express';
import { TRPCError } from '@trpc/server';
import { jwtVerify, SignJWT } from 'jose';
import { getSessionCookieOptions } from './_core/cookies';

export const GUEST_COOKIE = 'machinist_429a_guest';
const ISSUER = 'echelon:machinist-429a:guest';
const AUDIENCE = 'echelon:machinist-429a:course';
const TYPE = 'echelon-429a-guest+jwt';
const PURPOSE = 'machinist-429a-guest';
const LIFE = 30 * 86400;
const subject = /^guest:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function signingKey() {
  const secret = process.env.JWT_SECRET;
  const bytes = new TextEncoder().encode(secret ?? '');
  if (!secret?.trim() || bytes.byteLength < 32) {
    throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Course identity is unavailable.' });
  }
  return bytes;
}

function cookieValue(req: Request) {
  const parts = (req.headers.cookie ?? '').split(';').map(part => part.trim());
  const matches = parts.filter(part => part.startsWith(`${GUEST_COOKIE}=`));
  if (matches.length !== 1) return undefined;
  const value = matches[0]!.slice(GUEST_COOKIE.length + 1);
  return value.length > 0 && value.length <= 4096 ? value : undefined;
}

async function existingOwner(req: Request, key: Uint8Array) {
  const token = cookieValue(req);
  if (!token) return undefined;
  try {
    const { payload } = await jwtVerify(token, key, {
      algorithms: ['HS256'], typ: TYPE, issuer: ISSUER, audience: AUDIENCE,
      requiredClaims: ['sub', 'iat', 'exp', 'purpose'], clockTolerance: 0,
    });
    const now = Math.floor(Date.now() / 1000);
    if (payload.iss !== ISSUER || payload.aud !== AUDIENCE || payload.purpose !== PURPOSE ||
        typeof payload.sub !== 'string' || !subject.test(payload.sub) ||
        typeof payload.iat !== 'number' || !Number.isInteger(payload.iat) || payload.iat > now ||
        typeof payload.exp !== 'number' || !Number.isInteger(payload.exp) || payload.exp !== payload.iat + LIFE) {
      return undefined;
    }
    return payload.sub;
  } catch {
    return undefined;
  }
}

// Only the bootstrap open call may set allowIssue. A supplied owner is never
// an identity credential; the router compares it with the verified subject.
export async function guestOwner(req: Request, res: Response, allowIssue: boolean) {
  const key = signingKey();
  const owner = await existingOwner(req, key);
  if (owner) return owner;
  if (!allowIssue) throw new TRPCError({ code: 'FORBIDDEN', message: 'Course identity is unavailable.' });
  const fresh = `guest:${randomUUID()}`;
  const now = Math.floor(Date.now() / 1000);
  const token = await new SignJWT({ purpose: PURPOSE })
    .setProtectedHeader({ alg: 'HS256', typ: TYPE })
    .setIssuer(ISSUER).setAudience(AUDIENCE).setSubject(fresh)
    .setIssuedAt(now).setExpirationTime(now + LIFE).sign(key);
  res.cookie(GUEST_COOKIE, token, {
    ...getSessionCookieOptions(req), path: '/api/trpc', sameSite: 'lax', httpOnly: true,
    maxAge: LIFE * 1000,
  });
  return fresh;
}
