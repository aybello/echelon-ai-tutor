import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { InteractiveContentEngine } from './loader';
import { isExcludedFromMode } from './modeFit';

const held = [
  ['speed-match', 'ct261118-wqa-r01-m1-08'],
  ['tap-the-flaw', 'ct261118-wqa-r01-m4-19'],
] as const;
const engine = new InteractiveContentEngine();
const sha = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex');

describe('WQA exact-id wash-load hold', () => {
  it('retains the byte-identical reviewed overlay and earlier release receipt', () => {
    expect(sha('server/interactiveContent/overlay/target-wqa-r01.json')).toBe('c7ae8cdaf84cee034e8e2f128558f54957345d1aa5e8e25c34ee00460a51b94a');
    const current = JSON.parse(readFileSync('server/interactiveContent/engine/releaseExclusions.json', 'utf8'));
    const historical = JSON.stringify({ ...current, groups: current.groups.slice(0, 23) }, null, 2) + '\n';
    expect(current.groups.slice(23).map((g: { courseKey: string; mode: string; ids: string[] }) => [g.courseKey, g.mode, g.ids])).toEqual(held.map(([mode, id]) => ['wqa', mode, [id]]));
    expect(createHash('sha256').update(historical).digest('hex')).toBe('bf81d71ab4e0d7fc49ecb79e200276d21bc782b522ad089e3f583a1559642e23');
  });
  it.each(held)('removes the exact %s exercise even when preferred', (mode, id) => {
    expect(isExcludedFromMode('wqa', mode, id)).toBe(true);
    expect(isExcludedFromMode('oit', mode, id)).toBe(false);
    expect(engine.knownItems('wqa').has(id)).toBe(false);
    for (const access of [false, true]) {
      const catalog = engine.getCatalog('wqa', access);
      const session = engine.startSession({ courseKey: 'wqa', mode, sessionSize: 5 }, access, [id]);
      expect(session.version).toBe(catalog.version);
      expect(session.examples.length).toBeGreaterThan(0);
      expect(session.examples.some(e => e.id === id)).toBe(false);
      expect(engine.getLegacyContent('wqa', access).examples.some(e => e.id === id)).toBe(false);
    }
  });
});
