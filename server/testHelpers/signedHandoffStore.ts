import { TRPCError } from "@trpc/server";
import type { SignedHandoffStore } from "../signedMockHandoff";

// Test-only transaction boundary. Exercise the real authority, locks, signatures,
// request schema and grading without live identities or a database connection.
export function memorySignedStore() {
  type Row = Parameters<SignedHandoffStore["insert"]>[0];
  const rows = new Map<string, Row>();
  let tail = Promise.resolve();
  const store: SignedHandoffStore = {
    async available() {
      return true;
    },
    async insert(row) {
      if (rows.has(row.sessionId)) throw new Error("duplicate attempt");
      rows.set(row.sessionId, row);
    },
    async locked(scope, selector, apply) {
      const previous = tail;
      let release!: () => void;
      tail = new Promise<void>(resolve => {
        release = resolve;
      });
      await previous;
      try {
        const row = [...rows.values()]
          .filter(
            r =>
              r.scope === scope &&
              ("id" in selector
                ? r.sessionId === selector.id
                : r.expiresAt > Date.now() &&
                  !!r.receipt &&
                  (r.device === null || r.device === selector.receiver))
          )
          .sort(
            (a, b) =>
              Number(!!b.device) - Number(!!a.device) || b.savedAt - a.savedAt
          )[0];
        if (!row)
          throw new TRPCError({
            code: "id" in selector ? "CONFLICT" : "NOT_FOUND",
          });
        const { value, update } = await apply(row);
        if (update) Object.assign(row, update);
        return value;
      } finally {
        release();
      }
    },
  };
  return { store, rows };
}
