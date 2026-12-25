import { TRPCError } from "@trpc/server";
import { texasCourses, texasReserved } from "../shared/texasPractice";
import { TEXAS_CLASS_D_WATER_COURSE_KEY } from "../shared/texasClassD";
import { reserve, type ReserveRow } from "./stateMockReserve";
import { texasWaterItems } from "./texasWaterItems";
import { texasWastewaterItems } from "./texasWastewaterItems";
import { selectMockQuestions } from "./mockExamSession";

const items = { ...texasWaterItems, ...texasWastewaterItems };
const areas = ["surface", "groundwater", "distribution"];
const combined = (key: string) => key === "tx-water-b" || key === "tx-water-c";
const banks = new Map(texasCourses.map(key => [key, reserve(combined(key)
  ? areas.flatMap(area => items[key + "-" + area]) : items[key])]));
export function currentTexasResponse(key: string, row: Parameters<ReturnType<typeof reserve>["isCurrent"]>[0]) {
  return !!banks.get(key)?.isCurrent(row);
}

type Item = { id: number; module: string; isCalc?: boolean; cognitiveLevel?: string | null };
// Keep every calculation. Class D also preserves the governed module and
// cognition counts by swapping only applied items from the same module.
export function mixTexasResponses<T extends Item>(key: string, selected: T[], random = Math.random): (T | ReserveRow)[] {
  const unavailable = () => new TRPCError({ code: "PRECONDITION_FAILED",
    message: "This mixed form needs more reviewed questions. The standard Texas exam is still available." });
  if (!banks.has(key) || selected.some(q => texasReserved(key, q.id))) throw unavailable();
  const shuffled = selectMockQuestions(selected, {}, selected.length, random);
  const incoming = combined(key) ? areas.map(area => selectMockQuestions(items[key + "-" + area], {}, 1, random)[0])
    : selectMockQuestions(banks.get(key)!.questions(), {}, 3, random);
  for (const item of incoming) {
    const index = shuffled.findIndex(q => !q.isCalc && (key !== TEXAS_CLASS_D_WATER_COURSE_KEY ||
      (q.module === item.module && q.cognitiveLevel === "application")));
    if (index < 0) throw unavailable();
    shuffled.splice(index, 1);
  }
  return [...shuffled, ...incoming];
}
