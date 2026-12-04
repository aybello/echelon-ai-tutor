/**
 * Convert LaTeX delimiters commonly returned by the tutor into the
 * Markdown math delimiters understood by remark-math and Streamdown.
 *
 * The formula contents are left unchanged. Existing dollar-delimited math
 * is also left unchanged.
 */
// Copy backslash pairs verbatim when looking for an opener. Inside a match,
// step over escaped characters as units when looking for the closer.
const DISPLAY_MATH_OR_BACKSLASH_PAIR = /\\\\|\\\[((?:[^\\]|\\[\s\S])*?)\\\]/g;
const LATEX_INLINE_MATH = /\\\(([\s\S]*?)\\\)/g;

export function normalizeTutorMath(content: string): string {
  return content
    .replace(
      DISPLAY_MATH_OR_BACKSLASH_PAIR,
      (match, expression: string | undefined) =>
        expression === undefined ? match : `$$\n${expression.trim()}\n$$`,
    )
    .replace(
      LATEX_INLINE_MATH,
      (_, expression: string) => `$${expression.trim()}$`,
    );
}
