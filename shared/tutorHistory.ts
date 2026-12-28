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

// Session summaries have a separate wire limit from individual tutor turns.
export const AI_TUTOR_MAX_SESSION_MESSAGES = 40;

/** Keep complete exchanges together when trimming. A short session may also
 * include its introductory greeting or an unanswered learner question. */
export function boundTutorSession(messages: readonly TutorHistoryMessage[]): TutorHistoryMessage[] {
  if (messages.length <= AI_TUTOR_MAX_SESSION_MESSAGES &&
      messages.reduce((size, message) => size + message.content.length, 0) <= AI_TUTOR_MAX_CONVERSATION_CHARS) {
    return [...messages];
  }
  const kept: TutorHistoryMessage[] = [];
  let chars = 0;
  for (let i = messages.length - 1; i > 0; i--) {
    const question = messages[i - 1], answer = messages[i];
    if (answer.role !== "assistant" || question.role !== "user") continue;
    chars += question.content.length + answer.content.length;
    if (chars > AI_TUTOR_MAX_CONVERSATION_CHARS || kept.length + 2 > AI_TUTOR_MAX_SESSION_MESSAGES) break;
    kept.unshift(question, answer);
    i--;
  }
  return kept;
}

export function tutorSessionOwner(userId?: number | null, email?: string | null): string {
  return userId != null ? `user:${userId}` : email ? `email:${email.trim().toLowerCase()}` : "guest";
}
