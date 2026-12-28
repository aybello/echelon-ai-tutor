import { beforeEach, describe, expect, it, vi } from "vitest";
import { moduleOverviews, questionBankMeta, questions } from "../drizzle/schema";
import { classifyAppRoute } from "../shared/appRoutes";
import { resolveCourseKey } from "../shared/courseRegistry";
import { INDIVIDUAL_PRODUCTS, PRODUCT_STUDY_PATHS } from "../shared/products";
import { quebecStudyBank } from "../shared/quebecStudyBanks";
import type { TrpcContext } from "./_core/context";
import { COMMERCIAL_RELEASE_PRODUCT_KEYS, selectCommercialAvailability } from "./commercialAvailability";
import { quizRouter } from "./routers/quizRouter";

// Use the real release configuration. Only the data store is simulated.
const getDb = vi.hoisted(() => vi.fn());
vi.mock("./db", () => ({ getDb }));

const quiz = quizRouter.createCaller({
  user: null, studentEmail: null, req: { headers: {} }, res: {},
} as TrpcContext);

const heldKeys = ["qc-ow1", "qc-ow1-station-mecanisee", "qc-ow2", "qc-ow2-etang-aere"];
const unavailable = [...heldKeys, "qc-ow3"];

beforeEach(() => { getDb.mockReset(); });

// The database may return the stored lowercase key for an uppercase request.
function simulateStoredBank(bankKey: string, heldMatch = false) {
  const from = vi.fn((table: unknown) => ({
    where: () => {
      if (table === questions) return [{ module: "Débit" }];
      if (table === questionBankMeta) return { limit: async () => [{ bankKey, heldMatch, modules: '["Débit"]' }] };
      if (table === moduleOverviews) return { limit: async () => [{ bankKey, heldMatch, overviewsJson: '{"Débit":"Exemple"}' }] };
      throw new Error("Unexpected table");
    },
  }));
  getDb.mockResolvedValue({ select: () => ({ from }) });
  return from;
}

describe("Québec wastewater before release", () => {
  it.each(unavailable)("excludes %s from study routes, registration and commercial listings", key => {
    expect(quebecStudyBank(key)).toBeUndefined();
    expect(resolveCourseKey(key)).toBeUndefined();
    for (const tool of ["pratique", "examen", "cartes"]) {
      expect(classifyAppRoute(`/quebec/${tool}/${key}`).kind).toBe("not-found");
    }
    expect(classifyAppRoute(`/courses/${key}/interactive`).kind).toBe("not-found");
    expect(INDIVIDUAL_PRODUCTS.some(product => product.key === key)).toBe(false);
    expect(PRODUCT_STUDY_PATHS[key]).toBeUndefined();
    expect(COMMERCIAL_RELEASE_PRODUCT_KEYS).not.toContain(key);
  });

  it("keeps staged inventory private while the released drinking water offer remains available", () => {
    const products = [...unavailable, "qc-opa"].map(key => ({ key }));
    const counts = new Map([...unavailable, "qc-opa-aqueduc"].map(key => [key, 250]));
    expect(selectCommercialAvailability(products, counts, counts)).toEqual([{ key: "qc-opa", questionCount: 250 }]);
  });

  it.each(unavailable)("refuses %s before reading questions", async bankKey => {
    const from = simulateStoredBank(bankKey);
    await expect(quiz.getQuestions({ bankKey })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(quiz.getRandomQuestions({ bankKey })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(quiz.getInteractiveQuestions({ bankKey })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(from).not.toHaveBeenCalled();
  });

  it.each(heldKeys)("hides %s metadata and notes even when a collation alias matches a staged row", async bankKey => {
    const from = simulateStoredBank(bankKey);
    expect(await quiz.getBankMeta({ bankKey })).toBeNull();
    expect(await quiz.getModuleOverviews({ bankKey })).toBeNull();
    expect(from).not.toHaveBeenCalled();

    const alias = { bankKey: bankKey.toUpperCase() };
    expect(await quiz.getBankMeta(alias)).toBeNull();
    expect(await quiz.getModuleOverviews(alias)).toBeNull();
    expect(from).not.toHaveBeenCalledWith(questions);
  });

  it.each([
    "QC-OW1-STATION-MECANISEE",
    " QC-OW1-STATION-MÉCANISÉE ",
    "QC-OW2-ETANG-AERE",
    " QC-OW2-ÉTANG-AÉRÉ ",
  ])("hides held metadata and notes for stored alias %s", async bankKey => {
    const from = simulateStoredBank(bankKey);
    expect(await quiz.getBankMeta({ bankKey })).toBeNull();
    expect(await quiz.getModuleOverviews({ bankKey })).toBeNull();
    expect(from).not.toHaveBeenCalled();
  });

  it("uses the stored column's collation to block aliases normalization cannot identify", async () => {
    const bankKey = "qc-ow1-station-\u200bmecanisee";
    const from = simulateStoredBank(bankKey, true);
    expect(await quiz.getBankMeta({ bankKey })).toBeNull();
    expect(await quiz.getModuleOverviews({ bankKey })).toBeNull();
    expect(from).not.toHaveBeenCalledWith(questions);
  });

  it("serves the same fixtures for a released Québec bank", async () => {
    const bankKey = "qc-opa-aqueduc";
    simulateStoredBank(bankKey);
    expect(await quiz.getBankMeta({ bankKey })).toMatchObject({ bankKey, totalQuestions: 1, modules: ["Débit"] });
    expect(await quiz.getModuleOverviews({ bankKey })).toEqual({ Débit: "Exemple" });
  });
});
