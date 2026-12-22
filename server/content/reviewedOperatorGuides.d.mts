export interface ReviewedGuide {
  slug: string;
  title: string;
  excerpt: string;
  metaTitle: string;
  metaDescription: string;
  readingTimeMinutes: number;
  content: string;
}
export const reviewedOperatorGuides: ReviewedGuide[];
export function reviewedGuide(slug: string): ReviewedGuide;
