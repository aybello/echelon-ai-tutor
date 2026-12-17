import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { useEffect, useLayoutEffect, useRef } from "react";
import type { Group } from "three";
import { Pump } from "./equipment/Pump";
import { EquipmentStudioFinish, type SceneProps } from "./equipment/SceneParts";

interface PumpProps extends SceneProps {
  onReady: () => void;
  onLost: () => void;
}

// A lower three-quarter view exposes the vanes and gives the motor real depth.
function FittedPump({ onReady, onLost, ...props }: PumpProps) {
  const { camera, size, gl, invalidate } = useThree();
  const firstFrame = useRef(false);
  const turntable = useRef<Group>(null);
  useLayoutEffect(() => {
    camera.zoom = Math.min(size.width / 8.15, size.height / 5.05);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size, invalidate]);

  useEffect(() => {
    const surface = gl.domElement;
    surface.addEventListener("webglcontextlost", onLost);
    return () => surface.removeEventListener("webglcontextlost", onLost);
  }, [gl, onLost]);

  // Fiber renders after its frame callbacks. The microtask runs after that first
  // draw, rather than reporting readiness just because the component mounted.
  useFrame((_, dt) => {
    if (turntable.current && props.animate) {
      turntable.current.rotation.y = (turntable.current.rotation.y + Math.min(dt, 0.06) * 0.18) % (Math.PI * 2);
    }
    if (firstFrame.current) return;
    firstFrame.current = true;
    queueMicrotask(onReady);
  });

  return (
    <group position={[-0.08, 0.2, 0]}>
      <group ref={turntable} name="homepage-pump-turntable" position={[0.35, 0, 0]}>
        <group position={[-0.35, 0, 0]}>
          <EquipmentStudioFinish><Pump {...props} /></EquipmentStudioFinish>
        </group>
      </group>
    </group>
  );
}

/** No orbit controls here. Swiping over the preview still scrolls the page. */
export default function HomepagePumpScene(props: PumpProps) {
  return (
    <Canvas
      orthographic
      shadows
      frameloop={props.animate ? "always" : "demand"}
      dpr={[1, 1.6]}
      camera={{ position: [-7.8, 3.9, 12.5], zoom: 45 }}
      gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
    >
      <hemisphereLight args={["#f5faff", "#7894b1", 1.25]} />
      <directionalLight position={[-4, 7, 6]} intensity={3.1} castShadow shadow-mapSize={[512, 512]} shadow-bias={-0.001} shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={4} shadow-camera-bottom={-4} />
      <directionalLight position={[5, 2, -5]} color="#9dd8ff" intensity={2.2} />
      <directionalLight position={[-6, 1, -2]} color="#ffe2b3" intensity={0.8} />
      <Environment resolution={64} frames={1}>
        <Lightformer position={[0, 5, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[8, 5, 1]} intensity={2.5} color="#ffffff" />
        <Lightformer position={[-5, 1, 4]} rotation={[0, Math.PI / 3, 0]} scale={[3, 5, 1]} intensity={2} color="#deeeff" />
        <Lightformer position={[5, 2, -4]} rotation={[0, -Math.PI / 3, 0]} scale={[3, 4, 1]} intensity={1.5} color="#a7d3ff" />
      </Environment>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.3, -1.53, 0]} receiveShadow raycast={() => null}>
        <planeGeometry args={[12, 9]} />
        <shadowMaterial transparent opacity={0.16} />
      </mesh>
      <FittedPump {...props} />
    </Canvas>
  );
}
