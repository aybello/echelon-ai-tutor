import { describe, expect, it } from "vitest";
import { mergeRecentLearners } from "./adminLearnerActivity";

const at = (d: number) => new Date(Date.UTC(2026, 11, d, 12));

describe("recent learners list", () => {
  it("merges sources into one row per account or email, newest first", () => {
    const accounts = new Map([[7, { name: " Dana Operator ", email: "dana@x.test" }]]);
    const { learners, total } = mergeRecentLearners([
      { userId: 7, email: "dana@x.test", at: at(3), answers: 40, courses: "class1-water,oit" },
      { userId: 7, email: null, at: at(5), seconds: 1800, courses: "class1-water" },
      { userId: null, email: "Sam@X.test", at: at(4), answers: 10, courses: "oit" },
      { userId: null, email: "sam@x.test", at: at(2), mocks: 2, courses: "oit" },
      { userId: null, email: null, at: at(9), answers: 99 },
    ], accounts, 10);
    expect(total).toBe(2);
    expect(learners[0]).toMatchObject({ key: "user:7", name: "Dana Operator", email: "dana@x.test", questionsAnswered: 40, studySeconds: 1800, mockExams: 0, courses: ["class1-water", "oit"] });
    expect(learners[0].lastActiveAt).toEqual(at(5));
    expect(learners[1]).toMatchObject({ key: "email:sam@x.test", selection: { email: "sam@x.test" }, questionsAnswered: 10, mockExams: 2, name: null });
  });
  it("caps the list but reports the full total", () => {
    const rows = Array.from({ length: 5 }, (_, index) => ({ userId: null, email: `l${index}@x.test`, at: at(index + 1), answers: 1 }));
    const { learners, total } = mergeRecentLearners(rows, new Map(), 3);
    expect(total).toBe(5);
    expect(learners.map(row => row.email)).toEqual(["l4@x.test", "l3@x.test", "l2@x.test"]);
  });
});
