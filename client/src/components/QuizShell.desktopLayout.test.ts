import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import postcss from "postcss";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ missedCount: 0 }));
vi.mock("wouter", () => ({
  useSearch: () => "?province=ON",
  Link: ({ href, children, ...props }: any) => React.createElement("a", { href, ...props }, children),
}));
vi.mock("@/lib/trpc", () => ({ trpc: {
  useUtils: () => ({}),
  quiz: { getMissedQuestions: { useQuery: () => ({ data: { total: state.missedCount } }) } },
  dashboard: { toggleBookmark: { useMutation: () => ({ isPending: false }) } },
} }));
vi.mock("@/components/PracticeSaveStatus", () => ({ default: () => null, useVerifiedPracticeSaveScope: () => null }));
vi.mock("@/components/SiteNav", () => ({ default: () => React.createElement("header", { className: "echelon-site-header" }) }));
vi.mock("@/components/ModuleOverview", () => ({ default: () => null }));
vi.mock("@/components/ReportErrorModal", () => ({ default: () => null }));
vi.mock("@/components/FeedbackModal", () => ({ default: () => null }));
vi.mock("@/components/FeatureSuggestion", () => ({ SuggestionInvitation: () => null }));
vi.mock("@/components/ProductPulse", () => ({ default: () => null }));
vi.mock("@/components/NextStepCard", () => ({ default: () => null }));
vi.mock("@/components/PreviewStudyPlanPrompt", () => ({ default: () => null }));
vi.mock("@/components/StudyNotesTopics", () => ({ default: () => null }));
vi.mock("@/components/QuizSkeleton", () => ({ default: () => null }));
vi.mock("@/components/PracticeQuestionStatus", () => ({ default: () => null }));

import QuizShell, { type QuizShellProps } from "./QuizShell";

const noop = () => {};
function render(overrides: Partial<QuizShellProps> = {}) {
  return renderToStaticMarkup(React.createElement(QuizShell, {
    currentPath: "/class1-water", examType: "class1-water", courseLabel: "Water Treatment", courseTitle: "Practice Quiz",
    history: [], correctCount: 0, wrongCount: 0, sessionSize: 15, selectedModule: null,
    onModuleChange: noop, calcOnly: false, onCalcOnlyToggle: noop,
    current: { id: 1, question: "Synthetic layout question", options: ["One", "Two"], correctAnswer: 0 },
    selected: null, confidence: 50, confirmed: false, showSteps: false, tutorOpen: false,
    onSelect: noop, onConfirm: noop, onNext: noop, onGoBack: noop, onConfidenceChange: noop,
    onToggleSteps: noop, onTutorOpen: noop, onTutorClose: noop, onResetSession: noop,
    ...overrides,
  }));
}
const css = (file: string) => postcss.parse(readFileSync(resolve(process.cwd(), `client/src/components/${file}`), "utf8"));

beforeEach(() => { state.missedCount = 0; vi.stubGlobal("React", React); });
afterEach(() => { vi.unstubAllGlobals(); });

describe("shared desktop quiz layout", () => {
  it("does not reserve or render an empty rail, including answers without named topics", () => {
    for (const history of [[], [{ correct: true }], [{ module: "  ", correct: false }]]) {
      const html = render({ history });
      expect(html).not.toContain("has-session-rail");
      expect(html).not.toContain('aria-label="This session"');
      expect(html).toContain('data-testid="practice-question"');
    }
  });

  it("keeps the topic summary when there are named answers or missed questions", () => {
    const html = render({ history: [{ module: "Pumps", correct: true }] });
    expect(html).toContain("has-session-rail");
    expect(html).toContain('aria-label="This session"');
    expect(html).toContain("Pumps");
    state.missedCount = 2;
    expect(render()).toContain("2 missed questions");
    expect(render()).toContain("has-session-rail");
  });

  it("never adds a rail column alongside a tutor or a gate", () => {
    const history = [{ module: "Pumps", correct: true }];
    const tutor = render({ history, tutorOpen: true, renderAITutor: () => React.createElement("aside", null, "Synthetic tutor") });
    expect(tutor).toContain("has-tutor");
    expect(tutor).toContain("Synthetic tutor");
    expect(tutor).not.toContain("has-session-rail");
    expect(tutor).not.toContain('aria-label="This session"');
    const gated = render({ history, gate: React.createElement("div", null, "Synthetic gate") });
    expect(gated).toContain("Synthetic gate");
    expect(gated).not.toContain("has-session-rail");
    expect(gated).not.toContain('data-testid="practice-question"');
  });

  it("renders one games shortcut and one accessible session progress bar, preserving the separate timer", () => {
    const html = render({ timedSeconds: 30 });
    expect(html.match(/Play games/g)).toHaveLength(1);
    expect(html).toMatch(/class="practice-quick-links"[^]*?Play games/);
    expect(html.match(/width:0%/g)).toHaveLength(1);
    expect(html.match(/role="progressbar"/g)).toHaveLength(1);
    expect(html).toContain('aria-label="Session progress"');
    expect(html).toContain("30s");
    expect(render({ sessionSize: undefined })).not.toContain('role="progressbar"');
  });

  it("makes the two-column desktop layout conditional and preserves mobile tutor stacking", () => {
    const quiz = css("QuizPage.css");
    const railRules: string[] = [];
    quiz.walkDecls("grid-template", declaration => {
      if (declaration.value.includes("300px")) {
        railRules.push((declaration.parent as postcss.Rule).selector);
        expect((declaration.parent?.parent as postcss.AtRule).params).toBe("(min-width: 1280px)");
      }
    });
    expect(railRules).toEqual([".practice-screen.has-session-rail:not(.has-tutor)"]);
    let desktopHeader = false;
    let desktopOpenOptions = false;
    quiz.walkRules(rule => {
      if (rule.selector === ".practice-screen .practice-header-inner") {
        desktopHeader = (rule.parent as postcss.AtRule).params === "(min-width: 1024px)";
      }
      if (rule.selector === ".practice-screen .practice-options[open]") {
        desktopOpenOptions = rule.nodes.some(node => node.type === "decl" && node.prop === "grid-column" && node.value === "1 / -1");
      }
    });
    expect(desktopHeader).toBe(true);
    expect(desktopOpenOptions).toBe(true);
    const workspace = css("StudyWorkspace.css");
    let mobileTutor = false;
    workspace.walkRules(".practice-screen.has-tutor", rule => {
      if ((rule.parent as postcss.AtRule).params === "(max-width: 720px)") {
        mobileTutor = rule.nodes.some(node => node.type === "decl" && node.prop === "grid-template" && node.value.endsWith("/ minmax(0, 1fr)"));
      }
    });
    expect(mobileTutor).toBe(true);
  });
});

describe("the practice feedback sequence", () => {
  const current = { id: 9, question: "Test prompt", options: ["First", "Second"], correctIndex: 1, explanation: "Reason for the answer." };
  const history = [{ questionId: 9, correct: false }, { questionId: 10, correct: true }];
  it("displays feedback ahead of navigation, using the reviewed position and completed progress", () => {
    const html = render({ current, history, confirmed: true, selected: 0 });
    expect(html).toContain("Question 1 of 15");
    expect(html).toContain('aria-valuenow="2"');
    expect(html).toContain("Correct answer · B");
    expect(html).toContain("Reason for the answer.");
    expect(html.indexOf("Next Question")).toBeGreaterThan(html.indexOf("Reason for the answer."));
    expect(render({ current, history, selected: 0 })).not.toContain("Reason for the answer.");
    expect(render({ current, history, selected: 0, confirmed: true, gate: React.createElement("div") })).not.toContain("Reason for the answer.");
  });

  it("localizes a timed-out question and retains the timer as a separate status", () => {
    const html = render({ current, history, examType: "qc-opa", confirmed: true, selected: null });
    expect(html).toContain("Question 1 sur 15");
    expect(html).toContain("Bonne réponse · B");
    expect(html).not.toContain("Mauvaise réponse");
  });

  it("shows the actual short session and the missed answer in the report", () => {
    const html = render({
      current: null, correctCount: 1, wrongCount: 1, sessionSize: 15, examType: "class1-water",
      history: [{ module: "Pumps", correct: false, questionObj: current }, { module: "Valves", correct: true }],
    });
    expect(html).toContain("1 of 2 correct");
    expect(html).toContain("Review next");
    expect(html).toContain("Pumps");
    expect(html).toContain("Second");
    expect(html).not.toContain("Valves");
    expect(render({ current: null, history, questionStatus: "loading" })).not.toContain("Session Complete");
  });
});

describe("optional calculation diagrams", () => {
  const current = {
    id: 23, isCalc: true, module: "Calculations", correctIndex: 0,
    question: "A rectangular contact chamber is 20 m long, 5 m wide, and 3 m deep. The flow rate is 2,160 m³/day. What is the theoretical detention time in minutes?",
    options: ["200 minutes", "300 minutes"],
  };
  it("offers a verified diagram only in unlocked, submitted feedback", () => {
    expect(render({ current })).not.toContain("Explore diagram");
    const props = { current, selected: 1, confirmed: true };
    expect(render(props)).toContain("Explore diagram");
    expect(render({ ...props, gate: React.createElement("div") })).not.toContain("Explore diagram");
    expect(render({ ...props, current: { ...current, correctIndex: 1 } })).not.toContain("Explore diagram");
    expect(render({ ...props, renderQuestionSupplement: () => null })).not.toContain("Explore diagram");
  });
});
