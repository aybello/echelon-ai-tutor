import { useEffect, useRef, useMemo, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  type Point,
  type SceneProps,
  STEEL,
  LIGHT,
  DARK,
  WATER,
  PI,
  TAU,
  X,
  Z,
  seq,
  NO_RAYCAST,
  usePartMesh,
  Surface,
  Box,
  Cylinder,
} from "./SceneParts";
// Keep the last pose on pause. Only moving assemblies subscribe to the frame
// loop, and a long background-tab interval never advances a whole cycle.
function Tick({ tick }: { tick: (dt: number) => void }) {
  useFrame((_, dt) => tick(Math.min(dt, 0.08)));
  return null;
}
export function Motion({
  s,
  pose,
  children,
}: {
  s: SceneProps;
  pose: (g: THREE.Group, time: number) => void;
  children: ReactNode;
}) {
  const group = useRef<THREE.Group>(null);
  const time = useRef(0);
  useEffect(() => {
    if (group.current) pose(group.current, time.current);
  }, [pose]);
  return (
    <group ref={group}>
      {s.animate && (
        <Tick
          tick={dt => {
            if (group.current) pose(group.current, (time.current += dt));
          }}
        />
      )}
      {children}
    </group>
  );
}

// Reuse one instanced mesh for a path of bubbles, droplets or tracer beads.
// Path distance controls speed even through elbows and around a press roll.
export function Tracers({
  s,
  path,
  color = WATER,
  count = 15,
  rate = 0.3,
  spread = 0,
  r = 0.05,
  width = 0,
}: {
  s: SceneProps;
  path: Point[];
  color?: string;
  count?: number;
  rate?: number;
  spread?: number;
  r?: number;
  width?: number;
}) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const time = useRef(0);
  const draw = useMemo(() => {
    const curve = new THREE.CurvePath<THREE.Vector3>();
    const points = path.map(p => new THREE.Vector3(...p));
    points
      .slice(1)
      .forEach((p, i) => curve.add(new THREE.LineCurve3(points[i], p)));
    const pose = new THREE.Object3D();
    const target = new THREE.Vector3();
    return (instance: THREE.InstancedMesh, seconds: number) => {
      for (let i = 0; i < count; i++) {
        const progress =
          (i / count +
            seconds * rate * (1 + spread * 0.25 * Math.cos(i * 31))) %
          1;
        curve.getPoint(progress, target);
        const amplitude = spread * Math.sqrt((i + 0.5) / count);
        const angle = 2.4 * i + Math.sin(seconds * 2 + i) * 0.15;
        pose.position.set(
          target.x + amplitude * Math.sin(angle),
          target.y,
          target.z + amplitude * Math.cos(angle)
        );
        const scale = width
          ? 1
          : Math.min(1, progress * 12, (1 - progress) * 12) *
            (0.87 + 0.24 * Math.sin(73 * i));
        pose.scale.set(r * scale, r * scale, width || r * scale);
        pose.updateMatrix();
        instance.setMatrixAt(i, pose.matrix);
      }
      instance.instanceMatrix.needsUpdate = true;
    };
  }, [path, rate, spread, count, r, width]);
  useEffect(() => {
    if (mesh.current) draw(mesh.current, time.current);
  }, [draw]);
  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, count]}
      frustumCulled={false}
      raycast={NO_RAYCAST}
    >
      {width ? (
        <boxGeometry args={[1, 1, 1]} />
      ) : (
        <sphereGeometry args={[1, 9, 7]} />
      )}
      <meshStandardMaterial
        color={color}
        roughness={0.38}
        emissive={color}
        emissiveIntensity={0.19}
      />
      {s.animate && (
        <Tick
          tick={dt => {
            if (mesh.current) draw(mesh.current, (time.current += dt));
          }}
        />
      )}
    </instancedMesh>
  );
}
export const OCHRE = "#d69743",
  SLUDGE = "#896044",
  BLUE = "#277697",
  ENAMEL = "#246576";

// Vertical vessel with an open inspection quadrant and spun top/bottom.
export function Drum({
  y = 0,
  r,
  b = r,
  h,
  color = LIGHT,
  cut = false,
  opacity = 1,
  open = false,
}: {
  y?: number;
  r: number;
  b?: number;
  h: number;
  color?: string;
  cut?: boolean;
  opacity?: number;
  open?: boolean;
}) {
  return (
    <mesh position={[0, y, 0]} castShadow {...usePartMesh()}>
      <cylinderGeometry
        args={[r, b, h, 56, 1, open, cut ? PI / 2 : 0, cut ? 1.5 * PI : TAU]}
      />
      <Surface color={color} opacity={opacity} />
    </mesh>
  );
}
export function Ring({
  y,
  r,
  color = STEEL,
  t = 0.06,
}: {
  y: number;
  r: number;
  color?: string;
  t?: number;
}) {
  return (
    <mesh position={[0, y, 0]} rotation={Z} {...usePartMesh()}>
      <torusGeometry args={[r, t, 8, 56]} />
      <Surface color={color} />
    </mesh>
  );
}
export function Gauge({ at }: { at: Point }) {
  return (
    <group position={at}>
      <Cylinder r={0.046} h={0.34} at={[0, -0.27, 0]} color={DARK} />
      <Cylinder rot={Z} r={0.23} h={0.115} color={DARK} />
      <Cylinder rot={Z} r={0.19} h={0.02} at={[0, 0, 0.065]} color={LIGHT} />
      <Box
        size={[0.026, 0.17, 0.02]}
        at={[0.036, 0.038, 0.08]}
        rot={[0, 0, -0.67]}
        color="#b33117"
      />
    </group>
  );
}
export function MotorBody({
  at,
  l = 1.6,
  r = 0.59,
}: {
  at: Point;
  l?: number;
  r?: number;
}) {
  return (
    <group position={at}>
      <Cylinder rot={X} r={r} h={l} color={BLUE} />
      {seq(16).map(i => (
        <group key={i} rotation={[(TAU * i) / 16, 0, 0]}>
          <Box at={[0, r, 0]} size={[l * 0.77, 0.12, 0.035]} color={ENAMEL} />
        </group>
      ))}
      {[-1, 1].map(i => (
        <Cylinder
          key={i}
          rot={X}
          r={r + 0.03}
          h={0.12}
          at={[(i * l) / 2, 0, 0]}
          color={DARK}
        />
      ))}
      <Box at={[0, r, 0.15]} size={[0.58, 0.28, 0.5]} color={BLUE} />
    </group>
  );
}
