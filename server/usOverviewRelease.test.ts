// @ts-nocheck -- exercises the operational ESM importer with an isolated database double.
import { describe, it, expect } from 'vitest';
import { loadNotes, releaseNotes } from '../scripts/push-us-overviews.mjs';

const bank = { bankKey: 'pa-wastewater-treatment', modules: ['Math'], overviewsJson: '{"Math":{"intro":"New notes"}}', sourceSha256: 'abc' };
function fixture({ existing = null, failVersion = false } = {}) {
  let state = { meta: { id: 1, bankKey: bank.bankKey, modules: '["Math"]', contentVersion: 3 }, notes: existing };
  let snapshot;
  const writes = [], evidence = [];
  const conn = {
    async beginTransaction() { snapshot = structuredClone(state); },
    async rollback() { state = structuredClone(snapshot); },
    async commit() { snapshot = null; },
    async execute(sql, params) {
      if (sql.startsWith('SELECT * FROM question_bank_meta')) return [[structuredClone(state.meta)]];
      if (sql.startsWith('SELECT * FROM module_overviews')) return [[...(state.notes ? [structuredClone(state.notes)] : [])]];
      writes.push(sql);
      expect(evidence.length).toBeGreaterThan(0);
      if (sql.startsWith('INSERT')) state.notes = { id: 8, bankKey: params[0], overviewsJson: params[1] };
      else if (sql.startsWith('UPDATE module_overviews')) state.notes.overviewsJson = params[0];
      else if (sql.startsWith('UPDATE question_bank_meta')) { if (failVersion) throw new Error('injected failure'); state.meta.contentVersion++; }
      else throw new Error('unexpected SQL');
      return [{ affectedRows: 1 }];
    },
  };
  const run = extra => releaseNotes({ conn, banks: [bank], targetSha256: 'target', evidencePath: '/private/evidence', persist: (p, v) => evidence.push([p, structuredClone(v)]), ...extra });
  return { run, writes, evidence, state: () => state };
}
describe('targeted notes release', () => {
  it('validates every selected source before connecting', () => {
    expect(loadNotes(['pa-wastewater-treatment-part1-general'])).toHaveLength(1);
    expect(() => loadNotes(['../escape'])).toThrow('Invalid bank key');
    expect(() => loadNotes(['missing-bank'])).toThrow();
    expect(() => loadNotes([])).toThrow();
  });
  it('loads the French Quebec notes from their certificate folders', () => {
    const [opa, ord] = loadNotes(['qc-opa-aqueduc', 'qc-ord-distribution']);
    expect(opa.bankKey).toBe('qc-opa-aqueduc');
    expect(opa.modules).toContain("Rinçage du réseau d'aqueduc");
    expect(ord.modules).toContain('Systèmes de désinfection et rechloration');
    for (const b of [opa, ord]) {
      const notes = JSON.parse(b.overviewsJson);
      expect(Object.keys(notes).sort()).toEqual(b.modules);
      for (const [module, note] of Object.entries(notes)) expect(note.title).toBe(module);
    }
  });
  it('loads the approved Ontario Limited Surface Water notes with all eight question modules', () => {
    const [b] = loadNotes(['limited-surface-water']);
    expect(b.bankKey).toBe('limited-surface-water');
    expect(b.modules).toHaveLength(8);
    expect(b.sourceSha256).toBe('8afa2b8d92eb8fb4ff61fb98d47a0c842f332fffc35cc53c6c90f2576828e1c5');
    const notes = JSON.parse(b.overviewsJson);
    expect(Object.keys(notes).sort()).toEqual(b.modules);
    expect(Buffer.byteLength(b.overviewsJson, 'utf8')).toBeLessThanOrEqual(65535);
    for (const [module, note] of Object.entries(notes)) expect(note.title).toBe(module);
  });
  it('dry-run persists preimage and writes no database rows', async () => {
    const f = fixture(); const receipt = await f.run();
    expect(receipt.mode).toBe('dry-run'); expect(f.writes).toEqual([]);
    expect(f.state().meta.contentVersion).toBe(3); expect(f.state().notes).toBeNull();
  });
  it('inserts once, increments once, and a fresh unchanged rerun is a no-op', async () => {
    const f = fixture(); const baseline = await f.run();
    await f.run({ apply: true, baseline });
    expect(f.state().meta.contentVersion).toBe(4);
    expect(f.evidence.map(x => x[1].mode)).toContain('verified-before-commit');
    f.writes.length = 0;
    const second = await f.run(); await f.run({ apply: true, baseline: second });
    expect(f.writes).toEqual([]); expect(f.state().meta.contentVersion).toBe(4);
  });
  it('preserves existing notes identity and unrelated metadata', async () => {
    const f = fixture({ existing: { id: 42, bankKey: bank.bankKey, overviewsJson: '{}' } });
    const baseline = await f.run(); await f.run({ apply: true, baseline });
    expect(f.state().notes.id).toBe(42); expect(f.state().meta.modules).toBe('["Math"]');
    expect(f.writes.some(s => s.startsWith('INSERT'))).toBe(false);
  });
  it('fails closed for wrong target or stale data', async () => {
    const f = fixture(); const baseline = await f.run();
    await expect(f.run({ apply: true, baseline: { ...baseline, targetSha256: 'other' } })).rejects.toThrow('mismatch');
    f.state().meta.contentVersion++;
    await expect(f.run({ apply: true, baseline })).rejects.toThrow('changed since dry-run');
    expect(f.writes).toEqual([]);
  });
  it('rolls back every write on a version update failure', async () => {
    const f = fixture({ failVersion: true }); const baseline = await f.run();
    await expect(f.run({ apply: true, baseline })).rejects.toThrow('injected');
    expect(f.state().notes).toBeNull(); expect(f.state().meta.contentVersion).toBe(3);
  });
  it('does not write if durable preimage persistence fails', async () => {
    const f = fixture(); const baseline = await f.run();
    await expect(f.run({ apply: true, baseline, persist() { throw new Error('disk full'); } })).rejects.toThrow('disk full');
    expect(f.writes).toEqual([]);
  });
});
