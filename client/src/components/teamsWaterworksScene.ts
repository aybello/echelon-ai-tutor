import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** Plant coordinates are on the ground plane (x, z), with height measured from the slab. */
function buildPlant() {
  const scene = new THREE.Scene();
  const concrete = 0xe7f1f7,
    trim = 0xffffff,
    steel = 0x537794,
    navy = 0x183d64;
  const blue = 0x1860aa,
    cyan = 0x3cc1e5,
    gold = 0xf5aa22,
    water = 0x25aacc;
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const parts: THREE.BufferGeometry[] = [];
  const batches: THREE.Mesh[] = [];
  function part(g: THREE.BufferGeometry, x: number, z: number, y: number, color: number) {
    const geometry = g.index ? g.toNonIndexed() : g;
    if (geometry !== g) g.dispose();
    geometry.deleteAttribute("uv");
    geometry.translate(x, y, z);
    const rgb = new THREE.Color(color);
    const colors = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i);
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    parts.push(geometry);
  }
  // Bake fixed details together. The only independent mechanisms are the two bridges.
  function batch() {
    const mesh = new THREE.Mesh(mergeGeometries(parts), material);
    for (const geometry of parts) geometry.dispose();
    parts.length = 0;
    batches.push(mesh);
    scene.add(mesh);
    return mesh;
  }
  function box(x: number, z: number, y: number, w: number, d: number, h: number, color: number) {
    part(new THREE.BoxGeometry(w, h, d), x, z, y + h / 2, color);
  }
  function drum(x: number, z: number, y: number, r: number, h: number, color: number, top = r, segments = 48) {
    part(new THREE.CylinderGeometry(top, r, h, segments), x, z, y + h / 2, color);
  }
  function ring(x: number, z: number, y: number, r: number, size: number, color: number) {
    part(new THREE.TorusGeometry(r, size, 6, 80).rotateX(Math.PI / 2), x, z, y, color);
  }
  type XYZ = [number, number, number];
  function pipe(from: XYZ, to: XYZ, r: number, color: number) {
    const a = new THREE.Vector3(...from),
      b = new THREE.Vector3(...to);
    const axis = b.clone().sub(a),
      center = a.add(b).multiplyScalar(0.5);
    const tube = new THREE.CylinderGeometry(r, r, axis.length(), 10);
    tube.applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize())
    );
    part(tube, center.x, center.z, center.y, color);
  }
  // Plinth, paved joints, grass verges and offset groves, all outside the tanks' footprints.
  box(160, 160, -11, 300, 300, 10, 0x92b3d0);
  box(160, 160, -3, 301, 301, 3, 0xe3eef5);
  for (let i = 40; i < 309; i += 30) {
    box(160, i, 0.02, 300, 0.46, 0.05, 0xb2cbdf);
    box(i, 160, 0.02, 0.46, 300, 0.05, 0xb2cbdf);
  }
  function grove(x: number, z: number, count: number) {
    box(x, z, 0, 22, count * 23 + 3, 0.9, trim);
    box(x, z, 0.9, 20, count * 23 + 1, 0.6, 0x9ccfb8);
    for (let i = 0; i < count; i++) {
      const a = x + (i % 2 ? 1 : -1),
        b = z + (i - (count - 1) / 2) * 23,
        h = [25, 32, 22, 29][i % 4];
      drum(a, b, 1, 1.5, 10, 0x625944, 1.2, 6);
      for (let j = 0; j < 3; j++) {
        drum(a, b, 6 + j * h * 0.25, 9 - j * 1.5, h * 0.53, [0x197675, 0x289589, 0x41ad97][j], 0, 9);
      }
    }
  }
  grove(27, 265, 3);
  grove(292, 243, 4);
  grove(286, 46, 2);
  grove(24, 78, 2);

  // Glazed operations building, rolling doors, roof parapet and ventilation fans.
  box(90, 58, 0, 106, 63, 42, trim);
  box(90, 58, 0, 107, 64, 6, blue);
  box(90, 58, 37, 108, 65, 5, blue);
  box(90, 58, 42, 110, 67, 2, trim);
  box(90, 58, 44, 105, 62, 0.6, 0xb2ccdf);
  for (const z of [26, 90]) {
    for (let i = 0; i < 8; i++) {
      box(46 + 12.5 * i, z, 16, 10, 1.6, 15, navy);
      box(46 + 12.5 * i, z, 22, 9.9, 1.8, 8.5, 0x649ec3);
      box(46 + 12.5 * i, z, 20, 10, 2, 0.75, 0x9dc4de);
    }
    box(90, z, 14.5, 103, 3, 1.6, concrete);
  }
  for (const x of [37, 143])
    for (const z of [39, 58, 77]) {
      box(x, z, 0, 2, 14, 26, navy);
      for (let i = 0; i < 6; i++) box(x, z, 2 + i * 4, 2.3, 13, 2.9, 0x4c7291);
      box(x, z, 26, 5, 15, 1.5, concrete);
    }
  for (const x of [59, 90, 121]) {
    box(x, 58, 44.6, 21, 22, 6, concrete);
    drum(x, 58, 50.6, 8, 0.8, steel);
    ring(x, 58, 51.4, 8, 0.7, trim);
    for (let j = -5; j < 6; j += 2) box(x, 58 + j, 51.5, 12, 0.55, 0.5, 0x9ab7ce);
  }

  // Tapered concrete water tower with a two-tone bowl, ladder and guard rail.
  const tx = 214,
    tz = 50;
  drum(tx, tz, 0, 25, 3, 0xb4cbdc);
  drum(tx, tz, 3, 19, 60, concrete, 11);
  drum(tx, tz, 63, 11, 16, 0x164981, 34);
  drum(tx, tz, 79, 34, 20, blue);
  drum(tx, tz, 85, 34.2, 5, cyan);
  drum(tx, tz, 99, 35, 2.5, trim);
  drum(tx, tz, 101.5, 34, 9, 0xdbedf7, 5);
  drum(tx, tz, 110, 5, 2, steel);
  drum(tx, tz, 112, 0.65, 11, steel);
  drum(tx, tz, 123, 1.45, 2, gold);
  for (const dx of [-2.5, 2.5]) pipe([tx + dx, 3, tz + 20], [tx + dx, 64, tz + 12.2], 0.72, steel);
  for (let i = 0; i < 16; i++) box(tx, tz + 20 - i * 0.5, 4 + 3.85 * i, 5, 0.85, 0.85, steel);
  function guard(x: number, z: number, y: number, r: number, n: number, color: number) {
    for (let i = 0; i < n; i++) {
      const angle = (i * 2 * Math.PI) / n;
      drum(x + Math.cos(angle) * r, z + Math.sin(angle) * r, y, 0.51, 5.6, color, 0.51, 6);
    }
    ring(x, z, y + 5.6, r, 0.54, color);
  }
  guard(tx, tz, 101, 34, 21, steel);

  // Two parallel pipe runs. Uprights and valve wheels sit clear of the walkways.
  for (const z of [112, 124]) {
    for (const x of [51, 98, 149]) box(x, z, 0, 4, 7, 5, steel);
    pipe([42, 7, z], [174, 7, z], 2.8, blue);
    pipe([42, 0, z], [42, 7, z], 2.8, blue);
    for (const x of [42, 72, 126, 162]) pipe([x, 7, z], [x + 2, 7, z], 3.5, 0x689dcc);
    drum(89, z, 7, 1, 6, steel);
    ring(89, z, 13, 3.6, 0.75, gold);
    box(89, z, 13, 7, 0.65, 0.5, gold);
  }
  pipe([161, 6, 112], [161, 6, 50], 2.5, blue);
  pipe([161, 6, 50], [202, 6, 50], 2.5, blue);

  // Parallel filters with intake channels, bridge and access rails.
  box(229, 134, 0, 111, 83, 16, concrete);
  for (let i = 0; i < 3; i++) {
    const x = 193 + i * 36;
    box(x, 134, 16, 31, 78, 1, 0x1787bc);
    box(x, 134, 17, 29, 76, 0.6, water);
    for (let j = 0; j < 8; j++) box(x, 99 + j * 10, 17.6, 28, 0.8, 0.2, 0x8feafa);
    for (const offset of [-17, 17]) box(x + offset, 134, 16, 3, 83, 3, trim);
  }
  box(229, 134, 19, 113, 8, 1.8, steel);
  for (const z of [130, 138]) {
    box(229, z, 25, 113, 0.9, 1, gold);
    for (let i = 0; i < 11; i++) box(174 + i * 11, z, 20, 0.9, 0.9, 5, gold);
  }
  for (const z of [102, 114, 153, 165]) box(285, z, 1, 2, 6, 9, 0x5b83a2);
  for (let i = 0; i < 10; i++) box(286 + i * 1.85, 134, 0, 2, 8, 20 - i * 2, 0xb5ccdc);

  // Separate tank bodies, settling surfaces, feed wells, and rotating scraper drives.
  const tanks = [
    [78, 201],
    [187, 238],
  ];
  for (const [x, z] of tanks) {
    drum(x, z, 0, 52, 2, 0xacc4d7, 52, 80);
    drum(x, z, 2, 50, 16, concrete, 50, 80);
    ring(x, z, 6, 50, 0.7, 0x9db7cb);
    drum(x, z, 18, 50.7, 1.5, trim, 50.7, 80);
    drum(x, z, 19.5, 47, 0.45, 0x176496, 47, 80);
    drum(x, z, 19.95, 45.5, 0.15, water, 45.5, 80);
    for (const r of [18, 27, 39, 43]) ring(x, z, 20.1, r, 0.38, 0x95eaf6);
    drum(x, z, 20, 11, 1.1, navy);
    ring(x, z, 21, 11, 1.1, trim);
    drum(x, z, 21, 6, 8, blue);
    drum(x, z, 29, 6.5, 1.5, trim);
    guard(x, z, 19.5, 49, 32, gold);
  }
  batch().castShadow = true;
  const bridges = tanks.map(([x, z], i) => {
    box(0, 0, 21.4, 96, 5, 1.2, navy);
    for (const side of [-2.5, 2.5]) {
      box(0, side, 26, 96, 0.72, 0.75, gold);
      for (let j = -6; j < 7; j++) box(j * 8, side, 22, 0.68, 0.68, 4, steel);
    }
    for (let j = -15; j <= 15; j++) box(j * 3, 0, 22.6, 0.87, 4.8, 0.4, 0xcbdeeb);
    const mesh = batch();
    mesh.position.set(x, 0, z);
    mesh.rotation.y = i === 0 ? -0.22 : 0.16;
    return mesh;
  });
  for (const mesh of batches) mesh.receiveShadow = true;
  const light = new THREE.DirectionalLight(0xfff8ee, 2.04);
  light.position.set(42, 315, 345);
  light.target.position.set(160, 0, 160);
  light.castShadow = true;
  Object.assign(light.shadow.camera, { left: -227, right: 227, top: 227, bottom: -227, near: 1, far: 750 });
  light.shadow.camera.updateProjectionMatrix();
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.normalBias = 0.6;
  light.shadow.bias = -0.0004;
  light.shadow.radius = 2;
  scene.add(light, light.target, new THREE.HemisphereLight(0xf4fbff, 0xacc8e3, 1.82));
  const fill = new THREE.DirectionalLight(0xddedff, 0.65);
  fill.position.set(4, 3, -5);
  scene.add(fill);
  return {
    scene,
    bridges,
    dispose() {
      batches.forEach(m => m.geometry.dispose());
      material.dispose();
      light.shadow.dispose();
    },
  };
}

export function mountWaterworks(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setClearColor(0x000000, 0);
  // The sun and plant are fixed. Only the camera moves, so the shadow map is static.
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const plant = buildPlant();
  const camera = new THREE.OrthographicCamera(-257, 257, 151, -151, 1, 1400);
  let angle = Math.PI / 4,
    velocity = 0,
    playing = false,
    visible = false,
    dragging = false;
  let lastTime = 0,
    frame = 0;
  let turnRemaining = 0;
  function draw() {
    camera.position.set(160 + 480 * Math.sin(angle), 286, 160 + 480 * Math.cos(angle));
    camera.lookAt(160, 26, 160);
    renderer.render(plant.scene, camera);
  }
  function request() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(step);
  }
  function step(time: number) {
    frame = 0;
    const dt = lastTime ? Math.min(0.06, (time - lastTime) / 1000) : 0;
    lastTime = time;
    if (!dragging) {
      const target = playing ? Math.PI / 40 : 0;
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
    if (playing) plant.bridges.forEach(bridge => (bridge.rotation.y -= dt * 0.22));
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
      plant.dispose();
      renderer.dispose();
    },
  };
}
