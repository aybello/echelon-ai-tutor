import type { skid, SkidState } from "../dosing/skid";
import type { twin, TwinState } from "../instrumentation/twin";
import type { Rig, RigState } from "../pumping/rigState";
import { city } from "../municipality/city";
import { supply } from "../municipality/supply";
import { sewer } from "../municipality/sewer";
import {
  isNetwork,
  collection,
  distribution,
  validMode,
  type Mode,
} from "@shared/municipality";
import * as T from "three";
import { buildSite } from "./site";
import { drinking } from "./drinking";
import { field } from "./field";
import { waste } from "./waste";
import type { Section } from "./section";
import type { UnitId, PathKey } from "@shared/processLab";

export type Frame = {
  cut: boolean;
  flow: number;
  fault?: string;
  layer: number;
  paused: boolean;
  drop: number;
  mode?: Mode;
  rigState?: RigState;
  twinState?: TwinState;
  skidState?: SkidState;
};
export function assemble(id: UnitId): Section {
  const part =
    supply(id) ?? sewer(id) ?? waste(id) ?? drinking(id) ?? field(id);
  if (!part) throw new Error("Unknown process model");
  return part;
}

function dispose(scene: T.Scene) {
  const textures = new Set<T.Texture>();
  const materials = new Set<T.Material>();
  scene.traverse(obj => {
    if (obj instanceof T.DirectionalLight) obj.shadow.dispose();
    if (!(
      obj instanceof T.Mesh ||
      obj instanceof T.Points ||
      obj instanceof T.Line
    ))
      return;
    obj.geometry.dispose();
    if (obj instanceof T.InstancedMesh) obj.dispose();
    for (const m of Array.isArray(obj.material) ? obj.material : [obj.material])
      materials.add(m);
  });
  for (const m of materials) {
    for (const v of Object.values(m))
      if (v instanceof T.Texture) textures.add(v);
    if (m instanceof T.ShaderMaterial)
      for (const u of Object.values(m.uniforms))
        if (u.value instanceof T.Texture) textures.add(u.value);
    m.dispose();
  }
  for (const t of textures) t.dispose();
}

export function mount(
  canvas: HTMLCanvasElement,
  group: PathKey,
  unit: UnitId | undefined,
  initial: Frame,
  camera?: { current: { az: number; el: number; zoom: number } | null },
  rig?: Rig,
  station?: ReturnType<typeof twin>,
  dosing?: ReturnType<typeof skid>
) {
  const scene = new T.Scene();
  const clock = { value: 1.3 };
  const network = isNetwork(group);
  const plant =
    unit || rig || station || dosing
      ? null
      : network
        ? city(group)
        : buildSite(group === "water", clock);
  const section = unit && !rig && !station && !dosing ? assemble(unit) : null;
  const model = dosing ?? station ?? rig ?? section;
  const round =
    unit === "secondary" || unit === "primary" || unit === "settling";
  const gl = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = T.PCFShadowMap;
  gl.shadowMap.autoUpdate = false;
  const cam = new T.OrthographicCamera(-16, 16, 9, -9, 0.1, 140);
  const key = new T.DirectionalLight(0xfff6e6, 2.27),
    rim = new T.DirectionalLight(0xdbf5ff, 1.12);
  key.position.set(
    ...((plant ? [-12, 22, 10] : [-5, 13, 7]) as [number, number, number])
  );
  key.castShadow = true;
  const sw = plant ? 19 : 8;
  Object.assign(key.shadow.camera, {
    left: -sw,
    right: sw,
    top: sw,
    bottom: -sw,
    near: 1,
    far: 54,
  });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.mapSize.setScalar(plant ? 1536 : 1024);
  key.shadow.normalBias = 0.019;
  key.shadow.bias = -0.00017;
  key.shadow.radius = 2.45;
  rim.position.set(9, 7, -11);
  scene.add(key, rim, new T.HemisphereLight(0xe7f7ff, 0xc9dadd, 1.66));
  if (plant) scene.add(plant.site);
  if (model) {
    scene.add(model.root);
    const floor = new T.Mesh(
      new T.PlaneGeometry(40, 38),
      new T.ShadowMaterial({ opacity: 0.14 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.07;
    floor.receiveShadow = true;
    scene.add(floor);
  }
  let state = initial,
    w = 0,
    h = 0,
    zoom = 1,
    phase = 0,
    live = true,
    req = 0,
    last = 0,
    dirty = true,
    stopped = false;
  let drag: { x: number; y: number; az: number; el: number } | null = null;
  const startAz =
      network && plant ? 0.285 : plant ? 0.277 : round ? 0.13 : 0.193,
    startEl = network && plant ? 0.685 : plant ? 0.61 : round ? 0.438 : 0.43;
  let az = camera?.current?.az ?? startAz,
    el = camera?.current?.el ?? startEl;
  zoom = camera?.current?.zoom ?? 1;
  const clamp = (n: number, lo: number, hi: number) =>
    Math.max(lo, Math.min(n, hi));
  const mark = () => {
    if (!stopped && live && !document.hidden && !req)
      req = requestAnimationFrame(tick);
  };
  const pins = Array.from(
    canvas.parentElement!.querySelectorAll<HTMLButtonElement>("[data-pin]")
  );
  const point = new T.Vector3();
  const target = new T.Vector3(
    0,
    network && plant ? 0.88 : plant ? 0.63 : round ? 1.45 : 1.66,
    0
  );
  const draw = () => {
    if (!w || !h) return;
    const aspect = w / h;
    const extent =
      Math.abs(Math.cos(az)) * (plant ? 15.4 : 6.3) +
      Math.abs(Math.sin(az)) * (plant ? 30.42 : 10.5);
    const ht = plant
      ? Math.max(
          (network ? 35.2 : 34.9) / aspect,
          16.4,
          extent * Math.sin(el) + (network ? 7.18 : 3.32) * Math.cos(el)
        )
      : Math.max(
          (round ? 12.3 : 12.55) / aspect,
          round ? 8.85 : 8.05,
          round
            ? 10 * Math.sin(el) + 4 * Math.cos(el)
            : extent * Math.sin(el) + 4.85 * Math.cos(el)
        );
    const hh = ht / zoom;
    cam.left = (-hh * aspect) / 2;
    cam.right = -cam.left;
    cam.top = hh / 2;
    cam.bottom = -cam.top;
    cam.position
      .set(
        Math.sin(az) * Math.cos(el),
        Math.sin(el),
        Math.cos(az) * Math.cos(el)
      )
      .multiplyScalar(64)
      .add(target);
    cam.lookAt(target);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    if (plant) {
      plant.follow(state.drop);
      plant.tick(clock.value, phase, state.layer, state.mode);
    }
    if (dosing && state.skidState)
      dosing.tick(clock.value, state.skidState, state.cut);
    if (station && state.twinState)
      station.tick(clock.value, state.twinState, state.cut);
    if (rig && state.rigState) rig.tick(clock.value, state.rigState, state.cut);
    section?.tick(
      clock.value,
      group === "supply"
        ? distribution(
            state.mode && validMode("supply", state.mode)
              ? state.mode
              : "normal"
          ).fill
        : group === "sewer"
          ? collection(
              state.mode && validMode("sewer", state.mode) ? state.mode : "dry"
            ).fill
          : (state.flow - 6000) / 6000,
      state.cut,
      state.mode ?? state.fault
    );
    gl.shadowMap.needsUpdate = dirty;
    gl.render(scene, cam);
    if (!dirty && !model) return;
    for (const [i, button] of pins.entries()) {
      if (plant) point.copy(plant.stations[i].pin);
      else if (model) point.fromArray(model.pins[i]);
      point.project(cam);
      const x = ((1 + point.x) * w) / 2,
        y = ((1 - point.y) * h) / 2;
      button.hidden =
        (!!model && (!state.cut || Math.cos(az) < 0.4)) ||
        x < 10 ||
        x > w - 10 ||
        y < 0 ||
        y > h;
      button.style.left = x + "px";
      button.style.top = clamp(y, 19, h - 17) + "px";
    }
    dirty = false;
  };
  function tick(now: number) {
    req = 0;
    if (stopped || !live) return;
    if (!state.paused && last && now - last < 30 && !dirty) {
      mark();
      return;
    }
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    if (!state.paused) {
      clock.value += dt;
      phase += dt * (state.flow / 6000) * 1.05;
    }
    draw();
    if (!state.paused) mark();
  }
  const redraw = () => {
    dirty = true;
    mark();
  };
  const resize = () => {
    const b = canvas.getBoundingClientRect();
    w = b.width;
    h = b.height;
    if (!w || !h) return;
    gl.setPixelRatio(Math.min(1.85, window.devicePixelRatio || 1));
    gl.setSize(w, h, false);
    redraw();
  };
  const size = new ResizeObserver(resize),
    visible = new IntersectionObserver(([e]) => {
      live = e.isIntersecting;
      if (live) {
        last = 0;
        redraw();
      }
    });
  size.observe(canvas);
  visible.observe(canvas);
  const abort = new AbortController(),
    opts = { signal: abort.signal };
  document.addEventListener(
    "visibilitychange",
    () => {
      last = 0;
      redraw();
    },
    opts
  );
  canvas.addEventListener(
    "pointerdown",
    e => {
      if (e.button !== 0) return;
      drag = { x: e.clientX, y: e.clientY, az, el };
      canvas.setPointerCapture(e.pointerId);
    },
    opts
  );
  canvas.addEventListener(
    "lostpointercapture",
    () => {
      drag = null;
    },
    opts
  );
  canvas.addEventListener(
    "pointermove",
    e => {
      if (!drag) return;
      az = drag.az - (e.clientX - drag.x) * 0.009;
      el = clamp(drag.el + (e.clientY - drag.y) * 0.006, 0.18, 1.46);
      redraw();
    },
    opts
  );
  const reset = () => {
    zoom = 1;
    az = startAz;
    el = startEl;
    redraw();
  };
  canvas.addEventListener(
    "keydown",
    e => {
      if (e.key === "ArrowLeft") az += 0.12;
      else if (e.key === "ArrowRight") az -= 0.12;
      else if (e.key === "ArrowUp") el = clamp(el + 0.12, 0.18, 1.46);
      else if (e.key === "ArrowDown") el = clamp(el - 0.12, 0.18, 1.46);
      else if (e.key === "Home") reset();
      else return;
      e.preventDefault();
      redraw();
    },
    opts
  );
  resize();
  draw();
  return {
    reset,
    markers: plant?.markers,
    update(next: Frame) {
      if (
        next.mode !== state.mode ||
        next.rigState !== state.rigState ||
        next.twinState !== state.twinState ||
        next.skidState !== state.skidState ||
        next.cut !== state.cut ||
        next.fault !== state.fault ||
        next.layer !== state.layer ||
        next.paused !== state.paused
      )
        dirty = true;
      if (next.paused !== state.paused) last = 0;
      state = next;
      mark();
    },
    zoom(by: number) {
      zoom = clamp(zoom + by, 0.72, 1.95);
      redraw();
    },
    destroy() {
      if (camera) camera.current = { az, el, zoom };
      stopped = true;
      abort.abort();
      cancelAnimationFrame(req);
      size.disconnect();
      visible.disconnect();
      dispose(scene);
      gl.dispose();
      gl.forceContextLoss();
    },
  };
}
