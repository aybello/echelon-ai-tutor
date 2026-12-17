import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import type {
  EquipmentDefinition,
  EquipmentView,
} from "@shared/equipmentRegistry";
import {
  createTankEndShape,
  type TankEndPorts,
  type TankPort,
} from "../../lib/equipmentTankGeometry";
export type Point = [number, number, number];
export interface EquipmentUnitSceneProps {
  equipment: EquipmentDefinition;
  view: EquipmentView;
  activePart: string;
  onSelectPart: (id: string) => void;
  animate: boolean;
}
export type SceneProps = Omit<EquipmentUnitSceneProps, "equipment">;
export const TEAL = "#0891a3",
  STEEL = "#92aab5",
  LIGHT = "#dce7eb",
  DARK = "#455f70",
  CONCRETE = "#bbc9ce",
  WATER = "#48b8c5",
  SAND = "#bbac8e",
  TRIM = "#397c85";
export const PI = Math.PI,
  TAU = 2 * PI,
  ZERO: Point = [0, 0, 0],
  X: Point = [0, 0, -PI / 2],
  Z: Point = [PI / 2, 0, 0],
  TURN: Point = [0, PI / 2, 0];
export const seq = (n: number) => Array.from({ length: n }, (_, i) => i);
export const section = (s: SceneProps) =>
  s.view === "exploded" || s.view === "cutaway";
export const NO_RAYCAST = () => null;
const StudioFinishContext = createContext(false);
export function EquipmentStudioFinish({ children }: { children: ReactNode }) {
  return <StudioFinishContext.Provider value={true}>{children}</StudioFinishContext.Provider>;
}
const PartContext = createContext<{
  id: string;
  active: boolean;
  select: (id: string) => void;
} | null>(null);
export function Part({
  id,
  scene,
  offset = ZERO,
  children,
}: {
  id: string;
  scene: SceneProps;
  offset?: Point;
  children: ReactNode;
}) {
  const value = useMemo(
    () => ({ id, active: id === scene.activePart, select: scene.onSelectPart }),
    [id, scene.activePart, scene.onSelectPart]
  );
  return (
    <PartContext.Provider value={value}>
      <group
        name={`part:${id}`}
        position={scene.view === "exploded" ? offset : ZERO}
      >
        {children}
      </group>
    </PartContext.Provider>
  );
}
export function usePartMesh(passive = false) {
  const p = useContext(PartContext);
  return {
    userData: p ? { equipmentPart: p.id } : {},
    ...(passive || !p
      ? { raycast: NO_RAYCAST }
      : {
          onClick: (e: ThreeEvent<MouseEvent>) => {
            e.stopPropagation();
            p.select(p.id);
          },
        }),
  };
}
export function Surface({
  color = STEEL,
  opacity = 1,
}: {
  color?: string;
  opacity?: number;
}) {
  const p = useContext(PartContext),
    mineral = color === CONCRETE || color === SAND;
  const studio = useContext(StudioFinishContext);
  const selectedColor = useMemo(() => studio && p?.active
    ? new THREE.Color(color).lerp(new THREE.Color(TEAL), 0.28)
    : p?.active ? TEAL : color, [studio, p?.active, color]);
  const polished = color === LIGHT || color === STEEL || color === DARK || color === "#e69b35";
  return (
    <meshStandardMaterial
      color={selectedColor}
      emissive={p?.active ? TEAL : "#000000"}
      emissiveIntensity={p?.active ? studio ? 0.08 : 0.24 : 0}
      roughness={mineral ? 0.86 : studio ? polished ? 0.24 : 0.34 : 0.42}
      metalness={mineral ? 0 : studio ? polished ? 0.72 : 0.36 : 0.24}
      opacity={opacity}
      transparent={opacity < 1}
      depthWrite={opacity === 1}
      side={THREE.DoubleSide}
    />
  );
}
type Solid = {
  at?: Point;
  rot?: Point;
  color?: string;
  opacity?: number;
  passive?: boolean;
};
export function Box({
  at = ZERO,
  rot = ZERO,
  size,
  color,
  opacity,
  passive,
}: Solid & { size: Point }) {
  return (
    <mesh
      position={at}
      rotation={rot}
      castShadow
      receiveShadow
      {...usePartMesh(passive)}
    >
      <boxGeometry args={size} />
      <Surface color={color} opacity={opacity} />
    </mesh>
  );
}
export function Cylinder({
  at = ZERO,
  rot = ZERO,
  r,
  h,
  b = r,
  n = 28,
  color,
}: Solid & { r: number; h: number; b?: number; n?: number }) {
  const studio = useContext(StudioFinishContext);
  return (
    <mesh position={at} rotation={rot} castShadow {...usePartMesh()}>
      <cylinderGeometry args={[r, b, h, studio && n === 28 ? 64 : n]} />
      <Surface color={color} />
    </mesh>
  );
}
export function alignment(a: Point, b: Point) {
  const start = new THREE.Vector3(...a),
    d = new THREE.Vector3(...b).sub(start);
  return {
    mid: start.addScaledVector(d, 0.5),
    h: d.length(),
    q: new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      d.normalize()
    ),
  };
}
export function Member({
  a,
  b,
  r = 0.055,
  color,
}: {
  a: Point;
  b: Point;
  r?: number;
  color?: string;
}) {
  const pose = alignment(a, b);
  return (
    <group position={pose.mid} quaternion={pose.q}>
      <Cylinder r={r} h={pose.h} color={color} />
    </group>
  );
}
export function Tube({
  points,
  r = 0.08,
  color = LIGHT,
}: {
  points: Point[];
  r?: number;
  color?: string;
}) {
  const curve = useMemo(
    () => new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))),
    [points]
  );
  return (
    <mesh castShadow {...usePartMesh()}>
      <tubeGeometry
        args={[curve, Math.max(24, points.length * 2), r, 12, false]}
      />
      <Surface color={color} />
    </mesh>
  );
}
export function circle(
  s: THREE.Shape | THREE.Path,
  x: number,
  y: number,
  r: number,
  reverse = false
) {
  s.absarc(x, y, r, 0, TAU, reverse);
}
export function hole(s: THREE.Shape, x: number, y: number, r: number) {
  const p = new THREE.Path();
  circle(p, x, y, r, true);
  s.holes.push(p);
}
export function Plate({
  shape,
  depth,
  at = ZERO,
  rot = ZERO,
  color,
  opacity,
  passive,
  name,
}: Solid & { shape: THREE.Shape; depth: number; name?: string }) {
  const studio = useContext(StudioFinishContext);
  return (
    <mesh
      name={name}
      position={at}
      rotation={rot}
      castShadow
      receiveShadow
      {...usePartMesh(passive)}
    >
      <extrudeGeometry
        args={[shape, { depth, bevelEnabled: studio, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 32 }]}
      />
      <Surface color={color} opacity={opacity} />
    </mesh>
  );
}
// Local axis X; section removes the near/top quadrant without capping the bore.
export function Shell({
  at = ZERO,
  r,
  h,
  t = 0.06,
  cut = false,
  color = LIGHT,
  opacity,
  passive,
}: Solid & { r: number; h: number; t?: number; cut?: boolean }) {
  const shape = useMemo(() => {
    const s = new THREE.Shape();
    if (!cut) {
      circle(s, 0, 0, r);
      hole(s, 0, 0, r - t);
    } else {
      s.absarc(0, 0, r, PI, 2.5 * PI, false);
      s.lineTo(0, r - t);
      s.absarc(0, 0, r - t, 2.5 * PI, PI, true);
      s.closePath();
    }
    return s;
  }, [r, t, cut]);
  return (
    <Plate
      at={[at[0] - h / 2, at[1], at[2]]}
      rot={TURN}
      shape={shape}
      depth={h}
      color={color}
      opacity={opacity}
      passive={passive}
    />
  );
}
export function Flange({
  at,
  r,
  bore,
}: {
  at: Point;
  r: number;
  bore: number;
}) {
  return (
    <group position={at}>
      <Shell r={r} t={r - bore} h={0.12} />
      {seq(6).map(i => (
        <Cylinder
          key={i}
          at={[
            0,
            (r - 0.043) * Math.cos((i * PI) / 3),
            (r - 0.043) * Math.sin((i * PI) / 3),
          ]}
          rot={X}
          r={0.027}
          h={0.165}
          n={6}
          color={DARK}
        />
      ))}
    </group>
  );
}
export function Nozzle({
  at,
  r,
  h,
  sign,
  t = 0.05,
}: {
  at: Point;
  r: number;
  h: number;
  sign: number;
  t?: number;
}) {
  return (
    <group position={at}>
      <Shell r={r} h={h} t={t} />
      <Flange at={[sign * (h / 2 - 0.06), 0, 0]} r={r + 0.09} bore={r - t} />
    </group>
  );
}
// Primitive geometries are not owned by R3F. Dispose replaced section meshes as well as final ones.
export function Fabrication({
  geometry,
  name,
  color,
}: {
  geometry: THREE.BufferGeometry;
  name: string;
  color?: string;
}) {
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh name={name} castShadow receiveShadow {...usePartMesh()}>
      <primitive object={geometry} attach="geometry" />
      <Surface color={color} />
    </mesh>
  );
}
export function Wall({
  x,
  w,
  f,
  top,
  port,
}: {
  x: number;
  w: number;
  f: number;
  top: number;
  port?: TankPort;
}) {
  const shape = useMemo(
    () => createTankEndShape(w, f, top, port),
    [w, f, top, port]
  );
  return (
    <Plate
      at={[x - 0.1, 0, 0]}
      rot={TURN}
      depth={0.2}
      shape={shape}
      color={CONCRETE}
    />
  );
}
export function Tank({
  l,
  w,
  f,
  top,
  cut,
  ports,
  split = false,
}: {
  l: number;
  w: number;
  f: number;
  top: number;
  cut: boolean;
  ports?: TankEndPorts;
  split?: boolean;
}) {
  return (
    <>
      {!split && (
        <Box
          at={[0, f - 0.1, 0]}
          size={[l + 0.4, 0.2, w + 0.4]}
          color={CONCRETE}
        />
      )}
      {(cut ? [-1] : [-1, 1]).map(sign => (
        <group key={sign}>
          <Box
            at={[0, (f + top) / 2, sign * (w / 2 + 0.1)]}
            size={[l + 0.4, top - f, 0.2]}
            color={CONCRETE}
          />
          <Box
            at={[0, top + 0.032, sign * (w / 2 + 0.1)]}
            size={[l + 0.4, 0.064, 0.22]}
            color={STEEL}
          />
        </group>
      ))}
      {ports &&
        [-1, 1].map(s => (
          <Wall
            key={s}
            x={s * (l / 2 + 0.1)}
            w={w}
            f={f}
            top={top}
            port={s < 0 ? ports.left : ports.right}
          />
        ))}
    </>
  );
}
export function Water({ at, size }: { at: Point; size: Point }) {
  return <Box at={at} size={size} color={WATER} opacity={0.17} passive />;
}
function Glyph() {
  return (
    <>
      <Cylinder r={0.025} h={0.26} color={WATER} />
      <Cylinder at={[0, 0.18, 0]} r={0} b={0.09} h={0.16} color={WATER} />
    </>
  );
}
function Travel({ a, b }: { a: Point; b: Point }) {
  const ref = useRef<THREE.Group>(null),
    phase = useRef(0.5),
    p = alignment(a, b);
  useFrame((_, dt) => {
    const t = (phase.current = (phase.current + Math.min(dt, 0.1) * 0.28) % 1);
    ref.current?.position.set(
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
      a[2] + (b[2] - a[2]) * t
    );
  });
  return (
    <group ref={ref} position={p.mid} quaternion={p.q}>
      <Glyph />
    </group>
  );
}
export function Arrow({ a, b, s }: { a: Point; b: Point; s: SceneProps }) {
  const p = alignment(a, b);
  return s.animate && s.view !== "exploded" ? (
    <Travel a={a} b={b} />
  ) : (
    <group position={p.mid} quaternion={p.q}>
      <Glyph />
    </group>
  );
}
export function Spinning({ children }: { children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.x += Math.min(dt, 0.1) * 1.8;
  });
  return <group ref={ref}>{children}</group>;
}
export function Skid({ l, w, x = 0 }: { l: number; w: number; x?: number }) {
  return (
    <group position={[x, 0, 0]}>
      <Box at={[0, -1.58, 0]} size={[l, 0.24, w]} color={CONCRETE} />
      {[-1, 1].map(s => (
        <Box
          key={s}
          at={[0, -1.4, s * w * 0.29]}
          size={[l - 0.28, 0.12, 0.16]}
          color={DARK}
        />
      ))}
    </group>
  );
}
