import * as T from "three";

// A small static occupancy field lets the walls, pipe racks and steel frames
// shade each other even under the broad light of the environment map.
export function contactField(root: T.Group) {
  const size = 64,
    cells = size ** 3;
  let density = new Uint8Array(cells),
    scratch = new Uint8Array(cells);
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3();
  const step = size / 6;
  const origin = new T.Vector3(3, 1, 3);
  root.traverse(mesh => {
    if (!(mesh instanceof T.Mesh) || mesh.material.transparent) return;
    const { index, attributes } = mesh.geometry;
    function vertex(out: T.Vector3, i: number) {
      out
        .fromBufferAttribute(attributes.position, index.getX(i))
        .applyMatrix4(mesh.matrixWorld)
        .add(origin)
        .multiplyScalar(step);
    }
    // Sample faces as well as vertices so large planar surfaces cast shade.
    for (let i = 0; i < index.count; i += 3) {
      vertex(a, i);
      vertex(b, i + 1);
      vertex(c, i + 2);
      b.sub(a);
      c.sub(a);
      const count = Math.max(1, Math.ceil(Math.max(b.length(), c.length()) * 1.4));
      for (let j = 0; j <= count; j++) {
        const t = j / count;
        for (let k = 0; k <= count - j; k++) {
          const u = k / count;
          const x = Math.floor(a.x + b.x * t + c.x * u);
          const y = Math.floor(a.y + b.y * t + c.y * u);
          const z = Math.floor(a.z + b.z * t + c.z * u);
          if (x >= 0 && x < size && y >= 0 && y < size && z >= 0 && z < size)
            density[x + size * (y + size * z)] = 255;
        }
      }
    }
  });
  // Two separable binomial filters produce a soft penumbra without a screen pass.
  for (let pass = 0; pass < 2; pass++) {
    for (const stride of [1, size, size * size]) {
      for (let i = stride; i < cells - stride; i++)
        scratch[i] = (density[i - stride] + 2 * density[i] + density[i + stride]) >> 2;
      [density, scratch] = [scratch, density];
    }
  }
  const texture = new T.Data3DTexture(density, size, size, size);
  texture.format = T.RedFormat;
  texture.minFilter = texture.magFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// One shader for all finishes. Grain follows the component's local coordinates.
// Only the liquid surface normals move. The water level stays constant.
export function applySurface(
  material: T.MeshStandardMaterial,
  field: T.Data3DTexture,
  clock: T.IUniform<number>
) {
  const surface = material.name;
  material.onBeforeCompile = shader => {
    shader.uniforms.contact = { value: field };
    shader.uniforms.tourClock = clock;
    shader.uniforms.finish = {
      value: surface === "liquid" ? 1 : surface === "mineral" ? 2 : surface === "metal" ? 3 : 0,
    };
    shader.vertexShader =
      "varying vec3 sitePoint; varying vec3 partPoint;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `#include <project_vertex>
       sitePoint = (modelMatrix*vec4(transformed,1.)).xyz;
       partPoint = position;`
      );
    shader.fragmentShader =
      `
      uniform highp sampler3D contact;
      uniform float tourClock;
      uniform int finish;
      varying vec3 sitePoint;
      varying vec3 partPoint;
      float grain(vec2 uv) {
        vec3 p = fract(vec3(uv.xyx)*0.1031);
        p += dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float stone(vec2 p) {
        vec2 cell = floor(p), f = smoothstep(0.,1.,fract(p));
        return mix(mix(grain(cell),grain(cell+vec2(1,0)),f.x),
          mix(grain(cell+vec2(0,1)),grain(cell+vec2(1,1)),f.x),f.y) - .5;
      }
    ` +
      shader.fragmentShader
        .replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
        vec3 upNormal = inverseTransformDirection(normal,viewMatrix);
        vec2 plane = partPoint.xz + vec2(.63,.77)*partPoint.y;
        if(finish == 1 && upNormal.y > .85){
          // Crossing wave sets with different wavelengths and phase velocities.
          vec2 q = sitePoint.xz;
          vec2 tilt = vec2(.028,.012)*sin(dot(q,vec2(15.,6.))-tourClock*1.75)
                    + vec2(-.018,.036)*sin(dot(q,vec2(-21.,42.))+tourClock*2.5)
                    + vec2(.014,.021)*sin(dot(q,vec2(51.,79.))-tourClock*3.8);
          normal = normalize(normal + mat3(viewMatrix)*vec3(tilt.x,0.,tilt.y));
          diffuseColor.rgb *= 1.+tilt.x*.8+tilt.y*.7;
        } else if(finish == 2) {
          float textureMix = .13*stone(plane*2.6)+.12*stone(plane*15.)+.13*stone(plane*82.);
          diffuseColor.rgb *= 1.+textureMix;
        } else if(finish == 3) {
          roughnessFactor += .07*stone(plane*vec2(5.,145.));
        }
      `
        )
        .replace(
          "#include <opaque_fragment>",
          `vec3 uvw = (sitePoint + vec3(3.,1.,3.))/6.;
       float shade = texture(contact,uvw+upNormal*.027).r;
       outgoingLight *= 1. - .61 * smoothstep(.09,.65,shade);
       #include <opaque_fragment>`
        );
  };
}
