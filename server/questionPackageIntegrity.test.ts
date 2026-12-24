import { globSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { it, expect } from "vitest";

type Item = {
  question: string;
  options: string[];
  correctIndex: number;
  correctAnswer?: string;
  explanation: string;
  sourceTitle: string;
  sourceReference: string;
  sourceUrl: string;
  bankKey: string;
  questionNum: number;
};

const normalize = (text: string) =>
  text.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();

// Compare only like editions. The US 250 and 500 item packages share older
// items by design. Sharing a general concept across regions is fine, but keys
// for the same stem and identical answer set must agree within an edition.
function indexEdition() {
  const answers = new Map<string, { location: string; answer: string }>();
  const stems = new Map<string, string>();
  const issues: string[] = [];
  function check(item: Item, file: string) {
    const location = file + "#" + item.questionNum;
    const issue = (message: string) => issues.push(location + " — " + message);
    const stem = normalize(item.question);
    const choices = item.options.map(normalize);
    // Historical Class III distribution additions store an index only.
    const indexOnly =
      file === "content/exam-bank-expansion/class3-water-dist/additions.json";
    const key = normalize(
      item.correctAnswer ?? item.options[item.correctIndex] ?? ""
    );
    if (item.correctAnswer === undefined && !indexOnly)
      issue("missing answer label");
    const why = normalize(item.explanation);
    if (!stem || !item.bankKey || !Number.isInteger(item.questionNum))
      issue("missing stem or identity");
    if (
      choices.length !== 4 ||
      choices.includes("") ||
      new Set(choices).size !== 4
    )
      issue("expected four distinct choices");
    if (
      !Number.isInteger(item.correctIndex) ||
      !item.options[item.correctIndex] ||
      (item.correctAnswer !== undefined &&
        item.correctAnswer !== item.options[item.correctIndex])
    )
      issue("key and indexed answer disagree");
    if (
      why.length < 20 ||
      why === key ||
      why === stem ||
      /^(?:todo|tbd|placeholder)\b/.test(why)
    )
      issue("missing, repeated or placeholder rationale");
    const url = URL.parse(item.sourceUrl);
    if (
      !url ||
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      !item.sourceTitle?.trim() ||
      !item.sourceReference?.trim()
    )
      issue("invalid supporting reference");
    const identity = item.bankKey + "\0" + stem;
    if (stems.has(identity)) issue("duplicate of " + stems.get(identity));
    else stems.set(identity, location);
    const question = JSON.stringify([stem, ...choices.sort()]);
    const prior = answers.get(question);
    if (prior && prior.answer !== key)
      issue("answer conflicts with " + prior.location);
    if (!prior) answers.set(question, { location, answer: key });
  }
  return { check, issues };
}

it("flags answer drift despite reshuffled choices and identifies duplicates without disclosing prompts", () => {
  const item: Item = {
    questionNum: 1,
    bankKey: "a",
    question: "Synthetic question?",
    options: ["one", "two", "three", "four"],
    correctIndex: 0,
    correctAnswer: "one",
    explanation: "Synthetic rationale for the first choice.",
    sourceTitle: "Synthetic",
    sourceReference: "First chapter",
    sourceUrl: "https://example.invalid/",
  };
  const { check, issues } = indexEdition();
  check(item, "sample");
  check(
    {
      ...item,
      questionNum: 2,
      question: "  SYNTHETIC   question? ",
      explanation: "one",
      sourceUrl: "",
    },
    "sample"
  );
  check(
    {
      ...item,
      bankKey: "b",
      options: [...item.options].reverse(),
      correctAnswer: "four",
    },
    "other"
  );
  expect(issues).toEqual([
    "sample#2 — missing, repeated or placeholder rationale",
    "sample#2 — invalid supporting reference",
    "sample#2 — duplicate of sample#1",
    "other#1 — answer conflicts with sample#1",
  ]);
});

for (const [family, minimum] of [
  ["us-banks", 130],
  ["us-banks-v2", 122],
  ["qc-banks", 10],
  ["on-banks", 1],
  ["oit", 2],
  ["exam-bank-expansion", 33],
  ["exam-bank-gap-1000", 26],
] as const) {
  it(
    "checks stems, keys and supporting references in " + family,
    () => {
      const { check, issues } = indexEdition();
      const packages = family.endsWith("-banks") || family === "us-banks-v2";
      const pattern = packages
        ? "*/questions/*.json"
        : family === "oit"
          ? "questions/*.json"
          : "*/additions.json";
      const files = globSync(join("content", family, pattern)).sort();
      expect(files.length).toBeGreaterThanOrEqual(minimum);
      for (const file of files) {
        const items: Item[] = JSON.parse(readFileSync(file, "utf8"));
        expect(items.length, file).toBeGreaterThan(0);
        if (packages) {
          const config = JSON.parse(
            readFileSync(join(dirname(file), "../config.json"), "utf8")
          );
          expect(items.length, file).toBe(config.count);
          const urls = new Set(
            Object.values(config.sources as Record<string, string[]>).map(
              source => source[1]
            )
          );
          for (const item of items) {
            if (item.bankKey !== config.bankKey || !urls.has(item.sourceUrl))
              issues.push(
                file +
                  "#" +
                  item.questionNum +
                  " — bank or citation missing from package manifest"
              );
          }
        }
        for (const item of items) check(item, file);
      }
      expect(issues.slice(0, 15), issues.length + " package defects").toEqual(
        []
      );
    },
    45_000
  );
}

it("checks the cited evidence and flags aging jurisdiction references", async () => {
  const { US_EXAM_RESEARCH } = await import("../shared/usExamResearch");
  const { US_RESEARCH_CHECKED_DATE } = await import("../shared/usExamRouting");
  const { REGION_SEO_PAGES } = await import("../shared/seoCatalog");
  const authorities = REGION_SEO_PAGES.map(page => page.authorityUrl);
  for (const state of US_EXAM_RESEARCH) {
    for (const stream of state.streams) {
      const label = state.code + " / " + stream.stream;
      expect(stream.sources.length, label).toBeGreaterThan(0);
      authorities.push(stream.authorityUrl);
      for (const source of stream.sources) {
        expect(
          source.title.trim() && source.evidence.trim(),
          label
        ).toBeTruthy();
        authorities.push(source.url);
      }
      if (stream.scheduledChange) {
        expect(
          Number.isFinite(Date.parse(stream.scheduledChange.effectiveFrom)),
          label
        ).toBe(true);
      }
    }
  }
  for (const reference of new Set(authorities)) {
    expect(
      URL.parse(reference)?.protocol,
      "Expected an authority citation"
    ).toMatch(/^https?:$/);
  }
  // Age is a reminder, never an inference that a requirement changed.
  const lastCheck = Date.parse(US_RESEARCH_CHECKED_DATE);
  expect(Number.isFinite(lastCheck)).toBe(true);
  if (Date.now() - lastCheck >= 180 * 86_400_000) {
    console.warn(
      "::warning file=shared/usExamResearch.ts::US programme evidence is due for review. Last full check " +
        US_RESEARCH_CHECKED_DATE
    );
  }
});
