import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The AI Tutor outage was discovered through a customer review rather than an
 * alert. These tests lock in the probe behaviour that turns a silent tutor
 * failure into an owner alert.
 */

const ORIGINAL_ANTHROPIC_KEY = process.env.ANTHROPIC_API_KEY;
const ORIGINAL_FORGE_KEY = process.env.BUILT_IN_FORGE_API_KEY;
const ORIGINAL_FORGE_URL = process.env.BUILT_IN_FORGE_API_URL;

const jsonResponse = (body: unknown, status: number): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

const forgeOk = (model: string) =>
  jsonResponse({
    id: "forge_probe",
    created: 1,
    model,
    choices: [{ index: 0, message: { role: "assistant", content: "ready" }, finish_reason: "stop" }],
  }, 200);

const anthropicOk = () =>
  jsonResponse({
    id: "msg_probe",
    model: "claude-opus-4-5-20251101",
    content: [{ type: "text", text: "ready" }],
    stop_reason: "end_turn",
  }, 200);

const forgeExhausted = () =>
  jsonResponse({ code: 9, message: "your account has hit a usage exhausted" }, 412);

function urlOf(input: unknown): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.toString();
  return String(input);
}

describe("AI Tutor health probe", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("GEMINI_API_KEY", "");
    process.env.BUILT_IN_FORGE_API_KEY = "forge-test-key";
    process.env.BUILT_IN_FORGE_API_URL = "https://forge.example.test";
    process.env.ANTHROPIC_API_KEY = "anthropic-test-key";
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    if (ORIGINAL_ANTHROPIC_KEY === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = ORIGINAL_ANTHROPIC_KEY;
    if (ORIGINAL_FORGE_KEY === undefined) delete process.env.BUILT_IN_FORGE_API_KEY;
    else process.env.BUILT_IN_FORGE_API_KEY = ORIGINAL_FORGE_KEY;
    if (ORIGINAL_FORGE_URL === undefined) delete process.env.BUILT_IN_FORGE_API_URL;
    else process.env.BUILT_IN_FORGE_API_URL = ORIGINAL_FORGE_URL;
  });

  it("reports healthy when the primary provider answers", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => forgeOk("claude-opus-4-7")));
    const { checkTutorHealth } = await import("./tutorHealth");
    const result = await checkTutorHealth();

    expect(result.ok).toBe(true);
    expect(result.usedFallback).toBe(false);
    expect(result.error).toBeNull();
  });

  it("does not report a false outage when the primary provider substitutes a different model", async () => {
    // The primary provider routes to whichever model it chooses and returns
    // that model's name. An earlier model-name check wrongly read this as the
    // fallback carrying the tutor, which would have paged the owner for a
    // healthy system.
    vi.stubGlobal("fetch", vi.fn(async () => forgeOk("gpt-5.6-sol")));
    const { checkTutorHealth } = await import("./tutorHealth");
    const result = await checkTutorHealth();

    expect(result.ok).toBe(true);
    expect(result.usedFallback).toBe(false);
  });

  it("flags that the backup provider is carrying the tutor", async () => {
    vi.stubGlobal("fetch", vi.fn(async (input: unknown) =>
      urlOf(input).includes("forge") ? forgeExhausted() : anthropicOk()
    ));
    const { checkTutorHealth } = await import("./tutorHealth");
    const result = await checkTutorHealth();

    // Learners are still served, but this must not be reported as fully healthy.
    expect(result.ok).toBe(true);
    expect(result.usedFallback).toBe(true);
  });

  it("reports an outage when every provider fails", async () => {
    delete process.env.ANTHROPIC_API_KEY;
    vi.stubGlobal("fetch", vi.fn(async () => forgeExhausted()));
    const { checkTutorHealth } = await import("./tutorHealth");
    const result = await checkTutorHealth();

    expect(result.ok).toBe(false);
    expect(result.error).toBe("Tutor provider HTTP failure (412)");
    expect(result.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it("redacts the adapter validation error for a 200 with no choices", async () => {
    // Non-2xx failures are already sanitized by requireServiceSuccess. Here
    // invokeLLM throws its own plain Error and has no fallback to handle it.
    delete process.env.ANTHROPIC_API_KEY;
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse({ choices: [] }, 200)));
    const { checkTutorHealth } = await import("./tutorHealth");

    expect(await checkTutorHealth()).toMatchObject({ ok: false, error: "Unknown tutor failure" });
  });

  it("does not copy sensitive exception text into the diagnostic", async () => {
    vi.spyOn(await import("../_core/llm"), "invokeLLM")
      .mockRejectedValue(new Error("Synthetic account: probe@echelon.test"));
    const { checkTutorHealth } = await import("./tutorHealth");

    expect((await checkTutorHealth()).error).toBe("Unknown tutor failure");
  });

  it.each([
    { kind: "timeout", status: undefined, label: "Tutor provider timed out" },
    { kind: "http", status: 99, label: "Tutor provider HTTP failure" },
    { kind: "http", status: 600, label: "Tutor provider HTTP failure" },
    { kind: "http", status: 412.5, label: "Tutor provider HTTP failure" },
  ] as const)("formats $kind with status $status", async ({ kind, status, label }) => {
    const { OutboundError } = await import("../_core/outboundHttp");
    vi.spyOn(await import("../_core/llm"), "invokeLLM")
      .mockRejectedValue(new OutboundError("forge", kind, status));
    const { checkTutorHealth } = await import("./tutorHealth");

    expect((await checkTutorHealth()).error).toBe(label);
  });

  it("treats an empty answer as a failure rather than a healthy tutor", async () => {
    vi.stubGlobal("fetch", vi.fn(async () =>
      jsonResponse({
        id: "forge_probe",
        created: 1,
        model: "claude-opus-4-7",
        choices: [{ index: 0, message: { role: "assistant", content: "   " }, finish_reason: "stop" }],
      }, 200)
    ));
    const { checkTutorHealth } = await import("./tutorHealth");
    const result = await checkTutorHealth();

    expect(result.ok).toBe(false);
  });
});


describe("health probe follows the configured learner tutor provider", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("GEMINI_API_KEY", "synthetic-google-key");
    vi.stubEnv("BUILT_IN_FORGE_API_KEY", "synthetic-forge-key");
    vi.stubEnv("BUILT_IN_FORGE_API_URL", "https://forge.example.test");
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it("does not report an outage when the learner primary works and the shared provider fails", async () => {
    const fetchMock = vi.fn(async (input: unknown) => urlOf(input).includes("generativelanguage.googleapis.com")
      ? jsonResponse({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: "ready" }] } }] }, 200)
      : jsonResponse({}, 503));
    vi.stubGlobal("fetch", fetchMock);
    const { checkTutorHealth } = await import("./tutorHealth");
    expect(await checkTutorHealth()).toMatchObject({ ok: true, usedFallback: false, error: null });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(urlOf(fetchMock.mock.calls[0][0])).toContain("generativelanguage.googleapis.com");
  });

  it("keeps a primary safety refusal closed without invoking recovery or leaking its body", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ promptFeedback: { blockReason: "SAFETY", private: "synthetic-sensitive-marker" } }, 200));
    vi.stubGlobal("fetch", fetchMock);
    const { checkTutorHealth } = await import("./tutorHealth");
    const result = await checkTutorHealth();
    expect(result).toMatchObject({ ok: false, usedFallback: false, error: "Unknown tutor failure" });
    expect(JSON.stringify(result)).not.toContain("synthetic-sensitive-marker");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("reports degradation when the learner primary fails but the shared primary recovers", async () => {
    const fetchMock = vi.fn(async (input: unknown) => urlOf(input).includes("generativelanguage.googleapis.com")
      ? jsonResponse({}, 503) : forgeOk("synthetic-shared-model"));
    vi.stubGlobal("fetch", fetchMock);
    const { checkTutorHealth } = await import("./tutorHealth");
    expect(await checkTutorHealth()).toMatchObject({ ok: true, usedFallback: true, error: null });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
