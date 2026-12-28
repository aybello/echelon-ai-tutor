// Cache only an opaque request ID and fingerprint in this tab. Lost responses
// can be retried after a reload without persisting the buyer, cart or OTP.
const storageKey = "echelon.usFlex.attempt";
const lifetime = 20 * 60 * 60 * 1000;

export async function usFlexAttempt(signature: string) {
  const id = crypto.randomUUID();
  try {
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(signature));
    const fingerprint = Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, "0")).join("");
    const previous = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
    if (previous?.fingerprint === fingerprint && previous.expires > Date.now() &&
        /^[0-9a-f-]{36}$/.test(previous.id)) return previous.id as string;
    sessionStorage.setItem(storageKey, JSON.stringify({ fingerprint, id, expires: Date.now() + lifetime }));
  } catch { /* In-memory retry works when browser storage is blocked. */ }
  return id;
}

export function recordUsFlexOrder(id: string, orderId: number) {
  try {
    const attempt = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
    if (attempt?.id === id) sessionStorage.setItem(storageKey, JSON.stringify({ ...attempt, orderId }));
  } catch { /* Payment and entitlement checks are server-side. */ }
}

export function finishUsFlexOrder(orderId: number) {
  try {
    const attempt = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
    if (attempt?.orderId === orderId) sessionStorage.removeItem(storageKey);
  } catch { /* A confirmed order must remain accessible without storage. */ }
}

// A shared browser can need a fresh manager login after checkout. Preserve
// only this order's unexpired retry ID, never the previous buyer or cart.
export function pendingFlexRetry(next: string) {
  const match = /^\/team\?flex_order_id=([1-9]\d{0,15})&session_id=cs_[A-Za-z0-9_]{1,250}$/.exec(next);
  if (!match || !Number.isSafeInteger(Number(match[1]))) return;
  try {
    const { id, fingerprint, expires, orderId } = JSON.parse(sessionStorage.getItem(storageKey) || "{}");
    if (orderId !== Number(match[1]) || typeof expires !== "number" || expires <= Date.now() ||
        typeof id !== "string" || !/^[0-9a-f-]{36}$/.test(id) ||
        typeof fingerprint !== "string" || !/^[0-9a-f]{64}$/.test(fingerprint)) return;
    return () => {
      try {
        if (sessionStorage.getItem(storageKey) === null) {
          sessionStorage.setItem(storageKey, JSON.stringify({ orderId, id, fingerprint, expires }));
        }
      } catch { /* Server checks remain authoritative. */ }
    };
  } catch { return; }
}
