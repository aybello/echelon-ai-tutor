import * as THREE from "three";

// Two scrolling scales of intersecting wave normals. Using one tile keeps
// surface lighting inexpensive even in the close-up views on mobile.
export function waveMap() {
  const size = 192;
  const bytes = new Uint8Array(size * size * 4);
  const waves = [
    [3, 7],
    [5, -9],
    [-8, 3],
    [13, 1],
    [4, 14],
    [15, -8],
    [15, 11],
    [9, 25],
    [22, -13],
    [-17, 29],
  ];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = (x * 2 * Math.PI) / size,
        v = (y * 2 * Math.PI) / size;
      let dx = 0,
        dy = 0;
      for (const [a, b] of waves) {
        const s = Math.cos(u * a + v * b + Math.sin(3 * u - 2 * v) + Math.sin(4 * v + u)) / Math.hypot(a, b);
        dx += a * s;
        dy += b * s;
      }
      const i = (y * size + x) * 4;
      bytes[i] = Math.min(255, Math.max(0, 128 + 32 * dx));
      bytes[i + 1] = Math.min(255, Math.max(0, 128 + 32 * dy));
      bytes[i + 2] = bytes[i + 3] = 255;
    }
  const map = new THREE.DataTexture(bytes, size, size);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = map.needsUpdate = true;
  return map;
}

export function buildWater(parent: THREE.Group) {
  const normalMap = waveMap();
  const time = { value: 0 };
  const material = new THREE.ShaderMaterial({
    uniforms: { time, waves: { value: normalMap } },
    vertexShader: `
      varying vec2 p;
      void main(){
        vec4 world = modelMatrix*vec4(position,1.);
        p = world.xz;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader: `
      varying vec2 p;
      uniform sampler2D waves;
      uniform float time;
      void main(){
        bool roundTank = p.x < 0.;
        vec2 q = p - vec2(-5.15,2.5);
        float radius=length(q);
        vec2 local=roundTank ? q : vec2(mod(p.x+.25,3.3)-1.65,p.y+1.66);
        float rim=roundTank ? 4.36-radius : min(1.53-abs(local.x),2.45-abs(local.y));
        float depth=1.-exp(-max(0.,rim)*2.);
        vec2 current = roundTank ? vec2(.013,-.021) : vec2(.005,.058);
        vec2 n = texture2D(waves,p*vec2(.293,.441)-time*current).rg-.5;
        n += .65*(texture2D(waves,p.yx*vec2(.72,.44)+vec2(time*.045,-time*.022)).gr-.5);
        float caustic = pow(max(0.,1.-abs(n.x*2.-n.y)*1.52), 7.);
        float crest = smoothstep(.35,.79,n.y+.24*n.x);
        vec3 base = mix(vec3(.001,.043,.052),roundTank ? vec3(.001,.396,.347) : vec3(.006,.406,.553),
          depth*(.73+.27*sin(.7*local.y-.8*local.x)+.08*n.y));
        if(roundTank) base *= (.39+.61*smoothstep(.44,1.13,radius));
        else {
          float pulse = .5+.5*cos(8.*local.y-time*3.2+2.4*n.x);
          base += .036*pulse*vec3(.15,1.,1.3);
          base += vec3(.56,.69,.71)*smoothstep(.0,.24,n.y+.15)*exp(-8.*abs(local.y+1.73));
        }
        base += depth*(vec3(.11,.33,.31)*caustic*.49+vec3(.89,1.,1.)*crest*.86);
        base += vec3(.17,.41,.37)*exp(-24.*max(0.,rim))*(.57+n.x);
        gl_FragColor=vec4(base,1.);
        #include <colorspace_fragment>
      }`,
  });
  function surface(g: THREE.BufferGeometry, x: number, y: number, z: number) {
    const m = new THREE.Mesh(g, material);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    parent.add(m);
  }
  surface(new THREE.CircleGeometry(4.36, 128), -5.15, 2.03, 2.5);
  for (const x of [1.4, 4.7, 8]) surface(new THREE.PlaneGeometry(3.06, 4.9), x, 2.28, -1.66);
  return {
    update: (seconds: number) => {
      time.value = seconds;
    },
    dispose: () => normalMap.dispose(),
  };
}
