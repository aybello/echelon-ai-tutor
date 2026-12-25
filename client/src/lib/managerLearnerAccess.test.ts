import { describe, expect, it } from "vitest";
import { getManagerLearnerCourses } from "./managerLearnerAccess";

describe("manager learner access", () => {
  it("returns canonical study courses for a manager's assigned operator seat", () => {
    const courses = getManagerLearnerCourses(" AMY@EXAMPLE.TEST ", [
      {
        email: "amy@example.test",
        status: "assigned",
        courseKeys: ["class2-water", "class2-water-dist"],
      },
      {
        email: "amy@example.test",
        status: "assigned",
        courseKeys: ["class2-water"],
      },
    ]);

    expect(courses.map((course) => course.courseKey)).toEqual([
      "class2-water",
      "class2-water-dist",
    ]);
    expect(courses.map((course) => course.quizPath)).toEqual([
      "/class2-water",
      "/class2-water-dist",
    ]);
  });

  it("resolves legacy course aliases to canonical learner routes", () => {
    const courses = getManagerLearnerCourses("manager@example.test", [
      {
        email: "manager@example.test",
        status: "assigned",
        courseKey: "class1",
      },
    ]);

    expect(courses.map((course) => course.courseKey)).toEqual(["class1-water"]);
    expect(courses[0]?.quizPath).toBe("/class1-water");
  });

  it("matches Gmail plus-addresses using the server identity rule", () => {
    const toGmail = (email: string) => email.replace(/@echelon\.test$/, "@gmail.com");
    const courses = getManagerLearnerCourses(toGmail("manager+team@echelon.test"), [
      {
        email: toGmail("manager@echelon.test"),
        status: "assigned",
        courseKey: "class1-water",
      },
    ]);

    expect(courses.map((course) => course.courseKey)).toEqual(["class1-water"]);
  });

  it("does not match plus-addresses for a non-Gmail domain", () => {
    const courses = getManagerLearnerCourses("manager+team@echelon.test", [
      {
        email: "manager@echelon.test",
        status: "assigned",
        courseKey: "class1-water",
      },
    ]);

    expect(courses).toEqual([]);
  });

  it("deduplicates aliases after resolving to canonical course keys", () => {
    const courses = getManagerLearnerCourses("manager@example.test", [
      {
        email: "manager@example.test",
        status: "assigned",
        courseKeys: ["class1", "class1-water"],
      },
    ]);

    expect(courses.map((course) => course.courseKey)).toEqual(["class1-water"]);
  });

  it("fails closed when a resolved course is outside the organization allow-list", () => {
    const courses = getManagerLearnerCourses(
      "manager@example.test",
      [{ email: "manager@example.test", status: "assigned", courseKey: "class1-water" }],
      ["class2-water"],
    );

    expect(courses).toEqual([]);
  });

  it("fails closed for another user, revoked seats, and unknown or non-team courses", () => {
    const members = [
      {
        email: "manager@example.test",
        status: "revoked",
        courseKey: "class1-water",
      },
      {
        email: "operator@example.test",
        status: "assigned",
        courseKeys: ["unknown-course", "electrician-309a"],
      },
      { email: null, status: "assigned", courseKey: "class1-water" },
    ];

    expect(getManagerLearnerCourses("manager@example.test", members)).toEqual([]);
    expect(getManagerLearnerCourses("other@example.test", members)).toEqual([]);
    expect(getManagerLearnerCourses("operator@example.test", members)).toEqual([]);
  });
});

it("opens only a manager's explicit US learner assignment in the US practice context", () => {
  const email = "us-manager@example.test";
  const key = "ca-water-treatment-t2";
  const member = { email, status: "assigned", courseKey: key, courseKeys: [key] };
  expect(getManagerLearnerCourses(email, [member], [key], true)).toMatchObject([
    { courseKey: key, quizPath: "/us/practice/ca-water-treatment-t2?country=US" },
  ]);
  expect(getManagerLearnerCourses(email, [member], [key], false)).toEqual([]);
  expect(getManagerLearnerCourses(email, [member], undefined, true)).toEqual([]);
  expect(getManagerLearnerCourses(email, [{ ...member, courseKeys: null }], [key], true)).toEqual([]);
  expect(getManagerLearnerCourses(email, [{ ...member, revokedAt: new Date() }], [key], true)).toEqual([]);
  expect(getManagerLearnerCourses(email, [member], [], true)).toEqual([]);
  expect(getManagerLearnerCourses(email, [{ ...member, courseKey: "oit", courseKeys: ["oit"] }], ["oit"], true)).toEqual([]);
});
