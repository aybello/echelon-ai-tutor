import { formatQuestionBankAccessFeature } from "./questionBankInventory";

// Only use for courses with this fixed format. Regional WPI, OIT and Quebec forms differ.
export const STANDARD_THREE_HOUR_MOCK_FEATURE = "Timed mock exam (100 questions, 3 hours)";

const DEFAULT_OFFER_FEATURES = [
  "Timed mock exam",
  "AI Tutor explanations on every question",
  "Score history & module breakdown",
];

/**
 * Replaces the inventory claim at the top of a course offer with the current
 * bank metadata. Static page copy can otherwise drift as banks grow.
 */
export function buildAuthoritativeOfferFeatures(input: {
  courseLabel: string;
  totalQuestions?: number | null;
  suppliedFeatures?: string[];
}): string[] {
  const suppliedFeatures = input.suppliedFeatures ?? DEFAULT_OFFER_FEATURES;
  const tail = suppliedFeatures.filter((feature, index) => {
    if (index > 0) return true;

    const normalizedFeature = feature.toLowerCase();
    return !(normalizedFeature.includes("question") && normalizedFeature.includes("unlimited attempts"));
  });

  return [
    formatQuestionBankAccessFeature(input.courseLabel, input.totalQuestions ?? 0),
    ...tail,
  ];
}
