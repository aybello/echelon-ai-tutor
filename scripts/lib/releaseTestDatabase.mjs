import safety from '../test-safety.cjs';
import { randomBytes } from 'node:crypto';
import test from 'node:test';

// Start with an empty environment, NODE_ENV=test, CI=1, the standard disposable
// ECHELON_TEST_DATABASE opt-in and node --require ./scripts/test-safety.cjs --test.
// Never fall back to an application URL, a developer's socket or a named schema.
export function releaseDatabaseEnabled(env) {
  if (Object.keys(env).some(key => key !== 'ECHELON_TEST_DATABASE' && /(?:^|_)(?:DATABASE|DB|MYSQL|DSN)(?:_|$)/i.test(key))) {
    throw new Error('Custom database settings are forbidden for release tests');
  }
  if (env.ECHELON_TEST_DATABASE === undefined) return false;
  if (env.ECHELON_TEST_DATABASE !== safety.OPT_IN || env.NODE_ENV !== 'test' || !['1', 'true'].includes(env.CI)) {
    throw new Error('A disposable local test database and an explicit CI opt-in are required');
  }
  return true;
}

export function testInReleaseDatabase(name, run) {
  const skip = !releaseDatabaseEnabled(process.env) && 'requires an isolated CI MySQL fixture with ECHELON_TEST_DATABASE opt-in';
  return test(name, { skip }, async t => {
    safety.assertPreloaded();
    safety.preflight();
    if (!releaseDatabaseEnabled(process.env)) throw new Error('Missing disposable CI opt-in');
    const { default: mysql } = await import('mysql2/promise');
    const login = { host: '127.0.0.1', port: 3306, user: 'root', password: 'root', timezone: 'Z', charset: 'utf8mb4', connectTimeout: 5000 };
    const database = `exam_dates_test_${randomBytes(16).toString('hex')}`;
    const connect = () => mysql.createConnection({ ...login, database });
    const admin = await mysql.createConnection({ ...login, database: 'echelon_ci' });
    try {
      // No IF NOT EXISTS. Only a successful CREATE establishes our ownership.
      await admin.query('CREATE DATABASE ?? CHARACTER SET utf8mb4', [database]);
      try {
        const db = await connect();
        try { await run(db, t, connect); }
        finally { await db.end(); }
      } finally {
        await admin.query('DROP DATABASE ??', [database]);
      }
    } finally { await admin.end(); }
  });
}
