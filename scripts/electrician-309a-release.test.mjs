import { tsImport } from 'tsx/esm/api';
import { testPrivateCourseRelease } from './lib/privateCourseReleaseTests.mjs';
import * as release from './electrician-309a-release.mjs';

const { syntheticPackage } = await tsImport('../server/electrician309a.fixture.ts', import.meta.url);

testPrivateCourseRelease({
  release, script: 'electrician-309a-release.mjs', label: '309A', synthetic: syntheticPackage(), topicCounts: [11, 28, 30, 21, 10],
  // The real drawing map does not fit the synthetic drawings.
  contentFault: { message: /question \d+ and the drawing map disagree/ },
  serverReader: async () => {
    const server = await tsImport('../server/electrician309aPrivate.ts', import.meta.url);
    return { privateReleaseKey: server.electrician309aPrivateReleaseKey(release.RELEASE_KEY), stored: server.STORED, openRows: server.openElectrician309aRows };
  },
});
