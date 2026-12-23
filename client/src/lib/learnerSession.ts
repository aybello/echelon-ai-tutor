/**
 * What this browser remembers after a verified email sign-in. The server still
 * decides access on every request; these values prefill the email and let study
 * tools send the signed token. Every sign-in form must save the same set, or a
 * learner who signed in on one page looks like a new visitor on another.
 */
export interface VerifiedSignIn {
  sessionKind?: "assessment-only" | "verified-email";
  email: string;
  accessToken?: string | null;
  unlockedExamTypes?: readonly string[];
  purchasedProductKeys?: readonly string[];
}

export function rememberLearnerSignIn(data: VerifiedSignIn): void {
  // Applicants hold a single-purpose cookie and no learner state.
  if (data.sessionKind === "assessment-only") return;
  try {
    const email = data.email.trim().toLowerCase();
    localStorage.setItem("echelon_trial_email", email);
    localStorage.setItem("echelon_subscription_email", email);
    localStorage.setItem("echelon_trial_unlocked", "true");
    if (data.accessToken) localStorage.setItem("echelon_access_token", data.accessToken);
    if (data.unlockedExamTypes?.length) localStorage.setItem("echelon_subscription_exam_types", JSON.stringify(data.unlockedExamTypes));
    if (data.purchasedProductKeys?.length) localStorage.setItem("echelon_purchased_products", JSON.stringify(data.purchasedProductKeys));
  } catch { /* The session cookie works without local storage. */ }
}
