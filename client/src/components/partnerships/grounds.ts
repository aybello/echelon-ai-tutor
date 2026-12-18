import * as THREE from "three";
import { Kit } from "./kit";

const zinc = 0xabc0c9,
  trim = 0x19354e,
  roof = 0x18446b,
  wall = 0xf1f0e8;
const half = Math.PI / 2;

function headhouse(k: Kit) {
  // Metal clad gallery, set back behind the filters.
  const x = -3.3,
    z = -5.95;
  k.box(x, 0.18, z, 13.38, 0.36, 3.09, 0x9caaae);
  k.box(x, 2.38, z, 13.2, 4.26, 3, wall);
  for (let i = 1; i < 12; ++i) {
    for (const side of [-1, 1]) k.box(-9.9 + i * 1.1, 2.36, z + 1.501 * side, 0.015, 4.12, 0.012, 0xc8c9c3);
  }
  for (const y of [1.46, 2.72, 4.16]) {
    k.box(x, y, z, 13.211, 0.018, 3.013, 0xc2c5c3);
  }
  for (const end of [-9.9, 3.3]) {
    const gable = new THREE.CylinderGeometry(1, 1, 0.12, 3);
    gable.rotateY(half).rotateZ(half).scale(1, 0.47, 1.735).translate(end, 4.73, z);
    k.add(gable, wall);
    k.box(end, 1.48, z, 0.14, 2.54, 1.83, trim);
    for (const s of [-1, 1]) {
      k.box(end, 1.46, z + s * 0.43, 0.16, 2.42, 0.84, 0x678195);
      k.box(end, 1.97, z + s * 0.43, 0.175, 0.82, 0.49, 0x163b50);
      k.box(end, 1.14, z + s * 0.14, 0.23, 0.28, 0.045, zinc);
    }
    k.box(end, 2.95, z, 0.29, 0.13, 0.64, trim);
    k.box(end, 2.919, z, 0.3, 0.065, 0.55, 0xffe3a3);
  }
  // Two tiers of clerestory glass with reflected skylight and individual mullions.
  for (const side of [-1, 1]) {
    const front = z + side * 1.54;
    k.box(x, 3.48, front, 12.37, 1.16, 0.12, trim);
    for (let i = 0; i < 16; i++) {
      const center = x + (i - 7.5) * 0.767;
      k.box(center, 3.46, front + side * 0.063, 0.72, 0.96, 0.02, i % 4 ? 0x32627d : 0x45768b);
      k.box(center, 3.815, front + side * 0.08, 0.71, 0.25, 0.02, 0x82adbd);
      k.box(center, 3.645, front + side * 0.094, 0.73, 0.044, 0.035, trim);
      k.box(center, 3.015, front + side * 0.087, 0.72, 0.082, 0.03, 0x1a425b);
      if (i % 3 === 1) k.box(center, 3.89, front + side * 0.1, 0.5, 0.049, 0.016, 0xffdf99);
    }
    k.box(x, 2.89, front, 12.52, 0.07, 0.31, zinc);
    k.box(x, 4.16, front, 12.62, 0.055, 0.26, 0x8ca3b3);
    const pitch = 0.338;
    k.box(x, 4.84, z + side * 0.89, 13.72, 0.16, 1.91, roof, side * pitch);
    for (let i = 0; i <= 48; i++)
      k.box(x + (i - 24) * 0.28, 4.932, z + side * 0.89, 0.033, 0.052, 1.9, 0x3b6386, side * pitch);
    k.box(x, 4.49, z + side * 1.79, 13.78, 0.19, 0.113, trim);
    for (const a of [-9.52, 2.9]) {
      k.rod([a, 0.24, z + side * 1.58], [a, 4.44, z + side * 1.58], 0.06, trim);
      k.rod([a, 4.23, z + side * 1.58], [a, 4.48, z + side * 1.79], 0.06, trim);
      for (const y of [0.51, 2.18, 4.13]) k.cyl(a, y, z + side * 1.58, 0.084, 0.05, zinc);
    }
  }
  k.box(x, 5.202, z, 13.75, 0.08, 0.158, 0x325c83);
  for (const a of [-6.9, -0.1]) {
    k.cyl(a, 5.2, z, 0.4, 0.14, trim);
    k.cyl(a, 5.37, z, 0.275, 0.33, zinc);
    k.cyl(a, 5.5, z, 0.365, 0.12, 0x5c7380);
    k.cyl(a, 5.618, z, 0.408, 0.16, 0xd5e3e9, 28, 0, 0, 0, 0.28);
    k.cyl(a, 5.719, z, 0.291, 0.05, zinc);
  }
  // Lower service entrance and utility cabinets.
  k.box(-7.2, 1.45, -4.402, 2.7, 2.65, 0.12, trim);
  k.box(-7.2, 1.4, -4.33, 2.42, 2.42, 0.06, 0x7394a3);
  for (let i = 0; i < 13; i++) k.box(-7.2, 0.27 + i * 0.19, -4.285, 2.41, 0.035, 0.043, 0xb4c6c9);
  k.box(-7.2, 2.66, -4.18, 2.78, 0.105, 0.65, roof);
  for (const a of [-4.4, -3.45]) {
    k.box(a, 1.6, -4.3, 0.68, 0.95, 0.27, 0x9faeb4);
    k.box(a, 1.64, -4.15, 0.59, 0.83, 0.065, 0xd8e1df);
    for (const dx of [-0.17, 0, 0.17]) k.cyl(a + dx, 0.6, -4.33, 0.034, 1.2, 0x869499, 8);
  }
  for (const p of [-6, -2, 2]) {
    k.box(p, 1.44, -7.49, 2.5, 1.53, 0.14, 0x536f7e);
    for (let i = 0; i < 10; i++) k.box(p, 0.8 + i * 0.14, -7.58, 2.4, 0.06, 0.13, zinc, 0.26);
  }
}

function lawn(scene: THREE.Group, random: () => number) {
  // A single small ground map keeps gravel, paving joints and the soft
  // contact darkening under the equipment stable at every viewing angle.
  const map = document.createElement("canvas");
  map.width = 1408;
  map.height = 1024;
  const ctx = map.getContext("2d")!;
  ctx.setTransform(64, 0, 0, 64, 704, 512);
  ctx.fillStyle = "#81a856";
  ctx.fillRect(-11, -8, 22, 16);
  ctx.fillStyle = "#c8c6b7";
  ctx.fillRect(-10.13, -7.6, 13.7, 4.7);
  ctx.fillRect(-0.65, -4.68, 10.76, 6.87);
  ctx.fillRect(-0.65, 1.91, 8.19, 1.27);
  ctx.fillRect(1.44, 2, 8.93, 5.83);
  ctx.strokeStyle = "#8f9490";
  ctx.lineWidth = 0.018;
  for (let i = -10; i <= 10; i++) {
    ctx.beginPath();
    ctx.moveTo(i, -4.58);
    ctx.lineTo(i, i < 0 ? -2.9 : 2.17);
    ctx.stroke();
  }
  ctx.save();
  ctx.fillStyle = "rgba(22,36,46,.51)";
  ctx.filter = "blur(13px)";
  ctx.fillRect(-9.98, -7.45, 13.45, 3.15);
  ctx.fillRect(1.74, 2.5, 8.5, 5.14);
  ctx.fillRect(-0.26, -4.26, 10.07, 5.45);
  for (const [x, z, r] of [
    [-9.72, 6.5, 0.8],
    [-9.5, -2.2, 0.86],
    [0, 7, 0.82],
    [5.16, -6.4, 0.84],
    [7.34, -6.7, 0.71],
    [9.46, -5.91, 0.73],
  ]) {
    ctx.beginPath();
    ctx.arc(x, z, r, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = "#a6ac9c";
  ctx.beginPath();
  ctx.arc(-5.15, 2.5, 4.92, 0, 2 * Math.PI);
  ctx.fill();
  for (let i = 0; i < 3900; i++) {
    const a = random() * Math.PI * 2,
      r = 4.44 + 0.49 * random();
    ctx.fillStyle = ["#818880", "#c0c2b8", "#d6d3c9", "#989887"][i % 4];
    ctx.fillRect(-5.15 + r * Math.cos(a), 2.5 + r * Math.sin(a), 0.05 + random() * 0.063, 0.069);
  }
  const ring = ctx.createRadialGradient(-5.15, 2.5, 4.49, -5.15, 2.5, 5.1);
  ring.addColorStop(0, "#14212bba");
  ring.addColorStop(1, "#14212b00");
  ctx.fillStyle = ring;
  ctx.fillRect(-11, -3, 12, 11);
  const bits = ctx.getImageData(0, 0, map.width, map.height);
  for (let i = 0; i < bits.data.length; i += 4) {
    const noise = (random() - 0.5) * (bits.data[i + 1] > bits.data[i] + 8 ? 47 : 14);
    for (let j = 0; j < 3; j++) bits.data[i + j] += noise;
  }
  ctx.putImageData(bits, 0, 0);
  const texture = new THREE.CanvasTexture(map);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const lawn = new THREE.Mesh(
    new THREE.PlaneGeometry(21.92, 15.92),
    new THREE.MeshLambertMaterial({ map: texture })
  );
  lawn.rotation.x = -half;
  lawn.position.y = -0.001;
  lawn.receiveShadow = true;
  scene.add(lawn);
}

export function buildGrounds(scene: THREE.Group) {
  const k = new Kit();
  let seed = 3889;
  const random = () => ((seed = Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  k.box(0, -0.305, 0, 21.82, 0.23, 15.82, 0x697d83);
  k.box(0, -0.155, 0, 22, 0.29, 16, 0xc8c4b9);
  k.box(0, -0.05, 0, 22.01, 0.064, 16.01, 0xe7e8df);
  for (const s of [-1, 1]) {
    for (let i = -10; i <= 10; i += 2) k.box(i, -0.172, s * 8, 0.017, 0.264, 0.016, 0x8b9697);
    for (let i = -7; i <= 7; i += 2) k.box(s * 11, -0.172, i, 0.016, 0.264, 0.017, 0x8b9697);
  }
  lawn(scene, random);
  headhouse(k);

  // Fern-green pines with layered, serrated whorls. Their footprints stay
  // clear of the clarifier track, access stairs and pump room.
  function fir(x: number, z: number, height: number) {
    k.cyl(x, height * 0.36, z, 0.115, height * 0.72, 0x69503a, 8, 0, 0, 0, 0.035);
    for (let j = 0; j < 11; j++) {
      const radius = height * (0.205 - j * 0.0158);
      const y = height * (0.14 + j * 0.069);
      const points: number[] = [];
      const layer: [number, number, number][] = [];
      for (let i = 0; i < 36; i++) {
        const angle = (i * Math.PI) / 18 + j * 1.58;
        const r = radius * (i % 2 ? 0.59 : 0.9) + radius * random() * 0.21;
        layer.push([
          x + r * Math.cos(angle),
          y + (random() - 0.5) * 0.25 + (i % 2) * 0.117,
          z + r * Math.sin(angle),
        ]);
      }
      for (let i = 0; i < 36; i++) {
        const a = layer[i],
          b = layer[(i + 1) % 36];
        points.push(x, y + height * 0.204, z, ...b, ...a, x, y + 0.09, z, ...a, ...b);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
      g.computeVertexNormals();
      k.add(g, [0x245941, 0x367345, 0x347343, 0x437d46, 0x4f8844, 0x5a963e][Math.floor(j / 2)]);
    }
  }
  for (const [x, z, h] of [
    [-9.42, -2.46, 4.43],
    [-10.14, -1.4, 2.6],
    [5.16, -6.4, 4.95],
    [7.34, -6.7, 3.57],
    [9.46, -5.91, 4.28],
    [9.6, -7.2, 2.82],
  ])
    fir(x, z, h);
  const plants = [0x648b31, 0x54883a, 0x679d48, 0x548750, 0x8ca838, 0x789b44];
  for (const [x, z, s] of [
    [-9.77, 6.64, 1.1],
    [-8.74, 7.25, 0.77],
    [-9.77, 5.56, 0.53],
    [-0.86, 6.95, 0.79],
    [0.41, 7.28, 0.69],
    [0.94, 5.3, 0.62],
    [-10.42, 4.32, 0.44],
    [10.49, 6.84, 0.44],
    [10.38, 3.42, 0.61],
    [9.62, -4.98, 0.62],
    [4.12, -6.91, 0.76],
    [-9.73, -2.61, 0.81],
    [-2.16, 7.45, 0.45],
  ]) {
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4,
        r = s * Math.sqrt(i / 14) * 0.71;
      const size = (0.23 + 0.17 * random()) * s;
      const geom = new THREE.IcosahedronGeometry(size, 0)
        .scale(1, 1.2, 1)
        .translate(x + Math.cos(a) * r, size * 0.78, z + Math.sin(a) * r);
      k.add(geom, plants[i % plants.length]);
    }
    for (let i = 0; i < 6; i++) {
      const r = (0.11 + 0.13 * random()) * s;
      const rock = new THREE.DodecahedronGeometry(r)
        .scale(1.46, 0.87, 1)
        .rotateY(random() * 5)
        .translate(x + s * (random() - 0.5) * 1.8, r * 0.47, z + s * (random() - 0.5) * 1.6);
      k.add(rock, i % 2 ? 0xafa993 : 0xbfc2ae);
    }
  }
  // Compact above-ground return line beside the filter deck.
  for (const z of [-0.63, 0.48]) {
    k.rod([-2.26, 0.87, z], [-0.23, 0.87, z], 0.159, 0x45a7c5);
    for (const a of [-1.62, -0.62]) k.cyl(a, 0.87, z, 0.215, 0.079, 0x327995, 16, 0, 0, half);
  }
  k.build(scene);
}
