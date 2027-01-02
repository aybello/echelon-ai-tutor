import { startWrittenAttempt, WRITTEN_RULES } from "./writtenAttempt";
import type { WrittenHost } from "./writtenHost";
import { bindWrittenHost, type WrittenRecord } from "./writtenStore";

// A single pre-seeded, isolated attempt. Production must never use this store.
export function createWrittenFixture(
  now: () => number,
  section?: (id: string) => string | undefined
): WrittenHost {
  const prompts = Array.from({ length: WRITTEN_RULES.offered }, (_, i) => ({
    id: "p" + (i + 1),
    compulsory: i === 6,
  }));
  let record: WrittenRecord = {
    state: startWrittenAttempt("trial", prompts, now()),
    entries: prompts.map(({ id }) => ({ id, typed: "", sketch: [] })),
  };
  return bindWrittenHost(
    { owner: "fixture", paper: "1A1", version: "test", attemptId: "trial" },
    {
      async transact(_, change) {
        record = change(record);
        return record;
      },
    },
    now,
    {
      prompt: id => "Sample area " + id.slice(1),
      guide: id => "Guide " + id.slice(1),
      section,
    }
  );
}
