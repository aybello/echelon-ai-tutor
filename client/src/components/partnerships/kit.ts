import * as THREE from "three";

type Point = [number, number, number];

// Assemble each rigid part into one indexed mesh. Colours stay per vertex, so
// little details (fasteners, lights, seams) don't each require a draw call.
export class Kit {
  private positions: number[] = [];
  private normals: number[] = [];
  private colours: number[] = [];
  private indices: number[] = [];
  private tint = new THREE.Color();

  add(geometry: THREE.BufferGeometry, color: number) {
    const { position, normal } = geometry.attributes;
    const base = this.positions.length / 3;
    const { r, g, b } = this.tint.setHex(color);
    for (let i = 0; i < position.count; ++i) {
      this.positions.push(position.getX(i), position.getY(i), position.getZ(i));
      this.normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      this.colours.push(r, g, b);
    }
    const index = geometry.index;
    const count = index ? index.count : position.count;
    for (let i = 0; i < count; ++i) this.indices.push(base + (index ? index.getX(i) : i));
    geometry.dispose();
  }

  private place(
    g: THREE.BufferGeometry,
    x: number,
    y: number,
    z: number,
    color: number,
    rx = 0,
    ry = 0,
    rz = 0
  ) {
    if (rx || ry || rz) g.applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)));
    this.add(g.translate(x, y, z), color);
  }

  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    rx = 0,
    ry = 0,
    rz = 0
  ) {
    this.place(new THREE.BoxGeometry(w, h, d), x, y, z, color, rx, ry, rz);
  }

  cyl(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    color: number,
    segments = 24,
    rx = 0,
    ry = 0,
    rz = 0,
    topRadius = r
  ) {
    this.place(new THREE.CylinderGeometry(topRadius, r, h, segments), x, y, z, color, rx, ry, rz);
  }

  rod(start: Point, end: Point, r: number, color: number, segments = 10) {
    const a = new THREE.Vector3(...start),
      b = new THREE.Vector3(...end);
    const mid = a.clone().lerp(b, 0.5);
    const geom = new THREE.CylinderGeometry(r, r, a.distanceTo(b), segments);
    geom.applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize())
    );
    this.add(geom.translate(mid.x, mid.y, mid.z), color);
  }

  ring(
    x: number,
    y: number,
    z: number,
    r: number,
    tube: number,
    color: number,
    rx = 0,
    ry = 0,
    rz = 0,
    segments = 40
  ) {
    this.place(new THREE.TorusGeometry(r, tube, 8, segments), x, y, z, color, rx, ry, rz);
  }

  ball(x: number, y: number, z: number, rx: number, ry: number, rz: number, color: number) {
    this.place(new THREE.SphereGeometry(1, 12, 8).scale(rx, ry, rz), x, y, z, color);
  }

  pipe(points: Point[], radius: number, color: number, segments = 24) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    this.add(new THREE.TubeGeometry(curve, segments, radius, 12, false), color);
  }

  build(parent: THREE.Group, moving = false) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(this.colours, 3));
    geometry.setIndex(this.indices);
    const part = new THREE.Mesh(
      geometry,
      new THREE.MeshPhongMaterial({
        vertexColors: true,
        specular: 0x404353,
        shininess: 48,
      })
    );
    part.castShadow = !moving;
    part.receiveShadow = true;
    parent.add(part);
    return part;
  }
}
