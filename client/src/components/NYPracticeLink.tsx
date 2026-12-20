import { Link } from "wouter";
import { nyPracticeHref, type NYSelection } from "@shared/nyGradePractice";
import { trpc } from "@/lib/trpc";

export default function NYPracticeLink({ selection }: { selection: NYSelection }) {
  const { data } = trpc.nyGrade.status.useQuery(undefined, { staleTime: 60_000 });
  if (!data?.enabled) return null;
  return <p className="mb-4">
    <Link className="inline-flex min-h-11 items-center font-semibold text-blue-800 underline"
      href={nyPracticeHref(selection, "course")}>
      Open Grade {selection.grade} course practice · 1,000 questions
    </Link>
  </p>;
}
