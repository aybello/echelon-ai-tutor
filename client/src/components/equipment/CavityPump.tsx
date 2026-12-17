import {
  type Point,
  type SceneProps,
  STEEL,
  DARK,
  PI,
  ZERO,
  X,
  seq,
  section,
  Part,
  Box,
  Cylinder,
  Member,
  Tube,
  Shell,
  Flange,
  Nozzle,
  Arrow,
  Skid,
} from "./SceneParts";
import { Motion, Tracers, OCHRE, BLUE, Gauge, MotorBody } from "./ProcessParts";
export function CavityPump(s: SceneProps) {
  const helix = seq(41).map(
    i =>
      [
        0.07 + i * 0.083,
        0.222 * Math.cos(i * 0.333),
        0.222 * Math.sin(i * 0.333),
      ] as Point
  );
  return (
    <group scale={1.16}>
      <Skid l={8} w={2.42} />
      <Part scene={s} id="drive" offset={[-1, 0, 0]}>
        <MotorBody at={[-2.91, 0, 0]} r={0.75} l={1.92} />
        <Box at={[-2.91, -1.04, 0]} size={[1.62, 0.62, 1.28]} color={DARK} />
        <Cylinder rot={X} at={[-1.81, 0, 0]} r={0.48} h={0.4} color={OCHRE} />
        <Member a={[-1.69, 0, 0]} b={[0.16, 0.21, 0]} r={0.1} color={STEEL} />
      </Part>
      <Part scene={s} id="inlet" offset={[-0.3, 0.87, 0]}>
        <Shell
          at={[-0.82, 0, 0]}
          r={0.79}
          h={1.65}
          cut={section(s)}
          color={STEEL}
        />
        <group position={[-0.9, 1.05, 0]} rotation={[0, 0, PI / 2]}>
          <Nozzle at={ZERO} h={1.08} r={0.38} sign={1} />
        </group>
        <Arrow s={s} a={[-0.9, 2.02, 0.55]} b={[-0.9, 0.54, 0.55]} />
      </Part>
      <Part scene={s} id="rotor" offset={[0, -0.44, 0.34]}>
        <Motion
          s={s}
          pose={(g, t) => {
            g.rotation.x = -t * 2.6;
          }}
        >
          <Tube points={helix} color={OCHRE} r={0.24} />
        </Motion>
        <Tracers
          s={s}
          path={[
            [0.16, 0, 0.51],
            [3.27, 0, 0.51],
          ]}
          color="#56c9dd"
          rate={0.205}
          count={6}
          r={0.069}
        />
        <Arrow s={s} a={[-0.14, 0.19, 0.78]} b={[3.29, 0.19, 0.78]} />
      </Part>
      <Part scene={s} id="stator" offset={[0, 1.06, -0.57]}>
        <Shell
          at={[1.72, 0, 0]}
          r={0.7}
          h={3.29}
          cut={section(s)}
          color={BLUE}
        />
        <Shell
          at={[1.72, 0, 0]}
          r={0.64}
          t={0.16}
          h={3.28}
          cut={section(s)}
          color={DARK}
        />
        {[0.07, 3.38].map(x => (
          <group key={x}>
            <Flange at={[x, 0, 0]} r={0.84} bore={0.47} />
            <Box at={[x, -1, 0]} size={[0.18, 0.7, 1.25]} color={STEEL} />
          </group>
        ))}
      </Part>
      <Part scene={s} id="outlet" offset={[0.87, 0, 0]}>
        <Nozzle at={[3.92, 0, 0]} r={0.49} h={1.04} sign={1} />
        <Gauge at={[3.86, 0.88, 0]} />
      </Part>
    </group>
  );
}
