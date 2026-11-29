import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { publicProcedure, router } from "../_core/trpc";
import { announcementEventInput, announcementEvent } from "../managedDesk/announcementEvents";
import {
  deskOrgInput, deskVersionInput, deskSaveScopeInput, deskStateInput,
  deskCreatePlanInput, deskUpdatePlanInput, deskCreateTaskInput, deskUpdateTaskInput,
  deskDraftBriefInput, deskUpdateBriefInput, deskPublishBriefInput, deskFeedbackInput,
} from "../../shared/managedDesk";
import * as desk from "../managedDesk/service";

/** Raw SQL/table errors must not leak schema or connection details before migration deployment. */
async function available<T>(work: () => Promise<T>): Promise<T> {
  try { return await work(); }
  catch (error) {
    if (error instanceof TRPCError) throw error;
    throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "The managed desk is temporarily unavailable. No changes were saved; please retry later." });
  }
}
const managerDashboard = publicProcedure.input(deskOrgInput).query(({ ctx, input }) => available(() => desk.dashboard(ctx, input.orgId)));
export const managedDeskRouter = router({
  dashboard: managerDashboard,
  status: publicProcedure.input(deskOrgInput).query(({ ctx, input }) => available(() => desk.status(ctx, input.orgId))),
  announcementEvent: publicProcedure.input(announcementEventInput).mutation(({ ctx, input }) => available(() => announcementEvent(ctx, input))),
  saveScope: publicProcedure.input(deskSaveScopeInput).mutation(({ ctx, input }) => available(() => desk.saveScope(ctx, input))),
  confirmScope: publicProcedure.input(deskVersionInput).mutation(({ ctx, input }) => available(() => desk.confirmScope(ctx, input))),
  setServiceState: publicProcedure.input(deskStateInput).mutation(({ ctx, input }) => available(() => desk.setServiceState(ctx, input))),
  createPlan: publicProcedure.input(deskCreatePlanInput).mutation(({ ctx, input }) => available(() => desk.createPlan(ctx, input))),
  updatePlan: publicProcedure.input(deskUpdatePlanInput).mutation(({ ctx, input }) => available(() => desk.updatePlan(ctx, input))),
  createTask: publicProcedure.input(deskCreateTaskInput).mutation(({ ctx, input }) => available(() => desk.createTask(ctx, input))),
  updateTask: publicProcedure.input(deskUpdateTaskInput).mutation(({ ctx, input }) => available(() => desk.updateTask(ctx, input))),
  feedback: publicProcedure.input(deskFeedbackInput).mutation(({ ctx, input }) => available(() => desk.submitFeedback(ctx, input))),
  admin: router({
    accounts: publicProcedure.input(z.object({})).query(({ ctx }) => available(() => desk.listAccounts(ctx))),
    claimAccount: publicProcedure.input(deskVersionInput).mutation(({ ctx, input }) => available(() => desk.claimAccount(ctx, input))),
    getAccount: publicProcedure.input(deskOrgInput).query(({ ctx, input }) => available(() => desk.getAccount(ctx, input.orgId))),
    saveScope: publicProcedure.input(deskSaveScopeInput).mutation(({ ctx, input }) => available(() => desk.saveScope(ctx, input, "admin"))),
    setServiceState: publicProcedure.input(deskStateInput).mutation(({ ctx, input }) => available(() => desk.setServiceState(ctx, input, "admin"))),
    createPlan: publicProcedure.input(deskCreatePlanInput).mutation(({ ctx, input }) => available(() => desk.createPlan(ctx, input, "admin"))),
    updatePlan: publicProcedure.input(deskUpdatePlanInput).mutation(({ ctx, input }) => available(() => desk.updatePlan(ctx, input, "admin"))),
    createTask: publicProcedure.input(deskCreateTaskInput).mutation(({ ctx, input }) => available(() => desk.createTask(ctx, input, "admin"))),
    updateTask: publicProcedure.input(deskUpdateTaskInput).mutation(({ ctx, input }) => available(() => desk.updateTask(ctx, input, "admin"))),
    draftBrief: publicProcedure.input(deskDraftBriefInput).mutation(({ ctx, input }) => available(() => desk.draftBrief(ctx, input))),
    updateBrief: publicProcedure.input(deskUpdateBriefInput).mutation(({ ctx, input }) => available(() => desk.updateBrief(ctx, input))),
    publishBrief: publicProcedure.input(deskPublishBriefInput).mutation(({ ctx, input }) => available(() => desk.publishBrief(ctx, input))),
  }),
});
