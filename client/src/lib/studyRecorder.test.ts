import { describe, expect, it, vi } from "vitest";
import { createStudyRecorder, type StudyWrite } from "./studyRecorder";
async function settle() {
  for (let i = 0; i < 10; i++) await Promise.resolve();
}
function fixture(isCurrent?: () => boolean) {
  let now = 1000,
    total = 0,
    lastSequence = 0;
  const start = vi.fn(async () => ({}));
  const write = vi.fn(async (p: StudyWrite, complete: boolean) => {
    if (p.sequence <= lastSequence)
      return { recorded: false, reason: "duplicate" };
    total += p.activeSeconds;
    lastSequence = p.sequence;
    return complete ? { completed: true } : { recorded: true };
  });
  const status = vi.fn();
  const recorder = createStudyRecorder({
    start,
    write,
    status,
    isCurrent,
    key: () => "session",
    now: () => now,
    values: () => ({ unitsCompleted: 0 }),
  });
  const tick = (n: number, visible = true) => {
    for (let i = 0; i < n; i++) {
      now += 1000;
      recorder.tick(visible);
    }
  };
  return { recorder, start, write, status, tick, total: () => total };
}
describe("study recording delivery", () => {
  it("reports recording after start without claiming positive saved time", async () => {
    const f = fixture();
    f.recorder.interact();
    await settle();
    expect(f.status.mock.calls.at(-1)).toEqual(["recording", 0]);
    expect(f.total()).toBe(0);
    f.tick(1);
    // The hook's one-second tick accumulates time; only a flush persists it.
    expect(f.total()).toBe(0);
    await f.recorder.flush();
    expect(f.total()).toBe(1);
  });
  it("does not report a heartbeat saved before its acknowledgement", async () => {
    const f = fixture();
    f.recorder.interact();
    await settle();
    f.tick(5);
    const original = f.write.getMockImplementation()!;
    let acknowledge!: () => void;
    const acknowledgement = new Promise<void>(resolve => { acknowledge = resolve; });
    f.write.mockImplementationOnce(async (...args) => {
      await acknowledgement;
      return original(...args);
    });
    const saving = f.recorder.flush();
    await settle();
    expect(f.status.mock.calls.at(-1)).toEqual(["saving", 5]);
    expect(f.total()).toBe(0);
    acknowledge();
    await saving;
    expect(f.status.mock.calls.at(-1)).toEqual(["recording", 0]);
    expect(f.total()).toBe(5);
  });
  it("retries an initial failure with the same session and original interaction time", async () => {
    const f = fixture();
    f.start.mockRejectedValueOnce(new Error("offline"));
    f.recorder.interact();
    await settle();
    f.tick(30);
    await f.recorder.flush();
    expect(f.start.mock.calls[0]).toEqual(f.start.mock.calls[1]);
    expect(f.total()).toBe(30);
  });
  it("never retries an unstarted retired owner from online flush or cleanup stop/drain", async () => {
    let current = true;
    const f = fixture(() => current);
    f.start.mockRejectedValueOnce(new Error("offline"));
    f.recorder.interact();
    await settle();
    f.tick(10);
    current = false;
    await f.recorder.flush();
    await f.recorder.stop();
    await f.recorder.stop();
    expect(f.start).toHaveBeenCalledTimes(1);
    expect(f.write).not.toHaveBeenCalled();
    expect(f.recorder.finished).toBe(true);
  });
  it("checks the captured owner again after a delayed start before writing", async () => {
    let current = true;
    let acknowledge!: () => void;
    const f = fixture(() => current);
    f.start.mockImplementationOnce(() => new Promise(resolve => { acknowledge = () => resolve({}); }));
    f.recorder.interact();
    f.tick(10);
    await f.recorder.stop();
    current = false;
    acknowledge();
    await settle();
    await f.recorder.stop();
    expect(f.write).not.toHaveBeenCalled();
    expect(f.recorder.finished).toBe(true);
  });
  it("retries a lost acknowledgement without double counting or changing its sequence", async () => {
    const f = fixture();
    f.recorder.interact();
    await settle();
    f.tick(20);
    const original = f.write.getMockImplementation()!;
    f.write.mockImplementationOnce(async (...args) => {
      await original(...args);
      throw new Error("response lost");
    });
    await f.recorder.flush();
    f.tick(10);
    await f.recorder.flush();
    await f.recorder.stop();
    expect(f.write.mock.calls[0][0]).toEqual(f.write.mock.calls[1][0]);
    expect(f.total()).toBe(30);
  });
  it("drains retained batches and the final interval, all within the server bound", async () => {
    const f = fixture();
    f.recorder.interact();
    await settle();
    f.tick(40);
    f.recorder.interact();
    f.tick(40);
    await f.recorder.stop();
    expect(f.total()).toBe(80);
    expect(f.recorder.finished).toBe(true);
    expect(f.write.mock.calls.every(([p]) => p.activeSeconds <= 45)).toBe(true);
  });
  it("does not count hidden or idle time", async () => {
    const f = fixture();
    f.recorder.interact();
    await settle();
    f.tick(30, false);
    f.tick(60);
    await f.recorder.stop();
    expect(f.total()).toBe(30);
  });
  it("surfaces expiry rather than pretending all time was saved", async () => {
    const f = fixture();
    f.recorder.interact();
    await settle();
    f.tick(20);
    f.write.mockResolvedValueOnce({ recorded: false, reason: "expired" });
    await f.recorder.flush();
    expect(f.status.mock.calls.at(-1)?.[0]).toBe("interrupted");
  });
});
