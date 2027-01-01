import type { CourseSeoPage } from "./seoCatalog";
import { WPI_OFFICIAL_SOURCES } from "./wpiContent";
import { getCourseByKey } from "./courseRegistry";
import { TEXAS_ELECTRICIAN } from "./texasElectricianBlueprint";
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
          description: `Try 15 free ${course.displayName} practice questions. Check your state’s exam version and grade, then study with worked solutions and a timed mock exam.`,
          regionLabel: "US courses",
          regionPath: "/us/courses",
          jurisdictionLabel: "United States",
        }
      : course;
  const guidance: { href: string; label: string; text: string; also?: { href: string; label: string } } = course.courseKey === "electrician-309a"
    ? {
        href: "https://red-seal.ca/eng/trades/const-elect.shtml",
        label: "Red Seal Construction Electrician",
        also: {
          href: "https://red-seal.ca/eng/contact/contact.shtml",
          label: "Find your apprenticeship office",
        },
        text: "This course prepares you for the Red Seal Construction Electrician exam, known as 309A in Ontario. Your provincial or territorial apprenticeship office handles eligibility, fees and booking, and can tell you which code book edition you will use. This is an independent study course. It is not affiliated with the Red Seal Program, any apprenticeship authority or CSA.",
      }
    : course.courseKey === TEXAS_ELECTRICIAN.courseKey
    ? {
        href: "https://www.tdlr.texas.gov/electricians/apply/individuals/journeyman-electrician.htm",
        label: "TDLR Journeyman Electrician license",
        also: { href: TEXAS_ELECTRICIAN.sourceUrl, label: "PSI exam bulletin" },
        text: "The Texas Department of Licensing and Regulation approves you for the exam, and PSI runs it. Check your on-the-job hours, the fees and what you may bring before you book.",
      }
    : ontario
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
