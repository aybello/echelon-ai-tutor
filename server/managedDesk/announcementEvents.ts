import { z } from "zod";
import type { TrpcContext } from "../_core/context";
import { trackEvent } from "../analytics";
import { authorizeAnnouncement } from "./service";

export const announcementEventInput = z.object({ orgId: z.number().int().positive(), announcementId: z.literal("training-desk-v1"), event: z.enum(["exposure", "try", "dismiss"]), source: z.enum(["card", "dialog"]) }).strict();
const names = { exposure: "feature_announcement_exposure", try: "feature_announcement_try", dismiss: "feature_announcement_dismiss" } as const;
export async function announcementEvent(ctx: TrpcContext, input: z.infer<typeof announcementEventInput>) {
  const actor = await authorizeAnnouncement(ctx, input.orgId);
  await trackEvent(names[input.event], { orgId: input.orgId, email: actor.email, userId: ctx.user ? String(ctx.user.id) : null, extra: { announcementId: input.announcementId, source: input.source, feature: "managed_desk" } });
  // Existing analytics persistence is best effort, not a delivery or adoption proof.
  return { accepted: true as const };
}
