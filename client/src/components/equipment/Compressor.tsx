import {
  type SceneProps,
  STEEL,
  DARK,
  X,
  Z,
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
  OCHRE,
  BLUE,
  ENAMEL,
  Drum,
  Gauge,
  MotorBody,
} from "./ProcessParts";
export function Compressor(s: SceneProps) {
  return (
    <group scale={1.09}>
      <Part scene={s} id="receiver" offset={[0, -0.74, 0]}>
        <Cylinder at={[0, -0.84, 0]} h={5.47} rot={X} r={0.94} color={BLUE} />
        {[-1, 1].map(k => (
          <group key={k}>
            <Cylinder
              at={[k * 2.89, -0.84, 0]}
              rot={X}
              h={0.34}
              r={k === 1 ? 0.7 : 0.93}
              b={k === 1 ? 0.93 : 0.7}
              color={BLUE}
            />
            <Cylinder
              at={[k * 3.12, -0.84, 0]}
              rot={X}
              h={0.17}
              r={k === 1 ? 0.22 : 0.7}
              b={k === 1 ? 0.7 : 0.22}
              color={ENAMEL}
            />
            <Cylinder
              at={[k * 2, -0.84, 0]}
              rot={X}
              r={0.964}
              h={0.13}
              color={STEEL}
            />
            <Box
              at={[k * 2, -1.78, 0]}
              size={[0.33, 0.39, 1.46]}
              color={DARK}
            />
            <Box
              at={[k * 2, -1.97, 0]}
              size={[0.51, 0.12, 1.73]}
              color={STEEL}
            />
          </group>
        ))}
        <Gauge at={[2.35, 0.46, 0]} />
      </Part>
      <Box at={[-0.26, 0.15, 0]} size={[4.04, 0.18, 1.44]} color={DARK} />
      <MotorBody at={[-1.38, 0.81, 0]} l={1.47} r={0.55} />
      <Part scene={s} id="cylinder" offset={[0, 0.65, -0.31]}>
        <group position={[0.31, 0, 0]}>
          <Cylinder at={[0, 0.77, 0]} rot={Z} r={0.62} h={1.08} color={STEEL} />
          <Cylinder
            at={[0, 0.77, 0.56]}
            rot={Z}
            r={0.46}
            h={0.11}
            color={DARK}
          />
          <Drum
            r={0.52}
            y={1.67}
            h={1.08}
            open
            color={STEEL}
            cut={section(s)}
          />
          <group position={[0, 0.77, 0]}>
            <Motion
              s={s}
              pose={(g, t) => {
                g.rotation.z = -3.8 * t;
              }}
            >
              <Box
                at={[0, 0.24, 0.645]}
                size={[0.089, 0.16, 0.04]}
                color={OCHRE}
              />
            </Motion>
          </group>
          <Motion
            s={s}
            pose={(g, t) => {
              g.position.y = 0.27 * Math.cos(3.8 * t);
            }}
          >
            <Cylinder at={[0, 1.66, 0]} r={0.45} h={0.33} color={OCHRE} />
            <Cylinder at={[0, 1.23, 0]} r={0.07} h={0.62} color={DARK} />
          </Motion>
          {seq(6).map(i => (
            <Drum
              key={i}
              r={0.608}
              y={1.24 + i * 0.158}
              h={0.052}
              color={DARK}
              cut={section(s)}
            />
          ))}
          <Box at={[0, 2.24, 0]} size={[1.19, 0.17, 1.18]} color={ENAMEL} />
        </group>
      </Part>
      <Part scene={s} id="intake" offset={[-0.77, 0.42, 0]}>
        <Member
          a={[0.18, 2.25, 0]}
          b={[-1.41, 2.25, 0]}
          r={0.138}
          color={DARK}
        />
        <Cylinder at={[-1.46, 2.26, 0]} r={0.45} h={0.49} color={OCHRE} />
        {[2.02, 2.52].map(y => (
          <Cylinder key={y} at={[-1.46, y, 0]} r={0.51} h={0.09} color={DARK} />
        ))}
        <Arrow s={s} a={[-3.19, 2.25, 0]} b={[-2, 2.25, 0]} />
      </Part>
      <Part scene={s} id="cooler" offset={[0.69, 0.1, 0.71]}>
        <Tube
          points={[
            [0.62, 2.24, 0],
            [1.66, 2.24, 0],
            [1.89, 2.01, 0],
            [1.89, 0.68, 0],
            [1.68, 0.43, 0],
            [1.3, 0.32, 0],
            [1.3, -0.21, 0],
          ]}
          color={OCHRE}
          r={0.117}
        />
        {seq(10).map(i => (
          <Box
            key={i}
            at={[1.89, 0.83 + i * 0.12, 0]}
            size={[0.77, 0.044, 0.92]}
            color={STEEL}
          />
        ))}
        <Arrow s={s} a={[2.63, 1.94, 0]} b={[2.63, 0.82, 0]} />
      </Part>
      <Part scene={s} id="outlet" offset={[0.95, 0, 0]}>
        <Nozzle at={[3.73, -0.84, 0]} h={1.11} sign={1} r={0.16} />
        <Cylinder at={[3.55, -0.69, 0]} h={0.46} r={0.19} color={OCHRE} />
        <Box at={[3.55, -0.43, 0]} size={[0.11, 0.095, 0.64]} color={DARK} />
        <Arrow s={s} a={[3.31, -0.84, 0.44]} b={[4.38, -0.84, 0.44]} />
      </Part>
    </group>
  );
}
