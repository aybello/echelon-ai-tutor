export const REFUND_CONTACT_EMAIL = "abello@echeloninstitute.ca";
export const REFUND_WINDOW_DAYS = 7;
export const INDIVIDUAL_REFUND_QUESTION_LIMIT = 50;

export const INDIVIDUAL_REFUND_SUMMARY =
  "First-time Individual Exam Pass purchases are eligible for a full refund when requested within 7 days of purchase and fewer than 50 questions have been completed.";

export const TEAM_REFUND_SUMMARY =
  "Teams purchases are eligible for a full refund when requested within 7 days of purchase and no operator seat or Course Pass has been assigned or activated.";

export const REFUND_POLICY_SUMMARY = `${INDIVIDUAL_REFUND_SUMMARY} ${TEAM_REFUND_SUMMARY}`;

/** French wording of the same policy, built from the same limits. */
export const INDIVIDUAL_REFUND_SUMMARY_FR =
  `Un premier achat d'un laissez-passer d'examen individuel est entièrement remboursable si la demande est faite dans les ${REFUND_WINDOW_DAYS} jours suivant l'achat et que moins de ${INDIVIDUAL_REFUND_QUESTION_LIMIT} questions ont été complétées.`;

export const TEAM_REFUND_SUMMARY_FR =
  `Un achat Équipes est entièrement remboursable si la demande est faite dans les ${REFUND_WINDOW_DAYS} jours suivant l'achat et qu'aucune licence d'opérateur ni aucun laissez-passer de cours n'a été attribué ou activé.`;
