/** Transport/prompt bounds shared by tutor clients and the defensive server path.
 * Displayed and saved transcripts must not be trimmed to these request limits.
 */
export const AI_TUTOR_MAX_HISTORY_MESSAGES = 20;
export const AI_TUTOR_MAX_CONVERSATION_CHARS = 40_000;

export type TutorHistoryMessage = { role: "user" | "assistant"; content: string };

/** Keep the newest contiguous history, always retaining the latest learner turn.
 * Individual message validation remains the server schema's responsibility.
 */
export function boundTutorHistory(
  messages: readonly TutorHistoryMessage[],
  limits: { maxMessages?: number; maxChars?: number } = {},
): TutorHistoryMessage[] {
  const maxMessages = limits.maxMessages ?? AI_TUTOR_MAX_HISTORY_MESSAGES;
  const maxChars = limits.maxChars ?? AI_TUTOR_MAX_CONVERSATION_CHARS;
  const kept: TutorHistoryMessage[] = [];
  let total = 0;
  for (let index = messages.length - 1; index >= 0; index--) {
    const message = messages[index];
    const length = message.content.length;
    if (kept.length > 0 && (kept.length >= maxMessages || total + length > maxChars)) break;
    kept.unshift(message);
    total += length;
  }
  return kept;
}
