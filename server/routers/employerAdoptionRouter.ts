import { TRPCError } from "@trpc/server";
import { and, count, desc, eq, gt, inArray, isNotNull, isNull, min, ne, or, sql, sum } from "drizzle-orm";
import { z } from "zod";
import { employerPreferences as profiles } from "../../drizzle/employerAdoptionSchema";
import { organizations, purchases } from "../../drizzle/schema";
import { ALL_PRODUCTS } from "../../shared/products";
import { getEntitlementsForIdentity, identityEmail, resolveVerifiedIdentity } from "../_core/accessService";
import { assertLearnerStateAllowed } from "../_core/assessmentOnlySession";
import type { TrpcContext } from "../_core/context";
import { ENV } from "../_core/env";
import { adminProcedure, publicProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { accountKey, editorKey, employerSummary, minimumGroup, preferenceInput, preferenceValues } from "../adoption/employerPreferences";
import { checkoutIdentityMatches } from "../stripe/checkoutIdentity";

function account(ctx: TrpcContext, editor?: string) {
  assertLearnerStateAllowed(ctx);
  const identity = resolveVerifiedIdentity(ctx);
  const email = identityEmail(identity);
  if (!email || !checkoutIdentityMatches(ctx, email)) throw new TRPCError({ code: "UNAUTHORIZED" });
  const key = accountKey(email);
  if (editor !== undefined && editorKey(key) !== editor) throw new TRPCError({ code: "CONFLICT" });
  return { key, identity };
}

async function database() {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Preferences unavailable." });
  return db;
}

const privateResponse = publicProcedure.use(async ({ ctx, next }) => {
  ctx.res.setHeader("Cache-Control", "private, no-store");
  const result = await next();
  // Drizzle may include SQL and private bindings in an exception.
  if (!result.ok && result.error.code === "INTERNAL_SERVER_ERROR") {
    throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "Work profiles unavailable." });
  }
  return result;
});

const editor = z.string().length(64);
export const employerAdoptionRouter = router({
  profile: privateResponse.query(async ({ ctx }) => {
    const { key, identity } = account(ctx);
    const db = await database();
    // Self-declared employer details are never evidence of team access.
    const [[preference], access] = await Promise.all([
      db.select({
        situation: profiles.situation, employer: profiles.employer, region: profiles.region,
        teamsInterest: profiles.teamsInterest, ambassador: profiles.ambassador,
      }).from(profiles).where(eq(profiles.accountKey, key)).limit(1),
      getEntitlementsForIdentity(identity),
    ]);
    return {
      editor: editorKey(key), preference: preference ?? null,
      teamAccess: access.sources.includes("org_seat") || access.sources.includes("team_flex"),
    };
  }),
  save: privateResponse.input(z.object({ editor, preference: preferenceInput }).strict()).mutation(async ({ ctx, input }) => {
    const { key } = account(ctx, input.editor);
    const db = await database();
    const values = preferenceValues(input.preference, new Date());
    await db.insert(profiles).values({ accountKey: key, ...values }).onDuplicateKeyUpdate({ set: values });
    return { saved: true };
  }),
  remove: privateResponse.input(z.object({ editor }).strict()).mutation(async ({ ctx, input }) => {
    const { key } = account(ctx, input.editor);
    const db = await database();
    await db.delete(profiles).where(eq(profiles.accountKey, key));
    return { removed: true };
  }),
  insights: adminProcedure.concat(privateResponse).query(async ({ ctx }) => {
    if (ctx.assessmentOnlySession || (ctx.studentEmail && !checkoutIdentityMatches(ctx, ctx.studentEmail))) {
      throw new TRPCError({ code: "FORBIDDEN" });
    }
    const db = await database();
    const now = new Date();
    // Deduplicate *before* joining. One customer with several passes contributes
    // one response. Keep billing identifiers and learner details in the database.
    const buyers = db.selectDistinct({
      key: sql<string>`SHA2(CONCAT('employer:v1:', LOWER(TRIM(${purchases.email}))), 256)`.as("buyerKey"),
    }).from(purchases).where(and(
      eq(purchases.status, "active"), isNull(purchases.refundedAt), gt(purchases.amountCAD, 0),
      or(isNull(purchases.accessExpiresAt), gt(purchases.accessExpiresAt, now)),
      inArray(purchases.productKey, ALL_PRODUCTS.map(product => product.key)),
      ENV.isProduction ? sql`LEFT(${purchases.stripeSessionId}, 8) = 'cs_live_'` : undefined,
    )).as("buyers");
    const [totals, teams] = await Promise.all([
      db.select({
        employer: min(profiles.employer), region: profiles.region, operators: count(),
        paid: count(buyers.key), interested: sum(profiles.teamsInterest).mapWith(Number),
        ambassadors: sum(profiles.ambassador).mapWith(Number),
      }).from(profiles).leftJoin(buyers, eq(profiles.accountKey, buyers.key))
        .where(and(eq(profiles.situation, "employed"), isNotNull(profiles.consentedAt), isNotNull(profiles.employerKey)))
        .groupBy(profiles.employerKey, profiles.region)
        .having(sql`COUNT(*) >= ${minimumGroup}`)
        .orderBy(desc(count()), profiles.employerKey).limit(101),
      db.select({ name: organizations.name, province: organizations.province }).from(organizations)
        .where(and(eq(organizations.status, "active"), gt(organizations.termEnd, now),
          or(isNull(organizations.termStart), sql`${organizations.termStart} <= ${now}`),
          ne(organizations.billingType, "course-pass"))),
    ]);
    return { rows: employerSummary(totals.slice(0, 100), teams), truncated: totals.length > 100, minimumGroup };
  }),
});
