import {
  type SceneProps,
  STEEL,
  LIGHT,
  DARK,
  TRIM,
  Z,
  seq,
  section,
  Part,
  Box,
  Cylinder,
  Member,
  Nozzle,
  Arrow,
  Skid,
} from "./SceneParts";
import { Tracers, OCHRE, BLUE, Drum, Ring } from "./ProcessParts";
export function Membrane(s: SceneProps) {
  return (
    <group scale={1.09}>
      <Skid l={6.38} w={2.72} />
      {[-2.21, 2.21].map(x => (
        <Box
          key={x}
          at={[x, 0.48, -0.57]}
          size={[0.15, 3.78, 0.15]}
          color={DARK}
        />
      ))}
      <Box at={[0, 2.29, -0.57]} size={[4.5, 0.18, 0.18]} color={DARK} />
      <Part scene={s} id="inlet" offset={[-0.62, -0.7, 0]}>
        <Nozzle at={[-0.71, -1.06, 0]} r={0.19} sign={-1} h={5.7} />
        <Arrow s={s} a={[-3.34, -0.64, 0]} b={[-2.14, -0.64, 0]} />
      </Part>
      {[-1.46, 0, 1.46].map((x, i) => (
        <group key={i} position={[x, 0, 0]}>
          <Part scene={s} id="housing" offset={[0, 0, -1.27]}>
            <Drum
              r={0.594}
              h={2.93}
              y={0.575}
              color={BLUE}
              cut={section(s)}
              open
              opacity={0.53}
            />
            {[-0.81, -0.42, 1.66, 2].map(y => (
              <Ring key={y} y={y} r={0.593} color={DARK} />
            ))}
            <Drum r={0.58} b={0.19} h={0.25} y={-0.92} color={STEEL} />
          </Part>
          <Part scene={s} id="fibres" offset={[0, 0, 1]}>
            {seq(19).map(j => (
              <Cylinder
                key={j}
                r={0.068}
                h={2.61}
                at={[
                  ((j % 5) - 2) * 0.16,
                  0.48,
                  (Math.floor(j / 5) - 1.5) * 0.164,
                ]}
                color={j % 2 ? LIGHT : "#f3d491"}
              />
            ))}
            <Cylinder at={[0, 1.8, 0]} r={0.55} h={0.12} color={TRIM} />
            <Tracers
              s={s}
              path={[
                [0.51, -0.46, 0],
                [0.18, 0.46, 0.31],
                [0.18, 1.76, 0.31],
                [0, 2.13, 0],
              ]}
              count={18}
              spread={0.18}
              rate={0.29 + i * 0.027}
              color="#2388a7"
            />
            <Arrow s={s} a={[0, -0.61, 0.73]} b={[0, 1.42, 0.73]} />
          </Part>
          <Part scene={s} id="permeate" offset={[0, 0.68, 0]}>
            <Drum r={0.21} b={0.57} y={2.12} h={0.25} color={LIGHT} />
            <Cylinder h={0.46} r={0.17} at={[0, 2.43, 0]} color={BLUE} />
          </Part>
        </group>
      ))}
      <Part scene={s} id="permeate" offset={[0, 0.68, 0]}>
        <Nozzle at={[0.95, 2.66, 0]} r={0.21} h={5.22} sign={1} />
        <Arrow s={s} a={[1.84, 3.01, 0]} b={[3.43, 3.01, 0]} />
      </Part>
      <Part scene={s} id="reject" offset={[1.09, 0.07, 0.42]}>
        {[-1.46, 0, 1.46].map(x => (
          <Cylinder
            key={x}
            at={[x, 1.3, 0.81]}
            h={0.62}
            rot={Z}
            r={0.093}
            color={OCHRE}
          />
        ))}
        <Member
          a={[-1.58, 1.3, 1.14]}
          b={[3.48, 1.3, 1.14]}
          r={0.12}
          color={OCHRE}
        />
        <Arrow s={s} a={[1.98, 1.62, 1.14]} b={[3.45, 1.62, 1.14]} />
      </Part>
    </group>
  );
}
