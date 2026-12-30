import { createContext } from "react";

/**
 * The route's mounted useQuizSession owns strict identity verification and
 * removes private descendants while it is pending. This only lets a remounted
 * tutor observe those same queries without starting another mount refetch;
 * it is not an identity, access decision, or permission to render private UI.
 * Standalone tutors and legacy quiz routes must retain mount verification.
 */
export const PracticeIdentityVerificationOwned = createContext(false);
