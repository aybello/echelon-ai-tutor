import { REFERRAL_CODE_PATTERN } from "@shared/referral";

const key = "echelon.referral";
let pageCode: string | null = null;

/** The fragment stays out of HTTP requests. Strip it before analytics start.
 * A referral is only a public invitation. Email, verification and eligibility
 * are never stored as part of the offer. */
export function captureReferral(): string | null {
  if (typeof window === "undefined") return null;
  const { pathname, search, hash } = window.location;
  if (hash.startsWith("#ref=")) {
    const code = hash.slice(5);
    try { window.history.replaceState(window.history.state, "", pathname + search); } catch { /* restricted history */ }
    if (!REFERRAL_CODE_PATTERN.test(code) || pathname === "/purchase-success") {
      forgetReferral();
      return null;
    }
    try { window.sessionStorage.setItem(key, code); pageCode = null; } catch { pageCode = code; }
    return code;
  }
  if (pathname === "/purchase-success") {
    forgetReferral();
    return null;
  }
  try {
    const saved = pageCode ?? window.sessionStorage.getItem(key);
    return saved && REFERRAL_CODE_PATTERN.test(saved) ? saved : null;
  } catch { return pageCode; }
}

export function forgetReferral() {
  pageCode = null;
  try { window.sessionStorage.removeItem(key); } catch { /* storage unavailable */ }
}
