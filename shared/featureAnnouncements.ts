/** In-product discovery only. Public release history remains in changelog.list. */
export type FeatureAnnouncementAudience = "manager" | "learner";

export type FeatureAnnouncement = Readonly<{
  id: string;
  audience: FeatureAnnouncementAudience;
  active: boolean;
  available: boolean;
  startsAt: string;
  endsAt?: string;
  featureName: string;
  title: string;
  summary: string;
  details: string;
  reassurance: string;
  target: string;
  feedbackTarget: string;
}>;

export const TRAINING_DESK_ANNOUNCEMENT: FeatureAnnouncement = {
  id: "training-desk-v1",
  audience: "manager",
  active: true,
  // The component also requires an explicit deployment/organization availability
  // prop. This catalog entry alone must never advertise an unavailable workspace.
  available: true,
  startsAt: "2026-11-29T00:00:00.000Z",
  featureName: "Training Desk",
  title: "Give your team's training needs a clear next step",
  summary: "Try Training Desk from your team dashboard and tell us what would help your team.",
  details: "Explore Training Desk and share feedback on what would make it more useful for your team.",
  reassurance: "Training Desk is free initially. No surprise charges: we will ask before any future charges. Your paid course access does not change.",
  target: "/team?view=desk",
  feedbackTarget: "/team?view=desk#desk-feedback",
};

// Do not invent learner announcements before their availability is verified.
export const FEATURE_ANNOUNCEMENTS: readonly FeatureAnnouncement[] = [
  TRAINING_DESK_ANNOUNCEMENT,
];

/** Latest eligible announcement wins; invalid dates fail closed. */
export function selectFeatureAnnouncement({
  audience,
  available = true,
  now = Date.now(),
  announcements = FEATURE_ANNOUNCEMENTS,
}: {
  audience: FeatureAnnouncementAudience;
  available?: boolean;
  now?: number;
  announcements?: readonly FeatureAnnouncement[];
}): FeatureAnnouncement | null {
  if (!available || !Number.isFinite(now)) return null;
  return announcements
    .filter(announcement => {
      const start = Date.parse(announcement.startsAt);
      const end = announcement.endsAt === undefined ? Infinity : Date.parse(announcement.endsAt);
      return announcement.audience === audience && announcement.active && announcement.available
        && Number.isFinite(start) && !Number.isNaN(end) && start <= now && now < end;
    })
    .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt) || a.id.localeCompare(b.id))[0] ?? null;
}
