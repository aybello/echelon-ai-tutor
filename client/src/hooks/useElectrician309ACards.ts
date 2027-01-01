import { useState } from "react";
import { trpc } from "@/lib/trpc";

/** The written 309A cards. The server sends their text only to pass holders, so they are never cached here. */
export function useElectrician309ACards() {
  const [accessToken] = useState<string | undefined>(() => {
    try { return localStorage.getItem("echelon_access_token") ?? undefined; } catch { return undefined; }
  });
  const query = trpc.flashcard.getWrittenCards.useQuery(
    { courseKey: "electrician-309a", accessToken },
    // The cards do not change during a visit. Loading them again on every return to the tab
    // could only interrupt the learner.
    { staleTime: 0, gcTime: 0, refetchOnMount: "always", refetchOnWindowFocus: false, refetchOnReconnect: false, retry: 2, retryDelay: 1500 },
  );
  return {
    cards: query.data?.cards ?? [],
    isLoading: query.isLoading,
    /** The server did not find a pass, so it sent no card text. */
    locked: query.data?.locked === true,
    /** Cards already on screen stay usable when a later refresh fails. */
    unavailable: query.data ? query.data.available === false : query.isError,
    retry: () => void query.refetch(),
  };
}

export type Electrician309ACard = ReturnType<typeof useElectrician309ACards>["cards"][number];
