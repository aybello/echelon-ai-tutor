import type { Paper } from "../../client/src/powerEngineering/papers";
export type PracticeGrant = Readonly<{
  site: "CA";
  owner: string;
  paper: Paper;
  version: string;
  mode: "preview" | "paid";
}>;

export function nonblank(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

// Reproduce the reviewed selection independently of row order. Check the
// pinned list against it, never refill a preview after filtering or on retry.
const previewSize = 15;
function previewOrder(items: readonly { id: string; topic: string }[]) {
  const groups = new Map<string, string[]>();
  for (const { id, topic } of [...items].sort((a, b) =>
    a.id < b.id ? -1 : a.id > b.id ? 1 : 0
  )) {
    const group = groups.get(topic) ?? [];
    group.push(id);
    groups.set(topic, group);
  }
  const rows = [...groups.values()];
  // Sample evenly across the ordered topic groups, then take one per
  // group at a time when the paper has fewer topics than preview places.
  const chosen =
    rows.length > previewSize
      ? Array.from(
          { length: previewSize },
          (_, i) => rows[Math.floor(((i + 0.5) * rows.length) / previewSize)]
        )
      : rows;
  const ids: string[] = [];
  for (let depth = 0; depth < previewSize; depth++) {
    for (const group of chosen) {
      if (group[depth]) ids.push(group[depth]);
      if (ids.length === previewSize) return ids;
    }
  }
  throw new Error("Incomplete practice preview");
}

// Only the two server adapters call this with validated rows. Both formats
// have one ordered preview per paper, regardless of session or activity.
export function practiceScope<T extends { id: string; topic: string }>(
  paper: Paper,
  version: string,
  all: readonly T[],
  previewIds: readonly string[]
) {
  const byId = new Map(all.map(q => [q.id, q]));
  if (byId.size !== all.length) throw new Error("Duplicate practice item");
  const expected = previewOrder(all);
  if (
    !Array.isArray(previewIds) ||
    previewIds.length !== previewSize ||
    expected.some((id, i) => id !== previewIds[i])
  )
    throw new Error("Mismatched practice preview");
  const preview = expected.map(id => byId.get(id)!);
  const permitted = new Set(expected);
  function scope(grant: PracticeGrant) {
    if (
      grant?.site !== "CA" ||
      !nonblank(grant.owner) ||
      grant.paper !== paper ||
      grant.version !== version ||
      (grant.mode !== "paid" && grant.mode !== "preview")
    )
      throw new Error("Unavailable practice scope");
    return grant.mode;
  }
  function requireItem(grant: PracticeGrant, id: string) {
    const mode = scope(grant);
    if (!(mode === "paid" ? byId : permitted).has(id))
      throw new Error("Unavailable practice item");
  }

  function rows(grant: PracticeGrant) {
    return scope(grant) === "paid" ? all : preview;
  }
  return {
    paper,
    version,
    ids: [...byId.keys()],
    requireItem,
    rows,
    rowIds(grant: PracticeGrant) {
      return rows(grant).map(q => q.id);
    },
  };
}
