import { createHmac } from 'node:crypto';

const domains = {
  guest: 'echelon:machinist-429a:guest:signing-key:v1',
  mock: 'echelon:machinist-429a:mock:signing-key:v1',
} as const;

export function courseSigningKey(purpose: keyof typeof domains, unavailable: () => Error): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret?.trim()) throw unavailable();
  const bytes = new TextEncoder().encode(secret);
  // Preserve existing supported tokens. Derivation adapts shorter roots to a
  // 32-byte key with domain separation; it does not increase their entropy.
  return bytes.byteLength >= 32 ? bytes : createHmac('sha256', bytes).update(domains[purpose]).digest();
}
