export type Sketch = readonly (readonly (readonly [number, number])[])[];

export const MAX_STROKES = 128;
export const MAX_STROKE_POINTS = 1_024;
export const MAX_POINTS = 8_192;

export function isCoordinate(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 1
  );
}

export function isSketch(value: unknown): value is Sketch {
  if (!Array.isArray(value) || value.length > MAX_STROKES) return false;
  let total = 0;
  for (const stroke of value) {
    if (
      !Array.isArray(stroke) ||
      !stroke.length ||
      stroke.length > MAX_STROKE_POINTS
    )
      return false;
    total += stroke.length;
    if (total > MAX_POINTS) return false;
    for (const point of stroke) {
      if (
        !Array.isArray(point) ||
        point.length !== 2 ||
        !isCoordinate(point[0]) ||
        !isCoordinate(point[1])
      )
        return false;
    }
  }
  return true;
}
