import { z } from "zod";

export const MANAGED_DESK_POLICY = Object.freeze({ pricing: "free", delivery: "in_app_only", maxCoveredMembers: 10 } as const);
const text = (max: number) => z.string().trim().min(1).max(max);
const id = z.string().uuid();
export const deskOrgInput = z.object({ orgId: z.number().int().positive() });
export const deskActorInput = z.object({ expectedActorEmail: z.string().trim().email().max(320).transform(s => s.toLowerCase()) });
export const deskWriteInput = deskOrgInput.merge(deskActorInput);
export const deskVersionInput = deskWriteInput.extend({ expectedVersion: z.number().int().nonnegative() });
export const deskScopeSchema = z.object({
  coveredMemberIds: z.array(z.number().int().positive()).min(1).max(10).refine(a => new Set(a).size === a.length, "Duplicate members"),
  coveredCourseKeys: z.array(text(64)).min(1).max(20).refine(a => new Set(a).size === a.length, "Duplicate courses"),
  supervisorName: text(200), escalationContact: text(320),
  contactCadence: z.enum(["weekly", "fortnightly", "monthly"]), maxFollowUps: z.number().int().min(0).max(2),
  workingHours: text(300), responseCommitment: text(500), reportDay: z.number().int().min(1).max(28), exclusions: text(2000),
}).strict();
export const deskSaveScopeInput = deskVersionInput.extend({ scope: deskScopeSchema });
export const deskStateInput = deskVersionInput.extend({ state: z.enum(["paused", "pending_scope"]) });
export const deskPlanFields = z.object({ goal: text(1000), plannedWork: text(4000), weeklyMinutes: z.number().int().min(0).max(2400), targetDate: z.date().nullable(), nextReviewAt: z.date(), status: z.enum(["not_assessed", "active", "needs_support", "completed", "cancelled"]), notes: z.string().trim().max(4000) });
export const deskCreatePlanInput = deskWriteInput.merge(deskPlanFields).extend({ memberId: z.number().int().positive(), courseKey: text(64) });
export const deskUpdatePlanInput = deskVersionInput.merge(deskPlanFields).extend({ id });
export const deskTaskFields = z.object({ title: text(500), ownerEmail: z.string().trim().email().max(320).transform(s => s.toLowerCase()), dueAt: z.date(), status: z.enum(["open", "in_progress", "blocked", "completed", "cancelled"]), notes: z.string().trim().max(4000) });
export const deskCreateTaskInput = deskWriteInput.merge(deskTaskFields).extend({ sourceType: z.enum(["general", "plan", "certificate"]), sourceId: z.string().max(36).nullable() }).superRefine((v, ctx) => {
  if ((v.sourceType === "general") !== (v.sourceId === null)) ctx.addIssue({ code: "custom", message: "General tasks have no source; other tasks require a source", path: ["sourceId"] });
  if (v.sourceType === "plan" && !z.string().uuid().safeParse(v.sourceId).success) ctx.addIssue({ code: "custom", message: "Plan source must be a UUID", path: ["sourceId"] });
  if (v.sourceType === "certificate" && !/^[1-9]\d{0,9}$/.test(v.sourceId ?? "")) ctx.addIssue({ code: "custom", message: "Certificate source must be a positive ID", path: ["sourceId"] });
});
export const deskUpdateTaskInput = deskVersionInput.merge(deskTaskFields).extend({ id });
export const deskDraftBriefInput = deskWriteInput.extend({ period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/) });
export const deskUpdateBriefInput = deskVersionInput.extend({ id, body: text(20000) });
export const deskPublishBriefInput = deskVersionInput.extend({ id, approved: z.literal(true) });
export const deskFeedbackInput = deskWriteInput.extend({ rating: z.number().int().min(1).max(5), comment: z.string().trim().max(2000) });
export type DeskScope = z.infer<typeof deskScopeSchema>;
export interface DeskBriefSources {
  generatedAt: string;
  plans: { id: string; version: number; memberId: number; courseKey: string; status: string; nextReviewAt: string }[];
  tasks: { id: string; version: number; title: string; status: string; dueAt: string; ownerEmail: string; sourceType: string; sourceId: string | null }[];
  certificates: { id: number; version: number; certificateType: string; expiresAt: string; followUpStatus: string }[];
}
export type DeskAccount = { orgId: number; serviceOwnerUserId: number | null; serviceOwnerEmail: string | null; state: "pending_scope" | "active" | "paused"; scope: DeskScope | null; scopeConfirmedAt: Date | null; scopeConfirmedByEmail: string | null; version: number; createdAt: Date; updatedAt: Date };
export type DeskPlan = z.infer<typeof deskPlanFields> & { id: string; orgId: number; memberId: number; courseKey: string; version: number; createdAt: Date; updatedAt: Date };
export type DeskTask = z.infer<typeof deskTaskFields> & { id: string; orgId: number; sourceType: "general" | "plan" | "certificate"; sourceId: string | null; version: number; createdAt: Date; updatedAt: Date };
export type DeskBrief = { id: string; orgId: number; period: string; body: string; sourceSnapshot: DeskBriefSources; generatedAt: Date; status: "draft" | "published"; version: number; publishedAt: Date | null; approvedByEmail: string | null; createdAt: Date; updatedAt: Date };
