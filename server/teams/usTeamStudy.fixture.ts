import { and, eq } from "drizzle-orm";
import { expect } from "vitest";
import { organizationMembers, organizationTermUsage, questions, subscriptions, type Organization } from "../../drizzle/schema";
import { getCourseByKey } from "../../shared/courseRegistry";
import type { TrpcContext } from "../_core/context";
import { getEntitlementsForIdentity, hasAccessToCourse, resolveVerifiedIdentity } from "../_core/accessService";
import type { getDb } from "../db";
import { orgRouter } from "../routers/orgRouter";
import { resolveTeamAccess } from "./resolveTeamAccess";

export async function runUsTeamLearnerChecks(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>, org: Organization,
) {
  if (process.env.ECHELON_TEST_DATABASE !== "I_UNDERSTAND_THIS_IS_A_DISPOSABLE_LOCAL_DATABASE") throw new Error("Disposable database required");
  const orgId = org.id;
  const email = "operator-" + orgId + "@us-team.example.test";
  const courseKey = "ny-water-treatment";
  const bankKey = getCourseByKey(courseKey)!.questionBankKey;
  const manager = orgRouter.createCaller({ user: null, studentEmail: org.managerEmail } as TrpcContext);
  const identity = resolveVerifiedIdentity({ user: null, studentEmail: email } as TrpcContext);
  const question = "Synthetic US team practice " + orgId;
  const synthetic = and(eq(questions.bankKey, bankKey), eq(questions.question, question));
  await db.insert(questions).values(Array.from({ length: 100 }, (_, i) => ({
    bankKey, questionNum: 9000000 + i, module: "Practice", question,
    options: '["one","two","three","four"]', correctIndex: 0, explanation: "Example", reviewStatus: "approved" as const,
  })));
  try {
    await expect(manager.assignSeat({ orgId, email, courseKey: "us-ww-collection" })).rejects.toThrow();
    await expect(manager.assignSeat({ orgId, email, courseKey: "class1-water" })).rejects.toThrow();
    await expect(manager.assignSeat({ orgId, email, courseKey })).resolves.toMatchObject({ success: true });
    expect(await db.select().from(subscriptions).where(eq(subscriptions.email, email))).toHaveLength(0);
    expect(await getEntitlementsForIdentity(identity)).toMatchObject({
      purchasedProductKeys: [], usTeamProductKeys: [courseKey], unlockedExamTypes: [courseKey],
    });
    expect(await hasAccessToCourse(identity, courseKey)).toBe(true);
    expect((await resolveTeamAccess(null, email, courseKey)).hasAccess).toBe(true);
    expect(await hasAccessToCourse(identity, "us-ww-collection")).toBe(false);
    expect(await hasAccessToCourse({ type: "anonymous" }, courseKey)).toBe(false);
    expect(await hasAccessToCourse({ type: "otp", email: org.managerEmail }, courseKey)).toBe(false);
    await expect(manager.updateSeatCourse({ orgId, email, courseKey: "us-ww-treatment" })).rejects.toThrow();
    await manager.revokeSeat({ orgId, email });
    expect(await hasAccessToCourse(identity, courseKey)).toBe(false);
    expect((await resolveTeamAccess(null, email, courseKey)).hasAccess).toBe(false);
  } finally {
    await db.delete(organizationMembers).where(and(eq(organizationMembers.orgId, orgId), eq(organizationMembers.email, email)));
    await db.delete(organizationTermUsage).where(and(eq(organizationTermUsage.orgId, orgId), eq(organizationTermUsage.memberEmail, email)));
    await db.delete(questions).where(synthetic);
  }
}
