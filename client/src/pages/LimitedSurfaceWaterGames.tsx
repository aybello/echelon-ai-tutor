import { getCourseByKey } from "@shared/courseRegistry";
import QuestionBankGames from "@/components/QuestionBankGames";

export default function LimitedSurfaceWaterGames() {
  const course = getCourseByKey("limited-surface-water");
  if (!course?.isActive) return <main><h1>Course unavailable</h1><a href="/#courses">Browse courses</a></main>;
  return <QuestionBankGames course={course} />;
}
