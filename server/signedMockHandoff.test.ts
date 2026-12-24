import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { wastewaterPaths } from "../shared/wastewaterPaths";
import { signedHandoff } from "./signedMockHandoff";
import { createSignedMock } from "./signedMock";
import { memorySignedStore } from "./testHelpers/signedHandoffStore";
import { banks, prompt, VERSION } from "./wastewaterCourses/banks";

const owner = "ww-synthetic";
const ny = "us-ww-ny-treatment";
const picks = { pos: 72, answers: Array<number | null>(100).fill(null) };
picks.answers[72] = 2;
const conflict = { code: "CONFLICT" };
const invalid = { code: "BAD_REQUEST" };
const absent = { code: "NOT_FOUND" };

function fixture() {
  const { store, rows } = memorySignedStore();
  function worker(key = ny, legacy = false) {
    const bank = banks[key]!,
      exam = bank.metadata.exam;
    const issuer = "echelon:private:" + key;
    return createSignedMock({
      version: VERSION,
      issuer,
      type: "echelon-wastewater+jwt",
      questions: exam.questions,
      poolSize: exam.poolSize,
      guaranteed: 4,
      seconds: exam.durationMinutes * 60,
      passPercent: exam.passPercent,
      areas: bank.lessons.map(l => l.area),
      data: () => bank,
      prompt,
      portablePractice: verified => verified.startsWith("ww-"),
      handoff: legacy ? undefined : signedHandoff(issuer, VERSION, store),
    });
  }
  return { store, rows, worker };
}

beforeEach(() => {
  vi.stubEnv("JWT_SECRET", "synthetic-course-transfer-test-only");
  vi.useFakeTimers({ toFake: ["Date"] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("signed paid mock transfer", () => {
  it("restores each complete edition unchanged on a new worker without disclosing grades", async () => {
    const { worker } = fixture();
    expect(wastewaterPaths).toHaveLength(35);
    for (const { key } of wastewaterPaths) {
      const original = worker(key);
      const packet = await original.startMock(owner);
      const answers = Array(packet.items.length).fill(0);
      expect(packet.transferable).toBe(true);
      await original.saveTransfer(owner, packet.ticket, {
        answers,
        pos: answers.length - 1,
      });
      vi.advanceTimersByTime(2000);
      const reply = await worker(key).claimTransfer(owner, randomUUID());
      expect(reply).toEqual({
        pos: answers.length - 1,
        answers,
        active: { ...packet, serverNow: Date.now() },
      });
      expect(
        reply.active.items.every(
          item =>
            !("key" in item || "unscored" in item || "explanation" in item)
        )
      ).toBe(true);
    }
  });

  it("arbitrates simultaneous claims and finishes, safely retries and drops submitted drafts", async () => {
    const { worker, rows } = fixture();
    const a = worker(),
      b = worker();
    const { ticket } = await a.startMock(owner);
    await a.saveTransfer(owner, ticket, picks);
    expect(await b.saveTransfer(owner, ticket, picks)).toBe(true);
    // The operator edited one more item after losing the save acknowledgement.
    await b.saveTransfer(owner, ticket, { ...picks, pos: 71 });
    await expect(
      a.saveTransfer(owner, ticket, picks, randomUUID())
    ).rejects.toMatchObject(conflict);
    await b.saveTransfer(owner, ticket, picks);
    await expect(b.resumeMock(owner, ticket)).rejects.toMatchObject(conflict);
    await expect(
      a.finishMock(owner, ticket, picks.answers)
    ).rejects.toMatchObject(conflict);
    const devices = [randomUUID(), randomUUID()];
    const results = await Promise.allSettled(
      [a, b].map((w, i) => w.claimTransfer(owner, devices[i]!))
    );
    expect(results.filter(r => r.status === "fulfilled")).toHaveLength(1);
    const winner = devices[results.findIndex(r => r.status === "fulfilled")]!;
    const loser = devices.find(device => device !== winner)!;
    expect(await b.claimTransfer(owner, winner)).toMatchObject(picks);
    await expect(b.resumeMock(owner, ticket, loser)).rejects.toMatchObject(
      conflict
    );
    await expect(a.saveTransfer(owner, ticket, picks)).rejects.toMatchObject(
      conflict
    );
    const answers = [picks.answers, Array(100).fill(1)];
    const race = await Promise.allSettled(
      [a, b].map((w, i) => w.finishMock(owner, ticket, answers[i]!, winner))
    );
    expect(race.filter(r => r.status === "fulfilled")).toHaveLength(1);
    expect(race.find(r => r.status === "rejected")).toMatchObject({
      reason: conflict,
    });
    vi.advanceTimersByTime(4000);
    const i = race.findIndex(r => r.status === "fulfilled");
    const report = await worker().finishMock(
      owner,
      ticket,
      answers[i]!,
      winner
    );
    expect(race[i]).toEqual({ status: "fulfilled", value: report });
    expect(report.status).toBe("submitted");
    if (report.status === "submitted")
      expect(await worker(ny, true).readReview(owner, report.ticket)).toEqual(
        report
      );
    expect(await a.resumeMock(owner, ticket, winner)).toEqual({
      status: "sealed",
    });
    await expect(
      b.saveTransfer(owner, ticket, picks, winner)
    ).rejects.toMatchObject(conflict);
    expect([...rows.values()][0]!.receipt).toBe("");
    expect(
      Object.keys(JSON.parse([...rows.values()][0]!.progress)).sort()
    ).toEqual(["accepted", "digest"]);
  });

  it("prevents a transfer from racing a final submission or reopening on the original device", async () => {
    const { worker } = fixture();
    const a = worker(),
      b = worker();
    const { ticket } = await a.startMock(owner);
    const race = await Promise.allSettled([
      a.saveTransfer(owner, ticket, picks),
      b.finishMock(owner, ticket, picks.answers),
    ]);
    expect(race.filter(r => r.status === "fulfilled")).toHaveLength(1);
    expect(race.find(r => r.status === "rejected")).toMatchObject({
      reason: conflict,
    });
    vi.advanceTimersByTime(1);
    const second = await a.startMock(owner);
    await a.saveTransfer(owner, second.ticket, picks);
    const device = randomUUID();
    await b.claimTransfer(owner, device);
    await b.saveTransfer(owner, second.ticket, picks, device);
    await expect(a.claimTransfer(owner, device)).rejects.toMatchObject(
      conflict
    );
    await a.claimTransfer(owner, randomUUID());
    await expect(
      b.finishMock(owner, second.ticket, picks.answers, device)
    ).rejects.toMatchObject(conflict);
  });

  it.each([0, 999])("binds owner, deadline and edition, validates selections, and fails closed on missing storage at %dms", async milliseconds => {
    vi.setSystemTime(new Date(Date.UTC(2026, 11, 19, 0, 0, 0, milliseconds)));
    const { worker, rows } = fixture();
    const a = worker();
    const { ticket, deadline } = await a.startMock(owner);
    await expect(
      worker(ny, true).finishMock(owner, ticket, picks.answers)
    ).rejects.toMatchObject(invalid);
    await expect(
      a.saveTransfer("ww-other", ticket, picks)
    ).rejects.toMatchObject(invalid);
    for (const malformed of [
      { ...picks, pos: 100 },
      { ...picks, answers: [2] },
      { ...picks, answers: Array(100).fill(4) },
    ])
      await expect(
        a.saveTransfer(owner, ticket, malformed)
      ).rejects.toMatchObject(invalid);
    await a.saveTransfer(owner, ticket, picks);
    await expect(
      a.claimTransfer("ww-other", randomUUID())
    ).rejects.toMatchObject(absent);
    await expect(
      worker("us-ww-ny-collection").claimTransfer(owner, randomUUID())
    ).rejects.toMatchObject(absent);
    const device = randomUUID();
    await a.claimTransfer(owner, device);
    rows.clear();
    await expect(
      a.finishMock(owner, ticket, picks.answers, device)
    ).rejects.toMatchObject(conflict);
    await expect(a.resumeMock(owner, ticket, device)).rejects.toMatchObject(
      conflict
    );
    vi.advanceTimersByTime(1);
    const second = await a.startMock(owner);
    await a.saveTransfer(owner, second.ticket, picks);
    expect(second.deadline).toBe(deadline + (milliseconds === 999 ? 1000 : 0));
    const secondDevice = randomUUID();
    vi.setSystemTime(second.deadline - 1);
    expect((await a.claimTransfer(owner, secondDevice)).active.deadline).toBe(second.deadline);
    vi.setSystemTime(second.deadline);
    await expect(a.claimTransfer(owner, secondDevice)).rejects.toMatchObject(
      absent
    );
    expect(await a.finishMock(owner, second.ticket, picks.answers)).toEqual({
      status: "expired",
    });
  });

  it("keeps reviews and pre-migration attempts tab-only", async () => {
    const { worker, store, rows } = fixture();
    const a = worker();
    const privateAttempt = await a.startMock("17");
    expect(privateAttempt.transferable).toBeUndefined();
    await expect(
      a.saveTransfer("17", privateAttempt.ticket, picks)
    ).rejects.toMatchObject(invalid);
    store.available = async () => false;
    const local = await a.startMock(owner);
    expect(local.transferable).toBeUndefined();
    expect(rows.size).toBe(0);
    store.available = async () => true;
    await expect(
      a.saveTransfer(owner, local.ticket, picks)
    ).rejects.toMatchObject(invalid);
    expect((await worker().resumeMock(owner, local.ticket)).status).toBe(
      "active"
    );
  });
});
