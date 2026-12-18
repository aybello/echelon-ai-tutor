import * as THREE from "three";
import { buildGrounds } from "./grounds";
import { buildClarifier } from "./clarifier";
import { buildFilters } from "./filters";
import { buildPumpRoom } from "./pumpRoom";
import { buildWater } from "./water";

export type View = "plant" | "clarifier" | "filters" | "pumps";
type Shot = { target: THREE.Vector3; angle: number; tilt: number; width: number; height: number };
const shots: Record<View, Shot> = {
  plant: { target: new THREE.Vector3(0, 2.17, 0), angle: -0.39, tilt: 0.475, width: 27.9, height: 16.55 },
  clarifier: {
    target: new THREE.Vector3(-5.15, 1.48, 2.5),
    angle: -0.8,
    tilt: 0.58,
    width: 12.15,
    height: 7.98,
  },
  filters: { target: new THREE.Vector3(4.7, 2, -1.66), angle: 0.29, tilt: 0.865, width: 13.35, height: 8.95 },
  pumps: { target: new THREE.Vector3(5.93, 2.07, 5.05), angle: -0.3, tilt: 0.31, width: 11.05, height: 6.39 },
};

const anchors = {
  clarifier: new THREE.Vector3(-5.15, 4.45, 2.5),
  filters: new THREE.Vector3(4.7, 4.32, -1.66),
  pumps: new THREE.Vector3(6.51, 5.15, 4.51),
};
export type Station = keyof typeof anchors;

function baseShadow() {
  const map = document.createElement("canvas");
  map.width = 512;
  map.height = 400;
  const ctx = map.getContext("2d")!;
  ctx.filter = "blur(14px)";
  ctx.fillStyle = "rgba(22,46,62,.26)";
  ctx.fillRect(65, 55, 386, 284);
  ctx.filter = "blur(4px)";
  ctx.fillStyle = "rgba(12,35,53,.33)";
  ctx.fillRect(64, 58, 383, 281);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(29, 22.8),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(map), transparent: true, depthWrite: false })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -0.46;
  return mesh;
}

export function mountPlant(canvas: HTMLCanvasElement, markers: Record<Station, HTMLButtonElement>) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-15, 15, 9, -9, 0.1, 125);
  const sun = new THREE.DirectionalLight(0xfff5e9, 2.44);
  sun.position.set(-8, 18, 9);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 42 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.setScalar(1536);
  sun.shadow.normalBias = 0.021;
  sun.shadow.bias = -0.00018;
  sun.shadow.radius = 2.5;
  const fill = new THREE.DirectionalLight(0xe0f3ff, 1.22);
  fill.position.set(7, 6, -11);
  scene.add(new THREE.HemisphereLight(0xf4fcff, 0xd0ccc3, 1.47), sun, fill, baseShadow());
  const site = new THREE.Group();
  scene.add(site);
  buildGrounds(site);
  const turnBridge = buildClarifier(site);
  buildFilters(site);
  const turnRotor = buildPumpRoom(site);
  const water = buildWater(site);
  const points = Object.entries(anchors) as [Station, THREE.Vector3][];
  const projected = new THREE.Vector3();

  let view: View = "plant";
  const pose = { ...shots.plant, target: shots.plant.target.clone() };
  let start = pose,
    end = shots.plant;
  let progress = 1,
    elapsed = 0,
    phase = 0,
    aspect = 1;
  let visible = false,
    playing = false,
    dragging = false,
    reduced = false;
  let frame = 0,
    last = 0,
    drift = 0;

  function draw() {
    const angle = pose.angle + drift;
    const { tilt, target } = pose;
    // Fit the long diagonal as the user orbits, including the roof and trees.
    const span = Math.abs(Math.sin(angle)) * 22 + Math.abs(Math.cos(angle)) * 16;
    const siteWeight = THREE.MathUtils.smoothstep(pose.width, 15, 27);
    const height = Math.max(
      pose.height,
      pose.width / aspect,
      siteWeight * (span * Math.sin(tilt) + 6.72 * Math.cos(tilt))
    );
    camera.left = -(camera.right = (height * aspect) / 2);
    camera.bottom = -(camera.top = height / 2);
    camera.updateProjectionMatrix();

    camera.position
      .set(Math.sin(angle) * Math.cos(tilt), Math.sin(tilt), Math.cos(angle) * Math.cos(tilt))
      .multiplyScalar(55)
      .add(target);
    camera.lookAt(target);
    turnBridge(elapsed);
    turnRotor(elapsed);
    water.update(elapsed);
    renderer.render(scene, camera);
    if (view === "plant")
      for (const [key, anchor] of points) {
        projected.copy(anchor).project(camera);
        const style = markers[key].style;
        style.left = 50 + projected.x * 50 + "%";
        style.top = 50 - projected.y * 50 + "%";
        style.visibility = progress > 0.94 ? "visible" : "hidden";
      }
  }
  function request() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(step);
  }
  function step(now: number) {
    frame = 0;
    const delta = last ? (now - last) / 1000 : 0;
    const dt = Math.min(0.1, delta);
    last = now;
    if (playing) elapsed += dt;
    if (progress < 1) {
      progress = Math.min(1, progress + delta / 1.12);
      const t = progress * progress * progress * (progress * (progress * 6 - 15) + 10);
      pose.target.lerpVectors(start.target, end.target, t);
      pose.angle = THREE.MathUtils.lerp(start.angle, end.angle, t);
      pose.tilt = THREE.MathUtils.lerp(start.tilt, end.tilt, t);
      pose.width = THREE.MathUtils.lerp(start.width, end.width, t);
      pose.height = THREE.MathUtils.lerp(start.height, end.height, t);
      // Pull back slightly when travelling from one machine to another.
      if (start.width < 15 && end.width < 15) pose.width += Math.sin(t * Math.PI) * 6;
    } else if (playing && !dragging) {
      phase += dt * 0.225;
      drift = Math.sin(phase) * (view === "plant" ? 0.202 : 0.062);
    }
    draw();
    if (playing || progress < 1) request();
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    aspect = w / h;
    // Supersample fine railings, with an upper bound for expanded views.
    renderer.setPixelRatio(Math.min(2, Math.max(1.4, window.devicePixelRatio || 1), 1750 / w));
    renderer.setSize(w, h, false);
    draw();
  }
  function resume() {
    last = 0;
    if (visible && !document.hidden) request();
    else {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    resume();
  });
  const resizer = new ResizeObserver(resize);
  resizer.observe(canvas);
  observer.observe(canvas);
  document.addEventListener("visibilitychange", resume);
  resize();

  return {
    play(active: boolean, reduce: boolean) {
      playing = active;
      reduced = reduce;
      last = 0;
      if (reduce && progress < 1) {
        Object.assign(pose, end, { target: end.target.clone() });
        progress = 1;
      }
      request();
    },
    select(which: View) {
      view = which;
      pose.angle += drift;
      drift = phase = 0;
      start = { ...pose, target: pose.target.clone() };
      end = shots[which];
      // Take the short arc even after several manual revolutions.
      start.angle += Math.round((end.angle - start.angle) / (2 * Math.PI)) * 2 * Math.PI;
      if (reduced) {
        Object.assign(pose, end, { target: end.target.clone() });
        progress = 1;
        draw();
      } else {
        progress = 0;
        last = 0;
        request();
      }
    },
    rotate(delta: number) {
      if (progress < 1) return;
      pose.angle -= (delta * 2 * Math.PI) / Math.max(1, canvas.clientWidth);
      // Keep the open side of the pump-room cutaway facing the visitor.
      if (view === "pumps") pose.angle = THREE.MathUtils.clamp(pose.angle, -0.84, 0.3);
      if (view === "filters") pose.angle = THREE.MathUtils.clamp(pose.angle, -0.68, 1.04);
      request();
    },
    drag(active: boolean) {
      dragging = active;
    },
    dispose() {
      document.removeEventListener("visibilitychange", resume);
      resizer.disconnect();
      observer.disconnect();
      cancelAnimationFrame(frame);
      sun.shadow.dispose();
      water.dispose();
      scene.traverse(item => {
        if (item instanceof THREE.Mesh) {
          item.geometry.dispose();
          const m = item.material;
          m.map?.dispose();
          m.dispose();
        }
      });
      renderer.dispose();
    },
  };
}
