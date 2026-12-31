import { Zap } from "lucide-react";
import { Link } from "wouter";
import { chooseQuick10Course, isQuick10Eligible, quick10Href } from "@/lib/nextStepHref";
import { useT } from "@/lib/siteLanguage";
import { trpc } from "@/lib/trpc";
import type { CourseEntry } from "@shared/courseRegistry";

/** The dashboard always supplies its active course. Only a standalone shortcut
 * may suggest a different enrolled course when the preferred one lacks Quick 10. */
export default function Quick10Button({ enabled, activeCourse, search = "", preferredCourseKey, scope }: {
  enabled: boolean; activeCourse?: CourseEntry; search?: string; preferredCourseKey?: string; scope?: string;
}) {
  const tr = useT();
  const courses = trpc.quick10.courses.useQuery(undefined, {
    enabled: enabled && !activeCourse, retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false, gcTime: 0,
    queryKeyHashFn: key => JSON.stringify([scope, key]),
  });
  const list = courses.data?.courses ?? [];
  const courseKey = activeCourse?.courseKey ?? chooseQuick10Course(
    [preferredCourseKey, courses.data?.currentCourseKey], list.map(course => course.courseKey),
  );
  if (!enabled || !courseKey || !isQuick10Eligible(courseKey)) return null;
  const label = activeCourse?.shortName ?? list.find(c => c.courseKey === courseKey)?.shortName;

  return <Link href={quick10Href(courseKey, search)}>
    <Zap size={19} aria-hidden />
    <span>{tr("Quick 10", "10 questions rapides")}
      {label && <span className={activeCourse ? "sr-only" : ""}> · {label}</span>}
    </span>
  </Link>;
}
