import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { adminProcedure, router } from '../_core/trpc';
import {
  VERSION, answerList, catalog, answerPractice, startMock, resumeMock, finishMock, readReview,
} from '../machinistReview';

// POST-only, including reads: neither tickets nor selections belong in query strings.
const privateAdmin = adminProcedure.use(({ ctx, next }) => {
  ctx.res.setHeader('Cache-Control', 'private, no-store');
  return next();
}).input(z.object({ owner: z.string().min(1).max(128), version: z.literal(VERSION) })).use(({ ctx, input, next }) => {
  // The SPA's expectation is a precondition, never an authentication credential.
  if (input.owner !== String(ctx.user.id)) {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'Administrator session changed.' });
  }
  return next();
});

const ticketInput = z.object({ ticket: z.string().min(1).max(16384) });

export const machinistReviewRouter = router({
  open: privateAdmin.mutation(({ ctx }) => catalog(String(ctx.user.id))),
  practiceAnswer: privateAdmin.input(z.object({ id: z.string().min(1), choice: z.number().int().nonnegative() }))
    .mutation(({ input }) => answerPractice(input.id, input.choice)),
  start: privateAdmin.mutation(({ ctx }) => startMock(String(ctx.user.id))),
  resume: privateAdmin.input(ticketInput).mutation(({ ctx, input }) => resumeMock(String(ctx.user.id), input.ticket)),
  finish: privateAdmin.input(ticketInput.extend({ answers: answerList }))
    .mutation(({ ctx, input }) => finishMock(String(ctx.user.id), input.ticket, input.answers)),
  review: privateAdmin.input(ticketInput).mutation(({ ctx, input }) => readReview(String(ctx.user.id), input.ticket)),
});
