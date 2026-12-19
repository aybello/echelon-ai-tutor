import * as T from "three";
import { createKit } from "./kit";
import { buildDrinking } from "./drinking";
import { buildWastewater } from "./wastewater";
import { buildRecovery } from "./recovery";

export function createModule(key: string) {
  const k = createKit();
  buildRecovery(key, k);
  if (!k.root.children.length) buildWastewater(key, k);
  if (!k.root.children.length) buildDrinking(key, k);
  // A single poured pad with saw-cut expansion joints and a recessed drain.
  k.box(0, -0.064, 0, 4.5, 0.128, 3.35, "concrete");
  for (const x of [-1.125, 0, 1.125]) {
    k.box(x, 0, 0, 0.009, 0.002, 3.35, "grout");
    k.box(x, -0.064, 1.675, 0.008, 0.128, 0.002, "grout");
  }
  for (const z of [-0.56, 0.56]) k.box(0, 0, z, 4.5, 0.002, 0.009, "grout");
  k.box(-1.63, 0, 1.54, 0.46, 0.004, 0.124, "galvanized");
  for (let i = 0; i < 14; i++) k.box(-1.825 + i * 0.03, 0.002, 1.54, 0.015, 0.002, 0.088, "gasket");
  k.ticks.forEach(tick => tick(0));
  return k;
}

// Keep different finishes in separate draw calls so that pipes, castings,
// liquids and concrete respond differently to the same environment.
const finishes = {
  metal: [0.29, 0.81],
  enamel: [0.32, 0.27],
  mineral: [0.93, 0],
  matte: [0.66, 0.06],
  liquid: [0.16, 0.08],
  glass: [0.17, 0.04],
} as const;
type Finish = keyof typeof finishes;
function finish(name: string): Finish {
  switch (name) {
    case "concrete":
    case "grout":
      return "mineral";
    case "steel":
    case "stainless":
    case "brass":
    case "galvanized":
      return "metal";
    case "teal":
    case "green":
    case "amber":
    case "blue":
    case "light":
    case "cast":
    case "red":
      return "enamel";
    case "clear":
    case "water":
    case "raw":
    case "sludge":
    case "#76b5ba":
      return "liquid";
    case "glass":
      return "glass";
    default:
      return "matte";
  }
}

// Batch static parts of each articulated assembly, keeping the independent drives,
// water markers and transparent cutaway walls separate.
export function batchParts(group: T.Group) {
  const members = new Map<Finish, T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[]>();
  for (const child of group.children) {
    if (child instanceof T.Group) batchParts(child);
    if (!(child instanceof T.Mesh)) continue;
    const surface = finish(child.material.name);
    if (!members.has(surface)) members.set(surface, []);
    members.get(surface)!.push(child);
  }
  for (const [surface, parts] of members) {
    const glass = surface === "glass";
    const [roughness, metalness] = finishes[surface];
    const geometry = new T.BufferGeometry();
    const points: number[] = [],
      normals: number[] = [],
      colors: number[] = [],
      indices: number[] = [];
    const v = new T.Vector3(),
      normal = new T.Matrix3();
    for (const mesh of parts) {
      mesh.updateMatrix();
      normal.getNormalMatrix(mesh.matrix);
      const { position, normal: direction } = mesh.geometry.attributes;
      const offset = points.length / 3;
      for (let i = 0; i < position.count; i++) {
        v.fromBufferAttribute(position, i).applyMatrix4(mesh.matrix);
        points.push(v.x, v.y, v.z);
        v.fromBufferAttribute(direction, i).applyNormalMatrix(normal);
        normals.push(v.x, v.y, v.z);
        const { r, g, b } = mesh.material.color;
        colors.push(r, g, b);
      }
      const index = mesh.geometry.index;
      for (let i = 0; i < (index?.count ?? position.count); i++)
        indices.push(offset + (index ? index.getX(i) : i));
      group.remove(mesh);
    }
    geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geometry.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
    geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    const mesh = new T.Mesh(
      geometry,
      new T.MeshStandardMaterial({
        vertexColors: true,
        name: surface,
        roughness,
        metalness,
        transparent: glass,
        opacity: glass ? 0.24 : 1,
        depthWrite: !glass,
      })
    );
    mesh.castShadow = !glass;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}
