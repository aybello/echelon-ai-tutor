import {
  type SceneProps,
  STEEL,
  DARK,
  CONCRETE,
  WATER,
  PI,
  seq,
  section,
  Part,
  Box,
  Cylinder,
  Member,
  Tube,
  Nozzle,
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
} from "./ProcessParts";
export function Thickener(s: SceneProps) {
  const cut = section(s);
  return (
    <group scale={1.13}>
      <Drum r={2.84} h={1.71} y={0.07} open color={CONCRETE} cut={cut} />
      <Drum
        r={2.84}
        b={0.43}
        h={0.85}
        y={-1.21}
        color={CONCRETE}
        cut={cut}
        open
      />
      {seq(6).map(i => (
        <group key={i} rotation={[0, (i * PI) / 3, 0]}>
          <Box at={[0, -1.73, 2.48]} size={[0.18, 1.8, 0.18]} color={DARK} />
          <Box at={[0, -2.67, 2.48]} size={[0.5, 0.1, 0.47]} color={STEEL} />
        </group>
      ))}
      <Part scene={s} id="blanket" offset={[0, -0.55, 0]}>
        <Tracers
          s={s}
          path={[
            [0, 0.63, 0],
            [0, -0.55, 0],
          ]}
          count={104}
          rate={0.13}
          r={0.044}
          color={SLUDGE}
          spread={2.49}
        />
        <Drum
          r={2.77}
          b={0.43}
          h={0.86}
          y={-1.15}
          color={SLUDGE}
          opacity={0.82}
          cut={cut}
        />
        <Drum
          r={2.77}
          h={0.74}
          y={-0.36}
          color={SLUDGE}
          opacity={0.6}
          cut={cut}
        />
        <Drum
          r={2.77}
          h={0.68}
          y={0.37}
          color={WATER}
          opacity={0.22}
          cut={cut}
        />
      </Part>
      <Part scene={s} id="feed" offset={[-0.37, 0.93, 0]}>
        <Drum r={0.68} h={1.11} y={0.53} color={ENAMEL} open cut={cut} />
        <Nozzle at={[-2.26, 0.74, 0]} r={0.187} sign={-1} h={3.33} />
        <Arrow s={s} a={[-3.92, 1.27, 0]} b={[-0.63, 1.27, 0]} />
      </Part>
      <Part scene={s} id="rake" offset={[0, 0.84, 0.96]}>
        <Cylinder r={0.119} h={3.09} at={[0, 0.19, 0]} color={DARK} />
        <Cylinder r={0.37} h={0.47} at={[0, 1.55, 0]} color={BLUE} />
        <Box at={[0, 1.23, 0]} size={[0.71, 0.13, 5.78]} color={STEEL} />
        <Motion
          s={s}
          pose={(g, t) => {
            g.rotation.y = -t * 0.29;
          }}
        >
          {[-1, 1].map(k => (
            <group key={k} rotation={[0, k === 1 ? -0.48 : PI - 0.48, 0]}>
              <Member
                a={[0, -1.04, 0]}
                b={[2.59, -0.35, 0]}
                r={0.083}
                color={DARK}
              />
              <Member a={[0, -0.19, 0]} b={[2.59, -0.35, 0]} color={STEEL} />
              {seq(6).map(i => (
                <Box
                  key={i}
                  at={[0.42 + i * 0.391, -1.13 + i * 0.102, 0]}
                  size={[0.39, 0.35, 0.078]}
                  rot={[0, 0.48, 0.29]}
                  color={OCHRE}
                />
              ))}
            </group>
          ))}
        </Motion>
      </Part>
      <Part scene={s} id="underflow" offset={[0.32, -0.68, 0]}>
        <Tube
          points={[
            [0, -1.53, 0],
            [0, -2, 0],
            [0.34, -2.1, 0],
            [3.39, -2.1, 0],
          ]}
          r={0.213}
          color={SLUDGE}
        />
        <Arrow s={s} a={[0.5, -1.72, 0]} b={[3.26, -1.72, 0]} />
      </Part>
      <Part scene={s} id="overflow" offset={[0.82, 0.69, 0]}>
        <Ring y={0.84} r={2.81} t={0.134} color={BLUE} />
        <Ring y={0.86} r={2.63} t={0.048} color={STEEL} />
        <Nozzle at={[3.29, 0.83, 0]} h={1.09} sign={1} r={0.179} />
      </Part>
    </group>
  );
}
