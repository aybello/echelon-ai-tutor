import type { FeatureAnnouncementAudience } from "@shared/featureAnnouncements";

export type AnnouncementPreference = {
  version: 1;
  seenAt?: number;
  dismissedAt?: number;
};

type PreferenceStorage = Pick<Storage, "getItem" | "setItem">;
const PREFIX = "echelon.feature-announcements.v1";

/** Identity is supplied by the server-backed parent, never read from storage. */
export function announcementScopeKey({
  audience,
  identityKey,
  organizationId,
}: {
  audience: FeatureAnnouncementAudience;
  identityKey?: string | null;
  organizationId?: string | number | null;
}): string | null {
  if (audience !== "manager" && audience !== "learner") return null;
  const identity = identityKey?.trim().toLowerCase();
  if (!identity) return null;
  const org = organizationId == null ? "" : String(organizationId).trim();
  if (audience === "manager" && !org) return null;
  if (typeof organizationId === "number" && (!Number.isSafeInteger(organizationId) || organizationId <= 0)) return null;
  // Each segment is separately encoded so separators cannot create collisions.
  // Encoding is namespacing, not encryption. Do not store credentials here.
  try {
    return `${PREFIX}:${audience}:${encodeURIComponent(identity)}:${org ? `org-${encodeURIComponent(org)}` : "account"}`;
  } catch {
    return null;
  }
}

export function announcementPreferenceKey(scope: string, announcementId: string): string {
  return `${scope}:${encodeURIComponent(announcementId)}`;
}

function browserStorage(): PreferenceStorage | undefined {
  // Both the getter and individual operations can throw in private contexts.
  return typeof window === "undefined" ? undefined : window.localStorage;
}

export function readAnnouncementPreference(
  key: string,
  storage?: PreferenceStorage,
): AnnouncementPreference {
  try {
    const value: unknown = JSON.parse((storage ?? browserStorage())?.getItem(key) ?? "null");
    if (!value || typeof value !== "object" || !("version" in value) || value.version !== 1) return { version: 1 };
    const record = value as Record<string, unknown>;
    const timestamp = (input: unknown) => typeof input === "number" && Number.isFinite(input) && input > 0 ? input : undefined;
    return { version: 1, seenAt: timestamp(record.seenAt), dismissedAt: timestamp(record.dismissedAt) };
  } catch {
    return { version: 1 };
  }
}

/** Best effort only: preferences and analytics must never prevent product use. */
export function writeAnnouncementPreference(
  key: string,
  preference: AnnouncementPreference,
  storage?: PreferenceStorage,
): boolean {
  try {
    const target = storage ?? browserStorage();
    if (!target) return false;
    target.setItem(key, JSON.stringify(preference));
    return true;
  } catch {
    return false;
  }
}

/** Own one guard per mounted identity scope, not a global or persisted counter. */
export function createAnnouncementViewGuard() {
  const exposed = new Set<string>();
  return (announcementId: string): boolean => {
    if (exposed.has(announcementId)) return false;
    exposed.add(announcementId);
    return true;
  };
}
