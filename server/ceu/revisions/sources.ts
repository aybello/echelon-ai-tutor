import type { CeuCurriculum } from "../../../shared/ceuLearning";

export function reviseSources(course: CeuCurriculum) {
  const csus = course.sources.find(s => s.id === "csus");
  if (csus)
    Object.assign(csus, {
      title: "Sacramento State Office of Water Programs · Math courses",
      url: "https://owp.csus.edu/operator-training/courses/math-courses/",
      section:
        "Operator math training options for water and wastewater. Check the manual edition specified by your certifying authority.",
      accessed: "2026-12-17",
    });

  if (course.key === "ceu-basic-hydraulics") {
    course.sources.push({
      id: "hi-margin",
      title: "Hydraulic Institute · NPSH margin",
      url: "https://www.pumps.org/2026/10/14/what-is-npsh-margin-and-how-is-it-determined/",
      section:
        "Required and available head, pump curves and application-specific margins",
      jurisdiction: "Engineering guidance",
      accessed: "2026-12-17",
    });
    course.modules
      .find(m => m.id === "friction-pumps")!
      .sourceIds.push("hi-margin");
  }

  if (course.key === "ceu-basic-instrumentation") {
    course.sources.push({
      id: "vim",
      title: "JCGM · International vocabulary of metrology",
      url: "https://jcgm.bipm.org/vim/en/2.39.html",
      section:
        "Calibration (§2.39, especially Note 2), verification (§2.44) and adjustment (§3.11)",
      jurisdiction: "International terminology",
      accessed: "2026-12-17",
    });
    course.modules
      .find(m => m.id === "measurement-fundamentals")!
      .sourceIds.push("vim");
  }
}
