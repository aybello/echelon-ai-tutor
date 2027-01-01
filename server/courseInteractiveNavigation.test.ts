import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getCourseInteractiveHref } from "../client/src/lib/courseNavigation";
import { classifyAppRoute } from "../shared/appRoutes";
import { getAllCourses, resolveCourseKey } from "../shared/courseRegistry";
import { isNovaScotiaCourseSurface, isNovaScotiaPathSupported } from "../shared/novaScotiaPreparation";
import { PENNSYLVANIA_BANKS, statePracticeBank } from "../shared/pennsylvaniaBanks";
import { quebecStudyBank } from "../shared/quebecStudyBanks";
import { waterPracticeContext, waterPracticeRoutes } from "../shared/usWaterPractice";
import { getStateByCode } from "../shared/usExamRouting";

const app = readFileSync("client/src/App.tsx", "utf8");
const shell = readFileSync("client/src/components/QuizShell.tsx", "utf8");

describe("course-specific interactive navigation", () => {
  it("lazy-loads the specific route before the existing course landing route", () => {
    expect(app).toContain('lazy(() => import("./pages/CourseInteractiveLearning"))');
    const activity = '<Route path={"/courses/:courseKey/interactive"} component={CourseInteractiveLearning} />';
    const landing = '<Route path={"/courses/:courseKey"} component={SeoLandingPage} />';
    expect(app.indexOf(activity)).toBeGreaterThan(-1);
    expect(app.indexOf(landing)).toBeGreaterThan(app.indexOf(activity));
  });

  it("links supported active registry quizzes to their canonical course-specific routes", () => {
    for (const course of getAllCourses().filter((item) => item.isActive)) {
      if (["us-ww-treatment", "us-ww-collection"].includes(course.courseKey)) {
        expect(app).toContain(`<Route path={"${course.quizPath}"} component={USWastewaterStudy} />`);
        expect(readFileSync("client/src/pages/USWastewaterStudy.tsx", "utf8")).toContain("<WastewaterCourse />");
        expect(classifyAppRoute(course.quizPath + "?tab=games").kind).toBe("private");
        expect(getCourseInteractiveHref(course.courseKey, "")).toBeUndefined();
        continue;
      }
      if (statePracticeBank(course.courseKey)) {
        expect(course.quizPath).toBe(`/us/practice/${course.courseKey}`);
        // Practice is its own page, so a practice link does not download the mock, flashcards and games.
        expect(app).toContain('<Route path={"/us/practice/:courseKey"}>{() => <UsBankPracticeRoute />}</Route>');
        expect(app).toContain('lazy(() => import("./pages/UsBankPracticeRoute"))');
        const route = readFileSync("client/src/pages/UsBankPracticeRoute.tsx", "utf8");
        expect(route).not.toMatch(/MockExamShell|FlashcardShell|QuestionBankGames/);
        expect(route).toContain("const bank = statePracticeBank(courseKey)");
        expect(route).toContain('<UsBankQuiz key={courseKey} courseKey={bank.courseKey} />');
        const quiz = readFileSync("client/src/pages/UsBankQuiz.tsx", "utf8");
        expect(quiz.match(/<QuizShell\b([\s\S]*?)\/>/)?.[1]).toContain("examType={courseKey}");
        expect(classifyAppRoute(course.quizPath).kind).toBe("public");
        expect(getCourseInteractiveHref(course.courseKey, "")).toBeUndefined();
        continue;
      }
      if (course.courseKey === "limited-surface-water") {
        // Its drills come from its own bank on a dedicated page, not the trusted interactive engine.
        expect(app).toContain('<Route path={"/limited-surface-water-games"} component={LimitedSurfaceWaterGames} />');
        expect(getCourseInteractiveHref(course.courseKey, "")).toBeUndefined();
        continue;
      }
      if (course.examFamily === "qc-state") {
        expect(quebecStudyBank(course.courseKey)).toMatchObject({
          courseKey: course.courseKey,
          bankKey: course.questionBankKey,
        });
        expect(course.quizPath).toBe(`/quebec/pratique/${course.courseKey}`);
        expect(app).toContain('<Route path={"/quebec/pratique/:courseKey"}>{() => <QcBankStudyRoute tool="practice" />}</Route>');
        expect(app).toContain('const QcBankStudyRoute = lazy(() => import("./pages/QcBankStudyRoute"))');
        const route = readFileSync("client/src/pages/QcBankStudyRoute.tsx", "utf8");
        expect(route).toContain("const bank = quebecStudyBank(courseKey);");
        expect(route).toContain("if (!bank || !course?.isActive) return <QcCourseNotReleased />;");
        expect(route).toContain('if (tool === "practice") return <QcBankQuiz key={courseKey} courseKey={bank.courseKey} />');
        const shellProps = route.match(/<QuizShell\b([\s\S]*?)\/>/)?.[1];
        expect(shellProps).toContain("examType={courseKey}");
        expect(shellProps).toContain("currentPath={course.quizPath}");
        expect(classifyAppRoute(course.quizPath).kind).toBe("public");
        expect(getCourseInteractiveHref(course.courseKey, "")).toBeUndefined();
        continue;
      }
      const routeMatch = app.match(new RegExp(`<Route path=\\{"${course.quizPath}"\\} component=\\{(\\w+)\\} \\/>`));
      expect(routeMatch, course.quizPath).not.toBeNull();
      const component = routeMatch![1];
      const importMatch = app.match(new RegExp(`const ${component} = lazy\\(\\(\\) => import\\("\\./pages/([^"\\)]+)"\\)\\)`));
      expect(importMatch, component).not.toBeNull();
      const source = readFileSync(`client/src/pages/${importMatch![1]}.tsx`, "utf8");
      const shellProps = source.match(/<QuizShell\b([\s\S]*?)\/>/)?.[1] ?? "";
      const examType = shellProps.match(/examType="([^"]+)"/)?.[1];
      expect(examType, course.quizPath).toBeTruthy();
      expect(resolveCourseKey(examType!)?.courseKey, course.quizPath).toBe(course.courseKey);
      const href = getCourseInteractiveHref(examType, "");
      if (["electrician-309a", "tx-journeyman-electrician"].includes(course.courseKey)) {
        expect(href).toBeUndefined();
        continue;
      }
      expect(href).toBe(`/courses/${course.courseKey}/interactive`);
      expect(classifyAppRoute(href!).kind).toBe("public");
    }
    expect(shell).toContain("getCourseInteractiveHref(canonicalCourse?.courseKey, search)");
    expect(shell).toContain('className="practice-interactive-link">{t("practice.playGames")}</Link>');
  });

  it.each([
    ["fl-water-distribution-l3", "Florida", "/us/states/florida"],
    ["pa-class-e-water-distribution", "Pennsylvania", "/us/states/pennsylvania"],
    ["pa-wastewater-collection-e4", "Pennsylvania", "/us/states/pennsylvania"],
  ])("keeps the %s preview gate copy and return link in its own state", (courseKey, stateName, href) => {
    const bank = statePracticeBank(courseKey)!;
    expect(bank.stateName).toBe(stateName);
    // Only the four local guides on shared water banks have a lesson return.
    // A query string alone must never redirect a state-specific quiz there.
    for (const state of [bank.stateCode, ...waterPracticeRoutes.map(route => route.state)]) {
      expect(waterPracticeContext("?country=US&state=" + state, courseKey)).toBeUndefined();
    }
    expect(`/us/states/${getStateByCode(bank.stateCode)!.slug}`).toBe(href);
    const quiz = readFileSync("client/src/pages/UsBankQuiz.tsx", "utf8");
    expect(quiz).toContain("const bank = statePracticeBank(courseKey)!");
    const gate = quiz.slice(quiz.indexOf("gate={"));
    expect(gate).toContain("session.trialDone && !session.trialUnlocked");
    expect(gate).toContain("<QuizGate");
    expect(gate).toContain("productKey={course.productKey}");
    const practice = quiz.slice(quiz.indexOf("function Practice("), quiz.indexOf("gate={"));
    expect(practice).toContain("const search = useSearch()");
    expect(practice).toContain("const water = waterPracticeContext(search, courseKey)");
    expect(gate).toContain('backPath={water ? waterPracticeHref(water) : state ? `/us/states/${state.slug}` : "/us/courses"}');
    expect(gate).not.toContain("course-pass sales are not available yet");
    expect(gate).not.toContain('bank.stateName.toLowerCase()');
    expect(gate).not.toMatch(/Pennsylvania|pennsylvania|Florida|florida/);
  });

  it("does not advertise interactive activities for the active electrician course", () => {
    expect(resolveCourseKey("electrician-309a")?.isActive).toBe(true);
    expect(getCourseInteractiveHref("electrician-309a", "province=ON")).toBeUndefined();
    expect(resolveCourseKey("class1-ww")?.isActive).toBe(true);
    expect(getCourseInteractiveHref("class1-ww", "province=ON"))
      .toBe("/courses/class1-ww/interactive?province=ON");
  });

  it.each(PENNSYLVANIA_BANKS)("does not advertise unreleased games for $courseKey", bank => {
    expect(resolveCourseKey(bank.courseKey)?.isActive).toBe(true);
    expect(getCourseInteractiveHref(bank.courseKey, "country=US&state=PA&province=ON")).toBeUndefined();
  });

  it("normalizes aliases and preserves the existing province or US study context", () => {
    expect(getCourseInteractiveHref("class1-wastewater", "province=ON&panel=notes"))
      .toBe("/courses/class1-ww/interactive?province=ON");
    expect(getCourseInteractiveHref("wpi-class2-water", "province=NS&panel=tutor"))
      .toBe("/courses/wpi-class2-water/interactive?province=NS");
    expect(getCourseInteractiveHref("wpi-class1-wastewater-coll", "province=BC&country=US&state=TX"))
      .toBe("/courses/wpi-class1-water-coll/interactive?country=US&state=TX");
    expect(getCourseInteractiveHref("us-texas-class-d-water", "country=US&state=TX"))
      .toBe("/courses/us-texas-class-d-water/interactive?country=US&state=TX");
    expect(getCourseInteractiveHref("unknown-course", "province=ON")).toBeUndefined();
  });

  it("does not turn unrelated or malformed course routes into public pages", () => {
    expect(classifyAppRoute("/courses/no-such-course/interactive").kind).toBe("not-found");
    expect(classifyAppRoute("/courses/class1-water%2Finteractive").kind).toBe("not-found");
    expect(classifyAppRoute("/courses/class1-water/interactive/extra").kind).toBe("not-found");
    expect(classifyAppRoute("/courses/class1-water/interactive/?province=ON").kind).toBe("public");
    expect(classifyAppRoute("/courses/no-such-course").kind).toBe("not-found");
  });

  it("enforces the existing Nova Scotia course ceiling on activity surfaces", () => {
    expect(isNovaScotiaCourseSurface("/courses/wpi-class3-water-dist/interactive")).toBe(true);
    expect(isNovaScotiaPathSupported("/courses/wpi-class3-water-dist/interactive")).toBe(true);
    expect(isNovaScotiaPathSupported("/courses/wpi-class4-water-dist/interactive")).toBe(false);
    expect(isNovaScotiaPathSupported("/courses/class1-water/interactive")).toBe(false);
  });
});
