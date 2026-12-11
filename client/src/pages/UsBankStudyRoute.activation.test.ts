import { beforeEach, describe, expect, it, vi } from "vitest";
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import UsBankStudyRoute from "./UsBankStudyRoute";

let courseKey = "ca-wastewater-treatment";
vi.mock("wouter", () => ({ useParams: () => ({ courseKey }) }));
vi.mock("@/hooks/useQuestionBank", () => ({ useMockExamMetadata: () => ({ isLoading: false, dbUnavailable: false }), useQuestionBank: vi.fn() }));
vi.mock("@/components/MockExamShell", () => ({ default: ({ stream }: { stream: string }) => createElement("div", { "data-stream": stream }) }));
beforeEach(() => vi.stubGlobal("React", React));

describe("activated practice mock stream", () => {
  it.each([
    ["ca-wastewater-treatment", "wastewater"],
    ["abc-wastewater-collection", "wastewater"],
    ["de-water-treatment", "water"],
  ])("passes the correct stream for %s", (key, stream) => {
    courseKey = key;
    expect(renderToStaticMarkup(createElement(UsBankStudyRoute, { tool: "mock" }))).toContain(`data-stream="${stream}"`);
  });
});
