import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import type { TrpcContext } from './_core/context';
import { assertLearnerStateAllowed } from './_core/assessmentOnlySession';
import { identityEmail, resolveVerifiedIdentity } from './_core/accessService';
import { resolveAnonymousTutorIdentity } from './_core/anonymousTutorIdentity';
import {
  AI_TUTOR_FREE_PREVIEW_MESSAGE_LIMIT, AI_TUTOR_MAX_ASSISTANT_MESSAGE_CHARS,
  AI_TUTOR_MAX_HISTORY_MESSAGES, AI_TUTOR_MAX_USER_MESSAGE_CHARS,
  boundTutorHistory, buildTutorSystemPrompt, type TutorQuestionContext,
} from './_core/aiTutorPolicy';
import { readPracticeTutorItem, readReview, VERSION } from './machinistReview';
import { verifyPracticeTutorProof } from './practiceTutorProof';
import { invokeCourseTutorLLM } from './courseTutorLLM';
import { executeTutorTurn } from './tutorTurn';

const id = z.string().min(1).max(128);
const text = (limit: number) => z.string().min(1).max(limit).refine(s => s.trim().length > 0, 'Empty tutor message.');
export const courseTutorInput = z.object({
  messages: z.array(z.discriminatedUnion('role', [
    z.object({ role: z.literal('user'), content: text(AI_TUTOR_MAX_USER_MESSAGE_CHARS) }).strict(),
    z.object({ role: z.literal('assistant'), content: text(AI_TUTOR_MAX_ASSISTANT_MESSAGE_CHARS) }).strict(),
  ])).min(1).max(AI_TUTOR_MAX_HISTORY_MESSAGES).refine(turns => turns.at(-1)?.role === 'user',
    'The latest tutor message must come from the learner.'),
  reference: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('practice'), id, feedback: z.string().min(1).max(4096) }).strict(),
    z.object({ kind: z.literal('review'), id, receipt: z.string().min(1).max(16384) }).strict(),
  ]),
}).strict();
type CourseTutorInput = z.infer<typeof courseTutorInput>;
type PromptInput = Parameters<typeof buildTutorSystemPrompt>[0];
type ItemContext = { question: TutorQuestionContext; selectedIndex: number | null };

/** Selected by the server route, never by an examType, subject, paid-access
 * flag or other client input. There is deliberately no default authority. */
export interface CourseTutorAuthority {
  readonly courseKey: string;
  readonly version: string;
  readonly courseName: string;
  readonly examFamily: PromptInput['examFamily'];
  readonly usContext?: PromptInput['usContext'];
  readonly subject: NonNullable<PromptInput['subject']>;
  resolve(verifiedOwner: string, reference: CourseTutorInput['reference']): Promise<ItemContext>;
}

function machiningContext(item: ReturnType<typeof readPracticeTutorItem>, selectedIndex: number | null): ItemContext {
  // An allowlist for the model, not a serialization of a report or bank row.
  // The source does not declare a calculation flag; do not guess from its steps.
  return { selectedIndex, question: {
    questionRef: item.id, module: `Area ${item.area}`, topic: item.topic,
    question: item.stem, options: item.options, correctIndex: item.key,
    explanation: item.explanation, steps: item.steps.map((c, i) => ({ l: `Step ${i + 1}`, c })), tip: null,
  } };
}
export const machinistTutorAuthority = {
  courseKey: 'machinist-429a', version: VERSION, courseName: 'General Machinist (429A)',
  examFamily: 'ontario', subject: 'machining',
  async resolve(owner, reference) {
    if (reference.kind === 'practice') {
      const selected = await verifyPracticeTutorProof(owner, reference.id, reference.feedback);
      return machiningContext(readPracticeTutorItem(reference.id), selected);
    }
    // Same issuer, audience, version, expiry, owner, acceptance and selection
    // checks as reopening the submitted review. An attempt is never a receipt.
    const review = await readReview(owner, reference.receipt);
    const item = review.items.find(q => q.id === reference.id);
    if (!item) throw new TRPCError({ code: 'NOT_FOUND', message: 'Item not found in this submitted review.' });
    return machiningContext(item, item.selected);
  },
} as const satisfies CourseTutorAuthority;

type TutorRequest = {
  ctx: TrpcContext; input: CourseTutorInput & { version: string }; signal?: AbortSignal;
};

export function runFreeCourseTutor(authority: CourseTutorAuthority, verifiedOwner: string, request: TutorRequest) {
  return runCourseTutor(authority, verifiedOwner, request, null);
}

/** Only the access-checked route supplies a paid product. The state edition
 * determines the teaching context, while the purchased stream identifies usage
 * in the same daily allowance as the rest of the paid catalogue. */
export async function runCourseTutor(authority: CourseTutorAuthority, verifiedOwner: string,
  { ctx, input, signal }: TutorRequest, paidProductKey: string | null) {
  assertLearnerStateAllowed(ctx);
  if (input.version !== authority.version) throw new TRPCError({ code: 'BAD_REQUEST', message: 'Course version changed.' });
  const conversation = boundTutorHistory(input.messages);
  // Structured proofs never leave the resolver. Also catch course JWTs
  // accidentally pasted into chat rather than forwarding them as learner text.
  if (conversation.some(m => /eyJ[\w-]{1,256}\.[\w-]+\.[\w-]{16,}/.test(m.content))) {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Remove private tickets or credentials from your tutor message.' });
  }
  const { question, selectedIndex } = await authority.resolve(verifiedOwner, input.reference);
  const systemPrompt = buildTutorSystemPrompt({
    courseKey: authority.courseKey, courseName: authority.courseName, examFamily: authority.examFamily,
    subject: authority.subject, ...(authority.usContext && { usContext: authority.usContext }), question, selectedIndex, patternMode: false, recentPerformance: [],
  });
  const userId = ctx.user?.id?.toString() ?? null;
  const email = identityEmail(resolveVerifiedIdentity(ctx));
  if (paidProductKey && !email) throw new TRPCError({ code: 'FORBIDDEN', message: 'Sign in to use this course.' });
  const anonymousId = userId || email ? null : await resolveAnonymousTutorIdentity(ctx.req, ctx.res);
  return executeTutorTurn({
    identity: { userId, email, anonymousId },
    quotaOptions: paidProductKey ? {
      usage: { examType: paidProductKey, productKey: paidProductKey, extra: { edition: authority.courseKey } },
    } : {
      limit: AI_TUTOR_FREE_PREVIEW_MESSAGE_LIMIT,
      limitMessage: `You have used your ${AI_TUTOR_FREE_PREVIEW_MESSAGE_LIMIT} free AI Tutor messages for this course. You can keep using the free explanations, notes, flashcards and games.`,
      window: 'lifetime', scopeExamType: authority.courseKey, ledger: 'signed-suite-free',
      usage: { examType: authority.courseKey, productKey: null },
    },
    systemPrompt, conversation, invoke: invokeCourseTutorLLM, signal, timeoutMs: 100_000,
  });
}
