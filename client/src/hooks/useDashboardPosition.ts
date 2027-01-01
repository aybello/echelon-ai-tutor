import { useEffect, useState } from "react";
import { paidPracticeAddress, paidPracticePosition } from "@/lib/practiceResume";
import { usPracticeScope } from "@/lib/usPracticeScope";

/** A position hint, never proof of access. The quiz still checks the restored
 * question set and the signed-in learner before showing any study material. */
export function useDashboardPosition(courseKey: string | undefined, search: string, identity: string | undefined) {
  const address = courseKey && identity
    ? paidPracticeAddress(courseKey, JSON.stringify({ identity, courseKey }), !!usPracticeScope(courseKey, search)) : null;
  const [hint, setHint] = useState<{ address: string; current: number; total: number } | null>(null);
  useEffect(() => {
    if (!address) { setHint(null); return; }
    let active = true;
    void paidPracticePosition(address).then(position => {
      if (active) setHint(position && { ...position, address });
    });
    return () => { active = false; };
  }, [address]);
  return hint && hint.address === address ? hint : null;
}
