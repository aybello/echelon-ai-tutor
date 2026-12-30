/**
 * A jobs search lives in the page address, so it can be bookmarked, shared and
 * reached again with Back. This is plain filtering state, never access or identity.
 */
export type JobsQuery = { keyword: string; location: string; province: string | null; page: number };

const MAX_TEXT = 100;

/** The search an address asks for. Anything missing or malformed means the full list. */
export function readJobsQuery(search: string, provinces: readonly (string | null)[]): JobsQuery {
  const params = new URLSearchParams(search);
  // A repeated field is ambiguous, so it is ignored instead of guessed.
  const one = (name: string) => {
    const all = params.getAll(name);
    return all.length === 1 ? all[0].trim().slice(0, MAX_TEXT) : "";
  };
  const wanted = one("province").toLowerCase();
  const province = provinces.find(value => value !== null && value.toLowerCase() === wanted) ?? null;
  const page = /^[1-9]\d{0,3}$/.test(one("page")) ? Number(one("page")) : 1;
  return { keyword: one("q"), location: one("where"), province, page };
}

/** The address for a search. Unrelated parts of the address, such as campaign tags, are kept. */
export function jobsQueryHref(path: string, search: string, query: JobsQuery): string {
  const params = new URLSearchParams(search);
  const set = (name: string, value: string) => {
    if (value) params.set(name, value);
    else params.delete(name);
  };
  set("q", query.keyword.trim().slice(0, MAX_TEXT));
  set("where", query.location.trim().slice(0, MAX_TEXT));
  set("province", query.province ?? "");
  set("page", query.page > 1 ? String(query.page) : "");
  const text = params.toString();
  return text ? `${path}?${text}` : path;
}
