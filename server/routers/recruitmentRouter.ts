import { publicProcedure, router } from "../_core/trpc";
import {
  recruitmentOrgInput, recruitmentCreateInput, recruitmentAssessmentInput, recruitmentInviteInput,
  recruitmentSendInput, recruitmentRevokeInput, recruitmentAssignmentInput, recruitmentStartInput, recruitmentAnswerInput, recruitmentSubmitInput,
  type RecruitmentCatalog, type RecruitmentDefinitionSummary, type RecruitmentResult, type RecruitmentCandidateView,
} from "../../shared/recruitmentAssessment";
import {
  recruitmentCatalog, createRecruitmentAssessment, listRecruitmentAssessments, recruitmentResults,
  inviteRecruitmentCandidate, issueApplicantCapability, revokeRecruitmentAssignment,
} from "../recruitment/service";
import { invitationDelivery, sendInvitation } from "../recruitment/delivery";
import { operateRecruitmentCandidate } from "../recruitment/store";

/** Public procedure supports verified OTP and OAuth sessions equally. Every service
 * explicitly verifies identity and scope; an assignment UUID is never a bearer token.
 * Only an explicit manager sendInvitation request can dispatch an email. */
export const recruitmentRouter = router({
  catalog: publicProcedure.input(recruitmentOrgInput).query(async ({ ctx, input }): Promise<RecruitmentCatalog> =>
    recruitmentCatalog(ctx, input.orgId)),
  create: publicProcedure.input(recruitmentCreateInput).mutation(async ({ ctx, input }): Promise<{ assessmentId: string }> =>
    createRecruitmentAssessment(ctx, input)),
  list: publicProcedure.input(recruitmentOrgInput).query(async ({ ctx, input }): Promise<RecruitmentDefinitionSummary[]> =>
    listRecruitmentAssessments(ctx, input.orgId)),
  results: publicProcedure.input(recruitmentAssessmentInput).query(async ({ ctx, input }): Promise<{ assessment: RecruitmentDefinitionSummary; results: RecruitmentResult[] }> =>
    recruitmentResults(ctx, input.orgId, input.assessmentId)),
  invitationDelivery: publicProcedure.input(recruitmentAssessmentInput).query(({ ctx, input }) =>
    invitationDelivery(ctx, input.orgId, input.assessmentId)),
  sendInvitation: publicProcedure.input(recruitmentSendInput).mutation(({ ctx, input }) =>
    sendInvitation(ctx, input)),
  invite: publicProcedure.input(recruitmentInviteInput).mutation(async ({ ctx, input }) =>
    inviteRecruitmentCandidate(ctx, input.orgId, input.assessmentId, input.memberId !== undefined
      ? { memberId: input.memberId }
      : { candidateEmail: input.candidateEmail!, candidateName: input.candidateName! })),
  applicantCapability: publicProcedure.input(recruitmentAssignmentInput).mutation(async ({ ctx, input }) =>
    issueApplicantCapability(ctx, input.assignmentId)),
  revoke: publicProcedure.input(recruitmentRevokeInput).mutation(async ({ ctx, input }): Promise<{ success: true }> =>
    revokeRecruitmentAssignment(ctx, input.orgId, input.assignmentId, input.expectedRevision)),
  candidateGet: publicProcedure.input(recruitmentAssignmentInput).query(async ({ ctx, input }): Promise<RecruitmentCandidateView> =>
    operateRecruitmentCandidate(ctx, input.assignmentId, { kind: "get" })),
  start: publicProcedure.input(recruitmentStartInput).mutation(async ({ ctx, input }): Promise<RecruitmentCandidateView> =>
    operateRecruitmentCandidate(ctx, input.assignmentId, { kind: "start", input })),
  saveAnswer: publicProcedure.input(recruitmentAnswerInput).mutation(async ({ ctx, input }): Promise<RecruitmentCandidateView> =>
    operateRecruitmentCandidate(ctx, input.assignmentId, { kind: "answer", input })),
  submit: publicProcedure.input(recruitmentSubmitInput).mutation(async ({ ctx, input }): Promise<RecruitmentCandidateView> =>
    operateRecruitmentCandidate(ctx, input.assignmentId, { kind: "submit", input })),
});
