import { defaults, type Chemical } from "@shared/dosing";

// Treat a bench result as an editable simulation input only. No query can set
// a plant pump, change stock, unlock a course or record a successful trial.
export function jarDose(params: URLSearchParams) {
  const values = params.getAll("jarDose");
  if (
    params.getAll("step").length !== 1 ||
    params.get("step") !== "alum" ||
    values.length !== 1 ||
    !/^[1-9]\d?$/.test(values[0])
  )
    return null;
  const dose = Number(values[0]);
  return dose <= 78 && dose % 3 === 0 ? dose : null;
}
export function stationStart(topic: Chemical, params: URLSearchParams) {
  const initial = defaults(topic);
  const dose = jarDose(params);
  return dose !== null && topic === "alum" ? { ...initial, dose } : initial;
}
