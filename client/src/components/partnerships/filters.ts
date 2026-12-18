import * as THREE from "three";
import { Kit } from "./kit";

/** Three gravity filter beds, a common gallery and a flanged collector. */
export function buildFilters(scene: THREE.Group): void {
  const k = new Kit();
  const concrete = 0xc6c5c0,
    coping = 0xebe8e0,
    joint = 0x828e91;
  const iron = 0x435967,
    zinc = 0x94a9b1,
    yellow = 0xffbb08;
  const blue = 0x54afd3,
    collar = 0x267799;
  const quarter = Math.PI / 2;
  const beds = [1.4, 4.7, 8];
  const ribs = [-0.19, 3.05, 6.35, 9.59];
  const deck = 2.55;

  // Keep the water at 2.28 clear of the edge coping. The thin dark reveal below
  // each cap creates a visible joint even when the sun is directly overhead.
  k.box(4.7, 1.02, -1.66, 9.9, 2.04, 5.32, concrete);
  k.box(4.7, 0.09, -1.66, 9.97, 0.18, 5.39, joint);
  function parapet(x: number, z: number, w: number, d: number) {
    k.box(x, 2.24, z, w, 0.4, d, concrete);
    k.box(x, 2.45, z, w, 0.02, d, joint);
    k.box(x, 2.505, z, w + 0.016, 0.09, d + 0.016, coping);
  }
  for (const z of [-4.215, 0.895]) parapet(4.7, z, 9.9, 0.21);
  for (const x of ribs) parapet(x, -1.66, x < 0 || x > 9 ? 0.12 : 0.24, 4.9);
  for (let i = 1; i < 6; i++) {
    k.box(-0.25 + i * 1.65, 1.31, 1, 0.014, 2.25, 0.008, joint);
  }
  for (const z of [-3, -1.66, -0.32]) {
    k.box(-0.25, 1.31, z, 0.008, 2.25, 0.014, joint);
  }

  function post(x: number, z: number, y = deck) {
    k.box(x, y + 0.018, z, 0.108, 0.036, 0.108, yellow);
    k.cyl(x, y + 0.33, z, 0.025, 0.66, yellow, 8);
  }
  function rail(x: number, z: number, endX: number, endZ: number, bays: number) {
    for (const h of [0.31, 0.65]) {
      k.rod([x, deck + h, z], [endX, deck + h, endZ], h > 0.4 ? 0.026 : 0.019, yellow, 8);
    }
    for (let i = 1; i < bays; i++) {
      post(x + ((endX - x) * i) / bays, z + ((endZ - z) * i) / bays);
    }
  }
  for (const x of ribs) {
    rail(x, -3.54, x, 0.895, 5);
    post(x, -3.54);
    post(x, 0.895);
  }
  for (let i = 1; i < ribs.length; i++) {
    for (const z of [0.895, -3.54]) rail(ribs[i - 1], z, ribs[i], z, 3);
  }
  rail(-0.19, -4.215, 10.61, -4.215, 11);
  for (const x of [-0.19, 10.61]) {
    rail(x, -4.215, x, -3.54, 1);
    post(x, -4.215);
  }
  // Slatted walkway over the inlet end. Each sill feeds a separate bed.
  k.box(5.21, 2.56, -3.88, 10.95, 0.056, 0.74, iron);
  for (let i = 0; i < 100; i++) {
    k.box(-0.21 + 0.1095 * i, 2.594, -3.88, 0.072, 0.015, 0.72, zinc);
  }
  for (const x of beds) {
    k.box(x, 2.36, -3.64, 2.96, 0.26, 0.24, iron);
    k.box(x, 2.405, -3.48, 2.76, 0.03, 0.11, zinc);
    k.box(x, 2.37, -3.38, 2.64, 0.025, 0.162, 0x47abaf, 0.54);
    for (let i = -11; i <= 11; i++) {
      const ribbon = x + i * 0.116;
      k.rod([ribbon, 2.394, -3.44], [ribbon, 2.264, -3.28], 0.012, 0xb0edf0, 5);
    }
  }

  // Open steel stair along the right wall. The top handrails return directly
  // into the gallery and the last tread stands one rise above grade.
  const top = -3.54,
    run = 4.28,
    steps = 14;
  const tread = run / steps,
    rise = deck / steps;
  for (let i = 1; i < steps; i++) {
    const y = deck - rise * i,
      z = top + tread * (i - 0.5);
    k.box(10.14, y - 0.036, z, 0.87, 0.072, tread, zinc);
    k.box(10.14, y, z + tread / 2 - 0.024, 0.87, 0.016, 0.044, yellow);
  }
  const span = run - tread;
  for (const x of [9.72, 10.61]) {
    k.box(
      x,
      (deck + rise) / 2 - 0.05,
      top + span / 2,
      0.072,
      0.18,
      Math.hypot(span, deck - rise),
      iron,
      Math.atan2(deck, run)
    );
    for (const i of [0, 4, 8, 12, steps]) post(x, top + i * tread, deck - rise * i);
    for (const h of [0.31, 0.65]) {
      k.rod([x, deck + h, top], [x, h, top + run], 0.027, yellow);
    }
    k.box(x, 0.046, top + run - tread / 2, 0.18, 0.092, tread + 0.17, iron);
  }
  rail(9.59, -3.54, 9.72, -3.54, 1);
  for (const z of [-3.7, -4.12]) {
    k.rod([9.65, 1.72, z], [10.55, 2.53, z], 0.05, iron);
  }

  // Collector with long-radius return elbows, split couplings, flange bolts
  // and wall brackets. Each filter has its own take-off into the common pipe.
  const axis = 1.82,
    front = 1.48,
    radius = 0.138;
  k.rod([0.51, axis, front], [8.89, axis, front], radius, blue, 20);
  for (const side of [-1, 1]) {
    const x = 4.7 + 4.19 * side;
    const bend = new THREE.TorusGeometry(0.29, radius, 16, 10, quarter);
    if (side < 0) bend.rotateZ(quarter);
    k.add(bend.translate(x, axis - 0.29, front), blue);
    const drop = x + side * 0.29;
    k.cyl(drop, 0.765, front, radius, 1.53, blue, 20);
    k.cyl(drop, 0.055, front, 0.24, 0.11, collar, 16);
    k.cyl(drop, 1.25, front, 0.171, 0.09, collar, 16);
  }
  for (const x of beds) {
    k.rod([x, axis, 1], [x, axis, front], radius, blue, 16);
    k.cyl(x, axis, 1.06, 0.222, 0.115, collar, 16, quarter);
    for (const offset of [-0.36, 0.36]) {
      const fx = x + offset;
      k.cyl(fx, axis, front, 0.204, 0.094, collar, 16, 0, 0, quarter);
      k.cyl(fx, axis, front, 0.208, 0.015, iron, 16, 0, 0, quarter);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        k.cyl(
          fx,
          axis + Math.cos(a) * 0.175,
          front + Math.sin(a) * 0.175,
          0.02,
          0.127,
          zinc,
          6,
          0,
          0,
          quarter
        );
      }
      k.box(fx, 1.558, 1.29, 0.128, 0.13, 0.595, iron);
      k.rod([fx, 1.07, 1], [fx, 1.5, front], 0.047, zinc, 6);
    }
  }
  k.build(scene);
}
