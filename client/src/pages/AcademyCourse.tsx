import { useRoute } from "wouter";
import { PersonalBillingSession } from "@/components/PersonalBillingSession";
import ContinuingEducationCourse from "./ContinuingEducationCourse";

/** Keep the player's draft, printable certificate and queued saves scoped to
 * one visit. Reuse the account's guarded transport and private query cache. */
export default function AcademyCourse() {
  const [, params] = useRoute("/continuing-education/:courseKey");
  return (
    <PersonalBillingSession key={params?.courseKey} guardTransport>
      {() => <ContinuingEducationCourse />}
    </PersonalBillingSession>
  );
}
