import { describe, expect, it } from "vitest";
import { InstancedMesh, Matrix4, Mesh, Vector3 } from "three";
import { networks, sewerModes, waterModes } from "@shared/municipality";
import { city } from "./city";

type Town = ReturnType<typeof city>;

// Exercise public scene updates without a browser or GPU. Keep comparisons
// relative to the same scene, so recolouring or detailing a house is safe.
function view(town: Town, layer = 0, command?: string, phase = 0.15) {
  town.tick(1, phase, layer, command);
  town.site.updateMatrixWorld(true);
  const visible = new Map<Mesh, number[]>();
  town.site.traverseVisible(object => {
    if (!(object instanceof Mesh)) return;
    const pose = [...object.matrixWorld.elements];
    if (object instanceof InstancedMesh)
      pose.push(...object.instanceMatrix.array);
    expect(pose.every(Number.isFinite)).toBe(true);
    visible.set(object, pose);
  });
  expect(visible.size).toBeGreaterThan(0);
  return visible;
}

// Comparing just numeric transforms also keeps a failure from serializing
// the scene graph, GPU buffers and material references into the test report.
function matches(a: ReturnType<typeof view>, b: ReturnType<typeof view>) {
  return (
    a.size === b.size &&
    [...a].every(([mesh, pose]) => {
      const other = b.get(mesh);
      return (
        other &&
        other.length === pose.length &&
        pose.every((v, i) => v === other[i])
      );
    })
  );
}

const distance = (p: Vector3, q: Vector3) => Math.hypot(p.x - q.x, p.z - q.z);

describe.each(["supply", "sewer"] as const)(
  "municipal %s overview",
  network => {
    it("reveals the underground network and restores surface geometry without leaving pipes on the streets-only view", () => {
      const town = city(network);
      town.follow(-1);
      const overlay = view(town);
      const pins = town.stations.map(s => s.pin.clone());
      const trench = view(town, 1);
      expect([...trench.keys()].some(mesh => !overlay.has(mesh))).toBe(true);
      expect([...overlay.keys()].some(mesh => !trench.has(mesh))).toBe(true);
      // The earth cut changes height but leaves every station on its original street.
      town.stations.forEach(({ pin }, i) =>
        expect(distance(pin, pins[i])).toBeCloseTo(0)
      );
      expect(town.stations.some(({ pin }, i) => pin.y < pins[i].y)).toBe(true);
      const streets = view(town, 2);
      expect(
        [...overlay.keys()].some(
          mesh => mesh instanceof InstancedMesh && !streets.has(mesh)
        )
      ).toBe(true);
      expect(matches(view(town), overlay)).toBe(true);
      expect(town.stations.map(s => s.pin)).toEqual(pins);
    });

    it("takes the tour marker to each station, then removes it when following stops", () => {
      const town = city(network);
      const { markers, stations } = town;
      expect(stations).toHaveLength(7);
      expect(markers).toHaveLength(networks[network].length);
      expect(markers[0]).toBe(0);
      expect(markers.at(-1)).toBe(1);
      town.follow(-1);
      const normal = view(town);
      town.follow(0);
      const highlights = [...view(town).keys()].filter(
        mesh => !normal.has(mesh)
      );
      expect(highlights.length).toBeGreaterThan(0);
      function position(progress: number) {
        town.follow(progress);
        const current = view(town);
        const target = highlights.find(mesh => current.has(mesh));
        expect(target).toBeDefined();
        return target!.getWorldPosition(new Vector3());
      }
      for (const [i, progress] of markers.entries()) {
        if (i > 0) expect(progress).toBeGreaterThan(markers[i - 1]);
        const stop = position(progress);
        // Markers may sit slightly away from pipe centres for legibility.
        expect(distance(stop, stations[i].pin)).toBeLessThan(2);
        if (i === 0) continue;
        const previous = markers[i - 1];
        const halfway = position(previous + (progress - previous) * 0.45);
        expect(distance(halfway, stop)).toBeGreaterThan(0.05);
        expect(distance(halfway, position(previous))).toBeGreaterThan(0.05);
      }
      town.follow(-1);
      expect(matches(view(town), normal)).toBe(true);
    });

    it("animates flow, rejects commands for the other network and resets every simulated fault", () => {
      const town = city(network);
      town.follow(-1);
      const defaultFrame = view(town);
      // Time is held still. Changing the hydraulic phase alone should move tracers.
      const moved = view(town, 0, undefined, 0.29);
      expect(
        [...moved].some(
          ([mesh, coordinates]) =>
            mesh instanceof InstancedMesh &&
            coordinates.some(
              (value, i) => value !== defaultFrame.get(mesh)?.[i]
            )
        )
      ).toBe(true);
      const scenarios = network === "supply" ? waterModes : sewerModes;
      for (const mode of scenarios) {
        const frame = view(town, 0, mode);
        expect(matches(frame, defaultFrame), mode).toBe(mode === scenarios[0]);
        view(town, 1, mode);
        view(town, 2, mode);
        expect(matches(view(town), defaultFrame)).toBe(true);
      }
      const foreign = network === "supply" ? "storm" : "break";
      expect(matches(view(town, 0, foreign), defaultFrame)).toBe(true);
    });
  }
);

// Read visible particle locations in world space rather than relying on
// the ordering, names or counts of the renderer's individual draw calls.
function particles(town: Town, mode: string) {
  const frame = view(town, 1, mode);
  const locations: Vector3[] = [];
  const transform = new Matrix4();
  for (const mesh of frame.keys()) {
    if (!(mesh instanceof InstancedMesh)) continue;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, transform);
      locations.push(
        new Vector3()
          .setFromMatrixPosition(transform)
          .applyMatrix4(mesh.matrixWorld)
      );
    }
  }
  return locations;
}

it("keeps flow in the alternate route while the damaged street main is isolated", () => {
  const town = city("supply");
  town.follow(-1);
  const split = town.stations[networks.supply.indexOf("mains")].pin;
  const normal = particles(town, "normal");
  const isolated = particles(town, "isolated");
  expect(normal.some(p => distance(p, split) < 1.5)).toBe(true);
  expect(isolated.every(p => distance(p, split) > 1.5)).toBe(true);
  expect(isolated.some(p => Math.abs(p.x - split.x) < 1.5)).toBe(true);
});

it("stops flow in the force main on a pump trip while upstream sewage still arrives", () => {
  const town = city("sewer");
  town.follow(-1);
  const force = town.stations[networks.sewer.indexOf("force")].pin;
  const gravity = town.stations[networks.sewer.indexOf("gravity")].pin;
  expect(particles(town, "dry").some(p => distance(p, force) < 1.5)).toBe(true);
  const stopped = particles(town, "trip");
  expect(stopped.every(p => distance(p, force) > 1.5)).toBe(true);
  expect(stopped.some(p => distance(p, gravity) < 1.5)).toBe(true);
});

it("returns to the same property when switching from the water service to the sewer source", () => {
  const water = city("supply");
  const sewer = city("sewer");
  const service = water.stations[networks.supply.indexOf("service")].pin;
  const source = sewer.stations[networks.sewer.indexOf("sources")].pin;
  const reference = view(sewer, 0, "dry");
  view(water, 1, "break");
  expect(distance(service, source)).toBeLessThan(2);
  expect(matches(view(sewer, 0, "dry"), reference)).toBe(true);
});
