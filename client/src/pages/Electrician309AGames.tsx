import QuestionBankGames from "@/components/QuestionBankGames";
import WrittenCardMatching from "@/components/WrittenCardMatching";
import { ELECTRICIAN_309A_PASS_FEATURES } from "@/components/electrician309a/course";
import { getCourseByKey } from "@shared/courseRegistry";

export default function Electrician309AGames() {
  const course = getCourseByKey("electrician-309a");
  if (!course?.isActive) return <main><h1>Course unavailable</h1><a href="/#courses">Browse courses</a></main>;
  return <QuestionBankGames course={course} standAlone features={ELECTRICIAN_309A_PASS_FEATURES}
    matching={<WrittenCardMatching courseKey="electrician-309a" saveKey="echelon_309a_matching" flashcardPath="/electrician-309a-flashcards" />} />;
}
