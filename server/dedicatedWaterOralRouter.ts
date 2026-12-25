import { createHash, createHmac, randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { jwtVerify, SignJWT } from "jose";
import { z } from "zod";
import { californiaOral } from "../shared/dedicatedWater";
import { ENV } from "./_core/env";
import { resolveAccessForRequest } from "./_core/accessService";
import { resolveLearningIdentity } from "./_core/learningIdentity";
import type { TrpcContext } from "./_core/context";
import { publicProcedure, router } from "./_core/trpc";

// Original scenarios based on the four areas in the State Water Board's
// published T5 description. No recording, transcript, grade or exam history.
const panel = [
  {
    area: "Regulations",
    prompt: "A certified lab reports a nitrate result above the applicable limit at a well’s entry point. The well supplies a neighborhood with a child care center. Explain your immediate decisions, regulatory contacts and communication plan.",
    review: [
      "Protect customers first. Identify the affected zone, isolate the suspect source if safe and maintain service with a verified alternative.",
      "Contact the drinking water regulator promptly. Verify units, sample location, records and required confirmation steps without delaying protective action.",
      "Address the risk to infants, provide safe water instructions and explain why boiling can concentrate nitrate. Coordinate required notices, delivery, documentation and follow-up.",
    ],
  },
  {
    area: "Regulations",
    prompt: "A review shows that an online instrument used for compliance reporting failed its required verification. Its readings were used for the last shift’s report. How would you establish what happened and meet your obligations?",
    review: [
      "Identify the last valid check and affected data. Preserve original readings and compare reliable independent measurements.",
      "Use approved backup monitoring, assess public health and operating limits, and reduce or stop production if safe treatment cannot be verified.",
      "Consult the regulator about invalid data, monitoring violations, corrected reports and any public notice. Record decisions and verify the repair before relying on the instrument.",
    ],
  },
  {
    area: "Utility management",
    prompt: "An operator reports pressure to sign off on checks that were never performed. The supervisor named in the report is scheduled to lead tonight’s shift. What would you do as chief operator?",
    review: [
      "Secure qualified coverage and immediately verify critical controls and water quality. Escalate any unsafe condition.",
      "Protect records and the reporting worker. Involve appropriate management and personnel staff in a fair, confidential investigation.",
      "Assess missed monitoring and required reporting, correct affected records transparently and audit subsequent shifts for compliance.",
    ],
  },
  {
    area: "Emergencies",
    prompt: "A wildfire threatens the surface plant. The intake is losing power, a storage tank is falling and the fire service needs more flow. Describe the response you would lead over the next hour.",
    review: [
      "Account for staff, respect evacuation orders and establish incident command with emergency services and the utility.",
      "Check backup power, verified groundwater capacity, interties, storage and pressure. Coordinate demand priorities while preserving treatment barriers.",
      "Assess contamination and pressure loss, notify regulators and affected users as required, and define how to verify safe recovery.",
    ],
  },
  {
    area: "Operations",
    prompt: "Storm runoff brings cold, turbid water to a conventional plant. Settled water looks worse and individual filter runs are shortening. Walk the panel through your diagnosis and adjustments.",
    review: [
      "Verify instruments and inspect raw, settled and individual filter results. Check temperature, pH, alkalinity and actual chemical delivery.",
      "Use representative jar tests, then verify mixing, flocculation and clarification. Control loading and remove affected filters from service when needed.",
      "Protect finished water, reassess disinfection performance, communicate any compliance issue and confirm stable operation before restoring production.",
    ],
  },
  {
    area: "Operations",
    prompt: "A new well contains dissolved iron and manganese. The utility proposes blending its water with treated surface water. How would you select, commission and monitor treatment?",
    review: [
      "Characterize the raw water, including dissolved and particulate fractions, pH, oxidant demand and seasonal variability. Confirm permit requirements before use.",
      "Evaluate oxidation and filtration or suitable media with pilot testing. Account for slower manganese removal, contact time, residuals and waste handling.",
      "Verify each source and the blend, including disinfection, corrosion stability and customer impacts. Define alarms and limits for taking the source offline.",
    ],
  },
];

const audience = "echelon-california-t5-oral-v1";
const revision = createHash("sha256").update(JSON.stringify(panel)).digest("base64url");
const duration = californiaOral.hours * 3_600_000;
const credentials = z.object({ accessToken: z.string().max(8192).optional() });
const resume = credentials.extend({ token: z.string().min(1).max(4096) }).strict();

async function authorize(ctx: TrpcContext, accessToken?: string) {
  const { studentEmail, userId } = await resolveLearningIdentity(ctx);
  const identity = studentEmail ? "email:" + studentEmail : userId ? "id:" + userId : accessToken && "pass:" + accessToken;
  if (!identity || !await resolveAccessForRequest(ctx, "ca-water-treatment-t5", { accessToken })) {
    throw new TRPCError({ code: "FORBIDDEN", message: "An active California T5 course pass is required." });
  }
  if (!ENV.cookieSecret) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Exam signing is unavailable." });
  const key = new TextEncoder().encode(ENV.cookieSecret);
  const owner = createHmac("sha256", key).update(audience + ":" + identity).digest("base64url");
  return { key, owner };
}

async function verify(ctx: TrpcContext, input: z.infer<typeof resume>) {
  const { key, owner } = await authorize(ctx, input.accessToken);
  try {
    const { payload } = await jwtVerify(input.token, key, { audience, algorithms: ["HS256"] });
    if (payload.sub === owner && payload.revision === revision && typeof payload.deadline === "number") return payload.deadline;
  } catch {
    // Invalid, obsolete and mismatched drafts all require a fresh rehearsal.
  }
  throw new TRPCError({ code: "BAD_REQUEST", message: "This oral rehearsal is unavailable. Start a new rehearsal." });
}

function active(token: string, deadline: number) {
  return { token, deadline, questions: panel.map(({ area, prompt }) => ({ area, prompt })) };
}

export const dedicatedWaterOralRouter = router({
  // The bearer credential must remain in the POST body, never a query URL.
  access: publicProcedure.input(credentials.strict()).mutation(async ({ ctx, input }) => ({
    owner: (await authorize(ctx, input.accessToken)).owner,
  })),
  start: publicProcedure.input(credentials.strict()).mutation(async ({ ctx, input }) => {
    const { key, owner } = await authorize(ctx, input.accessToken);
    const deadline = Date.now() + duration;
    const token = await new SignJWT({ deadline, revision })
      .setProtectedHeader({ alg: "HS256" }).setAudience(audience).setSubject(owner).setIssuedAt().setJti(randomUUID())
      .setExpirationTime(Math.floor(deadline / 1000) + 86400).sign(key);
    return active(token, deadline);
  }),
  resume: publicProcedure.input(resume).mutation(async ({ ctx, input }) =>
    active(input.token, await verify(ctx, input))),
  finish: publicProcedure.input(resume).mutation(async ({ ctx, input }) => ({
    expired: Date.now() >= await verify(ctx, input),
    review: panel.map(({ review }) => review),
  })),
});
