import {
  type SceneProps,
  STEEL,
  LIGHT,
  DARK,
  WATER,
  TRIM,
  seq,
  section,
  Part,
  Box,
  Cylinder,
  Tube,
  Nozzle,
  Arrow,
  Skid,
} from "./SceneParts";
import {
  Tracers,
  OCHRE,
  BLUE,
  ENAMEL,
  Drum,
  Ring,
  Gauge,
} from "./ProcessParts";
export function Ozone(s: SceneProps) {
  const cut = section(s);
  return (
    <group>
      <Skid l={8.5} w={3.32} />
      <Part scene={s} id="supply" offset={[-0.9, 0, 0]}>
        {[-0.49, 0.49].map(z => (
          <group key={z} position={[-3.54, 0, z]}>
            <Drum r={0.42} h={2.39} y={-0.14} color={BLUE} />
            <Drum r={0.17} b={0.42} y={1.18} h={0.25} />
            <Cylinder at={[0, 1.46, 0]} r={0.112} h={0.31} color={OCHRE} />
            <Ring y={0.34} r={0.426} color={LIGHT} />
            <Ring y={-0.88} r={0.426} color={LIGHT} />
          </group>
        ))}
        <Tube
          r={0.07}
          points={[
            [-3.54, 1.56, -0.49],
            [-3.54, 1.56, 0.49],
            [-2.96, 1.55, 0.5],
            [-2.76, 0.62, 0.5],
            [-2.29, 0.58, 0.5],
          ]}
        />
        <Gauge at={[-3.54, 1.89, 0.51]} />
      </Part>
      <Part scene={s} id="generator" offset={[0, 0.86, -0.3]}>
        <Box at={[-1.69, 0, -0.4]} size={[1.89, 2.68, 0.91]} color={DARK} />
        <Box at={[-1.69, 0.91, 0.32]} size={[1.89, 0.86, 0.79]} color={LIGHT} />
        <Box
          at={[-1.88, 0.93, 0.73]}
          size={[1.05, 0.44, 0.09]}
          color={ENAMEL}
        />
        {seq(5).map(i => (
          <group key={i} position={[-2.35 + i * 0.33, -0.44, 0.35]}>
            <Cylinder r={0.123} h={1.78} color={STEEL} />
            {[-0.68, 0.68].map(y => (
              <Ring key={y} y={y} r={0.12} color={OCHRE} />
            ))}
          </group>
        ))}
        {!cut && (
          <Box
            at={[-1.69, -0.43, 0.71]}
            size={[1.89, 1.8, 0.09]}
            color={STEEL}
          />
        )}
      </Part>
      <Part scene={s} id="contact" offset={[0.84, 0, -0.63]}>
        <group position={[1.79, 0.21, 0]}>
          <Drum r={1.31} h={3.09} color={STEEL} cut={cut} open />
          <Drum r={1.26} h={2.58} y={-0.23} color={WATER} opacity={0.37} />
          <Drum r={1.34} y={1.6} h={0.12} color={DARK} />
          {[-1.47, 1.48].map(y => (
            <Ring key={y} r={1.32} y={y} />
          ))}
          <Nozzle at={[1.68, -0.88, 0]} h={1.12} sign={1} r={0.18} />
          <Nozzle at={[-1.67, 0.87, 0]} h={1.11} sign={-1} r={0.18} />
        </group>
      </Part>
      <Part scene={s} id="transfer" offset={[0, -0.35, 0.9]}>
        <Tube
          r={0.09}
          color={OCHRE}
          points={[
            [-0.8, 0.65, 0.4],
            [-0.24, 0.63, 0.4],
            [-0.21, -0.81, 0.4],
            [0.06, -0.92, 0.4],
            [2.42, -0.92, 0.4],
          ]}
        />
        {seq(5).map(i => (
          <group key={i} position={[1.17 + i * 0.31, -0.84, 0.4]}>
            <Cylinder r={0.125} h={0.15} color={TRIM} />
            <Tracers
              s={s}
              path={[
                [0, 0.12, 0],
                [0.06, 2.1, 0],
              ]}
              count={17}
              r={0.048}
              spread={0.24}
              rate={0.3 + i * 0.024}
              color="#ecffff"
            />
          </group>
        ))}
        <Arrow s={s} a={[2, -0.73, 0.95]} b={[2, 1.12, 0.95]} />
      </Part>
      <Box at={[3.89, -0.37, 0]} size={[0.19, 2.04, 0.23]} color={DARK} />
      <Box at={[3.89, 0.59, 0]} size={[0.88, 0.11, 0.83]} color={STEEL} />
      <Part scene={s} id="destruct" offset={[0.2, 0.89, 0]}>
        <Tube
          r={0.122}
          color={DARK}
          points={[
            [1.79, 1.85, 0],
            [1.79, 2.33, 0],
            [2.12, 2.42, 0],
            [3.65, 2.42, 0],
            [3.89, 2.23, 0],
            [3.89, 1.69, 0],
          ]}
        />
        <Cylinder r={0.41} h={1.16} at={[3.89, 1.23, 0]} color={ENAMEL} />
        {seq(5).map(i => (
          <Cylinder
            key={i}
            at={[3.89, 0.81 + i * 0.21, 0]}
            r={0.45}
            h={0.055}
            color={LIGHT}
          />
        ))}
      </Part>
    </group>
  );
}
