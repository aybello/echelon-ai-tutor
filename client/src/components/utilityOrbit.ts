import * as THREE from "three";

interface OrbitView {
  target: [number, number, number];
  width: number;
  height: number;
  elevation: number;
  initialAngle: number;
  speed: number;
}

export function mountUtilityScene(
  canvas: HTMLCanvasElement,
  build: () => { scene: THREE.Scene; bridges: THREE.Mesh[]; dispose: () => void },
  view: OrbitView
) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setClearColor(0x000000, 0);
  // The sun and model are fixed. Only the camera moves, so the shadow map is static.
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const model = build();
  const [x, y, z] = view.target;
  const camera = new THREE.OrthographicCamera(
    -view.width / 2,
    view.width / 2,
    view.height / 2,
    -view.height / 2,
    1,
    1400
  );
  let angle = view.initialAngle,
    velocity = 0,
    playing = false,
    visible = false,
    dragging = false;
  let lastTime = 0,
    frame = 0;
  let turnRemaining = 0;
  function draw() {
    camera.position.set(x + 480 * Math.sin(angle), y + 480 * view.elevation, z + 480 * Math.cos(angle));
    camera.lookAt(x, y, z);
    renderer.render(model.scene, camera);
  }
  function request() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(step);
  }
  function step(time: number) {
    frame = 0;
    const dt = lastTime ? Math.min(0.06, (time - lastTime) / 1000) : 0;
    lastTime = time;
    if (!dragging) {
      const target = playing ? view.speed : 0;
      velocity += (target - velocity) * (1 - Math.exp(-dt * 4));
      angle += velocity * dt;
      // Ease a keyboard/button turn without changing the auto-rotation speed.
      if (turnRemaining) {
        const increment =
          Math.abs(turnRemaining) < 0.0005 ? turnRemaining : turnRemaining * (1 - Math.exp(-9 * dt));
        angle += increment;
        turnRemaining -= increment;
      }
    }
    if (playing) model.bridges.forEach(bridge => (bridge.rotation.y -= dt * 0.22));
    draw();
    if (playing || turnRemaining) request();
  }
  function resize() {
    const width = canvas.clientWidth;
    if (!width) return;
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(width, canvas.clientHeight, false);
    draw();
  }
  function resume() {
    lastTime = 0;
    if (visible && !document.hidden) request();
    else {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }
  const size = new ResizeObserver(resize);
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    resume();
  });
  size.observe(canvas);
  visibility.observe(canvas);
  document.addEventListener("visibilitychange", resume);
  resize();
  return {
    play(active: boolean) {
      playing = active;
      if (!active) {
        velocity = 0;
        turnRemaining = 0;
      }
      request();
    },
    turn(reducedMotion: boolean) {
      if (reducedMotion) angle -= Math.PI / 4;
      else turnRemaining -= Math.PI / 4;
      request();
    },
    dragStart() {
      dragging = true;
      velocity = 0;
      turnRemaining = 0;
    },
    drag(pixels: number) {
      angle -= (pixels * 2 * Math.PI) / Math.max(1, canvas.clientWidth);
      request();
    },
    dragEnd() {
      dragging = false;
      request();
    },
    dispose() {
      cancelAnimationFrame(frame);
      size.disconnect();
      visibility.disconnect();
      document.removeEventListener("visibilitychange", resume);
      model.dispose();
      renderer.dispose();
    },
  };
}
