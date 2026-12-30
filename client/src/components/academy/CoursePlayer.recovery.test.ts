import { expect, it } from "vitest";
import type { Page } from "@playwright/test";
import superjson from "superjson";
import { ceuCourse } from "../../../../server/ceu/catalogue";
import { ceuExamQuestions } from "../../../../server/ceu/assessment";
import {
  ceuActionAlreadySaved, learnerAction, newCeuRecord, transitionCeu,
  type LearnerAction,
} from "../../../../server/ceu/learningState";
import { academyProgress } from "../../../../shared/ceuAcademy";
import { fixture, origin, switchOwner, type Rpc } from "./academyBrowserFixture";

const course = ceuCourse("ceu-basic-safety")!;
const player = "/continuing-education/" + course.key + "?resume=1";
const moduleId = course.modules[0].id;
const saveUrl = "**/api/trpc/ceu.save**";
const next = (page: Page) => page.locator(".ceu-lesson-footer .ceu-primary-button");
const question = (page: Page, index: number) => page.locator(".ceu-question-grid button").nth(index);
const retry = (page: Page) => page.getByRole("button", { name: "Retry save" });
const overview = (page: Page) => page.getByRole("button", { name: "Course overview", exact: true });
const final = (page: Page) => page.locator(".ceu-course-context-tabs").getByRole("button", { name: "Final exam" });

// Only the RPC peer is synthetic. Exercise the server's real transition rules,
// randomized question manifest, revision conflicts and idempotent retry checks.
async function setup(page: Page, rpc: Rpc, state: "lesson" | "draft" | "certificate" | "complete" = "draft") {
  let record = newCeuRecord(course, "Synthetic Operator", "SYN-004");
  const act = (action: LearnerAction) => {
    record = transitionCeu(course, record, action, "synthetic@example.test");
  };
  if (state === "lesson") act({ type: "slideProgress", moduleId, slideIndex: 1 });
  else {
    for (const module of Object.values(record.modules)) module.completedAt = record.startedAt;
    act({ type: "beginExam" });
    const { attemptId, manifest } = record.assessmentDraft!;
    const questions = ceuExamQuestions(course, manifest);
    if (state === "certificate") act({ type: "exam", attemptId, answers: questions.map(q => q.correctIndex) });
    else act({
      type: "examDraft", attemptId, flaggedQuestionIndexes: [0],
      answers: questions.map((_, i) => i === 0 || state === "complete" ? 0 : null),
    });
  }
  const read = rpc.read.bind(rpc);
  rpc.read = async (path, cookie) => {
    const snapshot = record;
    const response = await read(path, cookie);
    if (!cookie.includes("fixture_academy=a")) return response;
    const value = path === "ceu.myRecord" ? snapshot
      : path === "ceu.myLearning" ? [academyProgress(course, snapshot)]
      : path === "ceu.assessment" ? ceuExamQuestions(course, snapshot.assessmentDraft!.manifest)
        .map(({ id, prompt, choices, objective }) => ({ id, prompt, choices, objective }))
      : path === "ceu.results" ? { ...snapshot.attempts.at(-1), review: [] }
      : path === "ceu.save" ? { record: snapshot }
      : undefined;
    return value ? { result: { data: superjson.serialize(value) } } : response;
  };
  const writes: { revision: number; action: LearnerAction }[] = [];
  // All tabs share one versioned record. A page can still intercept an outage
  // before the request reaches this store.
  await page.context().route(saveUrl, async route => {
    const payload = route.request().postDataJSON();
    const { revision, action: input } = (payload[0] ?? payload).json;
    const action = learnerAction.parse(input);
    writes.push({ revision, action });
    if (!ceuActionAlreadySaved(record, action)) {
      if (revision !== record.revision) {
        const error = { error: superjson.serialize({
          message: "This course changed in another tab.", code: -32009,
          data: { code: "CONFLICT", httpStatus: 409, path: "ceu.save" },
        }) };
        return route.fulfill({ status: 409, json: payload[0] ? [error] : error });
      }
      act(action);
    }
    return route.fallback();
  });
  return { act, writes, get: () => record };
}

it.each([390, 1280])("retires print access immediately, including a late save and Back at %ipx", async width => {
  await fixture("/__blank", async (page, other, rpc, context) => {
    await page.setViewportSize({ width, height: 844 });
    await setup(page, rpc, "certificate");
    const late = rpc.hold("ceu.save", "a");
    await page.goto(origin + player);
    await page.locator("#ceu-certificate").waitFor();
    expect(await page.locator("#ceu-certificate").innerText()).toContain("SYN-004");
    await late.reached();
    const identity = rpc.hold("ceu.identity", "b");
    const read = rpc.hold("ceu.myRecord", "b");
    const privateElements = page.locator("#ceu-certificate, .ceu-certificate-actions");
    const checkHidden = async () => {
      expect(await privateElements.count()).toBe(0);
      expect(await page.locator("body").textContent()).not.toMatch(/SYN-004|Synthetic Operator/);
    };
    await switchOwner(other, context, "b");
    await identity.reached();
    await checkHidden();
    identity.release();
    await read.reached();
    await checkHidden();
    const ack = page.waitForResponse(response => response.url().includes("/api/trpc/ceu.save"));
    late.release();
    await ack;
    await checkHidden();
    read.release();
    await page.getByLabel("Your full name").waitFor();
    await page.locator('.ceu-course-context-inner a[href="/continuing-education"]').click();
    await page.waitForURL(url => url.pathname === "/continuing-education");
    await page.getByLabel("Your full name").waitFor({ state: "detached" });
    await page.locator(".academy-record").first().waitFor();
    await page.goBack();
    await page.getByLabel("Your full name").waitFor();
    await checkHidden();
    expect(await page.getByRole("button", { name: "Certificate", exact: true }).isDisabled()).toBe(true);
    expect(rpc.calls.filter(c => c.path === "ceu.save").map(c => c.owner)).toEqual(["a"]);
  });
}, 90000);

it("restores the first unanswered item without moving after every save", async () => {
  await fixture("/__blank", async (page, _, rpc) => {
    const db = await setup(page, rpc);
    const { answers, attemptId } = db.get().assessmentDraft!;
    db.act({ type: "examDraft", attemptId, answers: answers.map((_, i) => i < 5 ? 0 : null), flaggedQuestionIndexes: [0] });
    await page.goto(origin + player);
    await page.locator(".ceu-exam-question-card").waitFor();
    await page.reload();
    await page.locator(".ceu-exam-question-card").waitFor();
    expect(await question(page, 5).getAttribute("aria-current")).toBe("step");
    await page.getByRole("radio").nth(2).click();
    await page.locator(".ceu-save-status").filter({ hasText: "Answers saved" }).waitFor({ state: "attached" });
    expect(await question(page, 5).getAttribute("aria-current")).toBe("step");
    await question(page, 0).click();
    expect(await page.getByRole("radio").first().isChecked()).toBe(true);
    expect(await page.locator(".ceu-flag-button.is-flagged").isVisible()).toBe(true);
  });
}, 90000);

it("offers a leave warning on Back and preserves the edit on cancel until retry", async () => {
  await fixture("/__blank", async (page, _, rpc) => {
    const db = await setup(page, rpc);
    await page.goto(origin + "/continuing-education?view=learning");
    const resume = page.locator(".academy-record a").filter({ hasText: "Resume exam" });
    await resume.click();
    await question(page, 0).click();
    await page.route(saveUrl, route => route.abort("failed"), { times: 1 });
    await page.getByRole("radio").nth(1).click();
    await page.locator(".ceu-save-status").filter({ hasText: "did not save" }).waitFor({ state: "attached" });
    expect(await retry(page).isEnabled()).toBe(true);
    const prompts: string[] = [];
    page.on("dialog", dialog => {
      prompts.push(dialog.message());
      return prompts.length === 1 ? dialog.dismiss() : dialog.accept();
    });
    await page.goBack();
    await expect.poll(() => prompts.length, { timeout: 5000 }).toBe(1);
    expect(prompts[0]).toMatch(/discard/i);
    expect(await page.getByRole("radio").nth(1).isChecked()).toBe(true);
    await retry(page).click();
    await retry(page).waitFor({ state: "detached" });
    expect(db.get().assessmentDraft?.answers[0]).toBe(1);
    await page.goBack();
    await resume.waitFor();
    expect(prompts).toHaveLength(1);

    // Confirm a second failed edit should be discarded and ensure reopening
    // shows only the earlier successful retry, without another prompt.
    await resume.click();
    await question(page, 0).click();
    await page.route(saveUrl, route => route.abort("failed"), { times: 1 });
    await page.getByRole("radio").nth(2).click();
    await page.locator(".ceu-save-status").filter({ hasText: "did not save" }).waitFor({ state: "attached" });
    await page.goBack();
    await resume.click();
    await question(page, 0).click();
    expect(await page.getByRole("radio").nth(1).isChecked()).toBe(true);
    expect(await retry(page).count()).toBe(0);
    expect(prompts).toHaveLength(2);
    expect(db.writes).toHaveLength(1);
  });
}, 90000);

it("recovers a lost draft acknowledgement once and rechecks the exam on browser Back and Forward", async () => {
  await fixture("/__blank", async (page, _, rpc, context) => {
    // Context routes run newest first. The store installed by setup commits
    // the answer, then falls through to this one-shot response failure.
    await context.route(saveUrl, route => route.abort("connectionreset"), { times: 1 });
    const db = await setup(page, rpc);
    const { attemptId } = db.get().assessmentDraft!;
    await page.goto(origin + "/continuing-education?view=learning");
    const resume = page.locator(".academy-record a").filter({ hasText: "Resume exam" });
    await resume.click();
    await question(page, 1).click();
    await page.getByRole("radio").nth(2).click();
    await page.locator(".ceu-save-status").filter({ hasText: "did not save" }).waitFor({ state: "attached" });
    expect(db.writes).toHaveLength(1);
    expect(db.writes[0]).toMatchObject({ revision: 2, action: { type: "examDraft", attemptId } });
    expect(db.get().assessmentDraft!.answers[1]).toBe(2);
    expect(db.get().revision).toBe(3);
    await retry(page).click();
    await page.locator(".ceu-save-status").filter({ hasText: "Answers saved" }).waitFor({ state: "attached" });
    expect(db.writes).toEqual([db.writes[0], db.writes[0]]);
    expect(db.get().revision).toBe(3);

    const prompts: string[] = [];
    page.on("dialog", dialog => { prompts.push(dialog.message()); return dialog.dismiss(); });
    await page.goBack();
    await resume.waitFor();
    const read = rpc.hold("ceu.myRecord", "a");
    await page.goForward();
    await read.reached();
    expect(await page.locator(".ceu-exam-question-card").count()).toBe(0);
    read.release();
    await page.locator(".ceu-exam-question-card").waitFor();
    expect(await question(page, 2).getAttribute("aria-current")).toBe("step");
    await question(page, 1).click();
    expect(await page.getByRole("radio").nth(2).isChecked()).toBe(true);
    expect(await retry(page).count()).toBe(0);
    expect(prompts).toEqual([]);
    expect(db.writes).toHaveLength(2);
    expect(db.get().attempts).toHaveLength(0);
  });
}, 90000);

it("discards offline answers and flags without replay or repeated prompts", async () => {
  await fixture("/__blank", async (page, _, rpc, context) => {
    const db = await setup(page, rpc);
    await page.goto(origin + player);
    await question(page, 0).click();
    await context.setOffline(true);
    await page.waitForFunction(() => !navigator.onLine);
    await page.getByRole("radio").nth(1).click();
    await page.locator(".ceu-flag-button.is-flagged").click();
    expect(await retry(page).isEnabled()).toBe(true);
    const prompts: string[] = [];
    page.on("dialog", dialog => { prompts.push(dialog.message()); return dialog.accept(); });
    await overview(page).click();
    await page.locator(".ceu-overview-shell").waitFor();
    const refresh = page.waitForResponse(response => response.url().includes("ceu.identity"));
    await context.setOffline(false);
    await refresh;
    await final(page).click();
    await question(page, 0).click();
    expect(await page.getByRole("radio").first().isChecked()).toBe(true);
    expect(await page.locator(".ceu-flag-button.is-flagged").isVisible()).toBe(true);
    expect(await retry(page).count()).toBe(0);
    expect(prompts).toHaveLength(1);
    expect(db.writes).toEqual([]);
  });
}, 90000);

it("keeps an answer through HTTP 500 and reconnect, saving it once on explicit retry", async () => {
  await fixture("/__blank", async (page, _, rpc, context) => {
    const db = await setup(page, rpc);
    const { attemptId } = db.get().assessmentDraft!;
    await page.goto(origin + player);
    await question(page, 0).click();
    await page.route(saveUrl, route => {
      const payload = route.request().postDataJSON();
      const failure = { error: superjson.serialize({
        message: "Temporary failure", code: -32603,
        data: { code: "INTERNAL_SERVER_ERROR", httpStatus: 500, path: "ceu.save" },
      }) };
      return route.fulfill({ status: 500, json: payload[0] ? [failure] : failure });
    }, { times: 1 });
    const failed = page.waitForResponse(response => response.url().includes("ceu.save") && response.status() === 500);
    const choice = page.getByRole("radio").nth(2);
    await choice.click();
    await failed;
    await page.locator(".ceu-save-status").filter({ hasText: "did not save" }).waitFor({ state: "attached" });
    await context.setOffline(true);
    await page.waitForFunction(() => !navigator.onLine);
    await retry(page).click();
    await page.locator(".ceu-save-status").filter({ hasText: "Reconnect and retry" }).waitFor({ state: "attached" });
    expect(await choice.isChecked()).toBe(true);
    const refresh = page.waitForResponse(response => response.url().includes("ceu.identity"));
    await context.setOffline(false);
    await refresh;
    await retry(page).waitFor();
    expect(await choice.isChecked()).toBe(true);
    expect(db.get().assessmentDraft!.answers[0]).toBe(0);
    expect(db.writes).toEqual([]);
    await retry(page).click();
    await page.locator(".ceu-save-status").filter({ hasText: "Answers saved" }).waitFor({ state: "attached" });
    expect(db.writes).toHaveLength(1);
    expect(db.writes[0]).toMatchObject({ revision: 2, action: { type: "examDraft", attemptId } });
    expect(db.get().assessmentDraft!.answers[0]).toBe(2);
    await page.reload();
    await question(page, 0).click();
    expect(await choice.isChecked()).toBe(true);
  });
}, 90000);

it("requires review before a second Chromium tab can replace a conflicting final-exam answer", async () => {
  await fixture("/__blank", async (page, other, rpc) => {
    const db = await setup(page, rpc);
    const { attemptId, manifest } = db.get().assessmentDraft!;
    const { choices } = ceuExamQuestions(course, manifest)[0];
    await Promise.all([page, other].map(async editor => {
      await editor.goto(origin + player);
      await question(editor, 0).click();
      expect(await editor.getByRole("radio").first().isChecked()).toBe(true);
    }));

    // The first save has committed, but its response is still in flight when
    // the second editor tries to save a different answer at the same revision.
    const ack = rpc.hold("ceu.save", "a");
    await page.getByRole("radio").nth(1).click();
    await ack.reached();
    const conflict = other.waitForResponse(response => response.url().includes("ceu.save") && response.status() === 409);
    const choice = other.getByRole("radio").nth(2);
    await choice.click();
    await conflict;
    const replace = other.getByRole("button", { name: "Replace conflicting answers with my edits" });
    await replace.waitFor();
    const comparison = await other.locator(".ceu-exam-review").textContent();
    expect(comparison).toContain(`here “${choices[2]}”, saved “${choices[1]}”`);
    expect(await choice.isChecked()).toBe(true);
    expect(await choice.isDisabled()).toBe(true);
    expect(await retry(other).count()).toBe(0);
    ack.release();
    await page.locator(".ceu-save-status").filter({ hasText: "Answers saved" }).waitFor({ state: "attached" });
    expect(db.writes.map(write => write.revision)).toEqual([2, 2]);
    expect(db.get().assessmentDraft!.answers[0]).toBe(1);
    expect(db.get().revision).toBe(3);

    await replace.click();
    await other.locator(".ceu-save-status").filter({ hasText: "Answers saved" }).waitFor({ state: "attached" });
    expect(db.writes.map(write => write.revision)).toEqual([2, 2, 3]);
    expect(db.writes[2].action).toMatchObject({ type: "examDraft", attemptId });
    expect(db.get().assessmentDraft!.answers[0]).toBe(2);
    expect(db.get().assessmentDraft!.flaggedQuestionIndexes).toEqual([0]);
    expect(db.get().attempts).toHaveLength(0);
    await page.reload();
    await question(page, 0).click();
    expect(await page.getByRole("radio").nth(2).isChecked()).toBe(true);
  });
}, 90000);

it("reviews a conflict, preserves unrelated answers and flags, and retries only against the latest revision", async () => {
  await fixture("/__blank", async (page, _, rpc) => {
    const db = await setup(page, rpc);
    await page.goto(origin + player);
    await question(page, 0).click();
    const { answers, attemptId } = db.get().assessmentDraft!;
    db.act({ type: "examDraft", attemptId, answers: answers.map((answer, i) => i === 2 ? 2 : answer), flaggedQuestionIndexes: [0, 2] });
    await page.getByRole("radio").nth(1).click();
    const keep = page.getByRole("button", { name: "Keep my edits and save" });
    await keep.waitFor();
    expect(await page.locator(".ceu-exam-review").innerText()).toContain("Question 3");
    expect(await page.getByRole("radio").nth(1).isChecked()).toBe(true);
    expect(await page.getByRole("radio").nth(1).isDisabled()).toBe(true);
    expect(db.writes.map(write => write.revision)).toEqual([2]);
    expect(await retry(page).count()).toBe(0);
    await keep.click();
    await page.locator(".ceu-save-status").filter({ hasText: "Answers saved" }).waitFor({ state: "attached" });
    expect(db.writes.map(write => write.revision)).toEqual([2, 3]);
    expect(db.get().assessmentDraft?.answers.slice(0, 3)).toEqual([1, null, 2]);
    expect(db.get().assessmentDraft?.flaggedQuestionIndexes).toEqual([0, 2]);
  });
}, 90000);

it("blocks stale retries when a conflict read fails, then offers the conflicting saved answer", async () => {
  await fixture("/__blank", async (page, _, rpc) => {
    const db = await setup(page, rpc);
    await page.goto(origin + player);
    await question(page, 0).click();
    const { answers, attemptId } = db.get().assessmentDraft!;
    db.act({ type: "examDraft", attemptId, answers: answers.map((a, i) => i === 0 ? 2 : a), flaggedQuestionIndexes: [] });
    await page.route("**/api/trpc/ceu.myRecord**", route => route.abort("failed"), { times: 1 });
    await page.getByRole("radio").nth(1).click();
    await page.getByRole("button", { name: "Retry loading saved record" }).click();
    await page.getByRole("button", { name: "Replace conflicting answers with my edits" }).waitFor();
    await page.getByRole("button", { name: "Use saved answers and flags" }).click();
    await expect.poll(() => page.getByRole("radio").nth(2).isChecked()).toBe(true);
    expect(await page.locator(".ceu-flag-button.is-flagged").count()).toBe(0);
    expect(db.writes).toHaveLength(1);
  });
}, 90000);

it("never transfers a rejected edit into another attempt", async () => {
  await fixture("/__blank", async (page, _, rpc) => {
    const db = await setup(page, rpc);
    await page.goto(origin + player);
    await question(page, 0).click();
    const { attemptId, manifest } = db.get().assessmentDraft!;
    db.act({ type: "exam", attemptId, answers: ceuExamQuestions(course, manifest).map(q => (q.correctIndex + 1) % 4) });
    db.act({ type: "beginExam" });
    await page.getByRole("radio").nth(1).click();
    await page.getByRole("button", { name: "Discard local changes and open current record" }).click();
    await page.locator(".ceu-overview-shell").waitFor();
    await final(page).click();
    await page.locator(".ceu-exam-question-card").waitFor();
    expect(await page.locator(".ceu-exam-question-card input:checked").count()).toBe(0);
    expect(db.writes).toHaveLength(1);
  });
}, 90000);

it("keeps the phone warning and Retry next to Next, and advances exactly one slide on success", async () => {
  await fixture("/__blank", async (page, _, rpc) => {
    const db = await setup(page, rpc, "lesson");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(origin + player);
    const slide = page.locator(".ceu-lesson-kicker");
    await slide.filter({ hasText: "Slide 2 of" }).waitFor();
    await page.route(saveUrl, route => route.abort("failed"), { times: 1 });
    await next(page).click();
    const alert = page.locator(".ceu-lesson-footer").getByRole("alert");
    await alert.waitFor();
    const box = await alert.boundingBox();
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height).toBeLessThanOrEqual(844);
    expect(await slide.innerText()).toContain("Slide 2 of");
    await alert.getByRole("button", { name: "Retry" }).click();
    await slide.filter({ hasText: "Slide 3 of" }).waitFor();
    expect(await alert.count()).toBe(0);
    expect(db.writes).toHaveLength(1);
  });
}, 90000);

it("waits for the current slide on Back from the catalogue", async () => {
  await fixture("/__blank", async (page, _, rpc) => {
    const db = await setup(page, rpc, "lesson");
    await page.goto(origin + player);
    const slide = page.locator(".ceu-lesson-kicker");
    await slide.filter({ hasText: "Slide 2 of" }).waitFor();
    await page.locator('.ceu-course-context-inner a[href="/continuing-education"]').click();
    await page.waitForURL(url => url.pathname === "/continuing-education");
    await slide.waitFor({ state: "detached" });
    for (const slideIndex of [2, 3]) db.act({ type: "slideProgress", moduleId, slideIndex });
    const read = rpc.hold("ceu.myRecord", "a");
    await page.goBack();
    await read.reached();
    expect(await next(page).count()).toBe(0);
    read.release();
    await slide.filter({ hasText: "Slide 4 of" }).waitFor();
  });
}, 90000);

it("submits one graded final on a double click while the response is delayed", async () => {
  await fixture("/__blank", async (page, _, rpc) => {
    const db = await setup(page, rpc, "complete");
    const { attemptId, answers } = db.get().assessmentDraft!;
    await page.goto(origin + player);
    await page.locator(".ceu-question-grid button").last().click();
    const prompts: string[] = [];
    page.on("dialog", dialog => { prompts.push(dialog.message()); return dialog.accept(); });
    const ack = rpc.hold("ceu.save", "a");
    const submit = page.getByRole("button", { name: "Submit exam" });
    await submit.dblclick();
    await ack.reached();
    expect(await submit.isDisabled()).toBe(true);
    expect(await page.locator(".ceu-result-hero").count()).toBe(0);
    ack.release();
    await page.locator(".ceu-result-hero").waitFor();
    expect(prompts).toEqual([expect.stringMatching(/submit your final exam/i)]);
    expect(db.writes).toEqual([{ revision: 2, action: { type: "exam", attemptId, answers } }]);
    expect(db.get().attempts).toHaveLength(1);
    expect(db.get().attempts[0]).toMatchObject({ id: attemptId, answers });
    expect(db.get().revision).toBe(3);
  });
}, 90000);

it("requires review and a new confirmation when final submission conflicts", async () => {
  await fixture("/__blank", async (page, _, rpc) => {
    const db = await setup(page, rpc, "complete");
    await page.goto(origin + player);
    await page.locator(".ceu-question-grid button").last().click();
    const { answers, attemptId } = db.get().assessmentDraft!;
    db.act({ type: "examDraft", attemptId, answers: answers.map((a, i) => i === 0 ? 1 : a), flaggedQuestionIndexes: [0] });
    const prompts: string[] = [];
    page.on("dialog", dialog => { prompts.push(dialog.message()); return dialog.accept(); });
    const submit = page.getByRole("button", { name: "Submit exam" });
    await submit.click();
    await page.getByRole("button", { name: "Use saved answers and flags" }).waitFor();
    expect(await submit.isDisabled()).toBe(true);
    expect(db.get().attempts).toHaveLength(0);
    await page.getByRole("button", { name: "Use saved answers and flags" }).click();
    await question(page, 0).click();
    expect(await page.getByRole("radio").nth(1).isChecked()).toBe(true);
    await page.locator(".ceu-question-grid button").last().click();
    await submit.click();
    await page.locator(".ceu-result-hero").waitFor();
    expect(db.writes.map(write => write.revision)).toEqual([2, 3]);
    expect(db.get().attempts[0].answers[0]).toBe(1);
    expect(prompts).toHaveLength(2);
  });
}, 90000);

it("clears a saved exam synchronously on persisted history restore as a guest", async () => {
  await fixture("/__blank", async (page, _, rpc, context) => {
    await setup(page, rpc);
    await page.goto(origin + player);
    await page.locator(".ceu-exam-question-card").waitFor();
    await context.addCookies([{ name: "fixture_academy", value: "guest", url: origin }]);
    expect(await page.evaluate(() => {
      window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
      return !document.querySelector(".ceu-exam-question-card");
    })).toBe(true);
    await page.getByRole("button", { name: "Open all lessons" }).click();
    await page.locator(".ceu-lesson-footer").waitFor();
    expect(rpc.calls.some(c => c.owner === "guest" && c.path === "ceu.identity")).toBe(true);
    expect(rpc.calls.filter(c => c.owner === "guest" && c.path === "ceu.myRecord")).toHaveLength(0);
  });
}, 90000);

it("hides a certificate synchronously on focus if the account changed without a notification", async () => {
  await fixture("/__blank", async (page, _, rpc, context) => {
    await setup(page, rpc, "certificate");
    await page.goto(origin + player);
    await page.locator("#ceu-certificate").waitFor();
    const previous = rpc.hold("ceu.myRecord", "a");
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await previous.reached();
    const read = rpc.hold("ceu.myRecord", "b");
    // Simulate both BroadcastChannel and storage events being unavailable.
    await context.addCookies([{ name: "fixture_academy", value: "b", url: origin }]);
    expect(await page.evaluate(() => {
      window.dispatchEvent(new Event("focus"));
      return !document.querySelector("#ceu-certificate, .ceu-certificate-actions")
        && !document.body.textContent?.includes("SYN-004");
    })).toBe(true);
    await read.reached();
    const stale = page.waitForResponse(response => response.url().includes("ceu.myRecord"));
    previous.release();
    await (await stale).finished();
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    expect(await page.locator("#ceu-certificate, .ceu-certificate-actions").count()).toBe(0);
    expect(await page.locator("body").textContent()).not.toContain("Synthetic Operator");
    read.release();
    await page.getByLabel("Your full name").waitFor();
    expect(await page.getByRole("button", { name: "Certificate", exact: true }).isDisabled()).toBe(true);
    expect(await page.locator("#ceu-certificate, .ceu-certificate-actions").count()).toBe(0);
  });
}, 90000);

it("preserves an unsaved edit and cursor after rechecking the same learner on visibility change", async () => {
  await fixture("/__blank", async (page, _, rpc) => {
    const db = await setup(page, rpc);
    await page.goto(origin + player);
    await question(page, 4).click();
    await page.route(saveUrl, route => route.abort("failed"), { times: 1 });
    await page.getByRole("radio").nth(2).click();
    await page.locator(".ceu-save-status").filter({ hasText: "did not save" }).waitFor({ state: "attached" });
    const read = rpc.hold("ceu.myRecord", "a");
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await read.reached();
    expect(await page.locator(".ceu-exam-question-card").count()).toBe(0);
    read.release();
    await retry(page).waitFor();
    expect(await question(page, 4).getAttribute("aria-current")).toBe("step");
    expect(await page.getByRole("radio").nth(2).isChecked()).toBe(true);
    expect(db.writes).toHaveLength(0);
    expect(rpc.calls.filter(call => call.path === "ceu.assessment")).toHaveLength(1);
    await retry(page).click();
    await retry(page).waitFor({ state: "detached" });
    expect(db.get().assessmentDraft!.answers[4]).toBe(2);
  });
}, 90000);
