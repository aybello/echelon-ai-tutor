import { useContext, useState } from "react";
import { trpc } from "@/lib/trpc";
import { LearningActivityLifetime, useLearningActivitySession } from "@/hooks/useLearningActivitySession";
import { LabIdentityBoundary } from "@/components/processLab/LabIdentityBoundary";

export function chooseStudyCourse(
  keys: readonly string[],
  preferred?: string,
  chosen?: string
): string {
  if (chosen && keys.includes(chosen)) return chosen;
  if (keys.length === 1) return keys[0];
  return preferred && keys.includes(preferred) ? preferred : "";
}
type GuideStudyRecordingProps = {
  preferredCourse?: string;
  topic: string;
  unitsCompleted?: number;
};
const onRetire = () => {};

export default function GuideStudyRecording(props: GuideStudyRecordingProps) {
  const lifetime = useContext(LearningActivityLifetime);
  // Lab already owns its recorder's private lifetime. Standalone guides need
  // the same owner-scoped cache and dispatch fence, not a second implementation.
  // Only this private subtree remounts; public guide progress stays outside.
  return lifetime !== undefined ? <Recording {...props} /> : (
    <LabIdentityBoundary onRetire={onRetire}><Recording {...props} /></LabIdentityBoundary>
  );
}

function Recording({ preferredCourse, topic, unitsCompleted = 0 }: GuideStudyRecordingProps) {
  const access = trpc.access.auditMyEntitlements.useQuery(undefined, {
    staleTime: 0,
    refetchOnWindowFocus: true,
    retry: 2,
  });
  const [selection, setSelection] = useState<{
    email: string;
    key: string;
  } | null>(null);
  const ready = access.isSuccess && !access.isFetching;
  const courses = ready ? access.data?.accessibleCourses ?? [] : [];
  const email = ready ? access.data?.email ?? "" : "";
  const courseKey = chooseStudyCourse(
    courses.map(c => c.courseKey),
    preferredCourse,
    selection?.email === email ? selection.key : undefined
  );
  const recording = useLearningActivitySession({
    courseKey,
    identityKey: email,
    activityType: "process_guide",
    enabled: ready && !!email && !!courseKey,
    topic,
    unitsCompleted,
  });
  if (access.isLoading || access.isFetching) {
    // Most readers of a free guide are visitors with no study hours to record.
    // Stay silent until a learner is known, so the page does not open on a
    // notice about a feature the reader cannot use.
    if (!access.data?.email) return null;
    return (
      <p role="status" className="p-2 text-sm text-slate-600">
        Checking study-hours access…
      </p>
    );
  }
  if (access.isError)
    return (
      <p role="status" className="p-2 text-sm text-amber-800">
        Study-hours access could not be checked.{" "}
        <button onClick={() => void access.refetch()} className="underline">
          Retry
        </button>
      </p>
    );
  if (!email) return null;
  if (!courses.length)
    return (
      <p className="p-2 text-sm text-slate-600">
        Study hours are recorded once you have an active course pass.
      </p>
    );
  const messages = {
    ready: "Study-time recording starts when you interact with this lesson.",
    recording: "Recording active study time.",
    saving: "Saving study time…",
    retrying:
      "Connection interrupted. Unsaved time is waiting to retry; keep this page open.",
    unavailable:
      "Study time is not recording. Check your course access and refresh.",
    interrupted:
      "Some time could not be recovered after the interruption. New activity can still be recorded.",
  };
  return (
    <div className="flex flex-wrap items-center gap-2 rounded border border-slate-200 bg-white p-3 text-sm">
      <label>
        Record study for{" "}
        <select
          aria-label="Study-hours course"
          value={courseKey}
          onChange={e => setSelection({ email, key: e.target.value })}
          className="ml-2 max-w-full rounded border p-2"
        >
          <option value="">Choose your course</option>
          {courses.map(c => (
            <option key={c.courseKey} value={c.courseKey}>
              {c.displayName}
            </option>
          ))}
        </select>
      </label>
      <span role="status">
        {courseKey
          ? messages[recording.status]
          : "Choose a course to start recording."}
      </span>
      {recording.status === "retrying" && (
        <button onClick={recording.retry} className="underline">
          Retry saving
        </button>
      )}
    </div>
  );
}
