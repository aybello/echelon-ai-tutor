import safety from '../test-safety.cjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { releaseDatabaseEnabled } from './releaseTestDatabase.mjs';

const fixture = { NODE_ENV: 'test', CI: '1', ECHELON_TEST_DATABASE: safety.OPT_IN };

test('release database needs CI, test mode and the exact disposable opt-in', () => {
  assert.equal(releaseDatabaseEnabled({}), false);
  assert.equal(releaseDatabaseEnabled(fixture), true);
  assert.equal(releaseDatabaseEnabled({ ...fixture, CI: 'true' }), true);
  for (const overrides of [{ NODE_ENV: 'production' }, { CI: 'false' }, { CI: undefined }, { ECHELON_TEST_DATABASE: 'true' }]) {
    assert.throws(() => releaseDatabaseEnabled({ ...fixture, ...overrides }), /explicit CI opt-in/);
  }
});

test('release database rejects inherited URLs, custom sockets and schema overrides even with opt-in', () => {
  for (const key of ['DATABASE_URL', 'EXTERNAL_DATABASE_URL', 'DATABASE_CUTOVER_TARGET_DATABASE',
    'QUESTION_CORRECTIONS_TEST_DATABASE_URL', 'CALIFORNIA_TEST_DB_SOCKET', 'FLORIDA_TEST_DB_SOCKET',
    'TEXAS_TEST_DB_SOCKET', 'MYSQL_HOST', 'DB_NAME', 'TEST_DSN']) {
    assert.throws(() => releaseDatabaseEnabled({ ...fixture, [key]: 'fixture' }), /Custom database settings/);
  }
});
