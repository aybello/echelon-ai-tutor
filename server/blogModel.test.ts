import { afterEach, describe, expect, it, vi } from "vitest";
import { BLOG_MODEL, BlogProviderError, blogResponseText, retrieveBlogResponse, submitBlogResponse } from "./blogModel";

const input = { instructions: "Test editor", input: "Fictional source data", maxOutputTokens: 2048,
  schema: { name: "test_blog", schema: { type: "object", properties: {}, additionalProperties: false } } };
const completed = { id: "resp_fixture", status: "completed" as const, model: "gpt-6.2-astra", reasoning: { effort: "max" },
  output: [{ type: "message", content: [{ type: "output_text", text: '{"ok":true}' }] }] };
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("blog direct model contract", () => {
  it("uses the requested Astra Max model, durable background responses and strict JSON", async () => {
    vi.stubEnv("OPENAI_CUSTOM_API_KEY", "test-only-blog-key");
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: "resp_fixture", status: "queued" })));
    vi.stubGlobal("fetch", fetch);
    await expect(submitBlogResponse(input)).resolves.toMatchObject({ status: "queued" });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("https://api.openai.com/v1/responses");
    expect(init.headers.authorization).toBe("Bearer test-only-blog-key");
    expect(JSON.parse(init.body)).toMatchObject({ model: BLOG_MODEL, background: true, store: true,
      reasoning: { effort: "max" }, max_output_tokens: 2048, text: { format: { type: "json_schema", strict: true } } });
  });
  it("retrieves a persisted response without submitting another paid request", async () => {
    vi.stubEnv("OPENAI_CUSTOM_API_KEY", "test-only-blog-key");
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify(completed)));
    vi.stubGlobal("fetch", fetch);
    expect(blogResponseText(await retrieveBlogResponse("resp_fixture"))).toBe('{"ok":true}');
    expect(fetch.mock.calls[0][0]).toBe("https://api.openai.com/v1/responses/resp_fixture");
    expect(fetch.mock.calls[0][1].method).toBe("GET");
  });
  it("rejects invalid response identifiers before making a request", async () => {
    const fetch = vi.fn(); vi.stubGlobal("fetch", fetch);
    await expect(retrieveBlogResponse("../other-resource")).rejects.toThrow("Invalid blog response");
    expect(fetch).not.toHaveBeenCalled();
  });
  it("fails closed on unexpected provider status", async () => {
    vi.stubEnv("OPENAI_CUSTOM_API_KEY", "test-only-blog-key");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: "resp_fixture", status: "unknown" }))));
    await expect(submitBlogResponse(input)).rejects.toMatchObject({ name: "BlogProviderError", kind: "schema_unexpected", service: "openai", status: 200 });
  });
  it.each([
    { id: "resp_fixture", status: "PRIVATE_PROVIDER_STATUS" },
    { id: "PRIVATE_RESPONSE_ID", status: "queued" },
    { id: "resp_fixture", status: "completed", output: [{ type: "message", content: [{ type: "output_text", text: { PRIVATE_FIELD: "PRIVATE_BODY" } }] }] },
  ])("discards schema issue values and paths rather than exposing raw Zod errors", async payload => {
    vi.stubEnv("OPENAI_CUSTOM_API_KEY", "PRIVATE_CREDENTIAL");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify(payload), { headers: { "x-private": "PRIVATE_HEADER" } }));
    vi.stubGlobal("fetch", fetch);
    const error = await submitBlogResponse(input).catch(error => error);
    expect(error).toBeInstanceOf(BlogProviderError);
    expect(error).toMatchObject({ kind: "schema_unexpected", status: 200 });
    expect(error).not.toHaveProperty("issues");
    expect(error).not.toHaveProperty("cause");
    expect(`${error.stack} ${JSON.stringify(error)} ${JSON.stringify(warn.mock.calls)}`).not.toContain("PRIVATE_");
    expect(fetch).toHaveBeenCalledOnce();
  });
  it("redacts malformed provider JSON before propagating a safe error", async () => {
    vi.stubEnv("OPENAI_CUSTOM_API_KEY", "PRIVATE_CREDENTIAL");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response('PRIVATE_BODY not JSON')));
    const error = await submitBlogResponse(input).catch(error => error);
    expect(error).toMatchObject({ service: "openai", kind: "invalid_json" });
    expect(`${error.stack} ${JSON.stringify(error)} ${JSON.stringify(warn.mock.calls)}`).not.toContain("PRIVATE_");
  });
  it("does not publish refused or incomplete text", () => {
    expect(() => blogResponseText({ ...completed, status: "incomplete" })).toThrow("not complete");
    expect(() => blogResponseText({ ...completed, output: [{ type: "message", content: [{ type: "refusal" }] }] })).toThrow("refused");
    expect(() => blogResponseText({ ...completed, output: [{ type: "message", content: [{ type: "refusal" }, { type: "output_text", text: "partial text" }] }] })).toThrow("refused");
  });
  it("makes no network request when a direct provider key is absent", async () => {
    vi.stubEnv("OPENAI_CUSTOM_API_KEY", ""); vi.stubEnv("OPENAI_API_KEY", "");
    const fetch = vi.fn(); vi.stubGlobal("fetch", fetch);
    await expect(submitBlogResponse(input)).rejects.toMatchObject({ name: "BlogProviderError", kind: "missing_credential", service: "openai" });
    expect(fetch).not.toHaveBeenCalled();
  });
  it("submits new work only to the exact requested Astra Max route", async () => {
    vi.stubEnv("OPENAI_CUSTOM_API_KEY", "test-only-blog-key");
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({id:"resp_fixture",status:"queued",model:"gpt-6.2-astra",reasoning:{effort:"max"}})));
    vi.stubGlobal("fetch", fetch);
    const response = await submitBlogResponse(input);
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject({model:"gpt-6.2-astra",reasoning:{effort:"max"}});
    expect(response).toMatchObject({model:"gpt-6.2-astra",reasoning:{effort:"max"}});
  });
  it.each([
    ["wrong model", {model:"gpt-6.1-sol",reasoning:{effort:"max"}}],
    ["wrong effort", {model:"gpt-6.2-astra",reasoning:{effort:"high"}}],
    ["missing metadata", {model:undefined,reasoning:undefined}],
  ])("rejects completed content with %s", (_label, metadata) => {
    expect(() => blogResponseText({...completed,...metadata})).toThrow();
  });
  it("retains a returned response ID even when routing metadata differs", async () => {
    vi.stubEnv("OPENAI_CUSTOM_API_KEY", "test-only-blog-key");
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({id:"resp_fixture_returned",status:"queued",model:"fixture-unexpected",reasoning:{effort:"high"}})));
    vi.stubGlobal("fetch", fetch);
    expect(await submitBlogResponse(input)).toMatchObject({id:"resp_fixture_returned",model:"fixture-unexpected",reasoning:{effort:"high"}});
    expect(fetch).toHaveBeenCalledOnce();
  });

});
