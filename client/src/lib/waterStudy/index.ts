import type { WaterPracticeRoute } from "@shared/usWaterPractice";
import mdTreatment from "./mdTreatment";
import nhDistribution from "./nhDistribution";
import nhTreatment from "./nhTreatment";
import vaDistribution from "./vaDistribution";
import type { WaterLesson } from "./types";

const lessons = { mdTreatment, nhTreatment, nhDistribution, vaDistribution } satisfies Record<WaterPracticeRoute["id"], WaterLesson>;

export const waterLesson = (route: WaterPracticeRoute) => lessons[route.id];
