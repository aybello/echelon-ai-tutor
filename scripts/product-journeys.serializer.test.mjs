import safety from './test-safety.cjs';
safety.assertPreloaded();
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import superjson from 'superjson';
import { createTRPCClient, httpBatchLink, httpLink } from '@trpc/client';
import { transformResult } from '@trpc/server/unstable-core-do-not-import';
import { isolatedTestEnv } from './lib/dailyAudit.mjs';

const score = superjson.serialize({
  operationId: '00000000-0000-4000-8000-000000000001', accessToken: undefined,
  attemptToken: 'synthetic-receipt', examType: 'oit', questionId: 12, selectedIndex: 1,
  bankKey: 'oit', quizMode: 'standard', sessionId: null, confidence: undefined, bookmarked: false,
});
const resume = superjson.serialize({ capability: 'synthetic-capability', accessToken: undefined });
const fixtures = { score, resume };
if (process.argv.includes('--fixtures')) {
  process.stdout.write(JSON.stringify(fixtures));
} else {
  const { test } = await import('node:test');
  const home = mkdtempSync(resolve(tmpdir(), 'audit-wire-'));
  let replies;
  try {
    replies = JSON.parse(execFileSync(process.env.PYTHON_EXECUTABLE ?? '/usr/bin/python3', ['scripts/product-journeys.test.py', '--wire-contract'], {
      input: JSON.stringify(fixtures), encoding: 'utf8', env: { ...isolatedTestEnv(process.env, home), PYTHONDONTWRITEBYTECODE: '1' },
    }));
  } finally { rmSync(home, { recursive: true, force: true }); }

  test('installed SuperJSON describes undefined accessToken, not an identity', () => {
    assert.equal(score.json.accessToken, null);
    assert.deepEqual(score.meta.values.accessToken, ['undefined']);
    assert.equal(superjson.deserialize(score).accessToken, undefined);
  });
  test('real serializer fixtures pass actual guard with preference-only cookie', () => {
    assert.equal(replies.mixed.status, 207);
    assert.equal(replies.mixed.forwarded.length, 1);
    assert.deepEqual(replies.mixed.forwarded[0].payload, { 0: score });
    assert.deepEqual(replies.mixed.body[1], replies.realScore);
  });
  test('installed response transformer reads all mixed denial/result slots', () => {
    const first = transformResult(replies.mixed.body[0], superjson);
    assert.equal(first.ok, false);
    assert.equal(first.error.error.data.code, 'FORBIDDEN');
    assert.equal(transformResult(replies.mixed.body[1], superjson).result.data.correct, false);
  });
  test('all blocked batch/singleton slots are valid installed-transformer errors', () => {
    for (const key of ['denied', 'singleDenied']) {
      const reply = replies[key];
      assert.equal(reply.status, 403);
      assert.deepEqual(reply.forwarded, []);
      const entries = Array.isArray(reply.body) ? reply.body : [reply.body];
      assert.equal(entries.length, key === 'denied' ? 2 : 1);
      for (const entry of entries) {
        const transformed = transformResult(entry, superjson);
        assert.equal(transformed.ok, false);
        assert.equal(transformed.error.error.code, -32003);
      }
    }
  });
  test('installed tRPC batch client preserves score slot and reports FORBIDDEN, not transformation failure', async () => {
    const client = createTRPCClient({ links: [httpBatchLink({ url: 'http://127.0.0.1/api/trpc', transformer: superjson,
      fetch: async () => new Response(JSON.stringify(replies.mixed.body), { status: replies.mixed.status }),
    })] });
    const [activity, scoring] = await Promise.allSettled([
      client.assessmentActivity.resume.mutate({}), client.quiz.logAttempt.mutate({}),
    ]);
    assert.equal(activity.status, 'rejected');
    assert.equal(activity.reason.data.code, 'FORBIDDEN');
    assert.doesNotMatch(activity.reason.message, /transform/i);
    assert.equal(scoring.status, 'fulfilled');
    assert.deepEqual(scoring.value, { success: true, correct: false });
  });
  test('installed tRPC singleton client reports valid guard denial and preserves real response', async () => {
    for (const key of ['singleDenied', 'single']) {
      const reply = replies[key];
      const client = createTRPCClient({ links: [httpLink({ url: 'http://127.0.0.1/api/trpc', transformer: superjson,
        fetch: async () => new Response(JSON.stringify(reply.body), { status: reply.status }),
      })] });
      if (key === 'singleDenied') await assert.rejects(client.quiz.logAttempt.mutate({}), error => error.data?.code === 'FORBIDDEN');
      else assert.deepEqual(await client.quiz.logAttempt.mutate({}), { success: true, correct: false });
    }
  });
}
