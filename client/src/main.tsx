import { createAppTrpcLinks } from "@/lib/trpcLinks";
import { captureReferral } from "@/lib/referralOffer";
import { startPrivacyAnalytics } from "@/lib/privacyAnalytics";
import { enableFontStylesheet } from "@/lib/fontStylesheet";
import { watchOtherTabLogout } from "@/lib/logout";
import { startQcMockDraftWatcher } from "@/lib/qcMockDrafts";
import { trpc } from "@/lib/trpc";
import { clearLegacyQuestionCaches } from "@/lib/clearLegacyQuestionCaches";
import { installChunkLoadRecovery } from "@/lib/chunkRecovery";
import { UNAUTHED_ERR_MSG } from '@shared/const';
import { matchMutation, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getMutationKey, getQueryKey } from "@trpc/react-query";
import { TRPCClientError } from "@trpc/client";
import { createRoot } from "react-dom/client";
import App from "./App";
import { getLoginUrl } from "./const";
import "./index.css";
import "./mobile-layout-repairs.css";

installChunkLoadRecovery(window);
captureReferral();
startPrivacyAnalytics(window, document);
enableFontStylesheet(document);

const queryClient = new QueryClient();
watchOtherTabLogout(queryClient);
startQcMockDraftWatcher();
try { clearLegacyQuestionCaches(localStorage); } catch { /* storage unavailable */ }

const redirectToLoginIfUnauthorized = (error: unknown) => {
  if (!(error instanceof TRPCClientError)) return;
  if (typeof window === "undefined") return;

  const isUnauthorized = error.message === UNAUTHED_ERR_MSG;

  if (!isUnauthorized) return;

  // Echelon Command is a public competition demo. Optional account features
  // must never turn an incidental 401 into a page-level login redirect.
  if (window.location.pathname === "/command") return;

  window.location.href = getLoginUrl();
};

queryClient.getQueryCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "error") {
    const error = event.query.state.error;
    redirectToLoginIfUnauthorized(error);
    console.error("[API Query Error]", error);
  }
});

// Both direct answers and durable retries use this mutation. Refresh only
// after the server confirms a save, including when the learner has gone back.
const attemptKey = getMutationKey(trpc.quiz.logAttempt);
queryClient.getMutationCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "success" &&
    (event.action.data as { success?: boolean } | undefined)?.success &&
    matchMutation({ mutationKey: attemptKey, exact: true }, event.mutation)) {
    void queryClient.invalidateQueries({queryKey: getQueryKey(trpc.dashboard)});
  }
  if (event.type === "updated" && event.action.type === "error") {
    const error = event.mutation.state.error;
    redirectToLoginIfUnauthorized(error);
    console.error("[API Mutation Error]", error);
  }
});

const trpcClient = trpc.createClient({
  links: createAppTrpcLinks(),
});

createRoot(document.getElementById("root")!).render(
  <trpc.Provider client={trpcClient} queryClient={queryClient}>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </trpc.Provider>
);
