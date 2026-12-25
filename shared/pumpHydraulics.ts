// Illustrative steady-state water station. All internal flows are L/s, heads
// are metres of water and powers are kW. Curve coefficients are examples.
// This model does not predict transients, safe limits or cavitation derating.
export type Settings = {
  mode: "single" | "parallel" | "series";
  speed: number; // percent of reference shaft speed
  staticHead: number;
  fault: "none" | "suction" | "throttle" | "trip";
};

export const defaults: Settings = {
  mode: "single",
  speed: 100,
  staticHead: 20,
  fault: "none",
};

const referenceHead = 45;
const pumpK = 0.004;
const systemK = 0.002;
const inletK = 0.00005; // included in systemK
const referenceBep = 70;
const peakEfficiency = 82;
const sourceNpsh = 5.5; // absolute source head less vapour head, at zero flow

function curves(s: Settings) {
  const ratio = s.fault === "trip" ? 0 : s.speed / 100;
  const paths = s.mode === "parallel" ? 2 : 1;
  const stages = s.mode === "series" ? 2 : 1;
  const restriction = s.fault === "suction" ? 0.00025 : 0;
  const throttling = s.fault === "throttle" ? 0.004 : 0;
  return {
    ratio,
    paths,
    stages,
    shutoffHead: stages * referenceHead * ratio ** 2,
    // Affinity scaling gives H(q,r) = r² H(q/r,1). Pumps share speed.
    // Add heads in series and divide station flow across parallel branches.
    curvature: (stages * pumpK) / paths ** 2,
    resistance: systemK + restriction + throttling,
    suctionK: inletK + restriction,
  };
}

/** Combined pump characteristic at total station flow Q, clipped at zero head. */
export function pumpHead(s: Settings, q: number): number {
  const { shutoffHead, curvature } = curves(s);
  return Math.max(0, shutoffHead - curvature * q ** 2);
}

/** External head required by the installation, even with the pumps stopped. */
export function systemHead(s: Settings, q: number): number {
  return s.staticHead + curves(s).resistance * q ** 2;
}

/** Read the same curves at any nominal station flow, including off-duty points. */
export function performanceAt(s: Settings, flow: number) {
  const { ratio, paths, suctionK } = curves(s);
  const perPumpFlow = flow / paths;
  const bepFlow = paths * referenceBep * ratio;
  const relativeFlow = bepFlow > 0 ? flow / bepFlow : 0;
  // Illustrative bell-shaped efficiency curve, zero at zero delivery.
  const efficiency = Math.max(
    0,
    peakEfficiency * relativeFlow * (2 - relativeFlow)
  );
  // A common suction header carries total station flow. Evaluate the
  // first stage in series, or either identical branch in parallel. Use
  // an illustrative required-head curve scaled at homologous operating points.
  const suctionLoss = suctionK * flow ** 2;
  const npsha = sourceNpsh - suctionLoss;
  const npshr = 1.5 * ratio ** 2 + 0.0008 * perPumpFlow ** 2;
  return { bepFlow, efficiency, npsha, npshr, suctionLoss };
}

export function solve(s: Settings) {
  const { ratio, paths, stages, shutoffHead, curvature, resistance } =
    curves(s);
  // Solve Hp(Q) = Hs(Q) once. A check valve prevents reverse flow when
  // the pump cannot overcome static head. Head then means pump-side rise.
  const excess = Math.max(0, shutoffHead - s.staticHead);
  const flow = Math.sqrt(excess / (resistance + curvature));
  const head = pumpHead(s, flow);
  const loss = resistance * flow ** 2;
  const perPumpFlow = flow / paths;
  const perPumpHead = head / stages;
  const { bepFlow, efficiency, npsha, npshr, suctionLoss } = performanceAt(
    s,
    flow
  );
  const hydraulicPower = (9.81 * flow * head) / 1000;
  // Aggregate shaft input for the flowing case, excluding drive losses.
  // At zero delivery this approximation is undefined. The UI shows “—”
  // for a spinning pump at shutoff, which can still consume shaft power.
  const power = efficiency > 0 ? (100 * hydraulicPower) / efficiency : 0;

  const margin = npsha - npshr;
  // This flag is a teaching cue for a shortfall only. Positive margin
  // does not establish adequate reserve for an actual installation.
  const cavitating = flow > 0 && margin <= 0;
  const status =
    ratio === 0
      ? "tripped"
      : flow === 0
        ? "shutoff"
        : cavitating
          ? "risk"
          : "running";
  return {
    flow,
    head,
    perPumpFlow,
    perPumpHead,
    shutoffHead,
    resistance,
    loss,
    suctionLoss,
    npsha,
    npshr,
    margin,
    cavitating,
    bepFlow,
    efficiency,
    power,
    hydraulicPower,
    status,
  } as const;
}
