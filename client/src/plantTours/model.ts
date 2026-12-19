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
  k.box(0, -0.086, 0, 4.5, 0.172, 3.35, "#cfd9da");
  k.box(0, -0.187, 0, 4.41, 0.056, 3.26, "#768e99");
  k.box(0, -0.237, 0, 4.32, 0.046, 3.17, "dark");
  k.ticks.forEach(tick => tick(0));
  return k;
}

// Batch static parts of each articulated assembly, keeping the independent drives,
// water markers and transparent cutaway walls separate.
export function batchParts(group: T.Group) {
  const members = new Map<boolean, T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[]>();
  for (const child of group.children) {
    if (child instanceof T.Group) batchParts(child);
    if (!(child instanceof T.Mesh)) continue;
    if (!members.has(child.material.transparent)) members.set(child.material.transparent, []);
    members.get(child.material.transparent)!.push(child);
  }
  for (const [glass, parts] of members) {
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
        roughness: 0.54,
        metalness: 0.09,
        transparent: glass,
        opacity: glass ? 0.33 : 1,
        depthWrite: !glass,
      })
    );
    mesh.castShadow = !glass;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}
