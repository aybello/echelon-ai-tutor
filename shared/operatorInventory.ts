import { resolveCourseKey } from "./courseRegistry";
import { isWaterCourse } from "./trades";
import snapshot from "./operatorQuestionCounts.json";

type ProductCount = { key: string; questionCount: number };
type Language = "en" | "fr";

export function inventoryDate(language: Language) {
  return new Date(snapshot.asOf).toLocaleDateString(language === "fr" ? "fr-CA" : "en-CA", {
    dateStyle: "long", timeZone: "UTC",
  });
}

// The availability feed only includes released, learner-visible banks. Resolve
// aliases before summing so two products referencing a bank cannot inflate it.
function summarize(products: readonly ProductCount[], live: boolean) {
  const counts = new Map<string, number>();
  const totals = { ontario: 0, western: 0, quebec: 0, "united-states": 0 };
  for (const { key, questionCount } of products) {
    const course = resolveCourseKey(key);
    if (!course?.isActive) {
      if (live) return;
      continue; // A retired bank must not invalidate the rest of the snapshot.
    }
    if (!Number.isSafeInteger(questionCount) || questionCount <= 0) return;
    if (!isWaterCourse(course)) continue;
    const bank = course.questionBankKey;
    if (counts.has(bank)) {
      if (counts.get(bank) !== questionCount) return;
      continue;
    }
    counts.set(bank, questionCount);
    totals[course.provinceOrRegion] += questionCount;
  }
  if (!counts.size) return;
  const { ontario, western, quebec, "united-states": us } = totals;
  const canada = ontario + western + quebec;
  return {
    live, banks: counts.size, questions: canada + us, canada, us, ontario, western, quebec,
    countFor(key: string) {
      return counts.get(resolveCourseKey(key)?.questionBankKey ?? key);
    },
  };
}

// Snapshot from the public stripe.getCommercialAvailability query on both
// echeloninstitute.ca and echelonpass.com. This is display data only. A
// snapshot must never determine availability, access, pricing or exam length.
const dated = summarize(Object.entries(snapshot.counts).map(([key, questionCount]) => ({ key, questionCount })), false)!;

export function operatorInventory(products?: readonly ProductCount[]) {
  return products?.length ? summarize(products, true) ?? dated : dated;
}

export type OperatorInventory = ReturnType<typeof operatorInventory>;

export function operatorCountAnswer(inventory: OperatorInventory, language: Language) {
  const fr = language === "fr";
  const count = (value: number) => value.toLocaleString(fr ? "fr-CA" : "en-CA");
  const { questions, canada, us, banks, live } = inventory;
  if (fr) {
    const start = live ? "Le catalogue compte" : `Au ${inventoryDate(language)}, le catalogue comptait`;
    return `${start} ${count(questions)} questions de pratique dans ${count(banks)} banques pour les opérateurs, dont ${count(canada)} pour le Canada et ${count(us)} pour les États-Unis. Le nombre de questions varie selon le cours.`;
  }
  const start = live ? "Echelon offers" : `As of ${inventoryDate(language)}, Echelon offered`;
  return `${start} ${count(questions)} practice questions across ${count(banks)} operator exam banks, with ${count(canada)} for Canada and ${count(us)} for the US. The number available to you depends on your course.`;
}

// Calculation items are a subset of the bank totals, verified separately
// through the public quiz.getCourseInventory for the Math Practice courses.
export const mathCounts: Readonly<Record<string, number>> = snapshot.calculations;
export const mathCourseCount = () => Object.keys(mathCounts).length;
export const mathQuestionCount = () => Object.values(mathCounts).reduce((sum, n) => sum + n, 0);
export const mathInventory = `As of ${inventoryDate("en")}, Math Practice included ${mathQuestionCount().toLocaleString("en-CA")} calculation questions across ${mathCourseCount()} water and wastewater courses.`;
