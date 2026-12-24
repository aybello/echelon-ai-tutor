import { jwtVerify, SignJWT } from "jose";
import { normalizeEmail } from "../_core/access";
import type { TrpcContext } from "../_core/context";
import { ENV } from "../_core/env";
import { checkoutIdentityMatches } from "../stripe/checkoutIdentity";

const audience = "us-team-checkout";
function key() {
  if (!ENV.cookieSecret) throw new Error("Verification service unavailable");
  return new TextEncoder().encode(ENV.cookieSecret);
}

// No dashboard cookie or course token. A new manager can prove ownership
// before purchasing without acquiring an applicant or student session.
export function issueUsTeamProof(email: string) {
  return new SignJWT({ type: audience }).setProtectedHeader({ alg: "HS256" })
    .setAudience(audience).setSubject(normalizeEmail(email)).setIssuedAt()
    .setExpirationTime("15m").sign(key());
}

/** Match the dashboard's primary identity. A second cookie may confirm it but
 * must never supply a different or missing OAuth email for the purchase. */
export function signedUsTeamBuyer(ctx: TrpcContext) {
  if (ctx.assessmentOnlySession) return null;
  const manager = normalizeEmail(ctx.user ? ctx.user.email : ctx.studentEmail);
  return manager && manager.length <= 320 && checkoutIdentityMatches(ctx, manager) ? manager : null;
}

export async function verifiedUsTeamBuyer(ctx: TrpcContext, email: string, proof?: string) {
  const manager = normalizeEmail(email);
  if (ctx.assessmentOnlySession || !manager || manager.length > 320) return false;
  if (ctx.user || ctx.studentEmail) return signedUsTeamBuyer(ctx) === manager;
  if (!proof) return false;
  try {
    const { payload } = await jwtVerify(proof, key(), {
      algorithms: ["HS256"], audience, requiredClaims: ["sub", "iat", "exp"],
    });
    return payload.type === audience && payload.sub === manager;
  } catch {
    return false;
  }
}
