import { createHmac } from 'node:crypto';
import { ipKeyGenerator } from 'express-rate-limit';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import type { TrpcContext } from '../_core/context';
import { publicProcedure, router } from '../_core/trpc';
import { guestOwner } from '../machinistGuest';
import { validateRegisteredCourseSuites } from '../courseSuitePublication';
import { courseTutorInput, machinistTutorAuthority, runFreeCourseTutor } from '../courseTutor';
import { signPracticeTutorProof } from '../practiceTutorProof';
import {
  VERSION, answerList, catalog, answerPractice, startMock, resumeMock, finishMock, readReview,
} from '../machinistReview';

validateRegisteredCourseSuites();

// All operations are POST mutations, including reads, and contain no cacheable data.
const noStore = publicProcedure.use(({ ctx, next }) => {
  ctx.res.setHeader('Cache-Control', 'private, no-store');
  return next();
});
const scope = z.object({ owner: z.string().max(128), version: z.literal(VERSION) }).strict();
const ticket = z.string().min(1).max(16384);

async function checked(ctx: TrpcContext, expected: string, bootstrap = false) {
  const owner = await guestOwner(ctx.req, ctx.res, bootstrap && expected === '');
  if ((!bootstrap && expected === '') || (expected !== '' && expected !== owner)) {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'Course identity changed.' });
  }
  return owner;
}

export const machinistCourseRouter = router({
  open: noStore.input(scope).mutation(async ({ ctx, input }) =>
    catalog(await checked(ctx, input.owner, true))),
  practiceAnswer: noStore.input(scope.extend({ id: z.string().min(1), choice: z.number().int().nonnegative() }))
    .mutation(async ({ ctx, input }) => {
      const owner = await checked(ctx, input.owner);
      const grade = answerPractice(input.id, input.choice);
      return { ...grade, tutorReceipt: await signPracticeTutorProof(owner, grade.id, input.choice) };
    }),
  start: noStore.input(scope).mutation(async ({ ctx, input }) => startMock(await checked(ctx, input.owner), createHmac('sha256', process.env.JWT_SECRET!).update(ipKeyGenerator(ctx.req.ip ?? 'unknown')).digest('hex'))),
  resume: noStore.input(scope.extend({ ticket })).mutation(async ({ ctx, input }) =>
    resumeMock(await checked(ctx, input.owner), input.ticket)),
  finish: noStore.input(scope.extend({ ticket, answers: answerList })).mutation(async ({ ctx, input }) =>
    finishMock(await checked(ctx, input.owner), input.ticket, input.answers)),
  review: noStore.input(scope.extend({ ticket })).mutation(async ({ ctx, input }) =>
    readReview(await checked(ctx, input.owner), input.ticket)),
  tutor: noStore.input(scope.extend(courseTutorInput.shape).strict()).mutation(async opts =>
    runFreeCourseTutor(machinistTutorAuthority, await checked(opts.ctx, opts.input.owner), opts)),
});
