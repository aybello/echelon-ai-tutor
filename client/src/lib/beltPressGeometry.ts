// A signed contact radius picks the side of a drum relative to belt travel.
// Each straight span is tangent to both adjacent circles in the side view.
export function traceBelt(drums: { x: number; y: number; contact: number }[]) {
  const tau = Math.PI * 2;
  const directions = drums.map((drum, i) => {
    const next = drums[(i + 1) % drums.length];
    const dx = next.x - drum.x;
    const dy = next.y - drum.y;
    const sine = (drum.contact - next.contact) / Math.hypot(dx, dy);
    if (Math.abs(sine) >= 1)
      throw new RangeError("No tangent between adjacent press drums");
    return Math.atan2(dy, dx) - Math.asin(sine);
  });
  const points: { x: number; y: number; nx: number; ny: number }[] = [];
  const arcs = drums.map((drum, i) => {
    const incoming = directions[(i + drums.length - 1) % drums.length];
    const outgoing = directions[i];
    const winding = -Math.sign(drum.contact);
    const turn =
      winding * (((((outgoing - incoming) * winding) % tau) + tau) % tau);
    const count = Math.max(2, Math.ceil(Math.abs(turn) / (Math.PI / 48)));
    const first = points.length;
    for (let j = 0; j <= count; j++) {
      const angle = incoming + (turn * j) / count;
      const nx = -Math.sin(angle);
      const ny = Math.cos(angle);
      points.push({
        x: drum.x + drum.contact * nx,
        y: drum.y + drum.contact * ny,
        nx,
        ny,
      });
    }
    return { first, last: points.length - 1 };
  });
  return { points, arcs };
}

const tail = { x: -4.34, y: 1.28, r: 0.22 };
const wedge = { x: -2.24, y: 2.25, r: 0.19 };
export const drums = [
  { x: 0.28, y: 1.57, r: 0.525, above: true },
  { x: 1.58, y: 1.88, r: 0.48, above: false },
  { x: 2.79, y: 1.57, r: 0.435, above: true },
  { x: 3.82, y: 1.89, r: 0.34, above: false },
];
const head = { x: 4.47, y: 1.49, r: 0.205 };
const returnIdler = { x: -0.9, y: 0.76, r: 0.105 };

export const idlers = [tail, wedge, head, returnIdler];
export const lowerPath = traceBelt([
  { ...tail, contact: tail.r + 0.01 },
  ...drums.map(drum => ({
    ...drum,
    contact: drum.above ? drum.r + 0.01 : -drum.r - 0.09,
  })),
  { ...head, contact: head.r + 0.01 },
  { ...returnIdler, contact: returnIdler.r + 0.01 },
]);
export const upperPath = traceBelt([
  { ...wedge, contact: -wedge.r - 0.01 },
  ...drums.map(drum => ({
    ...drum,
    contact: drum.above ? drum.r + 0.09 : -drum.r - 0.01,
  })),
]);

export const cakePath = lowerPath.points.slice(
  lowerPath.arcs[0].last,
  lowerPath.arcs[drums.length + 1].first + 7
);
