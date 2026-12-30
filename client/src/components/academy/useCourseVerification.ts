import { useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { trpc } from "@/lib/trpc";
import type { CeuLearningRecord } from "@shared/ceuLearning";

// myRecord is scoped by the verified email on the server. Compare its immutable,
// server-issued IDs, never a name, operator number or signed-in boolean.
function sameRecord(previous: CeuLearningRecord, current: CeuLearningRecord | null) {
  if (!current || previous.courseVersion !== current.courseVersion) return false;
  if (previous.completion) return current.completion?.id === previous.completion.id;
  if (previous.assessmentDraft) {
    const attempt = previous.assessmentDraft.attemptId;
    return current.assessmentDraft?.attemptId === attempt || current.attempts.some(item => item.id === attempt);
  }
  // Each module receives a unique UUID when the learning record is created.
  const module = previous.currentModule;
  const seed = previous.modules[module]?.exerciseSeed;
  return !!seed && current.modules[module]?.exerciseSeed === seed;
}

export function useCourseVerification(
  courseKey: string,
  record: CeuLearningRecord | null | undefined,
  restart: () => void,
) {
  const utils = trpc.useUtils();
  const generation = useRef(0);
  const [state, setState] = useState<"checking" | "failed" | null>(null);
  useLayoutEffect(() => () => { generation.current++; }, []);

  function check() {
    if (!record && !state) return;
    const request = ++generation.current;
    flushSync(() => setState("checking"));
    if (document.hidden) return;
    // Use a fresh, uncached request. A normal refetch could replace the
    // revision under a local draft before the learner has reviewed a conflict.
    void utils.client.ceu.myRecord.query({ courseKey }).then(current => {
      if (request !== generation.current) return;
      if (record && sameRecord(record, current)) setState(null);
      else restart();
    }, error => {
      if (request !== generation.current) return;
      if (error?.data?.code === "UNAUTHORIZED") restart();
      else setState("failed");
    });
  }

  useLayoutEffect(() => {
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  });
  return { state, check };
}
