/** Legacy recovery email delivery must not prevent a verified payment settling. */
export const FLEX_PAYABLE_STATES = ["pending", "recovery_sent"] as const;

export function isFlexPayableState(status: string): boolean {
  return (FLEX_PAYABLE_STATES as readonly string[]).includes(status);
}
