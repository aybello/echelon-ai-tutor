import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tsImport } from 'tsx/esm/api';
import { testPrivateCourseRelease } from './lib/privateCourseReleaseTests.mjs';
import * as release from './tx-journeyman-electrician-release.mjs';

const { syntheticTexasPackage } = await tsImport('../server/texasElectrician.fixture.ts', import.meta.url);

testPrivateCourseRelease({
  release, script: 'tx-journeyman-electrician-release.mjs', label: 'Texas electrician', synthetic: syntheticTexasPackage(),
  // Knowledge and calculations together, in outline order.
  topicCounts: [5, 10, 6, 14, 12, 12, 7, 2, 9, 3],
  contentFault: { message: /mock questions also in practice: 90001/, damage: folder => {
    const read = name => JSON.parse(readFileSync(join(folder, name), 'utf8'));
    const practice = read('practice-500.json');
    practice[40].question = read('mock-255.json').questions[0].question;
    writeFileSync(join(folder, 'practice-500.json'), JSON.stringify(practice));
  } },
  serverReader: async () => {
    const server = await tsImport('../server/texasElectrician.ts', import.meta.url);
    const { privateReleaseKey } = await tsImport('../server/privateCourseContent.ts', import.meta.url);
    return { privateReleaseKey: privateReleaseKey(release.RELEASE_KEY), stored: server.TEXAS_ELECTRICIAN_STORED, openRows: server.openTexasElectricianRows };
  },
});
