// Match the API's five-year duration, including the last day and local DST.
export function trainingPeriod(from: string, to: string) {
  const start = new Date(from + "T00:00:00");
  const end = new Date(to + "T23:59:59");
  const span = end.getTime() - start.getTime();
  if (!Number.isFinite(span)) return { error: "Choose a start and end date." } as const;
  if (span < 0) return { error: "Choose an end date on or after the start date." } as const;
  if (span > 5 * 365 * 86400000) return { error: "Choose a period of five years or less." } as const;
  return { input: { from: start, to: end } } as const;
}
