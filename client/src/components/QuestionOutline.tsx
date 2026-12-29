import { getAllCourses, type CourseEntry } from "@shared/courseRegistry";

let practicePaths: Map<string, CourseEntry> | undefined;

/** The course whose practice page lives at this path, if there is one. */
export function practiceCourseAt(pathname: string): CourseEntry | undefined {
  practicePaths ??= new Map(getAllCourses().filter(course => course.isActive).map(course => [course.quizPath, course]));
  return practicePaths.get(pathname.replace(/\/+$/, "") || "/");
}

/**
 * The outline of a question and its four answers, shown while the real one
 * loads. Its styles are in client/index.html so the server can send the same
 * outline before any script has run.
 */
export function QuestionOutline() {
  return <div className="app-shell-card" aria-hidden="true"><i /><i /><i /><b /><b /><b /><b /></div>;
}
