import { quebecWastewaterBank } from "@shared/quebecWastewater";
import { QUEBEC_STUDY_BANKS } from "@shared/quebecStudyBanks";
import { IDENTITY_CHANGE_EVENT_KEY, watchIdentityChangeNonces } from "@shared/identityChange";

const TOKEN = "echelon_access_token";
const MARKER = "echelon.qc-mock.scope.v1";
const courses = QUEBEC_STUDY_BANKS.map(bank => bank.courseKey);

export function pruneQcMockDrafts(course: string, keep: string | null = null): void {
  if (!courses.some(key => key === course)) return;
  const prefix = `echelon.mock.v1:${course}:`;
  // Another pathway can have an unfinished attempt for the same verified
  // owner. Keep only exact sibling keys. Loss of access still clears all.
  const allowed = new Set(keep ? [keep] : []);
  const bank = quebecWastewaterBank(course);
  if (bank && keep?.startsWith(prefix)) {
    const [profile, owner, ...extra] = keep.slice(prefix.length).split(":");
    if (!extra.length && /^[a-f0-9]{64}$/.test(owner) && bank.profiles.some(p => p.id === profile)) {
      for (const p of bank.profiles) allowed.add(prefix + p.id + ":" + owner);
    }
  }
  try {
    for (let i = sessionStorage.length - 1; i >= 0; --i) {
      const key = sessionStorage.key(i);
      if (key?.startsWith(prefix) && !allowed.has(key)) sessionStorage.removeItem(key);
    }
  } catch { /* A browser may disable tab storage. */ }
}
const pruneQuebecDrafts = () => { for (const course of courses) pruneQcMockDrafts(course); };

type Snapshot = { token: string | null; hint: string | null };
let previous: Snapshot | undefined;
let recording = Promise.resolve();

/** Compare raw credentials only in memory. Across documents compare a per-tab,
 * one-way marker: neither the marker nor the change hint can authorize a read. */
export function reconcileQcMockCredential(): Promise<void> {
  let next: Snapshot;
  try { next = { token: localStorage.getItem(TOKEN), hint: localStorage.getItem(IDENTITY_CHANGE_EVENT_KEY) }; }
  catch { return recording; }
  if (previous && next.token === previous.token && next.hint === previous.hint) return recording;
  const cold = !previous;
  previous = next;
  if (!cold) pruneQuebecDrafts(); // Synchronous, including before a mounted mock's new check.
  recording = (async () => {
    try {
      const bytes = new TextEncoder().encode(JSON.stringify([MARKER, next.token, next.hint]));
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      if (previous !== next) return; // Never commit an older async comparison.
      const marker = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
      const saved = sessionStorage.getItem(MARKER);
      if (cold && saved !== null && marker !== saved) pruneQuebecDrafts();
      sessionStorage.setItem(MARKER, marker);
    } catch { /* Live comparison and verified-owner pruning still apply. */ }
  })();
  return recording;
}

let stop: (() => void) | undefined;
export function startQcMockDraftWatcher(): () => void {
  if (stop) return stop;
  const sync = () => { void reconcileQcMockCredential(); };
  const storage = (event: StorageEvent) => { if (event.key === null || event.key === TOKEN) sync(); };
  const unwatch = watchIdentityChangeNonces(nonce => {
    // If publication to storage failed, a channel-only cookie-change hint
    // still invalidates drafts. Otherwise the snapshot deduplicates with polling.
    try { if (localStorage.getItem(IDENTITY_CHANGE_EVENT_KEY) !== nonce) pruneQuebecDrafts(); }
    catch { pruneQuebecDrafts(); }
    sync();
  });
  sync();
  window.addEventListener("storage", storage);
  window.addEventListener("focus", sync);
  window.addEventListener("pageshow", sync);
  const timer = window.setInterval(sync, 250);
  stop = () => {
    window.clearInterval(timer);
    window.removeEventListener("pageshow", sync);
    window.removeEventListener("focus", sync);
    window.removeEventListener("storage", storage);
    unwatch();
    stop = undefined;
  };
  return stop;
}
