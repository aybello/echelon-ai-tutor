import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import ts from "typescript";
import { describe, expect, it, vi } from "vitest";
import { usPracticeScope } from "./usPracticeScope";
import { studyText } from "@shared/studyLocale";
import { extendedStateFor } from "@shared/extendedMock";
import { usMockFormat } from "@shared/usMockFormat";
import { usWastewaterMock } from "@shared/usWastewaterMock";

// Execute the component's real callbacks, following mockAssessmentTracking.test.ts.
// No component imports, DOM, network, database, credentials, or copied handler logic.
const source = readFileSync(resolve(process.cwd(), "client/src/components/MockExamShell.tsx"), "utf8");
const ast = ts.createSourceFile("MockExamShell.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
function findNode<T extends ts.Node>(predicate: (node: ts.Node) => node is T): T {
  let found: T | undefined;
  function visit(node: ts.Node) {
    if (predicate(node)) found ??= node;
    ts.forEachChild(node, visit);
  }
  visit(ast);
  if (!found) throw new Error("Required MockExamShell AST node not found");
  return found;
}
function compile(text: string) {
  return ts.transpileModule(text, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
}
function handler(predicate: (text: string) => boolean, bindings: Record<string, unknown>) {
  const node = findNode((node): node is ts.ArrowFunction => ts.isArrowFunction(node) && predicate(node.getText(ast)));
  return new Function(...Object.keys(bindings), compile(`return (${node.getText(ast)});`))(...Object.values(bindings));
}
function startHandler(bindings: Record<string, unknown>) {
  // The extracted callback also closes over the optional Québec pathway.
  bindings = { qcProfile: undefined, ...bindings };
  const declaration = findNode((node): node is ts.VariableDeclaration => ts.isVariableDeclaration(node)
    && node.name.getText(ast) === "startExam");
  if (!declaration.initializer || !ts.isCallExpression(declaration.initializer)) throw new Error("startExam useCallback missing");
  const callback = declaration.initializer.arguments[0];
  if (!callback || !ts.isArrowFunction(callback)) throw new Error("startExam callback missing");
  return new Function(...Object.keys(bindings), compile(`return (${callback.getText(ast)});`))(...Object.values(bindings));
}

type Question = { id: number; module: string; question: string; options: string[]; correct?: number; explanation?: string; scored?: boolean };
const cachedQuestion = (): Question => ({ id: 17, module: "Treatment", question: "Cached question", options: ["A", "B", "C", "D"], correct: 2, explanation: "Cached explanation", scored: true });
function acknowledgement(review: unknown[], overrides: Record<string, unknown> = {}) {
  const before = [cachedQuestion()];
  let questions = before;
  const setQuestions = vi.fn((update: (previous: Question[]) => Question[]) => { questions = update(questions); });
  const effects = {
    setQuestions, setScoredResult: vi.fn(), setReviewToken: vi.fn(), setSaveStatus: vi.fn(),
    observeActivity: vi.fn(), setActivityCompleted: vi.fn(),
  };
  const resultSavedRef = { current: false };
  const callback = handler(text => text.startsWith("(result, submitted) =>"), {
    sessionId: "exam-current", sessionToken: "token-current", trackingActorKey: "user:5",
    currentActorRef: { current: "user:5" }, activityCompleted: false, resultSavedRef,
    ...effects, ...overrides,
  });
  callback({ review, reviewToken: "review-current", persisted: false, score: 0, total: 1, pct: 0, passed: false, unavailableCount: 1, moduleBreakdown: {} },
    { sessionId: "exam-current", sessionToken: "token-current" });
  return { before, questions, effects, resultSavedRef };
}

function provinceInitializer(context: Record<string, unknown>) {
  const declaration = findNode((node): node is ts.VariableDeclaration => ts.isVariableDeclaration(node)
    && ts.isArrayBindingPattern(node.name) && node.name.elements[0]?.getText(ast) === "selectedProvince");
  if (!declaration.initializer || !ts.isCallExpression(declaration.initializer)) throw new Error("Province useState initializer missing");
  const initializer = declaration.initializer.arguments[0];
  if (!initializer || !ts.isArrowFunction(initializer)) throw new Error("Province initializer must remain lazy");
  // A lexical object environment preserves browser accessor behavior: Node VM
  // global lookup can mask a throwing getter inside typeof as an absent global.
  return new Function("storageBindings", compile(`with (storageBindings) { return (${initializer.getText(ast)})(); }`))(context);
}
function securityError() {
  return Object.assign(new Error("Storage access denied"), { name: "SecurityError" });
}

describe("mock exam authoritative review recovery", () => {
  it.each([
    ["null correctIndex", [{ questionNum: 17, correctIndex: null, scored: false, explanation: "Must not expose an unavailable key" }]],
    ["missing review entry", []],
    ["missing correctIndex field", [{ questionNum: 17, scored: false, explanation: "Must not expose an unavailable key" }]],
  ])("clears cached correctness AND explanation for %s", (_name, review) => {
    const { questions, before } = acknowledgement(review as unknown[]);
    expect(questions[0].correct, "authoritative unavailable review must invalidate the cached answer key").toBeUndefined();
    expect(questions[0].explanation, "authoritative unavailable review must invalidate the cached explanation").toBeUndefined();
    expect(questions[0]).toMatchObject({ id: 17, module: "Treatment", question: "Cached question", options: ["A", "B", "C", "D"] });
    expect(before[0]).toEqual(cachedQuestion());
  });
  it("replaces current fields with the available authoritative entry, including option zero", () => {
    const { questions } = acknowledgement([{ questionNum: 17, correctIndex: 0, scored: true, explanation: "Authoritative explanation" }]);
    expect(questions[0]).toEqual({ ...cachedQuestion(), correct: 0, scored: true, explanation: "Authoritative explanation" });
  });
  it("clears the old explanation when an available authoritative entry omits it", () => {
    const { questions } = acknowledgement([{ questionNum: 17, correctIndex: 1, scored: true }]);
    expect(questions[0]).toMatchObject({ correct: 1, scored: true });
    expect(questions[0].explanation).toBeUndefined();
  });
  it.each([
    ["actor", { currentActorRef: { current: "user:6" } }],
    ["session ID", { sessionId: "exam-retaken" }],
    ["session token", { sessionToken: "token-retaken" }],
  ])("does nothing for a stale %s acknowledgement", (_name, overrides) => {
    const { before, questions, effects, resultSavedRef } = acknowledgement([{ questionNum: 17, correctIndex: 0, scored: true, explanation: "Late result" }], overrides);
    for (const effect of Object.values(effects)) expect(effect).not.toHaveBeenCalled();
    expect(questions).toBe(before);
    expect(questions).toEqual([cachedQuestion()]);
    expect(resultSavedRef.current).toBe(false);
  });
});

describe("mock exam province storage recovery", () => {
  it("defaults to Ontario when localStorage.getItem throws SecurityError", () => {
    const getItem = vi.fn(() => { throw securityError(); });
    expect(provinceInitializer({ localStorage: { getItem } })).toBe("Ontario");
    expect(getItem).toHaveBeenCalledWith("echelon_province");
  });
  it("defaults to Ontario when accessing the localStorage global getter throws SecurityError", () => {
    const context = {};
    const get = vi.fn(() => { throw securityError(); });
    Object.defineProperty(context, "localStorage", { configurable: true, get });
    expect(provinceInitializer(context)).toBe("Ontario");
    expect(get).toHaveBeenCalled();
  });
  it("preserves a normally saved valid province", () => {
    const getItem = vi.fn(() => "British Columbia");
    expect(provinceInitializer({ localStorage: { getItem } })).toBe("British Columbia");
    expect(getItem).toHaveBeenCalledWith("echelon_province");
  });
  it("defaults to Ontario when no province was saved", () => {
    expect(provinceInitializer({ localStorage: { getItem: () => null } })).toBe("Ontario");
  });
  it("defaults to Ontario when storage is absent", () => {
    expect(provinceInitializer({})).toBe("Ontario");
  });
});

describe("mock exam terminal results recovery action", () => {
  it("offers an explicit Start a new exam button wired to existing startExam and disabled while starting", () => {
    const fallback = findNode((node): node is ts.IfStatement => ts.isIfStatement(node)
      && /^examState\s*===\s*["']results["']$/.test(node.expression.getText(ast)));
    const buttons: ts.JsxElement[] = [];
    function visit(node: ts.Node) {
      if (ts.isJsxElement(node) && node.openingElement.tagName.getText(ast) === "button") buttons.push(node);
      ts.forEachChild(node, visit);
    }
    visit(fallback);
    // The label comes from the locale catalogue now, so find the button by the
    // key it renders. The wording itself is pinned just below.
    const recoveryButton = buttons.find(button => /mock\.finalizing\.startNew/.test(button.getText(ast)));
    expect(recoveryButton, "terminal results fallback needs an explicit Start a new exam action, not only Retry saving result").toBeDefined();
    if (!recoveryButton) return;
    const attrs = recoveryButton.openingElement.attributes.properties;
    const click = attrs.find(attr => ts.isJsxAttribute(attr) && attr.name.getText(ast) === "onClick");
    const disabled = attrs.find(attr => ts.isJsxAttribute(attr) && attr.name.getText(ast) === "disabled");
    expect(click?.getText(ast)).toMatch(/\bstartExam\b/);
    expect(disabled?.getText(ast)).toContain("startMock.isPending");
    expect(studyText("en", "mock.finalizing.startNew")).toBe("Start a new exam");
  });
  it.each([
    [undefined, "class1-water", false, false],
    ["NV", "wpi-class2-wastewater", false, false],
    ["SD", "us-class1-water", false, false],
    ["AL", "us-class1-water", true, false],
    ["DE", "de-water-treatment", false, false],
    ["WI", "wi-wastewater-general", false, false],
    ["WI", "wi-wastewater-ss-basic", false, false],
    ["GA", "wpi-class4-wastewater", false, true],
    ["NV", "wpi-class4-water-coll", false, true],
  ] as const)("existing startExam suppresses duplicate starts until the in-flight start finishes (studyState=%s, course=%s)", async (stateCode, productKey, extended, governedClassIV) => {
    const extendedChoice = extendedStateFor(productKey, stateCode);
    const region = stateCode === "SD" || stateCode === "NV" ? stateCode : undefined;
    const localPractice = usWastewaterMock(productKey, stateCode);
    if (stateCode === "NV") expect(localPractice?.stateCode).toBe(stateCode);
    let finish!: (issued: unknown) => void;
    const mutateAsync = vi.fn(() => new Promise(resolve => { finish = resolve; }));
    const startingRef = { current: false };
    const setExamState = vi.fn();
    const error = vi.fn();
    const info = vi.fn();
    const setters = Object.fromEntries([
      "setSessionId", "setSessionToken", "setDelawareThreshold", "setWisconsinThreshold", "setSessionExamType", "setActivityTracking", "setTrackingActorKey", "setTrackingBankKey",
      "setActivityRestored", "setActivityCompleted", "setReviewToken", "setPreviewSession", "setLegacyDraft", "setSaveStatus",
      "setLegacyAnonymousSession", "setAnonymousDraftKey",
      "setTransferable", "setTransferDevice", "setTransferNotice", "setInterruptedDraft",
      "setSaveError", "setScoredResult", "setQuestions", "setCurrentIdx", "setAnswers", "setTimeLeft", "setFlagged", "setShowReview",
    ].map(name => [name, vi.fn()]));
    const pendingDevice = { current: "previous-device" as string | null };
    const setMoving = vi.fn();
    const callback = startHandler({
      ...setters, startingRef, recoveryInterrupted: false, needsNewForm: () => false, startMock: { mutateAsync }, productKey, storedAccessTokenForAccess: undefined,
      pendingDevice, setMoving,
      usPractice: usPracticeScope(productKey, stateCode ? "country=US&state=" + stateCode : "", "echeloninstitute.ca"),
      // These are lexical dependencies of the real component callback, not handler logic.
      extended, extendedChoice, EXAM_QUESTIONS: 110, EXAM_DURATION: 10800, usMockFormat,
      region, municipalGrade: undefined, localPractice, governedClassIV, t: (key: Parameters<typeof studyText>[1]) => studyText("en", key),
      currentActorRef: { current: "user:5" }, activityActorKey: "user:5", showProvinceSelector: false, selectedProvince: "Ontario",
      resolveCourseKey: () => ({ questionBankKey: "class1-water" }), deadlineRef: { current: null }, finalTimeRef: { current: 0 },
      submitMock: { reset: vi.fn() }, resultSavedRef: { current: true }, setExamState, toast: { error, info },
    });
    const first = callback();
    await callback();
    expect(mutateAsync).toHaveBeenCalledTimes(1);
    expect(mutateAsync).toHaveBeenCalledWith({
      courseKey: productKey, accessToken: undefined,
      ...(productKey.startsWith("wpi-class") && { usPractice: true }),
      ...(extended ? { studyState: "AL", extendedPractice: true } : region || localPractice ? { studyState: region ?? localPractice?.stateCode } : {}),
    });
    expect(startingRef.current).toBe(true);
    finish({ sessionId: "new-exam", token: "new-token", examType: productKey, preview: false, duration: 10800,
      deadline: Date.now() + 10800000, questions: Array.from({ length: extended ? 110 : 1 }, cachedQuestion) });
    await first;
    expect(error).not.toHaveBeenCalled();
    expect(setExamState).toHaveBeenCalledWith("active");
    expect(setters.setDelawareThreshold).toHaveBeenCalledWith(stateCode === "DE" ? 0.75 : undefined);
    expect(setters.setWisconsinThreshold).toHaveBeenCalledWith(stateCode === "WI" ? 0.75 : undefined);
    expect(setters.setTransferable).toHaveBeenCalledWith(false);
    expect(setters.setTransferDevice).toHaveBeenCalledWith(undefined);
    expect(setters.setTransferNotice).toHaveBeenCalledWith("");
    expect(setters.setInterruptedDraft).toHaveBeenCalledWith(null);
    expect(pendingDevice.current).toBeNull();
    expect(setMoving).toHaveBeenCalledWith(undefined);
    expect(startingRef.current).toBe(false);
    if (governedClassIV) {
      expect(info).toHaveBeenCalledTimes(1);
      expect(info).toHaveBeenCalledWith(
        "This mock follows the topic mix in your state’s linked study guide.", { duration: 10000 });
    } else expect(info).not.toHaveBeenCalled();
  });
  it("refreshes a changed Missouri form before starting or resuming an exam", async () => {
    const refreshForm = vi.fn();
    const start = vi.fn();
    const resume = vi.fn();
    const startingRef = { current: false };
    const callback = startHandler({
      currentActorRef: { current: "user:5" }, activityActorKey: "user:5", startingRef,
      recoveryInterrupted: false, needsNewForm: () => true, refreshForm,
      startMock: { mutateAsync: start }, rpcClient: { exam: { transferMock: { mutate: resume } } },
    });
    await callback();
    await callback(true);
    expect(refreshForm).toHaveBeenCalledTimes(2);
    expect(start).not.toHaveBeenCalled();
    expect(resume).not.toHaveBeenCalled();
    expect(startingRef.current).toBe(false);
  });

  it("refreshes the real start callback when Class IV metadata changes", () => {
    const declaration = findNode((node): node is ts.VariableDeclaration => ts.isVariableDeclaration(node)
      && node.name.getText(ast) === "startExam");
    if (!declaration.initializer || !ts.isCallExpression(declaration.initializer)) throw new Error("startExam useCallback missing");
    const dependencies = declaration.initializer.arguments[1];
    expect(dependencies && ts.isArrayLiteralExpression(dependencies)).toBe(true);
    if (!dependencies || !ts.isArrayLiteralExpression(dependencies)) throw new Error("startExam dependencies missing");
    expect(dependencies.elements.map(element => element.getText(ast))).toContain("governedClassIV");
  });
  it.each(["failed issue", "actor changed", "wrong grade", "wrong count", "wrong clock", "preview"])("preserves the current draft when %s prevents a new exam", async reason => {
    const municipalGrade = reason === "failed issue" || reason === "actor changed" ? undefined : "D";
    const productKey = municipalGrade ? "fl-wastewater-treatment" : "class1-water";
    const mutateAsync = vi.fn(async () => {
      if (reason === "failed issue") throw new Error("New exam unavailable");
      if (municipalGrade) return {
        sessionId: "mismatched-exam", municipalGrade: reason === "wrong grade" ? "I-SP" : "D",
        questions: Array.from({ length: reason === "wrong count" ? 100 : 50 }, cachedQuestion),
        duration: reason === "wrong clock" ? 10800 : 7200, preview: reason === "preview",
      };
      return { sessionId: "other-actor-exam" };
    });
    const startingRef = { current: false };
    const error = vi.fn();
    const setters = Object.fromEntries([
      "setSessionId", "setSessionToken", "setDelawareThreshold", "setWisconsinThreshold", "setSessionExamType", "setActivityTracking", "setTrackingActorKey", "setTrackingBankKey",
      "setActivityRestored", "setActivityCompleted", "setReviewToken", "setPreviewSession", "setLegacyDraft", "setSaveStatus",
      "setTransferable", "setTransferDevice", "setTransferNotice", "setInterruptedDraft",
      "setSaveError", "setScoredResult", "setQuestions", "setCurrentIdx", "setAnswers", "setTimeLeft", "setFlagged", "setShowReview", "setExamState",
    ].map(name => [name, vi.fn()]));
    const reset = vi.fn();
    const deadlineRef = { current: 123 };
    const resultSavedRef = { current: true };
    const finalTimeRef = { current: 321 };
    const pendingDevice = { current: "preserved-device" as string | null };
    const setMoving = vi.fn();
    const callback = startHandler({
      ...setters, startingRef, recoveryInterrupted: false, needsNewForm: () => false, startMock: { mutateAsync }, productKey, storedAccessTokenForAccess: undefined,
      pendingDevice, setMoving, usPractice: undefined,
      extended: false, extendedChoice: undefined, usMockFormat,
      municipalGrade, EXAM_QUESTIONS: 50, EXAM_DURATION: 7200,
      region: undefined, localPractice: undefined, governedClassIV: false, t: (key: Parameters<typeof studyText>[1]) => studyText("en", key),
      currentActorRef: { current: reason === "actor changed" ? "user:6" : "user:5" }, activityActorKey: "user:5",
      showProvinceSelector: false, selectedProvince: "Ontario", resolveCourseKey: () => ({ questionBankKey: "class1-water" }),
      deadlineRef, finalTimeRef, submitMock: { reset }, resultSavedRef, toast: { error },
    });
    await callback();
    expect(mutateAsync).toHaveBeenCalledTimes(1);
    expect(mutateAsync).toHaveBeenCalledWith({
      courseKey: productKey, accessToken: undefined, ...(municipalGrade && { municipalGrade }),
    });
    for (const setter of Object.values(setters)) expect(setter).not.toHaveBeenCalled();
    expect(reset).not.toHaveBeenCalled();
    expect(deadlineRef.current).toBe(123);
    expect(finalTimeRef.current).toBe(321);
    expect(pendingDevice.current).toBe("preserved-device");
    expect(setMoving).toHaveBeenCalledWith(undefined);
    expect(resultSavedRef.current).toBe(true);
    expect(startingRef.current).toBe(false);
    if (reason === "failed issue") expect(error).toHaveBeenCalledWith("New exam unavailable");
    else if (municipalGrade) expect(error).toHaveBeenCalledWith("This exam did not match your selected grade. Refresh the page and try again.");
    else expect(error).not.toHaveBeenCalled();
  });
});
