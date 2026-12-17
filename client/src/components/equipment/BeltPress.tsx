import { useEffect, useMemo } from "react";
import * as THREE from "three";
import {
  type Point,
  type SceneProps,
  STEEL,
  LIGHT,
  DARK,
  WATER,
  TRIM,
  PI,
  ZERO,
  X,
  Z,
  TURN,
  seq,
  section,
  Part,
  usePartMesh,
  Surface,
  Box,
  Cylinder,
  Member,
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
  MotorBody,
} from "./ProcessParts";
import {
  cakePath,
  drums,
  idlers,
  lowerPath,
  upperPath,
} from "../../lib/beltPressGeometry";
function travellingBelt(points: typeof lowerPath.points) {
  const path = points.map(p => [p.x, p.y, 0] as Point);
  path.push(path[0]);
  const length = path
    .slice(1)
    .reduce(
      (d, p, i) => d + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]),
      0
    );
  return { path, rate: 0.69 / length, count: Math.round(length / 0.42) };
}
const gravityBelt = travellingBelt(lowerPath.points),
  pressBelt = travellingBelt(upperPath.points);
// A single indexed mesh per fabric keeps the two tangent paths continuous.
function Fabric({
  points,
  width,
  color,
  offset = 0,
  closed = true,
}: {
  points: typeof lowerPath.points;
  width: number;
  color: string;
  offset?: number;
  closed?: boolean;
}) {
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry(),
      positions: number[] = [],
      indices: number[] = [];
    points.forEach(({ x, y, nx, ny }, i) => {
      for (const z of [-width / 2, width / 2])
        positions.push(x + nx * offset, y + ny * offset, z);
      if (i < points.length - 1 || closed) {
        const a = i * 2,
          b = ((i + 1) % points.length) * 2;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    });
    g.setIndex(indices);
    g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    g.computeVertexNormals();
    return g;
  }, [points, width, offset, closed]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh castShadow geometry={geometry} {...usePartMesh()}>
      <Surface color={color} />
    </mesh>
  );
}
export function BeltPress(s: SceneProps) {
  const sides = section(s) ? [-1] : [-1, 1];
  return (
    <group position={[-0.25, -1.26, 0]} scale={0.936}>
      {[-1, 1].map(k => (
        <group key={k} position={[0, 0, 1.51 * k]}>
          <Box at={[0, 0.35, 0]} size={[9.65, 0.23, 0.22]} color={ENAMEL} />
          {[-4.34, -2.24, 0, 2.05, 4.47].map(x => (
            <group key={x} position={[x, 0, 0]}>
              <Box size={[0.56, 0.12, 0.48]} color={STEEL} />
              <Box at={[0, 0.21, 0]} size={[0.22, 0.34, 0.2]} color={DARK} />
            </group>
          ))}
          {sides.includes(k) && (
            <>
              <Box
                at={[0.89, 2.62, 0]}
                size={[6.62, 0.14, 0.15]}
                color={ENAMEL}
              />
              <Box
                at={[-3.34, 1.26, 0]}
                size={[2.66, 0.13, 0.14]}
                color={ENAMEL}
              />
              {[-2.31, 1.12, 4.15].map(x => (
                <Box
                  key={x}
                  at={[x, 1.53, 0]}
                  size={[0.12, 2.17, 0.14]}
                  color={DARK}
                />
              ))}
              <Member
                a={[-4.5, 0.42, 0]}
                b={[-3.28, 1.27, 0]}
                r={0.074}
                color={STEEL}
              />
              <Box
                at={[1.16, 1.88, 0]}
                size={[6, 0.99, 0.047]}
                color={STEEL}
                opacity={0.26}
                passive
              />
            </>
          )}
        </group>
      ))}
      <Part scene={s} id="feed" offset={[-0.41, 0.92, 0]}>
        <Box at={[-4.1, 2.34, 0]} size={[0.85, 0.18, 2.13]} color={LIGHT} />
        {[-1, 1].map(k => (
          <Box
            key={k}
            at={[-4.1 + k * 0.31, 1.99, 0]}
            rot={[0, 0, -k * 0.37]}
            size={[0.064, 0.69, 2.11]}
            color={STEEL}
          />
        ))}
        {[-1, 1].map(k => (
          <Box
            key={k}
            at={[-4.1, 1.99, k * 1.04]}
            size={[0.55, 0.64, 0.06]}
            color={STEEL}
          />
        ))}
        <Box at={[-4.09, 1.63, 0]} size={[0.27, 0.23, 1.61]} color={SLUDGE} />
        <Nozzle at={[-4.86, 2.29, 0]} sign={-1} r={0.16} h={0.76} />
        <Arrow s={s} a={[-5.29, 2.72, 0]} b={[-4.28, 2.72, 0]} />
      </Part>
      <Part scene={s} id="gravity" offset={[0, -0.51, 0.53]}>
        <Tracers
          s={s}
          {...gravityBelt}
          width={2.19}
          r={0.024}
          color="#a2c9c8"
        />
        <Tracers
          s={s}
          path={[
            [-4.09, 1.72, 0],
            [-4.09, 1.58, 0],
            [-2.6, 1.79, 0],
            [-0.21, 2.09, 0],
          ]}
          rate={0.16}
          count={66}
          r={0.047}
          spread={0.69}
          color={SLUDGE}
        />
        <Fabric points={lowerPath.points} width={2.18} color={ENAMEL} />
        <Fabric
          points={cakePath}
          width={1.77}
          color={SLUDGE}
          offset={0.042}
          closed={false}
        />
        {seq(8).map(i => (
          <group key={i} position={[-3.77 + i * 0.42, 1.44 + i * 0.059, 0]}>
            <Cylinder rot={Z} r={0.088} h={2.31} color={STEEL} />
            <Tracers
              s={s}
              path={[
                [0, -0.12, 0],
                [0, -0.89 - i * 0.059, 0],
              ]}
              spread={0.56}
              r={0.038}
              count={12 - i}
              rate={1.09 + i * 0.07}
            />
          </group>
        ))}
        <Arrow s={s} a={[-3.83, 1.84, 0.34]} b={[-2.43, 2.02, 0.34]} />
      </Part>
      <Part scene={s} id="rollers" offset={[0, 0.68, -0.54]}>
        <Tracers s={s} {...pressBelt} width={2.19} r={0.025} color="#afdcce" />
        <Fabric points={upperPath.points} width={2.18} color={TRIM} />
        {[...idlers, ...drums].map(({ x, y, r }, i) => (
          <group key={i} position={[x, y, 0]}>
            <Motion
              s={s}
              pose={(g, t) => {
                g.rotation.z =
                  ((i === 1 || i === 5 || i === 7 ? 1 : -1) * t * 0.69) / r;
              }}
            >
              <Box
                at={[r * 0.64, 0, 1.265]}
                size={[r * 0.51, 0.043, 0.02]}
                color={OCHRE}
              />
              <Cylinder r={r} h={2.36} rot={Z} color={STEEL} />
              <Cylinder r={r * 0.96} h={2.44} rot={Z} color={DARK} />
              <Cylinder r={r * 0.83} h={2.48} rot={Z} color={LIGHT} />
              <Cylinder r={r * 0.58} h={2.52} rot={Z} color={ENAMEL} />
              <Cylinder r={r * 0.29} h={3.35} rot={Z} color={OCHRE} />
            </Motion>
            {[-1, 1].map(k => (
              <group key={k} position={[0, 0, k * 1.51]}>
                <Box size={[r + 0.05, r, 0.16]} color={ENAMEL} />
                <Cylinder rot={Z} r={r * 0.41} h={0.245} color={DARK} />
                {sides.includes(k) && (
                  <Box
                    at={[0, (0.41 - y) / 2, 0]}
                    size={[0.1, y - 0.41, 0.11]}
                    color={ENAMEL}
                  />
                )}
              </group>
            ))}
            {i > 3 &&
              seq(6).map(j => (
                <Cylinder
                  key={j}
                  at={[
                    r * 0.72 * Math.cos((j * PI) / 3),
                    r * 0.72 * Math.sin((j * PI) / 3),
                    1.25,
                  ]}
                  r={0.028}
                  h={0.041}
                  rot={Z}
                  n={6}
                  color={DARK}
                />
              ))}
          </group>
        ))}
        <group position={[4.47, 1.49, -1.99]} rotation={TURN}>
          <MotorBody at={ZERO} l={0.74} r={0.32} />
        </group>
        {[-1, 1].map(k => (
          <group key={k} position={[-3.99, 0.92, k * 1.42]}>
            <Cylinder r={0.112} h={0.79} rot={X} color={OCHRE} />
            <Cylinder r={0.055} h={1.36} rot={X} color={STEEL} />
          </group>
        ))}
        <Arrow s={s} a={[0.57, 2.87, 1.19]} b={[3.68, 2.87, 1.19]} />
      </Part>
      <Part scene={s} id="cake" offset={[0.81, 0.47, 0]}>
        <Box
          at={[4.94, 1.38, 0]}
          rot={[0, 0, -0.58]}
          size={[1.16, 0.09, 2.06]}
          color={LIGHT}
        />
        <Box at={[4.62, 1.68, 0]} size={[0.074, 0.12, 1.87]} color={DARK} />
        {seq(5).map(i => (
          <Motion
            key={i}
            s={s}
            pose={(g, t) => {
              const x = (i * 0.223 + t * 0.585) % 1.115;
              g.position.set(
                x - i * 0.223,
                -(x - i * 0.223) * 0.66 - Math.max(0, x - 0.87) ** 2 * 8,
                0
              );
              g.scale.y = Math.min(1, (1.115 - x) * 10);
            }}
          >
            <Box
              at={[4.64 + i * 0.223, 1.69 - i * 0.147, 0]}
              size={[0.218, 0.122, 1.43 + (i % 2) * 0.14]}
              rot={[0, 0, -0.58]}
              color={SLUDGE}
            />
          </Motion>
        ))}
      </Part>
      <Part scene={s} id="filtrate" offset={[0, -1, 0.45]}>
        <Box at={[-0.28, 0.43, 0]} size={[8.42, 0.13, 2.44]} color={STEEL} />
        <Box at={[-0.28, 0.51, 0]} size={[8.27, 0.046, 2.33]} color={WATER} />
        {[-1, 1].map(k => (
          <Box
            key={k}
            at={[-0.28, 0.57, k * 1.19]}
            size={[8.42, 0.24, 0.08]}
            color={STEEL}
          />
        ))}
        <Cylinder
          at={[-2.96, 0.44, 1.64]}
          rot={Z}
          r={0.147}
          h={1.34}
          color={BLUE}
        />
        <Cylinder
          at={[2.42, 1.28, 0]}
          rot={Z}
          h={3.54}
          r={0.065}
          color={BLUE}
        />
        {seq(9).map(i => (
          <Member
            key={i}
            a={[2.42, 1.25, -0.91 + i * 0.227]}
            b={[2.17, 0.94, -0.91 + i * 0.227]}
            r={0.022}
            color={WATER}
          />
        ))}
        <Arrow s={s} a={[-2.96, 0.79, 1.33]} b={[-2.96, 0.79, 2.57]} />
      </Part>
    </group>
  );
}
