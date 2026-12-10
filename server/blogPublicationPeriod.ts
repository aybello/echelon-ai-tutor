export type PublishedBlogRecord = {
  tags: string | null;
  published?: number;
  publishedAt?: Date | null;
};

/** The existing weekly trigger runs on Monday at 14:00 UTC. */
export function blogPublicationPeriodStart(now: Date): Date {
  const start = new Date(now);
  start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
  start.setUTCHours(14, 0, 0, 0);
  if (start.getTime() > now.getTime()) start.setUTCDate(start.getUTCDate() - 7);
  return start;
}

export function publishedAutomatedPost<T extends PublishedBlogRecord>(posts: T[], now: Date): T | undefined {
  const start = blogPublicationPeriodStart(now).getTime();
  const end = now.getTime();
  return posts.find(post => {
    if (post.published !== 1 || !post.publishedAt
      || !post.tags?.split(",").some(tag => tag.trim() === "Automated Article")) return false;
    const publishedAt = new Date(post.publishedAt).getTime();
    return Number.isFinite(publishedAt) && publishedAt >= start && publishedAt <= end;
  });
}
