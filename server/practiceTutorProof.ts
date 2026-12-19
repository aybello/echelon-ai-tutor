import { TRPCError } from '@trpc/server';
import { jwtVerify, SignJWT, type JWTPayload } from 'jose';
import { z } from 'zod';
import { VERSION } from './machinistReview';
import { courseSigningKey } from './machinistSigningKey';

export function practiceProofs(ISSUER: string, TYPE: string, VERSION: string) {
  const AUDIENCE = `${ISSUER}:${VERSION}:tutor`;
  const LIFE = 15 * 60;
  const now = () => Math.floor(Date.now() / 1000);
  const claims = z.object({
    iss: z.literal(ISSUER), aud: z.literal(AUDIENCE), v: z.literal(VERSION),
    sub: z.string().min(1).max(128), id: z.string().min(1).max(128),
    choice: z.number().int().min(0).max(3), iat: z.number().int().nonnegative(), exp: z.number().int().positive(),
  }).strict();

  function signingKey() {
    return courseSigningKey('mock', () => new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Practice feedback signing is unavailable.' }));
  }
  function invalidFeedback() {
    return new TRPCError({ code: 'BAD_REQUEST', message: 'Invalid or expired practice feedback. Confirm a practice answer again.' });
  }

  // Issued by the public answer route only after identity verification and grading.
  function signPracticeTutorProof(owner: string, id: string, choice: number) {
    const iat = now();
    return new SignJWT({ v: VERSION, id, choice })
      .setProtectedHeader({ alg: 'HS256', typ: TYPE }).setIssuer(ISSUER).setAudience(AUDIENCE)
      .setSubject(owner).setIssuedAt(iat).setExpirationTime(iat + LIFE).sign(signingKey());
  }

  async function verifyPracticeTutorProof(owner: string, id: string, feedback: string): Promise<number> {
    const key = signingKey();
    let payload: JWTPayload;
    try {
      ({ payload } = await jwtVerify(feedback, key, {
        algorithms: ['HS256'], typ: TYPE, issuer: ISSUER, audience: AUDIENCE, subject: owner,
        requiredClaims: ['sub', 'v', 'id', 'choice', 'iat', 'exp'], clockTolerance: 0,
      }));
    } catch {
      throw invalidFeedback();
    }
    const parsed = claims.safeParse(payload);
    if (!parsed.success) throw invalidFeedback();
    const c = parsed.data, t = now();
    if (c.sub !== owner || c.id !== id || c.iat > t || t >= c.exp || c.exp !== c.iat + LIFE) throw invalidFeedback();
    return c.choice;
  }
  return { signPracticeTutorProof, verifyPracticeTutorProof };
}

export const { signPracticeTutorProof, verifyPracticeTutorProof } = practiceProofs(
  'echelon:machinist-429a:practice-feedback', 'echelon-429a-practice-feedback+jwt', VERSION,
);
