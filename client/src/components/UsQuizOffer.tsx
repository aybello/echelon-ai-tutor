import { nyStudyReturn } from "@/lib/usGradeLinks";
import { useState } from "react";
import { Link } from "wouter";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import UsCoursePurchase from "@/components/UsCoursePurchase";
import { usCoursePassHref } from "@shared/funnelNavigation";
import { waterPracticeContext } from "@shared/usWaterPractice";
import { getCourseByKey } from "@shared/courseRegistry";

/**
 * "Unlock all questions" for a released US course, opened over the quiz.
 *
 * The quiz underneath stays mounted, so the current question, the chosen
 * answer, the free-preview count and the practice mode are all exactly where
 * the learner left them when the window closes. Escape, the close button or
 * "Back to my free quiz" close it, and focus returns to the unlock button.
 * Opening it uses no preview questions.
 */
export default function UsQuizOffer({ courseKey, search, onOpenChange }: {
  courseKey: string;
  search: string;
  /** Lets the quiz pause a timed question while the offer is open. */
  onOpenChange?: (open: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const course = getCourseByKey(courseKey);
  const detailsHref = usCoursePassHref(courseKey, search);
  if (!course || !detailsHref) return null;
  // A preview quiz can be the first purchase entry. Keep the selected water
  // guide when the browser omits Referer, using only a listed course/state pair.
  const selected = waterPracticeContext(search, courseKey);
  const change = (next: boolean) => { setOpen(next); onOpenChange?.(next); };

  // The button is the dialog's own trigger, so closing returns focus to it.
  return <>
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger asChild>
        <button type="button" className="practice-preview-unlock">Unlock all questions</button>
      </DialogTrigger>
      <DialogContent data-us-quiz-offer={courseKey} className="max-h-[calc(100dvh-32px)] overflow-y-auto">
        <DialogTitle>Unlock {course.displayName}</DialogTitle>
        <DialogDescription>
          Your quiz is paused here. Closing this window takes you straight back to the same question.
        </DialogDescription>
        <UsCoursePurchase courseKey={courseKey} stateCode={selected?.state} source="us-quiz-offer" />
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", marginTop: 4 }}>
          <button type="button" onClick={() => change(false)}
            style={{ background: "none", border: "1px solid #CBD5E1", borderRadius: 8, padding: "8px 14px", cursor: "pointer", font: "inherit" }}>
            Back to my free quiz
          </button>
          <Link href={nyStudyReturn(detailsHref, courseKey, search)} style={{ color: "#1D4ED8", fontSize: 14 }}>See full course details</Link>
        </div>
      </DialogContent>
    </Dialog>
  </>;
}
