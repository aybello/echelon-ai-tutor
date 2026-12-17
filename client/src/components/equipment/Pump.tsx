import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  createPumpVoluteGeometry,
  PUMP_DISCHARGE,
} from "../../lib/equipmentPumpGeometry";
import {
  type SceneProps,
  LIGHT,
  DARK,
  TRIM,
  PI,
  TAU,
  ZERO,
  X,
  Z,
  TURN,
  seq,
  section,
  Part,
  Box,
  Cylinder,
  Plate,
  Shell,
  Flange,
  Nozzle,
  Fabrication,
  Arrow,
  NO_RAYCAST,
  Skid,
} from "./SceneParts";

const paint = "#24589a";
const rim = "#3476c1";
const brass = "#e69b35";

// The vanes curve away from the direction of rotation at the outlet.
function vaneProfile() {
  const vane = new THREE.Shape();
  vane.moveTo(0, 0.17);
  vane.bezierCurveTo(0.015, 0.32, 0.08, 0.52, 0.43, 0.51);
  vane.lineTo(0.409, 0.465);
  vane.bezierCurveTo(0.17, 0.46, 0.105, 0.34, 0.06, 0.17);
  vane.closePath();
  return vane;
}

// A single instanced stream traces the suction, the impeller eye and
// the open discharge. Keep its phase when the learner pauses the scene.
function CutawayFlow({ moving }: { moving: boolean }) {
  const dots = useRef<THREE.InstancedMesh>(null);
  const distance = useRef(0);
  const path = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-3.74, -0.1, 0),
        new THREE.Vector3(-1.4, -0.1, 0),
        new THREE.Vector3(-1.06, -0.03, 0.12),
        new THREE.Vector3(-0.93, 0.41, 0.4),
        new THREE.Vector3(-0.65, 0.86, 0.36),
        new THREE.Vector3(-0.65, 1.92, 0.36),
      ]),
    []
  );
  const scratch = useMemo(
    () => ({ matrix: new THREE.Matrix4(), point: new THREE.Vector3() }),
    []
  );
  useFrame((_, dt) => {
    const mesh = dots.current;
    if (!mesh) return;
    if (moving)
      distance.current = (distance.current + Math.min(dt, 0.06) * 0.36) % 1;
    for (let i = 0; i < mesh.count; i++) {
      path.getPointAt((distance.current + i / mesh.count) % 1, scratch.point);
      mesh.setMatrixAt(
        i,
        scratch.matrix.makeTranslation(
          scratch.point.x,
          scratch.point.y,
          scratch.point.z
        )
      );
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh
      ref={dots}
      args={[undefined, undefined, 14]}
      frustumCulled={false}
      raycast={NO_RAYCAST}
    >
      <sphereGeometry args={[0.049, 10, 8]} />
      <meshBasicMaterial color="#0088ef" />
    </instancedMesh>
  );
}

function Impeller({ moving }: { moving: boolean }) {
  const rotor = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (rotor.current && moving)
      rotor.current.rotation.x += Math.min(dt, 0.06) * 1.8;
  });
  const vane = useMemo(vaneProfile, []);
  return (
    <group ref={rotor}>
      <Cylinder r={0.71} h={0.065} rot={X} color={DARK} />
      <Cylinder at={[-0.13, 0, 0]} r={0.16} h={0.22} rot={X} color={brass} />
      <Cylinder
        at={[-0.265, 0, 0]}
        r={0.1}
        h={0.06}
        n={6}
        rot={X}
        color={LIGHT}
      />
      {seq(7).map(i => (
        <group key={i} rotation={[(i * TAU) / 7, 0, 0]}>
          <Plate
            shape={vane}
            depth={0.18}
            at={[-0.21, 0, 0]}
            rot={TURN}
            color={brass}
          />
        </group>
      ))}
    </group>
  );
}

export function Pump(s: SceneProps) {
  const cut = section(s),
    volute = useMemo(createPumpVoluteGeometry, []),
    p = PUMP_DISCHARGE;
  return (
    <>
      <Skid x={0.35} l={6.4} w={2.15} />
      <Part scene={s} id="suction" offset={[-1.1, 0, 0]}>
        {s.view === "cutaway" ? (
          <>
            <Shell
              at={[-2.35, -0.1, 0]}
              r={0.29}
              h={2.6}
              t={0.05}
              opacity={0.34}
            />
            <Flange at={[-3.59, -0.1, 0]} r={0.38} bore={0.24} />
          </>
        ) : (
          <Nozzle at={[-2.35, -0.1, 0]} r={0.29} h={2.6} sign={-1} />
        )}
        <Flange at={[-1.1, -0.1, 0]} r={0.38} bore={0.24} />
        {s.view !== "cutaway" && (
          <Arrow a={[-3.32, 0.29, 0]} b={[-1.45, 0.29, 0]} s={s} />
        )}
      </Part>
      <Part scene={s} id="casing" offset={[0.1, 0.55, -0.8]}>
        <Fabrication
          geometry={volute}
          name="pump-ported-volute"
          color={paint}
        />
        <Shell
          at={[-1.035, -0.1, 0]}
          r={1.09}
          t={cut ? 0.32 : 0.85}
          h={0.1}
          color={rim}
        />
        {seq(12).map(i => (
          <group
            key={i}
            rotation={[(i * TAU) / 12, 0, 0]}
            position={[-1.115, -0.1, 0]}
          >
            <Cylinder
              at={[0, 0.93, 0]}
              r={0.055}
              h={0.08}
              n={6}
              rot={X}
              color={LIGHT}
            />
          </group>
        ))}
        <Shell
          at={[-0.385, -0.1, 0]}
          r={1.1}
          t={0.93}
          h={0.09}
          cut={cut}
          color={paint}
        />
        <Box at={[-0.7, -1.22, 0]} size={[0.95, 0.32, 1.42]} color={paint} />
      </Part>
      <Part scene={s} id="impeller" offset={[-0.96, 0.25, 0.35]}>
        <group position={[-0.78, -0.1, 0]}>
          <Impeller moving={s.animate && s.view !== "exploded"} />
        </group>
        {!cut && (
          <group position={[-0.7, 0, 1.01]} rotation={[0.2, 0, 0]}>
            <Cylinder r={0.21} h={0.12} rot={Z} color={TRIM} />
            <Cylinder
              at={[0, 0, 0.075]}
              r={0.09}
              h={0.07}
              n={6}
              rot={Z}
              color={LIGHT}
            />
          </group>
        )}
      </Part>
      <Part scene={s} id="shaft" offset={[0.55, 0.75, 0.6]}>
        <Cylinder
          at={[0.51, -0.1, 0]}
          r={0.096}
          h={2.6}
          rot={X}
          color={LIGHT}
        />
        <Cylinder at={[0.49, -0.1, 0]} r={0.25} h={0.68} rot={X} />
        <Box at={[0.49, -0.82, 0]} size={[0.56, 1.08, 0.54]} color={paint} />
        <Cylinder
          at={[0.49, -0.1, 0]}
          r={0.31}
          h={0.52}
          rot={X}
          color={paint}
        />
        <Box at={[0.49, -1.33, 0]} size={[0.84, 0.13, 1.4]} />
        {[1.28, 1.5].map(x => (
          <Cylinder
            key={x}
            at={[x, -0.1, 0]}
            r={0.215}
            h={0.2}
            rot={X}
            color={TRIM}
          />
        ))}
      </Part>
      <Part scene={s} id="motor" offset={[1.15, 0, 0]}>
        <Cylinder
          at={[2.55, -0.1, 0]}
          r={0.55}
          h={1.67}
          rot={X}
          color={paint}
        />
        {[1.78, 3.25].map(x => (
          <Cylinder
            key={x}
            at={[x, -0.1, 0]}
            r={0.615}
            h={0.12}
            rot={X}
            color={paint}
          />
        ))}
        {seq(12).map(i => (
          <group
            key={i}
            position={[2.52, -0.1, 0]}
            rotation={[(i * PI) / 6, 0, 0]}
          >
            <Box at={[0, 0.55, 0]} size={[1.28, 0.12, 0.056]} color={rim} />
          </group>
        ))}
        <Cylinder
          at={[3.42, -0.1, 0]}
          r={0.58}
          h={0.25}
          rot={X}
          color={paint}
        />
        <Box at={[2.48, 0.53, 0]} size={[0.56, 0.31, 0.48]} color={DARK} />
        <Box at={[2.48, 0.71, 0]} size={[0.62, 0.07, 0.54]} color={rim} />
        <Box
          at={[2.48, -0.08, 0.63]}
          size={[0.58, 0.24, 0.045]}
          color={LIGHT}
        />
        {[-0.02, -0.09, -0.16].map(y => (
          <Box
            key={y}
            at={[2.48, y, 0.655]}
            size={[0.44, 0.023, 0.008]}
            color={DARK}
          />
        ))}
        {[2.04, 3.04].map(x => (
          <group key={x}>
            <Box at={[x, -0.96, 0]} size={[0.32, 0.78, 0.8]} color={paint} />
            <Box at={[x, -1.26, 0]} size={[0.48, 0.16, 1.52]} color={rim} />
            {[-0.62, 0.62].map(z => (
              <Cylinder
                key={z}
                at={[x, -1.14, z]}
                r={0.075}
                h={0.1}
                n={6}
                color={DARK}
              />
            ))}
          </group>
        ))}
      </Part>
      <Part scene={s} id="discharge" offset={[0.7, 0.75, 0]}>
        <group
          position={[p.x, (p.bottom + p.top) / 2, p.z]}
          rotation={[0, 0, PI / 2]}
        >
          {s.view === "cutaway" ? (
            <>
              <Shell
                r={p.radius}
                t={0.05}
                h={p.top - p.bottom}
                opacity={0.34}
              />
              <Flange
                at={[(p.top - p.bottom) / 2 - 0.06, 0, 0]}
                r={0.29}
                bore={0.15}
              />
            </>
          ) : (
            <Nozzle at={ZERO} r={p.radius} h={p.top - p.bottom} sign={1} />
          )}
        </group>
        {s.view !== "cutaway" && (
          <Arrow a={[-0.25, 1.06, p.z]} b={[-0.25, 1.65, p.z]} s={s} />
        )}
      </Part>
      {s.view === "cutaway" && <CutawayFlow moving={s.animate} />}
    </>
  );
}
