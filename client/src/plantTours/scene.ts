import * as T from "three";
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
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene();
  const sun = new T.DirectionalLight(0xfff9e8, 2.42);
  sun.position.set(-4.3, 7, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.05, far: 20 });
  sun.shadow.normalBias = 0.015;
  sun.shadow.bias = -0.00022;
  const fill = new T.DirectionalLight(0xd9f4ff, 1.05);
  fill.position.set(5, 3, -2);
  scene.add(new T.HemisphereLight(0xffffff, 0xc4ced8, 1.83), sun, fill);
  const floor = new T.Mesh(new T.PlaneGeometry(12, 12), new T.ShadowMaterial({ opacity: 0.105 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.267;
  floor.receiveShadow = true;
  scene.add(floor);
  const camera = new T.OrthographicCamera(-3, 3, 2, -2, 0.05, 60);
  let angle = 0.39,
    pitch = 0.56,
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
  function render() {
    if (stopped || !visible || document.hidden || !model) return;
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    const az = angle + (manual || reduce.matches ? 0 : Math.sin(elapsed * 0.34) * 0.29);
    // Fit the actual silhouette, including tall towers and cutaways. An orthographic
    // view keeps relative dimensions stable when the operator rotates the model.
    const sx = Math.sin(az),
      cz = Math.cos(az),
      sp = Math.sin(pitch),
      cp = Math.cos(pitch);
    let low = Infinity,
      high = -Infinity,
      side = 0;
    for (let i = 0; i < vertices.length; i += 3) {
      const x = vertices[i],
        y = vertices[i + 1],
        z = vertices[i + 2];
      const screenY = cp * y - sp * (x * sx + z * cz);
      low = Math.min(low, screenY);
      high = Math.max(high, screenY);
      side = Math.max(side, Math.abs(x * cz - z * sx));
    }
    const height = Math.max((high - low) * 1.19, (2.27 * side * h) / w) / zoom;
    const middle = (high + low) / 2 - height * 0.018;
    camera.left = (-height * w) / (2 * h);
    camera.right = -camera.left;
    camera.top = middle + height / 2;
    camera.bottom = middle - height / 2;
    camera.position.set(12 * sx * cp, 12 * sp, 12 * cz * cp);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    for (const tick of model.ticks) tick(elapsed + 0.3);
    renderer.render(scene, camera);
  }
  function animate(now: number) {
    raf = 0;
    if (stopped || !visible || !playing || document.hidden || reduce.matches) return;
    if (!last || now - last > 32) {
      elapsed += last ? Math.min((now - last) / 1000, 0.1) : 0;
      last = now;
      render();
    }
    raf = requestAnimationFrame(animate);
  }
  function sync() {
    cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
    render();
    if (!stopped && playing && visible && !reduce.matches && !document.hidden)
      raf = requestAnimationFrame(animate);
  }
  function clear() {
    if (!model) return;
    scene.remove(model.root);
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
    render();
  }
  function reset() {
    angle = 0.39;
    pitch = 0.56;
    zoom = 1;
    manual = false;
    render();
  }
  function turn(dx: number, dy = 0) {
    if (!manual && !reduce.matches) angle += Math.sin(elapsed * 0.34) * 0.29;
    manual = true;
    angle += dx;
    pitch = Math.max(0.075, Math.min(1.35, pitch + dy));
    render();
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
      model.root.traverse(object => {
        if (!(object instanceof T.Mesh)) return;
        const attr = object.geometry.attributes.position;
        for (let i = 0; i < attr.count; i++) {
          v.fromBufferAttribute(attr, i).applyMatrix4(object.matrixWorld);
          vertices.push(v.x, v.y, v.z);
        }
      });
      scene.add(model.root);
      renderer.shadowMap.needsUpdate = true;
      elapsed = 0;
      reset();
    },
    turn,
    reset,
    scale(factor: number) {
      zoom = Math.min(2.5, Math.max(0.78, zoom * factor));
      render();
    },
    play(on: boolean) {
      playing = on;
      sync();
    },
    dispose() {
      stopped = true;
      cancelAnimationFrame(raf);
      events.abort();
      observer.disconnect();
      inView.disconnect();
      clear();
      floor.geometry.dispose();
      floor.material.dispose();
      sun.shadow.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
