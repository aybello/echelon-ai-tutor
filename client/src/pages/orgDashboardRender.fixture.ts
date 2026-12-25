import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

// Keep the real certificate panel mounted. Its scoped mutations use the
// QueryClient and the imperative tRPC client even in a read-only render.
export function renderDashboardMarkup(dashboard: ReactElement) {
  const client = new QueryClient();
  try {
    return renderToStaticMarkup(createElement(QueryClientProvider, { client }, dashboard));
  } finally {
    client.clear();
  }
}

export function certificateRenderClient() {
  const operations = [
    "create", "update", "remove", "renew", "importCsv", "setWorkflow",
    "uploadEvidence", "reviewEvidence", "deleteEvidence",
  ];
  return {
    certificates: Object.fromEntries(operations.map(name => [name, {
      mutate() { throw new Error(`Unexpected certificate write during render: ${name}`); },
    }])),
  };
}
