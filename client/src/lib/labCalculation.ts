function finiteInput(value: string): number | null {
  if (!value.trim()) return null;
  const parsed = Number(value);
  if (parsed === 0 && /[1-9]/.test(value.split(/[eE]/)[0])) return null;
  return Number.isFinite(parsed) ? parsed : null;
}

// Subtract measurements in common decimal units before taking a ratio.
// For example, (10.7 − 10) / 1 becomes (107 − 100) / 10, avoiding a
// spurious rejection at the inclusive 70% limit. Do not round to a display
// precision to decide whether a result passes.
function commonUnits(...values: number[]) {
  const parts = values.map(value => {
    const [mantissa, exponent = "0"] = String(value).split("e");
    const places = (mantissa.split(".")[1]?.length ?? 0) - Number(exponent);
    return { digits: mantissa.replace(".", ""), places };
  });
  const precision = Math.max(...parts.map(part => part.places));
  const scaled = parts.map(({ digits, places }) => Number(`${digits}e${precision - places}`));
  return scaled.every(Number.isSafeInteger) ? scaled : values;
}

const RPD_MAX = 20;
const RECOVERY_MIN = 70;
const RECOVERY_MAX = 130;

export function formatLabReading(value: number, places = 1) {
  if (!Number.isFinite(value)) return "N/A";
  if (value !== 0 && Math.abs(value) < 10 ** -places) {
    return Number(value.toPrecision(3)).toString();
  }
  return value.toFixed(places);
}

export function formatLabPercent({ percent, passes }: { percent: number; passes: boolean }) {
  const display = formatLabReading(percent);
  const limit = Number(display);
  // Show enough precision to make an out-of-range result distinguishable
  // from the inclusive limit it would otherwise round to.
  if (!passes && [RPD_MAX, RECOVERY_MIN, RECOVERY_MAX].includes(limit) && percent !== limit) {
    for (let places = 2; places <= 15; places++) {
      const precise = percent.toFixed(places);
      if (Number(precise) !== limit) return precise;
    }
  }
  return display;
}

export function calculateRpd(input: { sample: string; duplicate: string }) {
  const sample = finiteInput(input.sample);
  const duplicate = finiteInput(input.duplicate);
  if (sample === null || duplicate === null || sample < 0 || duplicate < 0) return null;
  const [a, b] = commonUnits(sample, duplicate);
  const average = a / 2 + b / 2;
  if (average <= 0) return null;
  const percent = Math.abs(a - b) / average * 100;
  return Number.isFinite(percent) ? { percent, passes: percent <= RPD_MAX } : null;
}

export function calculateSpikeRecovery(input: { unspiked: string; spiked: string; added: string }) {
  const unspiked = finiteInput(input.unspiked);
  const spiked = finiteInput(input.spiked);
  const added = finiteInput(input.added);
  if (unspiked === null || spiked === null || added === null || unspiked < 0 || spiked < 0 || added <= 0) return null;
  const [base, measured, spike] = commonUnits(unspiked, spiked, added);
  const percent = (measured - base) / spike * 100;
  return Number.isFinite(percent) ? { percent, passes: percent >= RECOVERY_MIN && percent <= RECOVERY_MAX } : null;
}

export function calculateDilution(input: { initialConcentration: string; initialVolume: string; finalVolume: string }) {
  const initialConcentration = finiteInput(input.initialConcentration);
  const initialVolume = finiteInput(input.initialVolume);
  const finalVolume = finiteInput(input.finalVolume);
  if (initialConcentration === null || initialVolume === null || finalVolume === null
    || initialConcentration < 0 || initialVolume <= 0 || finalVolume < initialVolume) return null;
  const product = initialConcentration * initialVolume;
  const finalConcentration = Number.isFinite(product) && product > 0
    ? product / finalVolume
    : initialConcentration * (initialVolume / finalVolume);
  if (!Number.isFinite(finalConcentration) || (initialConcentration > 0 && finalConcentration === 0)) return null;
  return { finalConcentration };
}

export function calculateBod(input: { initialDo: string; finalDo: string; dilutionFactor: string }) {
  const initialDo = finiteInput(input.initialDo);
  const finalDo = finiteInput(input.finalDo);
  const dilutionFactor = finiteInput(input.dilutionFactor);
  if (initialDo === null || finalDo === null || dilutionFactor === null
    || initialDo < 0 || finalDo < 0 || finalDo > initialDo || dilutionFactor < 1) return null;
  const mgL = (initialDo - finalDo) * dilutionFactor;
  return Number.isFinite(mgL) ? { mgL } : null;
}
