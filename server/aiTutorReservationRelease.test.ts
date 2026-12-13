import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getDb: vi.fn(), where: vi.fn() }));
vi.mock("./db", () => ({ getDb: mocks.getDb }));
import { releaseAiTutorReservation } from "./_core/aiTutorPolicy";

beforeEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
  mocks.getDb.mockReset().mockResolvedValue({ delete: () => ({ where: mocks.where }) });
  mocks.where.mockReset().mockResolvedValue(undefined);
});

describe("bounded tutor reservation release", () => {
  it("does nothing without a reservation", async () => {
    await releaseAiTutorReservation(null);
    expect(mocks.getDb).not.toHaveBeenCalled();
  });

  it("recovers after one database lookup is temporarily unavailable", async () => {
    mocks.getDb.mockResolvedValueOnce(null);
    await releaseAiTutorReservation({ eventId: 21, freePreview: true });
    expect(mocks.getDb).toHaveBeenCalledTimes(2);
    expect(mocks.where).toHaveBeenCalledOnce();
  });

  it("retries an uncertain delete using the same reservation and logs persistent failure", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.where.mockRejectedValue(new Error("synthetic outage"));
    await expect(releaseAiTutorReservation({ eventId: 22, freePreview: true })).resolves.toBeUndefined();
    expect(mocks.getDb).toHaveBeenCalledTimes(3);
    expect(mocks.where).toHaveBeenCalledTimes(3);
    expect(mocks.where.mock.calls[1][0]).toEqual(mocks.where.mock.calls[0][0]);
    expect(error).toHaveBeenCalledWith(expect.stringContaining("22"));
  });
});
