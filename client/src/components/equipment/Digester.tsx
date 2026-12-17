import {
  type SceneProps,
  STEEL,
  DARK,
  CONCRETE,
  TRIM,
  TAU,
  seq,
  section,
  Part,
  Box,
  Cylinder,
  Tube,
  Nozzle,
  Arrow,
} from "./SceneParts";
import {
  Tracers,
  OCHRE,
  SLUDGE,
  BLUE,
  ENAMEL,
  Drum,
  Ring,
  Gauge,
} from "./ProcessParts";
export function Digester(s: SceneProps) {
  const cut = section(s);
  return (
    <group scale={1.12}>
      <Part scene={s} id="tank" offset={[0, 0, -0.5]}>
        <Tracers
          s={s}
          path={[
            [0, -1.29, 0],
            [0.1, 0.74, 0],
          ]}
          spread={1.87}
          r={0.051}
          count={83}
          rate={0.19}
          color="#f5d59c"
        />
        <Drum r={2.31} h={2.7} y={-0.14} color={CONCRETE} cut={cut} open />
        <Drum
          r={2.23}
          h={2.18}
          y={-0.34}
          color={SLUDGE}
          cut={cut}
          opacity={0.68}
        />
        <Drum r={2.34} b={0.86} h={0.61} y={-1.74} color={DARK} />
        {[-1.44, -0.75, 0.12, 1.16].map(y => (
          <Ring key={y} r={2.313} y={y} t={0.042} />
        ))}
        {seq(16)
          .slice(cut ? 4 : 0)
          .map(i => (
            <group key={i} rotation={[0, (TAU * i) / 16, 0]}>
              <Box
                at={[0, -0.14, 2.32]}
                size={[0.064, 2.7, 0.06]}
                color={STEEL}
              />
            </group>
          ))}
      </Part>
      <Part scene={s} id="feed" offset={[-1, 0, 0]}>
        <Nozzle at={[-3.01, 0.45, 0]} h={1.85} r={0.23} sign={-1} />
        <Arrow s={s} a={[-4, 0.93, 0]} b={[-2.57, 0.93, 0]} />
      </Part>
      <Part scene={s} id="gas" offset={[0, 1.16, 0]}>
        <Drum r={1.94} b={2.34} h={0.39} y={1.39} color={ENAMEL} cut={cut} />
        <Drum r={1.05} b={1.94} h={0.32} y={1.745} color={TRIM} cut={cut} />
        <Drum r={0.45} b={1.05} h={0.13} y={1.97} color={TRIM} />
        <Ring y={1.2} r={2.32} color={DARK} />
        <Tube
          r={0.116}
          color={OCHRE}
          points={[
            [0, 2, 0],
            [0, 2.48, 0],
            [0.28, 2.56, 0],
            [2.52, 2.56, 0],
          ]}
        />
        <Arrow s={s} a={[0.42, 2.82, 0]} b={[2.39, 2.82, 0]} />
      </Part>
      <Part scene={s} id="mixing" offset={[-0.6, 0, 1.15]}>
        <Tube
          points={[
            [-1, -1, 0.2],
            [-1, -1, 2.58],
            [-1, -0.74, 2.79],
            [-1, 0.57, 2.79],
            [-1, 0.69, 2.47],
            [-1, 0.69, 0.23],
          ]}
          r={0.14}
          color={BLUE}
        />
        <Tracers
          s={s}
          path={[
            [-1, -1, 2.58],
            [-1, -0.74, 2.94],
            [-1, 0.57, 2.94],
            [-1, 0.69, 2.47],
          ]}
          count={8}
          rate={0.48}
          color="#aadce8"
          r={0.067}
        />
        <Cylinder at={[-1, -0.24, 2.79]} r={0.27} h={0.61} color={ENAMEL} />
        <Gauge at={[-1, 0.05, 3.04]} />
        <Arrow s={s} a={[-1.44, -0.88, 2.77]} b={[-1.44, 0.63, 2.77]} />
      </Part>
      <Part scene={s} id="outlet" offset={[1, 0, 0]}>
        <Nozzle at={[2.12, -1.1, 0]} h={3.35} r={0.23} sign={1} />
        <Arrow s={s} a={[2.3, -0.64, 0]} b={[3.8, -0.64, 0]} />
      </Part>
    </group>
  );
}
