import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type {
  EquipmentDefinition,
  EquipmentView,
} from "@shared/equipmentRegistry";
import EquipmentAerationScene from "./EquipmentAerationScene";
import EquipmentUnitScene from "./EquipmentUnitScene";
import { aerationCameraZoom } from "@/lib/equipmentAerationModel";
import { supportsWebGL2 } from "@/lib/webglSupport";

/** Camera placement per view. Shared by every scene in the lab. */
export function equipmentCameraPosition(
  view: EquipmentView
): [number, number, number] {
  if (view === "top") return [0.01, 11.5, 0.01];
  // A lower eye height reads as standing on the walkway rather than hovering
  // above the plant, which is how an operator actually sees this structure.
  if (view === "cutaway") return [9.8, 4.2, 9.8];
  if (view === "exploded") return [10.6, 7.0, 10.6];
  return [9.8, 4.9, 9.8];
}

/** Animation runs only when flow is on and the user has not asked for less motion. */
export function shouldAnimate(
  flowing: boolean,
  prefersReducedMotion: boolean,
  exploded = false
) {
  return flowing && !prefersReducedMotion && !exploded;
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}

/**
 * Drives the camera from the view buttons and keeps the model framed on small
 * screens.
 *
 * The `camera` prop on `<Canvas>` only applies on first mount, and OrbitControls
 * then owns the camera. Without this, once a learner drags the model the Top,
 * Cutaway and Exploded buttons stop moving the camera at all, which makes the
 * whole control strip look broken.
 */
function CameraRig({
  view,
  exploded,
  equipment,
  controls,
}: {
  view: EquipmentView;
  exploded: boolean;
  equipment: EquipmentDefinition;
  controls: React.MutableRefObject<{ update: () => void } | null>;
}) {
  const { camera, size } = useThree();

  useEffect(() => {
    const cam = camera as THREE.OrthographicCamera;
    if (!cam.isOrthographicCamera) return;
    cam.zoom = equipment.sceneId === "aeration-basin"
      ? aerationCameraZoom(size.width, size.height, exploded)
      : Math.max(10, Math.min(size.width / 12.6, size.height / (exploded ? 10.8 : 8.4), 70));
    cam.updateProjectionMatrix();
  }, [camera, size.width, size.height, exploded, equipment.sceneId]);

  useEffect(() => {
    const [x, y, z] = equipmentCameraPosition(view);
    camera.position.set(x, y, z);
    camera.lookAt(0, equipment.sceneId === "aeration-basin" ? -0.8 : 0, 0);
    camera.updateProjectionMatrix();
    controls.current?.update();
  }, [camera, view, controls, equipment.sceneId]);

  return null;
}

export default function EquipmentThreeStage({
  equipment,
  view,
  activePart,
  onSelectPart,
  flowing,
  onUnavailable,
}: {
  equipment: EquipmentDefinition;
  view: EquipmentView;
  activePart: string;
  onSelectPart: (id: string) => void;
  flowing: boolean;
  onUnavailable?: () => void;
}) {
  const reduced = usePrefersReducedMotion();
  const exploded = view === "exploded";
  const animate = shouldAnimate(flowing, reduced, exploded);
  const labelLayer = useRef<HTMLDivElement>(null!);
  const controlsRef = useRef<{ update: () => void } | null>(null);

  // Three.js here requires WebGL 2. Use the one shared probe the rest of the
  // app uses, so the page and the stage cannot disagree about whether 3D is
  // available. A looser WebGL 1 check would let the canvas mount and then
  // render nothing at all.
  const [webglOk] = useState(() =>
    typeof document === "undefined" ? true : supportsWebGL2()
  );

  useEffect(() => {
    if (!webglOk) onUnavailable?.();
  }, [webglOk, onUnavailable]);

  if (!webglOk) {
    return (
      <div className="flex min-h-[360px] items-center justify-center p-8 text-sm text-slate-600">
        This browser does not support 3D. Use the Diagram view to continue.
      </div>
    );
  }

  return (
    <div className="relative h-[380px] bg-[#F8FAFC] sm:h-[500px] lg:h-[560px]">
      {/* Keep the label portal independent of the canvas event target. Orbit
          controls can change the connected node while switching views. */}
      {equipment.sceneId === "aeration-basin" && (
        <div ref={labelLayer} className="pointer-events-none absolute inset-0 z-10 overflow-hidden" />
      )}
      <Canvas
        orthographic
        shadows
        dpr={[1, 1.8]}
        camera={{ position: equipmentCameraPosition(view), zoom: 40 }}
        onCreated={({ gl }) => {
          gl.setClearColor("#eaf4f5");
        }}
      >
        <CameraRig view={view} exploded={exploded} equipment={equipment} controls={controlsRef} />
        {/*
          Flat ambient light washed out every surface and made moulded concrete
          look like coloured paper. A sky/ground hemisphere plus a strong keyed
          sun with a wide shadow frustum is what gives the clarifier its weight,
          so the same rig is used here.
        */}
        <color attach="background" args={["#eaf4f5"]} />
        <hemisphereLight args={["#f3fdff", "#607b85", 2.0]} />
        <directionalLight
          position={[6, 12, 7]}
          intensity={2.4}
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-camera-left={-11}
          shadow-camera-right={11}
          shadow-camera-top={11}
          shadow-camera-bottom={-11}
          shadow-normalBias={0.04}
        />
        <directionalLight
          position={[-8, 4, -7]}
          intensity={1.35}
          color="#addfea"
        />

        {equipment.sceneId === "aeration-basin" ? (
          <EquipmentAerationScene
            labelLayer={labelLayer}
            parts={equipment.parts}
            view={view}
            activePart={activePart}
            onSelectPart={onSelectPart}
            animate={animate}
          />
        ) : <EquipmentUnitScene equipment={equipment} view={view} activePart={activePart} onSelectPart={onSelectPart} animate={animate} />}

        <OrbitControls
          ref={controlsRef as never}
          enablePan={false}
          enableZoom
          minZoom={9}
          maxZoom={110}
          maxPolarAngle={Math.PI / 2.05}
          target={[0, equipment.sceneId === "aeration-basin" ? -0.8 : 0, 0]}
        />
      </Canvas>

      {reduced && flowing ? (
        <p className="absolute bottom-2 left-3 rounded bg-white/90 px-2 py-1 text-[11px] text-slate-600">
          Motion reduced to match your system setting.
        </p>
      ) : null}
    </div>
  );
}

export { usePrefersReducedMotion };
