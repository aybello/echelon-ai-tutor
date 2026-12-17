import { Canvas, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect } from "react";
import { Pump } from "./equipment/Pump";
import type { SceneProps } from "./equipment/SceneParts";

interface PumpProps extends SceneProps {
  onReady: () => void;
  onLost: () => void;
}

// The closer view from the suction side exposes the vanes in the cutaway.
function FittedPump({ onReady, onLost, ...props }: PumpProps) {
  const { camera, size, gl, invalidate } = useThree();
  useLayoutEffect(() => {
    camera.zoom = Math.min(size.width / 7.55, size.height / 4.65);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size, invalidate]);

  useEffect(() => {
    const surface = gl.domElement;
    surface.addEventListener("webglcontextlost", onLost);
    const frame = requestAnimationFrame(onReady);
    return () => {
      cancelAnimationFrame(frame);
      surface.removeEventListener("webglcontextlost", onLost);
    };
  }, [gl, onLost, onReady]);

  return (
    <group position={[-0.12, 0.28, 0]}>
      <Pump {...props} />
    </group>
  );
}

/** No orbit controls here. Swiping over the preview still scrolls the page. */
export default function HomepagePumpScene(props: PumpProps) {
  return (
    <Canvas
      orthographic
      frameloop={props.animate ? "always" : "demand"}
      dpr={[1, 1.6]}
      camera={{ position: [-8.8, 4.65, 11.5], zoom: 45 }}
      gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
    >
      <hemisphereLight args={["#f2f8ff", "#9cbbd7", 1.9]} />
      <directionalLight position={[-5, 8, 5]} intensity={2.8} />
      <directionalLight position={[5, 3, -5]} color="#bbd9ff" intensity={2} />
      <FittedPump {...props} />
    </Canvas>
  );
}
