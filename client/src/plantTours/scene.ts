import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { applySurface, contactField } from "./surfaces";
import { batchParts, createModule } from "./model";

/** Only the open tour owns a WebGL context. Swap out the equipment at chapter boundaries. */
export function mountModel(canvas: HTMLCanvasElement, failed: () => void) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = 0.82;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const gl = renderer.getContext() as WebGL2RenderingContext;
  let pending: WebGLSync | null = null;
  const scene = new T.Scene();
  // Large luminous panels give stainless surfaces a legible reflection from
  // every angle. No environment image or external request is needed.
  const room = new RoomEnvironment();
  const generator = new T.PMREMGenerator(renderer);
  const lighting = generator.fromScene(room, 0.035, 0.1, 100, { size: 64 });
  scene.environment = lighting.texture;
  scene.environmentIntensity = 0.64;
  generator.dispose();
  room.dispose();
  const clock = { value: 0 };
  let contact: T.Data3DTexture | undefined;
  let shadowTime = -1;
  const sun = new T.DirectionalLight(0xfff8ed, 2.02);
  sun.position.set(-4.3, 7, 4);
  sun.castShadow = true;
  const shadowSize = canvas.clientWidth < 560 ? 768 : 1024;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.radius = 3.2;
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.05, far: 20 });
  sun.shadow.normalBias = 0.015;
  sun.shadow.bias = -0.00022;
  const fill = new T.DirectionalLight(0xe2f3ff, 0.95);
  fill.position.set(5, 3, -2);
  scene.add(new T.HemisphereLight(0xffffff, 0xd0d2d3, 0.67), sun, fill);
  const floor = new T.Mesh(new T.PlaneGeometry(12, 12), new T.ShadowMaterial({ opacity: 0.12 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.13;
  floor.receiveShadow = true;
  scene.add(floor);
  const distance = 14;
  const camera = new T.PerspectiveCamera(24, 1, 0.1, 60);
  let angle = 0.32,
    pitch = 0.48,
    zoom = 1,
    elapsed = 0,
    last = 0,
    raf = 0;
  let playing = false,
    visible = true,
    stopped = false,
    manual = false;
  let model: ReturnType<typeof createModule> | undefined;
  const vertices: number[] = [];
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

  // Fit the *entire* arc on resize or interaction, keeping the focal length
  // fixed during playback so a turning machine doesn't appear to expand.
  const arc = 0.21;
  let centerX = 0,
    centerY = 0,
    height = 4;
  function frame() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!vertices.length || !w || !h) return;
    let low = Infinity,
      high = -Infinity,
      left = Infinity,
      right = -Infinity;
    const sp = Math.sin(pitch),
      cp = Math.cos(pitch);
    for (const offset of manual || reduce.matches ? [0] : [0, arc / 2, arc]) {
      const sx = Math.sin(angle + offset),
        cz = Math.cos(angle + offset);
      for (let i = 0; i < vertices.length; i += 3) {
        const x = vertices[i],
          y = vertices[i + 1],
          z = vertices[i + 2];
        const depth = x * sx + z * cz;
        const scale = distance / (distance - cp * depth - sp * y);
        const u = (x * cz - z * sx) * scale,
          v = (cp * y - sp * depth) * scale;
        low = Math.min(low, v);
        high = Math.max(high, v);
        left = Math.min(left, u);
        right = Math.max(right, u);
      }
    }
    height = Math.max((high - low) * 1.19, ((right - left) * 1.11 * h) / w);
    centerX = (left + right) * 0.5;
    centerY = (high + low) * 0.5 - height * 0.02;
  }
  function orbit() {
    return manual || reduce.matches ? 0 : arc * (1 - Math.exp(-elapsed * 0.083));
  }
  function render() {
    if (stopped || !visible || document.hidden || !model) return;
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    const az = angle + orbit();
    camera.position.set(
      distance * Math.sin(az) * Math.cos(pitch),
      distance * Math.sin(pitch),
      distance * Math.cos(az) * Math.cos(pitch)
    );
    camera.lookAt(0, 0, 0);
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan(height / (2 * distance * zoom)));
    camera.setViewOffset(w, h, (centerX * h * zoom) / height, (-centerY * h * zoom) / height, w, h);
    // Moving scrapers and shafts need fresh shadows. Keep the shadow pass
    // below the display frame rate on phones and reuse it when paused.
    if (Math.abs(elapsed - shadowTime) >= 0.1) {
      renderer.shadowMap.needsUpdate = true;
      shadowTime = elapsed;
    }
    clock.value = elapsed;
    for (const tick of model.ticks) tick(elapsed + 0.3);
    renderer.render(scene, camera);
    pending = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  }
  // Coalesce audio, resize and pointer events into one draw per frame.
  // A paused model needs one draw for an interaction, then goes back to sleep.
  let needsFrame = true;
  function requestDraw() {
    if (!raf && !stopped && visible && !document.hidden) raf = requestAnimationFrame(animate);
  }
  function reframe() {
    needsFrame = true;
    requestDraw();
  }
  function animate(now: number) {
    raf = 0;
    if (stopped || !visible || document.hidden || !model) return;
    // Never build up a backlog of animation frames on a slow GPU. The
    // zero-timeout poll gives controls priority over rendering stale poses.
    if (pending) {
      if (gl.clientWaitSync(pending, 0, 0) === gl.TIMEOUT_EXPIRED) {
        requestDraw();
        return;
      }
      gl.deleteSync(pending);
      pending = null;
    }
    const moving = playing && !reduce.matches;
    if (needsFrame || !moving || !last || now - last >= 32) {
      if (needsFrame) frame();
      needsFrame = false;
      if (moving && last) elapsed += Math.min((now - last) / 1000, 0.25);
      last = moving ? now : 0;
      render();
    }
    if (moving) requestDraw();
  }
  function sync() {
    last = 0;
    reframe();
  }
  function clear() {
    if (!model) return;
    scene.remove(model.root);
    contact?.dispose();
    contact = undefined;
    model.root.traverse(obj => {
      if (obj instanceof T.Mesh) {
        obj.geometry.dispose();
        obj.material.dispose();
      }
    });
    model = undefined;
  }
  function resize() {
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    reframe();
  }
  let startAngle = 0.32,
    elevation = 0.48;
  function reset() {
    angle = startAngle;
    pitch = elevation;
    zoom = 1;
    manual = false;
    reframe();
  }
  function turn(dx: number, dy = 0) {
    angle += orbit();
    manual = true;
    angle += dx;
    pitch = Math.max(0.075, Math.min(1.35, pitch + dy));
    reframe();
  }
  let pointer: number | undefined,
    px = 0,
    py = 0;
  function start(e: PointerEvent) {
    if (e.button !== 0) return;
    pointer = e.pointerId;
    px = e.clientX;
    py = e.clientY;
    canvas.setPointerCapture(pointer);
  }
  function drag(e: PointerEvent) {
    if (e.pointerId !== pointer) return;
    turn((px - e.clientX) * 0.012, (e.clientY - py) * 0.01);
    px = e.clientX;
    py = e.clientY;
  }
  function end() {
    pointer = undefined;
  }
  function lost() {
    stopped = true;
    cancelAnimationFrame(raf);
    failed();
  }
  const events = new AbortController(),
    options = { signal: events.signal };
  canvas.addEventListener("pointerdown", start, options);
  canvas.addEventListener("pointermove", drag, options);
  canvas.addEventListener("lostpointercapture", end, options);
  canvas.addEventListener("webglcontextlost", lost, options);
  document.addEventListener("visibilitychange", sync, options);
  reduce.addEventListener("change", sync, options);
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  const inView = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  inView.observe(canvas);
  resize();
  return {
    set(key: string) {
      clear();
      model = createModule(key);
      batchParts(model.root);
      vertices.length = 0;
      const v = new T.Vector3();
      model.root.updateMatrixWorld();
      startAngle = key === "pump" ? -0.58 : ["centrifuge", "struvite", "uv"].includes(key) ? 0.17 : 0.3;
      elevation = ["nutrient", "primary", "clarifier", "grit", "settle", "aeration", "mix"].includes(key)
        ? 0.59
        : ["centrifuge", "struvite", "digester", "ozone"].includes(key)
          ? 0.37
          : 0.46;
      const shade = contactField(model.root);
      contact = shade;
      model.root.traverse(object => {
        if (!(object instanceof T.Mesh)) return;
        applySurface(object.material, shade, clock);
        const attr = object.geometry.attributes.position;
        for (let i = 0; i < attr.count; i++) {
          v.fromBufferAttribute(attr, i).applyMatrix4(object.matrixWorld);
          vertices.push(v.x, v.y, v.z);
        }
      });
      scene.add(model.root);
      renderer.shadowMap.needsUpdate = true;
      elapsed = 0;
      last = 0;
      reset();
    },
    turn,
    reset,
    scale(factor: number) {
      zoom = Math.min(2.5, Math.max(0.78, zoom * factor));
      requestDraw();
    },
    position(seconds: number) {
      // The media clock can jump after a seek or while the tab is backgrounded.
      // Let frame interpolation handle the gaps between audio timeupdate events.
      if (reduce.matches || Math.abs(seconds - elapsed) < (playing ? 0.5 : 0.015)) return;
      elapsed = seconds;
      last = 0;
      requestDraw();
    },
    play(on: boolean) {
      playing = on;
      sync();
    },
    dispose() {
      stopped = true;
      cancelAnimationFrame(raf);
      if (pending) gl.deleteSync(pending);
      events.abort();
      observer.disconnect();
      inView.disconnect();
      clear();
      floor.geometry.dispose();
      floor.material.dispose();
      sun.shadow.dispose();
      lighting.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
