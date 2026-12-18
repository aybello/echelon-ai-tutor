import * as THREE from "three";
import { Kit } from "../partnerships/kit";
import { buildBridge, tankWall } from "../partnerships/clarifier";
import { waveMap } from "../partnerships/water";

const tau = 2 * Math.PI;
const opening = 1.13;
const sweep = tau - 2 * opening;
const steel = 0x537789, silver = 0xc9d9da, navy = 0x143953, yellow = 0xffb516;
const floor = (r: number) => 0.09 * r;

// The front wall is sectioned. The sloping floor and rotating rake extend
// through the entire tank, including the open side of the section.
function basin(parent: THREE.Group) {
  let k = new Kit();
  parent.add(tankWall(opening, sweep));
  const band = (r: number, y: number, r2: number, y2: number, color: number, cut = true) =>
    k.add(new THREE.LatheGeometry([new THREE.Vector2(r, y), new THREE.Vector2(r2, y2)], 128,
      cut ? opening : 0, cut ? sweep : tau), color);

  band(4.59, -0.28, 4.59, 0.39, 0xa8b9c1, false);
  band(4.59, 0.39, 4.34, 0.39, 0xe3e6e3, false);
  band(4.597, -0.18, 4.597, -0.15, 0x748e9d, false);
  // A darker deposit near the central sump and a narrow swept track.
  const bed = [0.43, 0.66, 1.1, 1.64, 2.7, 3.25, 3.65, 4.06, 4.34];
  const shades = [0x3b3a35, 0x584d40, 0x6b604e, 0x746f5b, 0x7c7766, 0x7d7b69, 0x868575, 0x60695d, 0x485c57];
  const sediment = new THREE.LatheGeometry(bed.map(r => new THREE.Vector2(r, floor(r))), 128);
  const tint = new THREE.Color();
  const colours = [];
  for (let i = 0; i < sediment.attributes.position.count; ++i) {
    tint.setHex(shades[i % bed.length]);
    colours.push(tint.r, tint.g, tint.b);
  }
  sediment.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  const bottom = new THREE.Mesh(sediment, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.BackSide }));
  bottom.receiveShadow = true;
  parent.add(bottom);
  band(0.43, -0.26, 0.43, floor(0.43), navy, false);
  k.cyl(0, -0.3, 0, 4.58, 0.06, 0x486171, 128);
  // Cut faces, expansion joints, coping, steel track and collection channel.
  band(4.58, 2.23, 4.55, 2.26, 0xd1d6d2);
  band(4.55, 2.26, 4.34, 2.26, 0xece9df);
  band(4.47, 2.265, 4.39, 2.265, steel);
  band(4.34, 2.26, 4.34, 0.38, 0x92a9ab);
  band(4.34, 1.86, 3.96, 1.86, 0x1199b2);
  band(3.96, 1.66, 4.34, 1.66, steel);
  band(3.96, 1.66, 3.96, 2.02, 0x375e71);
  band(3.96, 2.02, 3.9, 2.02, silver);
  band(3.9, 2.02, 3.9, 1.66, 0x23475c);
  for (const a of [opening, -opening]) {
    k.add(new THREE.BoxGeometry(0.025, 1.865, 0.24).translate(0, 1.325, 4.46).rotateY(a), 0xdbdfd7);
    k.add(new THREE.BoxGeometry(0.025, 0.21, 0.39).translate(0, 1.76, 4.15).rotateY(a), 0x19afc6);
    for (let i = 0; i < 9; ++i) {
      for (const r of [4.4, 4.52]) k.cyl(r * Math.sin(a), 0.51 + 0.196 * i, r * Math.cos(a), 0.023, 0.034, steel, 8);
    }
  }
  k.build(parent);
  k = new Kit();
  // V-notches and thin sheets of effluent just outside the weir.
  for (let i = 0; i < 100; ++i) {
    const a = opening + (i + 0.5) * sweep / 100;
    for (const sign of [-1, 1]) {
      k.add(new THREE.BoxGeometry(0.112, 0.145, 0.03).rotateZ(sign * 0.61)
        .translate(sign * 0.038, 2.025, 3.928).rotateY(a), 0xd9eef1);
    }
    const stream = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 2.032, 3.9), new THREE.Vector3(0, 2.12, 4.03), new THREE.Vector3(0, 1.86, 4.1));
    k.add(new THREE.TubeGeometry(stream, 6, 0.016, 4).rotateY(a), 0x91eff7);
    k.add(new THREE.CircleGeometry(0.046, 8).rotateX(-Math.PI / 2).translate(0, 1.87, 4.1).rotateY(a), 0xdefdf7);
  }
  const weir = k.build(parent);
  k = new Kit();
  for (const y of [2.54, 2.8]) {
    k.add(new THREE.TorusGeometry(4.54, 0.018, 7, 80, sweep)
      .rotateX(-Math.PI / 2).rotateY(opening - Math.PI / 2).translate(0, y, 0), yellow);
  }
  for (let i = 0; i <= 24; i++) {
    const a = opening + i * sweep / 24;
    const x = 4.54 * Math.sin(a), z = 4.54 * Math.cos(a);
    k.cyl(x, 2.53, z, 0.019, 0.54, yellow, 8);
    k.cyl(x, 2.28, z, 0.04, 0.04, steel, 8);
  }
  k.build(parent);
  k = new Kit();
  // Stationary centre feed column, cutaway stilling well and drive bearing.
  k.cyl(0, 1.17, 0, 0.23, 2.46, 0x238ea7, 48);
  k.cyl(0, 2.43, 0, 0.55, 0.41, steel, 48);
  for (const y of [0.57, 0.69, 1.51, 2.24, 2.51, 2.61]) {
    k.cyl(0, y, 0, y < 2 ? 0.29 : 0.6, 0.045, navy, 48);
  }
  band(0.91, 1.21, 0.91, 2.25, 0x3f6e80);
  band(0.88, 2.25, 0.88, 1.21, 0x528896);
  for (const y of [1.21, 2.20]) {
    band(0.95, y, 0.95, y + 0.065, silver);
    band(0.95, y + 0.065, 0.86, y + 0.065, 0xd8dedc);
  }
  for (let i = 0; i < 16; i++) {
    const a = i * tau / 16;
    k.cyl(0.52 * Math.cos(a), 2.27, 0.52 * Math.sin(a), 0.026, 0.06, silver, 6);
    if (!(i % 2)) k.add(new THREE.BoxGeometry(0.12, 0.36, 0.12).translate(0, 1.9, 0.22).rotateY(a), navy);
  }
  const feed = k.build(parent);
  // A fixed access bridge above a centre-driven scraper.
  const bridge = new THREE.Group();
  buildBridge(bridge);
  bridge.rotation.y = 2.83;
  parent.add(bridge);
  return { feed, weir };
}

function scraper(parent: THREE.Group) {
  const rotor = new THREE.Group();
  parent.add(rotor);
  const arms = [];
  for (const angle of [0, Math.PI]) {
    const arm = new THREE.Group();
    rotor.add(arm);
    arm.rotation.y = angle;
    const k = new Kit();
    const point = (x: number, h: number, z: number): [number, number, number] => [x, floor(x) + h, z];
    for (const z of [-0.14, 0.14]) {
      for (const h of [0.21, 0.48]) k.rod(point(0.19, h, z), point(4.17, h, z), 0.036, h > 0.3 ? yellow : navy);
      k.rod([0.17, 1.2, z], point(2.97, 0.48, z), 0.017, silver);
      for (let i = 0; i < 10; i++) {
        const x = 0.23 + i * 0.39;
        k.rod(point(x, i % 2 ? 0.21 : 0.48, z), point(x + 0.39, i % 2 ? 0.48 : 0.21, z), 0.022, 0x344d58);
      }
    }
    for (let i = 0; i < 7; ++i) {
      const x = 0.56 + i * 0.54;
      k.box(x, floor(x) + 0.125, 0, 0.74, 0.2, 0.045, 0xe58b22, 0, -0.61, 0.074);
      k.box(x, floor(x) + 0.034, 0, 0.74, 0.05, 0.055, navy, 0, -0.61, 0.074);
      k.rod(point(x, 0.48, 0.14), point(x, 0.48, -0.14), 0.024, steel);
    }
    arms.push(k.build(arm, true));
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(3.89, 0.54),
      new THREE.MeshBasicMaterial({ color: 0x11272d, transparent: true, opacity: 0.29, depthWrite: false }));
    shade.geometry.rotateX(-Math.PI / 2).rotateZ(Math.atan(0.09));
    shade.position.set(2.27, floor(2.27) + 0.013, 0.025);
    arm.add(shade);
  }
  return { rotor, arms };
}

// A translucent section below the waterline, with a second, rippled surface.
// The leading edge stays clear enough to see the mechanism at the bottom.
function water(parent: THREE.Group) {
  const waves = waveMap();
  const time = { value: 0 };
  const material = new THREE.ShaderMaterial({
    uniforms: { time, waves: { value: waves } },
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec3 p;
      void main() {
        p = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform sampler2D waves;
      uniform float time;
      varying vec3 p;
      void main() {
        float radius = length(p.xz);
        vec2 n = texture2D(waves, p.xz * .24 + time * vec2(.017, -.022)).rg
               + texture2D(waves, p.zx * .38 - time * vec2(.025, .015)).rg - 1.;
        float glint = smoothstep(.35, .73, n.y + n.x * .44);
        float pulse = smoothstep(.965, 1., cos(9.*radius - time * 2.5 + n.x));
        vec3 water = mix(vec3(.002,.20,.36), vec3(.015,.67,.72), radius / 4.);
        water += vec3(.015,.13,.17) * n.x + glint * vec3(.56,.73,.84) + pulse * .051;
        water += vec3(.1,.4,.47) * smoothstep(3.82,3.93,radius);
        float opacity = .28 + .55 * (1. - smoothstep(-1.,1.6,p.z));
        gl_FragColor = vec4(water, opacity + glint * .18);
        #include <colorspace_fragment>
      }`,
  });
  const surface = new THREE.Mesh(new THREE.CircleGeometry(3.92, 128).rotateX(-Math.PI / 2), material);
  surface.position.y = 2.035;
  surface.renderOrder = 2;
  const side = new THREE.Mesh(new THREE.CylinderGeometry(3.92, 3.92, 1.68, 80, 1, true, -opening, 2 * opening),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: `varying float h;
        void main() { h = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
      fragmentShader: `varying float h;
        void main() {
          vec3 water = mix(vec3(.005,.13,.24),vec3(.01,.7,.89),h);
          gl_FragColor = vec4(water, .39 - .22*h + .52*smoothstep(.975,1.,h));
          #include <colorspace_fragment>
        }`,
    }));
  side.position.y = 1.195;
  side.renderOrder = 3;
  parent.add(surface, side);
  return { time, waves };
}

function particles(parent: THREE.Group) {
  // Repeatable initial state for the still view and reduced-motion users.
  let seed = 271;
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const solids = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshLambertMaterial(), 470);
  const flocs = Array.from({ length: solids.count }, (_, i) => {
    solids.setColorAt(i, new THREE.Color(i % 3 === 0 ? 0xebaa6e : 0x744024));
    const angle = random() * tau;
    return { x: Math.sin(angle), z: Math.cos(angle), start: random(), size: 0.014 + random() * 0.025,
      distance: 1.55 + 2.22 * random(), speed: 0.046 + 0.047 * random() };
  });
  const arrows = new THREE.InstancedMesh(new THREE.ConeGeometry(0.088, 0.24, 10),
    new THREE.MeshBasicMaterial({color: 0xe3ffff}), 24);
  const tails = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.026, 0.026, 0.37, 8),
    new THREE.MeshBasicMaterial({color: 0x8fffff}), arrows.count);
  for (const group of [solids, arrows, tails]) {
    group.frustumCulled = false;
    group.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    parent.add(group);
  }
  const transform = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  const direction = new THREE.Vector3();
  function move(time: number) {
    transform.rotation.set(0, 0, 0);
    flocs.forEach(({x, z, start, size, distance, speed}, i) => {
      const phase = (start + time * speed) % 1;
      const fall = Math.min(1, phase / 0.68);
      const r = 0.5 + (distance - 0.5) * fall - Math.max(0, phase - 0.68) * (distance - 0.5) / 0.32;
      const height = floor(r) + size + 1.42 * (1 - fall);
      transform.position.set(x * r, height, z * r);
      transform.scale.setScalar(size);
      transform.updateMatrix();
      solids.setMatrixAt(i, transform.matrix);
    });
    for (let i = 0; i < arrows.count; ++i) {
      const a = (Math.floor(i / 2) + 0.5) * tau / 12;
      const phase = (time * 0.125 + i * 0.5 + Math.floor(i / 2) * 0.083) % 1;
      const r = 0.54 + phase * 3.22;
      const x = Math.sin(a), z = Math.cos(a);
      const lift = Math.max(0, r - 1.28);
      direction.set(x, 0.22 * lift, z).normalize();
      transform.quaternion.setFromUnitVectors(up, direction);
      const scale = Math.min(1, phase * 10, (1 - phase) * 10);
      transform.scale.setScalar(scale);
      transform.position.set(x * r, 1.115 + 0.13 * lift * lift, z * r);
      transform.updateMatrix();
      arrows.setMatrixAt(i, transform.matrix);
      transform.position.addScaledVector(direction, -0.27 * scale);
      transform.updateMatrix();
      tails.setMatrixAt(i, transform.matrix);
    }
    solids.instanceMatrix.needsUpdate = arrows.instanceMatrix.needsUpdate = tails.instanceMatrix.needsUpdate = true;
  }
  return { move, solids };
}

export function mountCutaway(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  const scene = new THREE.Scene();
  const tank = new THREE.Group();
  const camera = new THREE.OrthographicCamera(-5.2, 5.2, 3.25, -3.25, 0.1, 60);
  const sun = new THREE.DirectionalLight(0xfff3d9, 2.35);
  sun.position.set(-7, 12, 6);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -5.3, right: 5.3, top: 5.3, bottom: -5.3, near: 1, far: 26 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.setScalar(1024);
  sun.shadow.normalBias = 0.012;
  sun.shadow.bias = -0.0002;
  const fill = new THREE.DirectionalLight(0xb9e4ff, 1.19);
  fill.position.set(6, 6, -9);
  scene.add(sun, fill, new THREE.HemisphereLight(0xf1fbff, 0xc7d3da, 1.49), tank);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const { feed, weir } = basin(tank);
  const { rotor, arms } = scraper(tank);
  const stream = water(tank);
  const { move, solids } = particles(tank);
  let angle = 0, elapsed = 0, last = 0, frame = 0;
  let visible = false, playing = false;
  function draw() {
    camera.position.set(Math.sin(angle) * 17, 7.65, Math.cos(angle) * 17);
    camera.lookAt(0, 1.26, 0);
    rotor.rotation.y = -0.58 - 0.192 * elapsed;
    stream.time.value = elapsed;
    move(elapsed);
    renderer.render(scene, camera);
  }
  function tick(now: number) {
    if (last) elapsed += Math.min(0.1, (now - last) / 1000);
    last = now;
    draw();
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    last = 0;
    if (visible && playing && !document.hidden) frame = requestAnimationFrame(tick);
  }
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(2, Math.max(1.5, window.devicePixelRatio), 1620 / w));
    renderer.setSize(w, h, false);
    draw();
  }
  const resizer = new ResizeObserver(resize);
  resizer.observe(canvas);
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  observer.observe(canvas);
  document.addEventListener("visibilitychange", sync);
  resize();
  return {
    select(part: number) {
      feed.material.emissive.setHex(part === 0 ? 0x00404e : 0);
      solids.material.emissive.setHex(part === 1 ? 0x9c3d08 : 0);
      for (const arm of arms) arm.material.emissive.setHex(part === 2 ? 0xb84b00 : 0);
      weir.material.emissive.setHex(part === 3 ? 0x32bbc9 : 0);
      draw();
    },
    play(on: boolean) { playing = on; sync(); },
    rotate(delta: number) {
      angle = THREE.MathUtils.clamp(angle - 2.5 * delta / canvas.clientWidth, -0.61, 0.61);
      draw();
    },
    reset() { angle = elapsed = 0; draw(); },
    dispose() {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", sync);
      resizer.disconnect();
      observer.disconnect();
      sun.shadow.dispose();
      stream.waves.dispose();
      scene.traverse(child => {
        if (child instanceof THREE.InstancedMesh) child.dispose();
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
          child.material.map?.dispose();
          child.material.dispose();
        }
      });
      renderer.dispose();
    }
  };
}
