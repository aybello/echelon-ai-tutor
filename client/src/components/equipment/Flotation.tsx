import {
  type SceneProps,
  STEEL,
  DARK,
  CONCRETE,
  SAND,
  TRIM,
  X,
  Z,
  seq,
  section,
  Part,
  Box,
  Cylinder,
  Tube,
  Nozzle,
  Tank,
  Water,
  Arrow,
} from "./SceneParts";
import {
  Motion,
  Tracers,
  OCHRE,
  SLUDGE,
  BLUE,
  ENAMEL,
  Drum,
  Ring,
  Gauge,
} from "./ProcessParts";
export function Flotation(s: SceneProps) {
  return (
    <group>
      <group position={[0.72, 0, 0]}>
        <Tank l={5.55} w={3.1} f={-1.31} top={1.04} cut={section(s)} />
        {[-2.87, 2.87].map(x => (
          <Box
            key={x}
            at={[x, -0.13, 0]}
            size={[0.2, 2.34, 3.1]}
            color={CONCRETE}
          />
        ))}
        <Water at={[0, -0.28, 0]} size={[5.53, 2, 3.09]} />
        <Box
          at={[-1.57, -0.46, 0]}
          size={[0.1, 1.77, 3.1]}
          rot={[0, 0, -0.23]}
          color={STEEL}
        />
      </group>
      <Part scene={s} id="outlet" offset={[0.85, 0, 0]}>
        <Nozzle at={[3.71, -0.62, 0]} r={0.23} h={1.98} sign={1} />
        <Box at={[2.74, 0.12, 0]} size={[0.12, 1.84, 3.12]} color={ENAMEL} />
        <Arrow s={s} a={[1.64, -1, 0]} b={[3.17, -1, 0]} />
      </Part>
      <Part scene={s} id="recycle" offset={[0, 0, 1.17]}>
        <Tube
          points={[
            [4.12, -0.62, 0],
            [4.12, -0.62, 1.98],
            [3.83, -0.62, 2.24],
            [-3.04, -0.62, 2.24],
            [-3.53, -0.62, 1.91],
            [-3.53, -0.62, 0],
          ]}
          color={BLUE}
          r={0.116}
        />
        <Cylinder
          at={[-2.46, -0.62, 2.24]}
          h={0.73}
          r={0.26}
          rot={X}
          color={ENAMEL}
        />
        <Arrow s={s} a={[3.22, -0.29, 2.24]} b={[-2.13, -0.29, 2.24]} />
      </Part>
      <Part scene={s} id="saturator" offset={[-1, 0.4, 0]}>
        <group position={[-3.53, 0, 0]}>
          <Drum r={0.61} b={0.79} h={0.29} y={-1.235} color={DARK} />
          <Drum r={0.69} h={2.23} color={ENAMEL} />
          <Drum r={0.24} b={0.69} h={0.34} y={1.28} />
          <Ring r={0.7} y={-0.88} />
          <Ring r={0.7} y={0.96} />
          <Gauge at={[0, 1.77, 0]} />
          <Tube
            points={[
              [0, 0.18, 0],
              [0.75, 0.18, 0],
              [0.9, -0.86, 0],
              [1.98, -0.86, 0],
            ]}
            r={0.11}
            color={BLUE}
          />
        </group>
      </Part>
      <Part scene={s} id="release" offset={[0, 0.2, 0.82]}>
        <Nozzle at={[-2.63, 0.51, -0.83]} r={0.18} h={1.83} sign={-1} />
        <Cylinder
          rot={Z}
          at={[-1.59, -0.83, 0]}
          h={2.78}
          r={0.16}
          color={TRIM}
        />
        {seq(5).map(i => (
          <Tracers
            key={i}
            s={s}
            path={[
              [-1.59, -0.74, i * 0.5 - 1],
              [-1.62, 0.4, i * 0.5 - 1],
              [-1.12, 0.7, i * 0.5 - 1],
            ]}
            count={23}
            r={0.047}
            spread={0.28}
            rate={0.34 + i * 0.023}
            color="#f5ffff"
          />
        ))}
        <Arrow s={s} a={[-1.61, -0.72, 1.46]} b={[-1.61, 0.68, 1.46]} />
      </Part>
      <Part scene={s} id="skimmer" offset={[0, 0.97, 0]}>
        <Box at={[0.81, 0.75, 0]} size={[3.59, 0.13, 2.98]} color={SAND} />
        {[-1.43, 1.43].map(z => (
          <Box
            key={z}
            at={[0.63, 1.23, z]}
            size={[5.96, 0.15, 0.16]}
            color={DARK}
          />
        ))}
        {[0, 1, 2].map(i => (
          <Motion
            s={s}
            key={i}
            pose={(g, t) => {
              const phase = (i * 2.78 + t * 0.66) % 8.34;
              g.position.x = (phase < 4.17 ? phase : 8.34 - phase) - 1.38;
              g.position.y = phase < 4.17 ? 0 : 0.62;
            }}
          >
            <Box at={[0, 0.99, 0]} size={[0.115, 0.57, 3.01]} color={OCHRE} />
          </Motion>
        ))}
        <Box at={[3.14, 0.89, 0]} size={[0.73, 0.12, 3.25]} color={SLUDGE} />
        <Arrow s={s} a={[-0.9, 1.48, 0]} b={[2.91, 1.48, 0]} />
      </Part>
    </group>
  );
}
