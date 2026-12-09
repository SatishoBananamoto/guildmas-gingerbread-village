import * as THREE from 'three';

const TAU = Math.PI * 2;
const clamp = (n, min = 0, max = 1) => Math.max(min, Math.min(n, max));

function randomFrom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function geometryFrom(positions, indices, colors) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (colors) geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function batches(parent) {
  const transform = new THREE.Object3D();
  const color = new THREE.Color();
  return (geometry, material, instances) => {
    const mesh = new THREE.InstancedMesh(geometry, material, instances.length);
    instances.forEach(({ x, y, z, sx = 1, sy = sx, sz = sx, yaw = 0, tint }, i) => {
      transform.position.set(x, y, z);
      transform.rotation.set(0, yaw, 0);
      transform.scale.set(sx, sy, sz);
      transform.updateMatrix();
      mesh.setMatrixAt(i, transform.matrix);
      if (tint !== undefined) mesh.setColorAt(i, color.set(tint));
    });
    mesh.computeBoundingSphere();
    parent.add(mesh);
    return mesh;
  };
}

const rings = [
  [0.40, 0, 0, 0xf3ebf6], [0.72, 0, 0, 0xf1ebfa], [0.94, 0, 0, 0xe5e9fa],
  [1.01, 0, 0, 0xdde6f8], [1.09, 0.12, 0.20, 0xe9edf8],
  [1.18, 0.36, 0.67, 0xf6f1fa], [1.27, 0.29, 0.83, 0xeeeafa],
  [1.32, 0.01, 0.68, 0xe7e2f6], [1.34, -0.44, 0.56, 0xdbdbf6],
  [1.32, -0.91, 0.27, 0xc9cce8], [1.29, -1.27, 0.15, 0xafabc9],
  [1.29, -1.46, 0.14, 0xa07172], [1.27, -1.73, 0.14, 0xa15e5e],
  [1.24, -2.19, 0.15, 0x88494f], [1.22, -2.35, 0.14, 0xc38077],
  [1.18, -2.70, 0.12, 0x925359], [1.10, -3.06, 0.09, 0x784658],
  [0.96, -3.55, 0.04, 0x674056], [0.71, -4.09, 0.02, 0x57374e],
  [0.46, -4.18, 0.01, 0x57374e]
];

function makeIsland(parent, lowPower) {
  const segments = lowPower ? 96 : 144;
  const positions = [0, 0, 0], indices = [], colors = [];
  const color = new THREE.Color(0xf5edf5);
  colors.push(color.r, color.g, color.b);

  for (const [radius, y, swell, tint] of rings) {
    for (let i = 0; i < segments; i++) {
      const a = i / segments * TAU;
      const drift = Math.sin(a * 3 + 0.45) * 0.32 + Math.sin(a * 7 - 0.9) * 0.17
        + Math.cos(a * 13) * 0.06;
      const radial = radius + swell * drift * 0.10;
      const scallop = drift + 0.15 * Math.cos(a * 17 + 0.6);
      positions.push(17.2 * Math.cos(a) * radial, y + scallop * swell,
        12.6 * Math.sin(a) * radial);
      color.set(tint).multiplyScalar(0.98 + 0.022 * Math.sin(a * 6 + radius * 5)
        + 0.025 * Math.cos(a * 2));
      colors.push(color.r, color.g, color.b);
    }
  }

  const bottom = positions.length / 3;
  positions.push(0, -4.18, 0);
  color.set(0x57374e);
  colors.push(color.r, color.g, color.b);

  for (let i = 0; i < segments; i++) {
    const next = (i + 1) % segments;
    indices.push(0, 1 + next, 1 + i);
    for (let j = 0; j < rings.length - 1; j++) {
      const a = 1 + j * segments;
      const b = a + segments;
      indices.push(a + i, a + next, b + i, b + i, a + next, b + next);
    }
    const outer = 1 + (rings.length - 1) * segments;
    indices.push(outer + i, outer + next, bottom);
  }

  const island = new THREE.Mesh(geometryFrom(positions, indices, colors),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 }));
  island.name = 'Snow and gingerbread island';
  parent.add(island);
}

const pathX = (z) => 0.73 * Math.sin((z - 1) * 0.44) + 0.27 * Math.sin(z * 0.91);
const pathSlope = (z) => 0.73 * 0.44 * Math.cos((z - 1) * 0.44) + 0.27 * 0.91 * Math.cos(z * 0.91);
const widthAt = (z) => 1.27 + 0.12 * Math.sin(z * 0.65 + 0.7);

function addPath(parent, batch, rand) {
  const positions = [], indices = [], colors = [];
  const stretches = 78, columns = 8;
  const edge = new THREE.Color(0xbd665f);
  const center = new THREE.Color(0xdd9a78);
  const c = new THREE.Color();

  for (let row = 0; row <= stretches; row++) {
    const z = -8.2 + row / stretches * 17.4;
    const end = clamp(Math.min((z + 8.2) / 0.65, (9.2 - z) / 0.65));
    const cap = Math.max(0.008, Math.sqrt(1 - (1 - end) ** 2));
    const slope = pathSlope(z);
    const normal = 1 / Math.sqrt(1 + slope * slope);
    for (let col = 0; col <= columns; col++) {
      const k = col / columns * 2 - 1;
      const side = k * widthAt(z) * cap * (1 + 0.015 * Math.sin(z * 7 + k * 12));
      positions.push(pathX(z) + side * normal, 0.021 + 0.026 * (1 - k * k),
        z - side * slope * normal);
      c.copy(center).lerp(edge, Math.pow(Math.abs(k), 4)).multiplyScalar(0.93 + rand() * 0.14);
      colors.push(c.r, c.g, c.b);
      if (row < stretches && col < columns) {
        const i = row * (columns + 1) + col;
        indices.push(i, i + columns + 1, i + 1, i + 1, i + columns + 1, i + columns + 2);
      }
    }
  }
  const track = new THREE.Mesh(geometryFrom(positions, indices, colors),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 }));
  track.name = 'Spiced biscuit pathway';
  parent.add(track);

  const pebble = new THREE.CylinderGeometry(1, 1.04, 1, 7);
  const stone = new THREE.MeshStandardMaterial({ roughness: 0.92 });
  const biscuitColors = [0xe7aa84, 0xd89276, 0xe4a37f, 0xe3a584, 0xc98472, 0xeeb88d];
  const steppingStones = [];
  for (let row = 0; row < 27; row++) {
    const z0 = -7.63 + row * 0.62;
    for (let col = -1; col <= 1; col++) {
      const z = z0 + (col === 0 ? 0.11 : -0.07) + (rand() - 0.5) * 0.12;
      steppingStones.push({
        x: pathX(z) + col * 0.64 + (rand() - 0.5) * 0.10,
        y: 0.052, z, sx: 0.23 + rand() * 0.09, sy: 0.041, sz: 0.20 + rand() * 0.065,
        yaw: rand() * TAU, tint: biscuitColors[Math.floor(rand() * biscuitColors.length)]
      });
    }
  }
  batch(pebble, stone, steppingStones);

  const icing = [];
  for (let i = 0; i < 57; i++) {
    const z0 = -7.95 + i * 0.30;
    for (const sign of [-1, 1]) {
      if (rand() < 0.11) continue;
      const z = z0 + (rand() - 0.5) * 0.18;
      const edgeOffset = widthAt(z) + rand() * 0.1;
      const slope = pathSlope(z), normal = 1 / Math.sqrt(1 + slope * slope);
      icing.push({
        x: pathX(z) + sign * edgeOffset * normal, y: 0.035, z: z - sign * edgeOffset * slope * normal,
        sx: 0.15 + rand() * 0.08, sy: 0.07 + rand() * 0.05, sz: 0.17 + rand() * 0.09,
        tint: rand() < 0.18 ? 0xe8c5db : 0xf9e9ec
      });
    }
  }
  batch(new THREE.SphereGeometry(1, 8, 5), stone, icing);
}

class CaneCurve extends THREE.Curve {
  getPoint(t, target = new THREE.Vector3()) {
    const base = 1.58, radius = 0.34;
    const d = t * (base + Math.PI * radius + 0.16);
    if (d <= base) return target.set(0, 0.10 + d, 0);
    const a = (d - base) / radius;
    if (a >= Math.PI) return target.set(radius * 2, 0.10 + base - (a - Math.PI) * radius, 0);
    return target.set(radius * (1 - Math.cos(a)), 0.10 + base + radius * Math.sin(a), 0);
  }
}

function stripeTexture() {
  const w = 128, h = 32;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const phase = ((x / w * 7 + y / h) % 1);
      const frosting = phase > 0.41;
      const accent = phase >= 0.48 && phase < 0.56;
      const i = (y * w + x) * 4;
      data.set(accent ? [235, 137, 152, 255] : frosting ? [255, 237, 223, 255]
        : [199, 43, 74, 255], i);
    }
  }
  const texture = new THREE.DataTexture(data, w, h);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function glowTexture() {
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const radius = Math.hypot(x / (size - 1) * 2 - 1, y / (size - 1) * 2 - 1);
      data.set([255, 255, 255, Math.round(Math.pow(Math.max(0, 1 - radius), 2.3) * 255)],
        (y * size + x) * 4);
    }
  }
  const map = new THREE.DataTexture(data, size, size);
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

function addLamps(batch, lowPower) {
  const feet = [], canes = [], tips = [], lanterns = [], caps = [], pools = [], halos = [];
  const map = glowTexture();
  const poolMaterial = new THREE.MeshBasicMaterial({
    color: 0xffad65, map, transparent: true, opacity: 0.13, depthWrite: false
  });
  const haloOpacity = { value: 0.2 };
  const metal = new THREE.MeshStandardMaterial({ color: 0x723d52, roughness: 0.64 });
  const snowyFoot = new THREE.MeshStandardMaterial({ color: 0xe6c9dc, roughness: 0.92 });
  const lantern = new THREE.MeshStandardMaterial({
    color: 0xffcc81, emissive: 0xffa447, emissiveIntensity: 0.35, roughness: 0.53
  });
  for (const z of [-6.65, -2.2, 2.4, 6.9]) {
    for (const side of [-1, 1]) {
      const x = pathX(z) + side * 1.96, k = side < 0 ? 1 : -1;
      const lx = x + k * 0.68;
      feet.push({ x, y: 0.082, z, sx: 0.26, sy: 0.16, sz: 0.26 });
      canes.push({ x, y: 0, z, yaw: side < 0 ? 0 : Math.PI });
      tips.push({ x: lx, y: 1.47, z, sx: 0.093 });
      lanterns.push({ x: lx, y: 1.23, z, sx: 0.175, sy: 0.26, sz: 0.175 });
      caps.push({ x: lx, y: 1.425, z, sx: 0.172, sy: 0.085, sz: 0.172 },
        { x: lx, y: 1.055, z, sx: 0.121, sy: 0.065, sz: 0.121 });
      pools.push({ x: x + k * 0.40, y: 0.0825, z, sx: 2.38, sy: 1, sz: 2.16 });
      if (!lowPower) halos.push({ x: lx, y: 1.25, z });
    }
  }
  batch(new THREE.CylinderGeometry(1, 1.10, 1, 10), snowyFoot, feet);
  batch(new THREE.TubeGeometry(new CaneCurve(), lowPower ? 32 : 48, 0.095, 8),
    new THREE.MeshStandardMaterial({ map: stripeTexture(), roughness: 0.48 }), canes);
  batch(new THREE.SphereGeometry(1, 7, 5), metal, tips);
  batch(new THREE.CylinderGeometry(0.89, 1, 1, 6), metal, caps);
  batch(new THREE.DodecahedronGeometry(1), lantern, lanterns);
  const carpets = batch(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), poolMaterial, pools);
  carpets.renderOrder = 2;
  if (!lowPower) {
    const haloMaterial = new THREE.ShaderMaterial({
      uniforms: { uOpacity: haloOpacity, uColor: { value: new THREE.Color(0xffb769) }, uMap: { value: map } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vec4 center = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          center.xy += position.xy;
          gl_Position = projectionMatrix * center;
          vUv = uv;
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        uniform vec3 uColor;
        uniform sampler2D uMap;
        varying vec2 vUv;
        void main() {
          gl_FragColor = vec4(uColor, texture2D(uMap, vUv).a * uOpacity);
          #include <colorspace_fragment>
        }
      `,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false
    });
    batch(new THREE.PlaneGeometry(1.38, 1.38), haloMaterial, halos).renderOrder = 3;
  }

  return (night) => {
    lantern.emissiveIntensity = 0.22 + 1.35 * night;
    haloOpacity.value = 0.14 + 0.52 * night;
    poolMaterial.opacity = 0.12 + 0.42 * night;
  };
}

function firTier(radius, length, frosting) {
  const r = frosting ? radius * 0.86 : radius;
  const profiles = frosting
    ? [[0.01, 1.035], [0.42, 0.75], [0.79, 0.48], [1, 0.32], [0.86, 0.26]]
    : [[0.01, 1], [0.44, 0.70], [0.86, 0.34], [1, 0.14], [0.92, 0.035], [0.62, 0]];
  const n = 9, positions = [], indices = [];
  for (let row = 0; row < profiles.length; row++) {
    const [wide, high] = profiles[row];
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU;
      const twist = Math.sin(a * 3);
      const w = r * wide * (1 + 0.047 * twist);
      const drip = frosting && row >= 3 ? Math.sin(a * 4 + 0.7) * 0.094 : twist * 0.027;
      positions.push(Math.cos(a) * w, (high + drip * wide) * length, Math.sin(a) * w);
      if (row < profiles.length - 1) {
        const cur = row * n + i, next = row * n + (i + 1) % n;
        indices.push(cur, next, cur + n, cur + n, next, next + n);
      }
    }
  }
  return geometryFrom(positions, indices);
}

function addScenery(batch, lowPower, rand) {
  const stone = new THREE.MeshStandardMaterial({ roughness: 0.96 });
  const gum = new THREE.MeshStandardMaterial({ roughness: 0.58 });
  const gifts = new THREE.MeshStandardMaterial({ roughness: 0.77 });
  const sphere = new THREE.SphereGeometry(1, lowPower ? 9 : 12, lowPower ? 6 : 8);
  const snow = [], trunks = [], branches = [], caps = [], balls = [], drops = [], boxes = [], ribbons = [];
  const hues = [0x318575, 0x357b73, 0x469788, 0x437b76, 0x57988e];
  const candy = [0xd95d84, 0xf0aa65, 0x77c5b2, 0xab8cc9, 0xffcb89];
  const sites = [
    [-16.3, 7.5, 1.02], [-18.6, 4.3, 0.84], [-17.8, 0, 1.16], [-18.6, -3.6, 0.67],
    [-16.0, -7.2, 1.12], [-12.5, -11.1, 1.06], [-9.9, -12.0, 0.76],
    [-5.5, -13.9, 0.87], [-0.8, -14.7, 1.10], [3.2, -14.1, 0.72], [7.0, -13.1, 1.18],
    [11.4, -11.5, 0.88], [15.1, -8.4, 1.20], [18.1, -5.3, 0.73],
    [18.8, -1.7, 1.05], [18.6, 2.0, 0.63], [17.4, 6.7, 0.92]
  ];
  for (const [i, [x, z, scale]] of sites.entries()) {
    const y = 0.19;
    snow.push({ x, y, z, sx: 1.22 * scale, sy: 0.38 * scale, sz: 1.08 * scale, tint: 0xe6e6f6 });
    trunks.push({ x, y: y + 0.44 * scale, z, sx: 0.135 * scale, sy: 0.90 * scale,
      sz: 0.135 * scale, tint: 0x945c60 });
    for (let j = 0; j < 4; j++) {
      const yaw = i * 0.77 + j * 0.51;
      const sx = (1.08 - j * 0.197) * scale;
      const sy = (1.28 - j * 0.09) * scale;
      const row = { x, y: y + (0.47 + j * 0.61) * scale, z, sx, sy, sz: sx, yaw };
      branches.push({ ...row, tint: hues[(i + j) % hues.length] });
      caps.push({ ...row, y: row.y + 0.08 * scale, tint: j % 2 ? 0xf0edf8 : 0xe8ebf9 });
      if ((i % 3 !== 0 || j === 1) && j < 3) {
        const a = 0.62 + yaw + (j % 2 ? 0.5 : -0.35);
        balls.push({
          x: x + Math.sin(a) * sx * 0.76, y: row.y + sy * 0.26, z: z + Math.cos(a) * sx * 0.76,
          sx: 0.13 * scale, tint: candy[(i + j * 2) % candy.length]
        });
      }
    }
  }

  // Low, scalloped banks frame the front without hiding the track.
  const banks = [
    [-15.5, 10.1, 1.5], [-13.0, 11.8, 1.4], [-10.2, 13.2, 1.5], [-6.9, 14.4, 1.05],
    [-3.9, 14.7, 1.5], [-1.1, 15.1, 1.3], [2.4, 14.6, 1.2], [5.2, 14.3, 1.45],
    [8.2, 13.8, 1.2], [11.5, 12.4, 1.25], [14.5, 11.0, 1.4], [16.4, 9.6, 1.0],
    [-20.1, -1.4, 1.5], [-19.3, -4.6, 1.3], [-14.8, -9.6, 1.46], [-11.1, -12.5, 1.6],
    [-7.4, -13.9, 1.25], [5.2, -14.3, 1.4], [10.2, -13.4, 1.4], [17.3, -7.2, 1.3]
  ];
  for (const [i, [x, z, size]] of banks.entries()) {
    snow.push({ x, y: 0.13, z, sx: size, sy: 0.27 + rand() * 0.2, sz: size * 0.62,
      yaw: (rand() - 0.5) * 1.4, tint: i % 3 ? 0xe9e6f6 : 0xdce2f6 });
    if (i % 3 === 0) {
      for (let j = 0; j < 3; j++) {
        const s = 0.19 + rand() * 0.19;
        drops.push({ x: x + (j - 1) * 0.63, y: 0.37, z: z + (z < 0 ? 0.42 : -0.43),
          sx: s, sy: s * 1.32, sz: s, yaw: rand() * 2, tint: candy[(i + j) % candy.length] });
      }
    }
  }
  for (const [i, [x, z]] of [[-14.5, 10.3], [-7.8, 14.0], [6.1, 13.3], [13.5, 9.4],
    [-11.25, -10.9], [13.7, -9.6]].entries()) {
    for (let j = 0; j < 2; j++) {
      const sx = j === 0 ? 0.62 : 0.41, sy = j === 0 ? 0.54 : 0.37, sz = sx * 0.84;
      const p = { x: x + j * 0.64, y: 0.26 + sy * 0.5, z: z + j * 0.34, yaw: i * 0.81 + j * 0.38 };
      boxes.push({ ...p, sx, sy, sz, tint: candy[(i + j) % candy.length] });
      const tint = i % 2 ? 0xffe5a4 : 0xf9ebe3;
      ribbons.push({ ...p, sx: sx * 0.23, sy: sy * 1.04, sz: sz * 1.013, tint },
        { ...p, sx: sx * 1.013, sy: sy * 1.029, sz: sz * 0.23, tint });
    }
  }

  batch(sphere, stone, snow);
  batch(new THREE.CylinderGeometry(0.82, 1, 1, 7), stone, trunks);
  batch(firTier(1, 1, false), stone, branches);
  batch(firTier(1, 1, true), stone, caps);
  batch(sphere, gum, balls);
  batch(new THREE.DodecahedronGeometry(1), gum, drops);
  batch(new THREE.BoxGeometry(), gifts, boxes);
  batch(new THREE.BoxGeometry(), gifts, ribbons);
}

// Direction-space backdrop always stays behind the village and follows the orbit
// without looking attached to the camera. No scene fog or background state is changed.
const skyVertex = `
  varying vec3 vDirection;
  void main() {
    vDirection = position;
    gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
    gl_Position.z = gl_Position.w * 0.99999;
  }
`;

function addSky(parent, lowPower, night, time, rand) {
  const skyMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uNight: night,
      uDayTop: { value: new THREE.Color(0x78a5d5) },
      uDayHorizon: { value: new THREE.Color(0xffcfbb) },
      uDayDown: { value: new THREE.Color(0x9c9ed0) },
      uNightTop: { value: new THREE.Color(0x0c1131) },
      uNightHorizon: { value: new THREE.Color(0x3e315d) },
      uNightDown: { value: new THREE.Color(0x191e44) }
    },
    vertexShader: skyVertex,
    fragmentShader: `
      uniform float uNight;
      uniform vec3 uDayTop, uDayHorizon, uDayDown, uNightTop, uNightHorizon, uNightDown;
      varying vec3 vDirection;
      void main() {
        vec3 dir = normalize(vDirection);
        vec3 horizon = mix(uDayHorizon, uNightHorizon, uNight);
        vec3 top = mix(uDayTop, uNightTop, uNight);
        vec3 under = mix(uDayDown, uNightDown, uNight);
        vec3 color = mix(horizon, top, smoothstep(-0.03, 0.48, dir.y));
        color = mix(color, under, smoothstep(0.01, 0.60, -dir.y));
        float dawn = max(0.0, dot(dir, normalize(vec3(-0.58, -0.34, -0.78))));
        color += vec3(0.32, 0.17, 0.075) * pow(dawn, 13.0) * (1.0 - uNight);
        float sun = smoothstep(0.99961, 0.99979, dawn);
        color = mix(color, vec3(1.0, 0.92, 0.76), sun * (1.0 - uNight) * 0.86);
        float moon = max(0.0, dot(dir, normalize(vec3(0.31, -0.30, -0.93))));
        float cut = dot(dir, normalize(vec3(0.326, -0.289, -0.93)));
        float crescent = smoothstep(0.99961, 0.99975, moon)
          * (1.0 - smoothstep(0.99972, 0.99986, cut));
        color += vec3(0.24, 0.31, 0.42) * smoothstep(0.9936, 1.0, moon) * uNight * 0.17;
        color = mix(color, vec3(0.91, 0.94, 1.0), crescent * uNight);
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }
    `,
    side: THREE.BackSide, depthWrite: false, depthTest: false, toneMapped: false
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(25, 32, 16), skyMaterial);
  sky.frustumCulled = false;
  sky.renderOrder = -100;
  parent.add(sky);

  const starGeometry = new THREE.BufferGeometry();
  const positions = [], sizes = [];
  const stars = lowPower ? 155 : 280;
  for (let i = 0; i < stars; i++) {
    const angle = rand() * TAU;
    const altitude = rand();
    const y = i % 3 ? altitude * 1.98 - 0.99 : altitude * 0.41 - 0.69;
    const r = Math.sqrt(1 - y * y);
    positions.push(r * Math.cos(angle) * 25, y * 25, r * Math.sin(angle) * 25);
    sizes.push(rand(), rand() * TAU);
  }
  starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  starGeometry.setAttribute('seed', new THREE.Float32BufferAttribute(sizes, 2));
  const starMaterial = new THREE.ShaderMaterial({
    uniforms: { uNight: night, uTime: time },
    vertexShader: `
      attribute vec2 seed;
      uniform float uTime;
      varying float vLight, vTint;
      void main() {
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position.z = gl_Position.w * 0.99996;
        gl_PointSize = 1.15 + 3.15 * pow(seed.x, 4.0);
        vLight = (0.24 + seed.x * 0.75) * (0.79 + 0.21 * sin(uTime * (0.7 + seed.x) + seed.y));
        vTint = seed.x;
      }
    `,
    fragmentShader: `
      uniform float uNight;
      varying float vLight, vTint;
      void main() {
        float d = length(gl_PointCoord * 2.0 - 1.0);
        float light = (1.0 - smoothstep(0.18, 0.95, d)) * vLight * uNight;
        gl_FragColor = vec4(mix(vec3(0.60, 0.75, 1.0), vec3(1.0, 0.93, 0.81), vTint), light);
        #include <colorspace_fragment>
      }
    `,
    transparent: true, depthWrite: false, toneMapped: false
  });
  const starfield = new THREE.Points(starGeometry, starMaterial);
  starfield.frustumCulled = false;
  starfield.renderOrder = -18;
  parent.add(starfield);

  const auroraGeometry = new THREE.BufferGeometry();
  const ribbon = [], indices = [];
  const segments = lowPower ? 90 : 150;
  const bands = lowPower ? 1 : 2;
  for (let band = 0; band < bands; band++) {
    const start = ribbon.length / 3;
    for (let step = 0; step <= segments; step++) {
      const angle = step / segments * TAU;
      ribbon.push(angle, 0, band, angle, 1, band);
      if (step < segments) {
        const i = start + step * 2;
        indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
      }
    }
  }
  auroraGeometry.setAttribute('position', new THREE.Float32BufferAttribute(ribbon, 3));
  auroraGeometry.setIndex(indices);
  const auroraMaterial = new THREE.ShaderMaterial({
    uniforms: { uNight: night, uTime: time },
    vertexShader: `
      uniform float uTime;
      varying vec4 vRibbon;
      void main() {
        float a = position.x, v = position.y, b = position.z;
        float s = uTime * 0.1;
        float fold = sin(a * 3.0 + s + b * 1.2) * 0.56 + sin(a * 7.0 - s * 1.13) * 0.2;
        // Lower the curtains into the visible sky when looking down at the island.
        float pitch = clamp((viewMatrix[1][2] - 0.60) * 1.25, -0.30, 0.44);
        float y = -0.555 + b * 0.15 + fold * 0.14 - pitch;
        y += v * (0.26 + 0.058 * cos(5.0 * a - s * 0.6 + b));
        float radius = 25.0;
        vec3 p = vec3(cos(a), y, sin(a)) * radius;
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * p, 1.0);
        gl_Position.z = gl_Position.w * 0.99997;
        vRibbon = vec4(vec2(cos(a), sin(a)), v, b);
      }
    `,
    fragmentShader: `
      uniform float uNight, uTime;
      varying vec4 vRibbon;
      void main() {
        vec2 d = vRibbon.xy;
        float v = vRibbon.z, b = vRibbon.w;
        float horizontal = 0.25 + 0.75 * smoothstep(-0.78, 0.82, dot(d, vec2(-0.42,-0.90)));
        float waves = 0.59 + 0.41 * sin(d.x * 11.0 + d.y * 6.7 + v * 3.1 + b * 2.0 + uTime * 0.28);
        float folds = 0.74 + 0.26 * cos(d.y * 29.0 + d.x * 15.0 - v * 4.0 - uTime * 0.38);
        float curtain = smoothstep(0.0, 0.18, v) * (1.0 - smoothstep(0.14, 0.93, v));
        float fringe = smoothstep(0.28, 0.85, v + b * 0.22);
        vec3 color = mix(vec3(0.055, 0.90, 0.46), vec3(0.24, 0.37, 0.94), fringe);
        float power = (1.0 - b * 0.33) * smoothstep(0.25, 1.0, uNight);
        gl_FragColor = vec4(color, power * curtain * horizontal * waves * folds * 0.62);
        #include <colorspace_fragment>
      }
    `,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.AdditiveBlending, toneMapped: false
  });
  const aurora = new THREE.Mesh(auroraGeometry, auroraMaterial);
  aurora.frustumCulled = false;
  aurora.renderOrder = -20;
  parent.add(aurora);

  return (n) => {
    starfield.visible = n > 0.02;
    aurora.visible = n > 0.25;
  };
}

function addSnow(parent, lowPower, night, time, rand) {
  const positions = [], seeds = [];
  const count = lowPower ? 200 : 500;
  for (let i = 0; i < count; i++) {
    positions.push((rand() - 0.5) * 57, rand(), (rand() - 0.5) * 52);
    seeds.push(rand(), rand(), rand());
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('seed', new THREE.Float32BufferAttribute(seeds, 3));
  const uniforms = { uNight: night, uTime: time, uViewport: { value: 720 } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      uniform float uTime, uViewport;
      attribute vec3 seed;
      varying float vAlpha, vSpark;
      void main() {
        float cycle = fract(position.y - uTime * (0.025 + seed.x * 0.036));
        float sway = seed.y * 6.283 + uTime * (0.38 + seed.z * 0.20);
        vec3 p = vec3(position.x + sin(sway) * (0.64 + seed.z * 0.8),
          cycle * 28.0 + 0.24, position.z + cos(sway * 0.8) * 0.80);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(uViewport * (0.062 + pow(seed.z, 3.0) * 0.18) / max(1.5, -mv.z), 1.1, 14.0);
        vAlpha = smoothstep(0.0, 0.068, cycle) * (1.0 - smoothstep(0.90, 1.0, cycle))
          * smoothstep(0.9, 2.8, -mv.z) * (0.30 + 0.57 * seed.z);
        vSpark = seed.z;
      }
    `,
    fragmentShader: `
      uniform float uNight;
      varying float vAlpha, vSpark;
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float r = length(p);
        float softness = mix(0.33, 0.52, vSpark);
        float alpha = (1.0 - smoothstep(softness, 0.97, r)) * vAlpha;
        vec3 color = mix(vec3(1.0, 0.96, 0.99), vec3(0.62, 0.79, 1.0), uNight * 0.50);
        gl_FragColor = vec4(color, alpha);
        #include <colorspace_fragment>
      }
    `,
    transparent: true, depthWrite: false, toneMapped: false
  });
  const snow = new THREE.Points(geometry, material);
  const viewport = new THREE.Vector2();
  snow.onBeforeRender = (renderer) => {
    uniforms.uViewport.value = renderer.getDrawingBufferSize(viewport).y;
  };
  snow.frustumCulled = false;
  snow.renderOrder = 12;
  parent.add(snow);
}

export function createEnvironment({ scene, lowPower = false }) {
  const ground = new THREE.Group();
  ground.name = 'Village environment';
  scene.add(ground);
  const rand = randomFrom(452813);
  const batch = batches(ground);
  makeIsland(ground, lowPower);
  addPath(ground, batch, rand);
  const updateLamps = addLamps(batch, lowPower);
  addScenery(batch, lowPower, rand);

  const time = { value: 0 }, night = { value: 0 };
  const updateSky = addSky(ground, lowPower, night, time, rand);
  addSnow(ground, lowPower, night, time, rand);
  updateSky(0);

  return {
    update(_dt, t, nightAmount, _camera) {
      time.value = t;
      night.value = clamp(nightAmount);
      updateLamps(night.value);
      updateSky(night.value);
    }
  };
}
