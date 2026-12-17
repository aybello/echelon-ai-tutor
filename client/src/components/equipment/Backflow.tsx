import {
  type SceneProps,
  STEEL,
  LIGHT,
  DARK,
  WATER,
  TRIM,
  PI,
  X,
  seq,
  section,
  Part,
  Cylinder,
  Tube,
  Shell,
  Flange,
  Nozzle,
  Arrow,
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
export function Backflow(s: SceneProps) {
  const cut = section(s);
  return (
    <group scale={1.16}>
      <Part scene={s} id="inlet" offset={[-1, 0, 0]}>
        <Nozzle at={[-3.53, 0.15, 0]} h={1.34} sign={-1} r={0.52} />
        <Arrow s={s} a={[-4.16, 0.15, 0.81]} b={[-2.96, 0.15, 0.81]} />
        <Tube
          r={0.072}
          color={OCHRE}
          points={[
            [-3.31, 0.48, 0.24],
            [-3.38, 1.41, 0.36],
            [-3.12, 1.68, 0.63],
            [-0.39, 1.68, 1.04],
            [0, 1.33, 1.13],
            [0, -1.31, 1.13],
            [0, -1.44, 0.45],
          ]}
        />
      </Part>
      {["first", "second"].map((id, i) => (
        <Part key={id} id={id} scene={s} offset={[i ? 0.66 : -0.66, 0.87, 0]}>
          <group position={[i ? 1.65 : -1.65, 0.15, 0]}>
            <Tracers
              s={s}
              path={[
                [-1.19, 0.1, 0.24],
                [-0.59, 0.1, 0.24],
                [-0.49, 0.28, 0.63],
                [-0.15, 0.27, 0.66],
                [0.55, 0.1, 0.36],
                [1.19, 0.1, 0.28],
              ]}
              count={16}
              rate={0.37}
              r={0.058}
              color="#36bcdd"
            />
            <Shell r={0.88} h={2.36} cut={cut} color={BLUE} />
            {[-1.19, 1.19].map(x => (
              <Flange key={x} at={[x, 0, 0]} r={0.93} bore={0.48} />
            ))}
            <Shell
              r={0.81}
              h={0.17}
              t={0.34}
              at={[-0.67, 0, 0]}
              color={STEEL}
            />
            <Cylinder
              r={0.59}
              h={0.16}
              rot={X}
              at={[-0.32, 0, 0]}
              color={OCHRE}
            />
            <Cylinder
              r={0.082}
              h={1.33}
              rot={X}
              at={[0.38, 0, 0]}
              color={DARK}
            />
            <Tube
              r={0.049}
              color={STEEL}
              points={seq(72).map(j => [
                -0.22 + j * 0.015,
                0.31 * Math.sin(j * 0.465),
                0.31 * Math.cos(j * 0.465),
              ])}
            />
            <Cylinder at={[0, 0.94, 0]} r={0.56} h={0.36} color={BLUE} />
            <Cylinder at={[0, 1.14, 0]} r={0.68} h={0.14} color={DARK} />
            {seq(8).map(j => (
              <Cylinder
                key={j}
                at={[
                  0.53 * Math.cos((j * PI) / 4),
                  1.25,
                  0.53 * Math.sin((j * PI) / 4),
                ]}
                r={0.074}
                h={0.108}
                n={6}
                color={LIGHT}
              />
            ))}
          </group>
          {i === 1 && (
            <>
              <Nozzle at={[3.53, 0.15, 0]} h={1.34} r={0.52} sign={1} />
              <Arrow s={s} a={[2.96, 0.15, 0.8]} b={[4.16, 0.15, 0.8]} />
            </>
          )}
        </Part>
      ))}
      <Part scene={s} id="zone" offset={[0, 0, -0.73]}>
        <Shell r={0.65} h={1.01} at={[0, 0.15, 0]} color={TRIM} cut={cut} />
        <Cylinder r={0.48} h={0.96} at={[0, 0.15, 0]} rot={X} color={WATER} />
        <Gauge at={[0, 1.16, 0]} />
      </Part>
      <Part scene={s} id="relief" offset={[0, -0.88, 0]}>
        <Cylinder r={0.34} h={0.71} at={[0, -0.72, 0]} color={DARK} />
        <Drum r={0.37} b={0.8} h={0.37} y={-1.14} color={ENAMEL} cut={cut} />
        <Drum r={0.83} h={0.15} y={-1.4} color={OCHRE} />
        <Drum r={0.8} b={0.41} h={0.42} y={-1.68} color={BLUE} />
        <Drum r={0.41} h={0.53} y={-2.13} open color={DARK} />
        <Ring r={0.42} y={-2.39} />
      </Part>
    </group>
  );
}
