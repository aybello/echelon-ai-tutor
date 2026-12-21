import { createHash, createHmac, randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { jwtVerify, SignJWT } from "jose";
import { z } from "zod";
import { ENV } from "../_core/env";
import { resolveAccessForRequest } from "../_core/accessService";
import { resolveLearningIdentity } from "../_core/learningIdentity";
import type { TrpcContext } from "../_core/context";
import { publicProcedure, router } from "../_core/trpc";
import { michiganWrittenBank } from "../michiganWrittenBank";

const courseKey = "mi-wastewater-treatment";
const audience = "echelon-michigan-written-v1";
const credentials = z.object({ accessToken: z.string().max(8192).optional() });
const form = z.object({ grade: z.enum(["A", "B"]), part: z.union([z.literal(1), z.literal(2)]) });
const claims = form.extend({
  gradeOwner: z.string(), startedAt: z.number().int(), deadline: z.number().int(), revision: z.string(),
});

function secret() {
  if (!ENV.cookieSecret) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Exam signing is unavailable." });
  return new TextEncoder().encode(ENV.cookieSecret);
}

async function authorizedOwner(ctx: TrpcContext, accessToken?: string) {
  const identity = await resolveLearningIdentity(ctx);
  const actor = identity.studentEmail ? "email:" + identity.studentEmail :
    identity.userId ? "id:" + identity.userId : accessToken ? "pass:" + accessToken : undefined;
  if (!actor || !await resolveAccessForRequest(ctx, courseKey, { accessToken })) {
    throw new TRPCError({ code: "FORBIDDEN", message: "An active Michigan wastewater course pass is required." });
  }
  return createHmac("sha256", secret()).update(audience + ":" + actor).digest("base64url");
}

function revision(items: ReturnType<typeof michiganWrittenBank>) {
  return createHash("sha256").update(JSON.stringify(items)).digest("base64url");
}

// This is a private self-marking worksheet. Only the signed form can unlock
// its model responses. No essays or self-reported marks enter official history.
export const michiganWrittenRouter = router({
  access: publicProcedure.input(credentials.strict()).query(async ({ ctx, input }) => ({
    owner: await authorizedOwner(ctx, input.accessToken),
  })),
  start: publicProcedure.input(credentials.merge(form).strict()).mutation(async ({ ctx, input }) => {
    const gradeOwner = await authorizedOwner(ctx, input.accessToken);
    const { grade, part } = input;
    const items = michiganWrittenBank(grade, part);
    const startedAt = Date.now();
    const deadline = startedAt + (part === 1 ? 150 : 300) * 60_000;
    const token = await new SignJWT({ grade, part, startedAt, deadline, gradeOwner, revision: revision(items) })
      .setProtectedHeader({ alg: "HS256" }).setAudience(audience).setIssuedAt().setJti(randomUUID())
      .setExpirationTime(Math.floor(deadline / 1000) + 86400).sign(secret());
    return { token, grade, part, startedAt, deadline,
      questions: items.map(({ id, area, kind, prompt, points }) => ({ id, area, kind, prompt, points })),
    };
  }),
  submit: publicProcedure.input(credentials.extend({
    token: z.string().min(1).max(4096),
    answers: z.array(z.string().max(6000)).min(1).max(48),
  }).strict()).mutation(async ({ ctx, input }) => {
    const owner = await authorizedOwner(ctx, input.accessToken);
    let issued: z.infer<typeof claims>;
    try {
      const { payload } = await jwtVerify(input.token, secret(), { audience, algorithms: ["HS256"] });
      issued = claims.parse(payload);
    } catch {
      throw new TRPCError({ code: "BAD_REQUEST", message: "This written session is invalid or expired. Start a new part." });
    }
    if (owner !== issued.gradeOwner) throw new TRPCError({ code: "FORBIDDEN", message: "Return to the account that started this part." });
    const { grade, part } = issued;
    const items = michiganWrittenBank(grade, part);
    if (revision(items) !== issued.revision || input.answers.length !== items.length) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "These responses do not match the issued written form." });
    }
    return { grade, part, expired: Date.now() > issued.deadline,
      review: items.map(({ id, model, rubric }) => ({ id, model, rubric })),
    };
  }),
});
