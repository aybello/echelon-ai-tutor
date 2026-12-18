import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { partnershipInquirySchema } from "@shared/partnershipInquiry";
import MunicipalProjectForm from "./MunicipalProjectForm";

const send = vi.hoisted(() => vi.fn());
vi.mock("@/lib/trpc", () => ({
  trpc: { contact: { partnership: { useMutation: () => ({ mutateAsync: send }) } } },
}));
vi.mock("@/lib/siteLanguage", () => ({ useT: () => (en: string) => en }));
vi.mock("react", async original => ({
  ...(await original<typeof import("react")>()),
  useId: () => "project-error",
  useState: (initial: unknown) => [initial, vi.fn()],
  useRef: (current: unknown) => ({ current }),
}));

afterEach(() => vi.unstubAllGlobals());

it("validates the actual project details and retries an unconfirmed request without creating a second receipt", async () => {
  vi.stubGlobal("React", React);
  const data = new FormData();
  data.set("name", "Sam Patel");
  data.set("email", "manager@example.test");
  data.set("organization", "Synthetic Utility");
  data.set("message", "short");
  vi.stubGlobal(
    "FormData",
    class {
      constructor() {
        return data;
      }
    }
  );
  vi.stubGlobal("HTMLElement", class {});
  const form = MunicipalProjectForm({
    projectType: "other",
    onProjectTypeChange: vi.fn(),
    options: [{ id: "other", label: "Other" }],
  });
  const submit = () =>
    form.props.onSubmit({ preventDefault() {}, currentTarget: { elements: { namedItem: () => null } } });
  await submit();
  data.set("message", "Help us plan a course.");
  data.set("website", "bot.example.test");
  await submit();
  expect(send).not.toHaveBeenCalled();
  data.delete("website");
  send
    .mockRejectedValueOnce(new Error("Response lost"))
    .mockRejectedValueOnce(new Error("Offline"))
    .mockResolvedValueOnce({ success: true, receiptId: 42 });
  await Promise.all([submit(), submit()]);
  expect(send).toHaveBeenCalledOnce();
  const first = partnershipInquirySchema.parse(send.mock.calls[0][0]);
  expect(first).toMatchObject({
    organization: "Synthetic Utility",
    partnershipType: "Municipal Utility",
    message: "Municipal project — Other (other)\n\nHelp us plan a course.",
  });
  await submit();
  expect(send.mock.calls[1][0]).toEqual(first);
  data.set("message", "Help us plan two courses.");
  await submit();
  expect(send.mock.calls[2][0].requestKey).not.toBe(first.requestKey);
  expect(send.mock.calls[2][0].message).toContain("two courses");
});
