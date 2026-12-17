import {
  type SceneProps,
  STEEL,
  LIGHT,
  DARK,
  X,
  seq,
  section,
  Part,
  Box,
  Cylinder,
  Tube,
  Shell,
  Flange,
  Arrow,
  Skid,
} from "./SceneParts";
import {
  Tracers,
  OCHRE,
  BLUE,
  Drum,
  Ring,
  Gauge,
  MotorBody,
} from "./ProcessParts";
export function Dosing(s: SceneProps) {
  return (
    <group scale={1.07}>
      <Skid l={8} w={3.3} />
      <Part scene={s} id="tank" offset={[-0.73, 0, 0]}>
        <group position={[-2.6, 0, 0]}>
          <Drum
            r={1.21}
            h={2.72}
            color={LIGHT}
            cut={section(s)}
            opacity={0.68}
          />
          <Drum r={1.18} h={1.85} y={-0.41} color={OCHRE} opacity={0.64} />
          <Drum r={0.87} b={1.2} h={0.27} y={1.49} />
          <Drum r={0.45} h={0.18} y={1.72} color={DARK} />
          {[-1.23, -0.48, 0.32, 1.21].map(y => (
            <Ring key={y} r={1.21} y={y} />
          ))}
          {seq(10).map(j => (
            <Box
              key={j}
              at={[0, -1 + j * 0.215, 1.24]}
              size={[j % 2 ? 0.17 : 0.31, 0.031, 0.03]}
              color={DARK}
            />
          ))}
        </group>
      </Part>
      <Part scene={s} id="suction" offset={[0, 0, 0.84]}>
        <Tube
          points={[
            [-1.6, -0.91, 0.44],
            [-1.34, -0.91, 0.44],
            [-0.03, -0.91, 0.44],
            [0.43, -0.82, 0.44],
            [0.43, -0.42, 0.44],
          ]}
          r={0.09}
          color={OCHRE}
        />
        <Arrow s={s} a={[-1.27, -0.6, 0.46]} b={[0.22, -0.6, 0.46]} />
      </Part>
      <Part scene={s} id="meter" offset={[0, 0.85, 0]}>
        <Box at={[-0.35, -0.91, 0]} size={[0.85, 0.9, 0.88]} color={DARK} />
        <MotorBody at={[-0.42, 0.04, 0]} l={1.28} r={0.44} />
        <Cylinder
          rot={X}
          at={[0.41, 0.04, 0.17]}
          h={0.46}
          r={0.54}
          color={BLUE}
        />
        <Cylinder at={[0.43, 0.04, 0.51]} r={0.136} h={1.21} color={STEEL} />
        <Gauge at={[0.43, 1, 0.51]} />
        <Tracers
          s={s}
          path={[
            [0.43, 0.54, 0.62],
            [0.52, 1.52, 0.62],
            [0.79, 1.6, 0.62],
            [1.98, 1.6, 0.62],
            [2.24, 1.16, 0.62],
            [2.24, -0.3, 0.62],
            [4.35, -0.3, 0.62],
          ]}
          count={10}
          r={0.068}
          rate={0.22}
          color="#de8c2b"
        />
        <Tube
          r={0.076}
          color={OCHRE}
          points={[
            [0.43, 0.54, 0.51],
            [0.52, 1.42, 0.51],
            [0.79, 1.48, 0.51],
            [1.98, 1.48, 0.51],
            [2.15, 1.16, 0.51],
            [2.15, 0.25, 0.51],
          ]}
        />
      </Part>
      <Part scene={s} id="injection" offset={[0, -0.27, 0.71]}>
        <Shell
          at={[2.8, -0.37, 0.51]}
          r={0.59}
          h={3.12}
          cut={section(s)}
          color={BLUE}
        />
        <Cylinder at={[2.15, 0.11, 0.51]} r={0.086} h={1.11} color={OCHRE} />
        <Cylinder at={[2.15, 0.31, 0.51]} r={0.2} h={0.25} color={DARK} />
        {[1.26, 4.33].map(x => (
          <Flange key={x} at={[x, -0.37, 0.51]} r={0.71} bore={0.53} />
        ))}
        <Arrow s={s} a={[1.35, -0.37, 1.27]} b={[4.06, -0.37, 1.27]} />
      </Part>
      <Part scene={s} id="sample" offset={[0.71, 0.71, 0]}>
        <Tube
          r={0.082}
          color={BLUE}
          points={[
            [3.58, 0.13, 0.51],
            [3.58, 0.69, 0.51],
            [3.6, 0.85, 0.63],
            [3.62, 0.85, 1.29],
            [3.62, 0.64, 1.38],
          ]}
        />
        <Cylinder at={[3.58, 0.61, 0.51]} r={0.158} h={0.24} color={DARK} />
        <Box at={[3.58, 0.59, 0.51]} size={[0.65, 0.07, 0.12]} color={OCHRE} />
      </Part>
    </group>
  );
}
