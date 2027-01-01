import QuestionBankGames from "@/components/QuestionBankGames";
import WrittenCardMatching from "@/components/WrittenCardMatching";
import { TEXAS_ELECTRICIAN_PASS_FEATURES } from "@/components/texasElectrician/course";
import { getCourseByKey } from "@shared/courseRegistry";

export default function TexasElectricianGames() {
  const course = getCourseByKey("tx-journeyman-electrician");
  if (!course?.isActive) return <main><h1>Course unavailable</h1><a href="/us#find-course">Browse courses</a></main>;
  return <QuestionBankGames course={course} standAlone features={TEXAS_ELECTRICIAN_PASS_FEATURES}
    matching={<WrittenCardMatching courseKey="tx-journeyman-electrician" saveKey="echelon_tx_electrician_matching" flashcardPath="/us/texas-electrician-flashcards" />} />;
}
