/** The on-screen letter follows the displayed order, never a stored prefix. */
export function practiceOptionText(option: string): string {
  return option.replace(/^[A-Da-d][.):]\s*/, "");
}
