import { expect, it } from "vitest";
import { InstancedMesh, Mesh, Box3, Vector3 } from "three";
import { unitIds, incidents } from "@shared/processLab";
import { parts } from "@shared/processParts";
import { posterPins } from "./posters";
import { assemble } from "./renderer";

// Exercise actual geometry in Node. CI does not need a GPU to catch a broken
// cutaway, a missing anchor, or a non-finite instance transform.
it.each(unitIds)(
  "builds %s with selectable parts and separate moving interior and exterior geometry",
  id => {
    const model = assemble(id);
    expect(model.pins).toHaveLength(parts[id].length);
    expect(posterPins[id]).toHaveLength(parts[id].length);
    const bounds = new Box3().setFromObject(model.root).expandByScalar(0.2);
    for (const pin of model.pins)
      expect(bounds.containsPoint(new Vector3(...pin))).toBe(true);
    function sample(seconds: number, cut: boolean, fault?: string) {
      model.tick(seconds, seconds > 2 ? 1 : 0, cut, fault);
      model.root.updateMatrixWorld(true);
      const visible: number[] = [];
      const motion: number[] = [];
      model.root.traverseVisible(obj => {
        if (!(obj instanceof Mesh)) return;
        visible.push(obj.id);
        motion.push(...obj.matrixWorld.elements);
        if (obj instanceof InstancedMesh) {
          for (const n of obj.instanceMatrix.array) motion.push(n);
        }
      });
      expect(visible.length).toBeGreaterThan(0);
      expect(motion.every(Number.isFinite)).toBe(true);
      return { visible, motion };
    }
    const first = sample(0.2, true);
    expect(sample(1.8, true).motion).not.toEqual(first.motion);
    expect(sample(2.5, false).visible).not.toEqual(first.visible);
    for (const incident of incidents.filter(item => item.unit === id))
      sample(3, true, incident.id);
  }
);

it("closes the outlet and stops filter tracers without changing the default lab model", () => {
  const {root, tick} = assemble("filters");
  const valve = root.getObjectByName("Closed filter outlet")!;
  const positions = () => {
    const result: number[] = [];
    root.traverseVisible(obj => {
      if (obj instanceof InstancedMesh) result.push(...obj.instanceMatrix.array);
    });
    return result;
  };
  tick(1, 0, true, "breakthrough");
  expect(valve.visible).toBe(false);
  tick(2, -1, true, "filter-offline");
  expect(valve.visible).toBe(true);
  const offline = positions();
  expect(offline.length).toBeGreaterThan(0);
  tick(3, -1, true, "filter-offline");
  expect(positions()).toEqual(offline);
  tick(4, 0, true);
  expect(valve.visible).toBe(false);
  expect(positions()).not.toEqual(offline);
});
