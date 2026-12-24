/** Independent reading and worked cases. Never a question bank, access key or timed form. */
export const pennsylvaniaPartOne = "pa-wastewater-treatment-part1-general";
export const pennsylvaniaTechnologies = [
  { id: "activated-sludge", subclass: 1, title: "Activated sludge" },
  { id: "fixed-film", subclass: 2, title: "Fixed film" },
  { id: "ponds", subclass: 3, title: "Ponds and lagoons" },
] as const;
export type PennsylvaniaTechnology = typeof pennsylvaniaTechnologies[number]["id"];

export function pennsylvaniaStudyHref(technology?: PennsylvaniaTechnology) {
  return `/us/practice/${pennsylvaniaPartOne}?country=US&state=PA` + (technology ? "&technology=" + technology : "");
}

export function pennsylvaniaStudySelection(search: string) {
  const params = new URLSearchParams(search);
  if (params.getAll("technology").length !== 1 ||
      params.getAll("state").some(state => state !== "PA") ||
      params.getAll("country").some(country => country !== "US")) return;
  return pennsylvaniaTechnologies.find(item => item.id === params.get("technology"));
}
