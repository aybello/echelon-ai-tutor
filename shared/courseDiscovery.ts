import type { CourseSeoPage } from "./seoCatalog";
import { WPI_OFFICIAL_SOURCES } from "./wpiContent";
import { getCourseByKey } from "./courseRegistry";
import { shortAuthorityName } from "./usProgramSummary";
import { getStateBySlug, type USStateConfig } from "./usExamRouting";

function authorityFor(state: USStateConfig, course: CourseSeoPage) {
  const track = getCourseByKey(course.courseKey)?.track;
  const name = state.programs.find(program => program.stream === track)?.authorityName;
  return name ? `the ${shortAuthorityName(name)}` : "your certifying authority";
}

/** Copy and links for the public overview. This never grants study or checkout access. */
export function courseDiscovery(course: CourseSeoPage, us: boolean) {
  const ontario = course.regionPath === "/canada/ontario";
  const state = getStateBySlug(/^\/us\/states\/([a-z-]+)$/.exec(course.regionPath)?.[1] ?? "");
  const shared = course.regionPath === "/wpi";
  const detail =
    us && shared
      ? {
          title: `${course.displayName} Exam Prep for US Operators`,
          description: `Try up to 15 free ${course.displayName} practice questions. Check your state’s exam version and grade, then study with worked solutions and a timed mock exam.`,
          regionLabel: "US courses",
          regionPath: "/us/courses",
          jurisdictionLabel: "United States",
        }
      : course;
  const guidance = ontario
    ? {
        href: WPI_OFFICIAL_SOURCES.ontario,
        label: "OWWCO exam requirements",
        text: "Check your exam name, current syllabus and permitted references with the Ontario Water Wastewater Certification Office before you register.",
      }
    : course.courseKey === "us-texas-class-d-water"
      ? {
          href: "/us/states/texas",
          label: "Texas certification and exam information",
          text: "Confirm the Class D water license requirements with the Texas Commission on Environmental Quality. Check the training and application steps before scheduling an exam.",
        }
      : state
      ? {
          href: course.regionPath,
          label: `${state.name} certification and exam information`,
          text: `Match this course to the class or grade on your ${state.name} approval. Check the topics, training and application steps with ${authorityFor(state, course)} before scheduling an exam.`,
        }
      : us
        ? {
            href: "/us/states",
            label: "Find your state and exam",
            text: "Match your state’s exam name and grade to this course. A local grade can cover different topics from the WPI class with the same number.",
          }
        : {
            href: "/wpi",
            label: "Compare WPI exams and criteria",
            text: "Check which exam version your province uses for this stream and level. Confirm the current criteria and permitted references with your certification authority.",
          };
  return {
    title: detail.title,
    description: detail.description,
    regionLabel: detail.regionLabel,
    regionPath: detail.regionPath,
    jurisdictionLabel: detail.jurisdictionLabel,
    guidance,
  };
}
