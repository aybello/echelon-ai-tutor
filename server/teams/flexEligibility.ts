// Mirrors the operator's stored pass, never an email or id supplied in request input.
export type FlexOwner = { operatorUserId: number | null; invitedEmail: string | null };
export type FlexOperatorIdentity = { userId: number | null; email: string };

export function validFlexEmail(value: string | null | undefined): string {
  const email = value?.trim().toLowerCase() ?? "";
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? email : "";
}

export function validFlexUserId(value: number | null): value is number {
  return value !== null && Number.isSafeInteger(value) && value > 0;
}

// A direct assignment or completed OAuth link is authoritative. A stale
// invitation address must never let another session claim a linked pass.
export function ownsFlexLicence(row: FlexOwner, verified: FlexOperatorIdentity): boolean {
  if (row.operatorUserId !== null) {
    return validFlexUserId(verified.userId) && row.operatorUserId === verified.userId;
  }
  const email = validFlexEmail(verified.email);
  return !!email && validFlexEmail(row.invitedEmail) === email;
}

type FlexStatus = {
  status: string;
  revokedAt: Date | null;
  suspendedAt: Date | null;
};
export type FlexWindow = FlexStatus & {
  startsAt: Date | null;
  accessEndsAt: Date | null;
};

export function flexAccessActive(row: FlexWindow, now: Date): boolean {
  return row.status === "active" && row.revokedAt === null && row.suspendedAt === null &&
    row.startsAt instanceof Date && row.startsAt <= now &&
    row.accessEndsAt instanceof Date && row.accessEndsAt > now;
}

// Invitation/assignment may allow sign-in for onboarding but never study.
export function flexOnboardingOpen(row: FlexStatus & { activationDeadline: Date }, now: Date): boolean {
  return (row.status === "invited" || row.status === "assigned" || row.status === "unused") &&
    row.revokedAt === null && row.suspendedAt === null &&
    row.activationDeadline instanceof Date && row.activationDeadline > now;
}
