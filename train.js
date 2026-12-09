import * as THREE from 'three';

const TAU = Math.PI * 2;
const X_RADIUS = 15.5;
const Z_RADIUS = 10.8;
const START_ANGLE = 1.02;
const SPEED = 2.65;
const SIDES = [-1, 1];
const C = {
  icing: 0xffedca, white: 0xfff5df, gold: 0xffbc5c,
  ginger: 0xcf793e, crust: 0xa3522c, cocoa: 0x633127, dark: 0x421f25,
  berry: 0xcc3c4f, pink: 0xff8f94, green: 0x247652, mint: 0x7dccaa,
  teal: 0x37838a, blue: 0x76b9c0,
};

function shapes(lowPower) {
  const slab = new THREE.Shape();
  slab.moveTo(-0.42, -0.42);
  slab.lineTo(0.42, -0.42);
  slab.lineTo(0.42, 0.42);
  slab.lineTo(-0.42, 0.42);
  slab.closePath();
  return {
    block: new THREE.ExtrudeGeometry(slab, {
      depth: 0.84, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 1, steps: 1,
    }).translate(0, 0, -0.42),
    ball: new THREE.SphereGeometry(0.5, lowPower ? 9 : 12, lowPower ? 6 : 9),
    bead: new THREE.SphereGeometry(0.5, lowPower ? 6 : 8, lowPower ? 4 : 5),
    round: new THREE.CylinderGeometry(0.5, 0.5, 1, lowPower ? 12 : 18),
    pip: new THREE.CylinderGeometry(0.5, 0.5, 1, lowPower ? 6 : 8),
    ring: new THREE.TorusGeometry(0.435, 0.065, 5, lowPower ? 10 : 16),
  };
}

// Bake hand-placed cookie, icing and candy details into one draw per rigid part.
function recipe(library) {
  const parts = [];
  const pose = new THREE.Object3D();
  return {
    add(shape, color, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
      pose.position.set(x, y, z);
      pose.rotation.set(rx, ry, rz);
      pose.scale.set(sx, sy, sz);
      pose.updateMatrix();
      parts.push({
        geometry: typeof shape === 'string' ? library[shape] : shape,
        matrix: pose.matrix.clone(),
        color: new THREE.Color(color),
      });
    },
    geometry() {
      const count = parts.reduce((sum, part) => sum + part.geometry.attributes.position.count, 0);
      const position = new Float32Array(count * 3);
      const normal = new Float32Array(count * 3);
      const color = new Float32Array(count * 3);
      const indices = [];
      const v = new THREE.Vector3();
      const n = new THREE.Vector3();
      const normalMatrix = new THREE.Matrix3();
      let offset = 0;
      for (const part of parts) {
        const { position: p, normal: pn } = part.geometry.attributes;
        const index = part.geometry.index;
        normalMatrix.getNormalMatrix(part.matrix);
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i).applyMatrix4(part.matrix).toArray(position, (offset + i) * 3);
          n.fromBufferAttribute(pn, i).applyNormalMatrix(normalMatrix).toArray(normal, (offset + i) * 3);
          part.color.toArray(color, (offset + i) * 3);
        }
        for (let i = 0; i < (index ? index.count : p.count); i++) {
          indices.push(offset + (index ? index.getX(i) : i));
        }
        offset += p.count;
      }
      const mesh = new THREE.BufferGeometry();
      mesh.setAttribute('position', new THREE.BufferAttribute(position, 3));
      mesh.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
      mesh.setAttribute('color', new THREE.BufferAttribute(color, 3));
      mesh.setIndex(indices);
      return mesh;
    },
  };
}

function addMesh(parent, recipe, material) {
  const mesh = new THREE.Mesh(recipe.geometry(), material);
  parent.add(mesh);
  return mesh;
}

function pathPoint(angle, out) {
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  const dx = -X_RADIUS * sin;
  const dz = Z_RADIUS * cos;
  const invSpeed = 1 / Math.hypot(dx, dz);
  out.x = X_RADIUS * cos;
  out.z = Z_RADIUS * sin;
  out.nx = dz * invSpeed;
  out.nz = -dx * invSpeed;
  out.yaw = Math.atan2(dx, dz);
}

function createRailway(parent, library, material, lowPower) {
  const railway = recipe(library);
  const point = {};
  const tieCount = lowPower ? 84 : 104;
  for (let i = 0; i < tieCount; i++) {
    pathPoint(i / tieCount * TAU, point);
    railway.add('block', i % 4 === 0 ? C.ginger : C.crust, point.x, 0.06, point.z,
      1.46, 0.12, 0.27, 0, point.yaw);
    for (const side of SIDES) {
      railway.add('pip', i % 4 === 0 ? C.mint : C.icing,
        point.x + point.nx * side * 0.65, 0.13, point.z + point.nz * side * 0.65,
        0.112, 0.045, 0.112);
    }
  }

  const segments = lowPower ? 160 : 240;
  const sides = lowPower ? 7 : 9;
  const vanilla = new THREE.Color(C.white);
  const peppermint = new THREE.Color(C.berry);
  const tint = new THREE.Color();
  // Recess the rails into the ties and wind a painted red stripe around each.
  for (const side of SIDES) {
    const positions = [];
    const normals = [];
    const colors = [];
    const indices = [];
    for (let i = 0; i <= segments; i++) {
      pathPoint(i / segments * TAU, point);
      for (let j = 0; j < sides; j++) {
        const round = j / sides * TAU;
        const across = Math.cos(round);
        const up = Math.sin(round);
        const width = side * 0.46 + 0.075 * across;
        positions.push(point.x + point.nx * width, 0.167 + 0.058 * up, point.z + point.nz * width);
        normals.push(point.nx * across, up, point.nz * across);
        const stripe = Math.cos(i / segments * TAU * 36 - round);
        tint.copy(vanilla).lerp(peppermint, THREE.MathUtils.smoothstep(stripe, 0.0, 0.6));
        colors.push(tint.r, tint.g, tint.b);
        if (i === segments) continue;
        const a = i * sides + j;
        const b = i * sides + (j + 1) % sides;
        indices.push(a, b, a + sides, b, b + sides, a + sides);
      }
    }
    const rail = new THREE.BufferGeometry();
    rail.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    rail.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    rail.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    rail.setIndex(indices);
    const mesh = new THREE.Mesh(rail, material);
    mesh.name = 'Peppermint rail';
    parent.add(mesh);
  }
  addMesh(parent, railway, material).name = 'Biscuit sleepers';
}

function arcSampler() {
  // Arc length keeps the train at constant speed and each car at a fixed distance.
  const steps = 512;
  const distance = new Float64Array(steps + 1);
  let x = X_RADIUS * Math.cos(START_ANGLE);
  let z = Z_RADIUS * Math.sin(START_ANGLE);
  for (let i = 1; i <= steps; i++) {
    const angle = START_ANGLE + i / steps * TAU;
    const nx = X_RADIUS * Math.cos(angle);
    const nz = Z_RADIUS * Math.sin(angle);
    distance[i] = distance[i - 1] + Math.hypot(nx - x, nz - z);
    x = nx;
    z = nz;
  }
  const length = distance[steps];
  return (dist, out) => {
    const d = ((dist % length) + length) % length;
    let lo = 0;
    let hi = steps;
    while (hi - lo > 1) {
      const mid = (hi + lo) >> 1;
      if (distance[mid] > d) hi = mid;
      else lo = mid;
    }
    const sample = lo + (d - distance[lo]) / (distance[hi] - distance[lo]);
    pathPoint(START_ANGLE + sample / steps * TAU, out);
  };
}

function locomotive(body, glow) {
  const { add } = body;
  add('block', C.green, 0, 0.55, 0, 1.32, 0.28, 2.64);
  add('block', C.icing, 0, 0.68, 0, 1.28, 0.085, 2.56);
  add('block', C.berry, 0, 0.47, 1.34, 1.37, 0.24, 0.22);
  for (let i = -2; i <= 2; i++) add('bead', C.white, i * 0.25, 0.52, 1.46, 0.16, 0.16, 0.11);

  add('round', C.ginger, 0, 1.03, 0.46, 0.79, 1.39, 0.79, Math.PI / 2);
  for (const z of [0.1, 0.79]) add('round', C.icing, 0, 1.03, z, 0.82, 0.087, 0.82, Math.PI / 2);
  add('round', C.crust, 0, 1.03, 1.17, 0.77, 0.12, 0.77, Math.PI / 2);
  add('round', C.berry, 0, 1.03, 1.245, 0.56, 0.08, 0.56, Math.PI / 2);
  add('ring', C.icing, 0, 1.03, 1.288, 0.53, 0.53, 0.36);
  for (let i = 0; i < 6; i++) {
    const angle = i / 6 * TAU;
    add('bead', C.icing, Math.cos(angle) * 0.124, 1.03 + Math.sin(angle) * 0.124, 1.298,
      0.195, 0.065, 0.028, 0, 0, angle + 0.46);
  }
  add('bead', C.gold, 0, 1.03, 1.327, 0.11, 0.11, 0.044);
  add('round', C.berry, 0, 1.54, 0.63, 0.27, 0.34, 0.27);
  add('round', C.icing, 0, 1.72, 0.63, 0.4, 0.1, 0.4);
  add('round', C.cocoa, 0, 1.78, 0.63, 0.275, 0.034, 0.275);
  add('bead', C.gold, 0, 1.44, 0.12, 0.25, 0.21, 0.25);
  add('block', C.crust, 0, 1.43, 1.07, 0.27, 0.19, 0.21);
  glow.add('bead', C.gold, 0, 1.445, 1.176, 0.18, 0.129, 0.055);

  add('block', C.ginger, 0, 1.18, -0.68, 1.15, 1.02, 0.89);
  add('round', C.berry, 0, 1.72, -0.68, 1.34, 1.04, 0.31, Math.PI / 2);
  add('block', C.icing, 0, 1.67, -0.68, 1.35, 0.102, 1.083);
  for (const side of SIDES) {
    add('block', C.crust, side * 0.582, 1.28, -0.68, 0.035, 0.51, 0.6);
    add('block', C.icing, side * 0.607, 1.28, -0.68, 0.036, 0.42, 0.49);
    for (const offset of [-0.099, 0.099]) {
      glow.add('block', C.gold, side * 0.631, 1.29, -0.68 + offset, 0.024, 0.311, 0.163);
    }
    for (let i = 0; i < 5; i++) {
      add('bead', C.white, side * 0.666, 1.635 + (i % 2) * 0.026, -1.08 + i * 0.2,
        0.078, 0.13, 0.112);
    }
  }
}

function gift(body, color, ribbon, x, y, z, width, height, depth, angle) {
  body.add('block', color, x, y, z, width, height, depth, 0, angle);
  body.add('block', ribbon, x, y, z, width + 0.026, height + 0.035, depth * 0.2, 0, angle);
  body.add('block', ribbon, x, y, z, width * 0.2, height + 0.036, depth + 0.026, 0, angle);
  for (const s of SIDES) {
    body.add('bead', ribbon, x + s * 0.076, y + height / 2 + 0.054, z, 0.187, 0.087, 0.1,
      0, angle, s * 0.45);
  }
}

function presentCar(body) {
  for (const side of SIDES) {
    body.add('block', C.ginger, side * 0.56, 0.73, 0, 0.16, 0.33, 1.82);
    body.add('block', C.icing, side * 0.59, 0.866, 0, 0.15, 0.087, 1.86);
    for (let i = 0; i < 5; i++) {
      body.add('bead', i % 2 === 0 ? C.mint : C.berry, side * 0.651, 0.735, (i - 2) * 0.32,
        0.064, 0.12, 0.12);
    }
    body.add('block', C.crust, 0, 0.708, side * 0.866, 1.14, 0.31, 0.14);
  }
  gift(body, C.berry, C.icing, 0.018, 1.015, 0.31, 0.61, 0.59, 0.58, -0.14);
  gift(body, C.teal, C.gold, -0.17, 0.984, -0.41, 0.53, 0.51, 0.47, 0.24);
  gift(body, C.gold, C.berry, 0.28, 0.881, -0.42, 0.32, 0.29, 0.31, -0.09);
}

function caboose(body, glow) {
  const { add } = body;
  add('block', C.ginger, 0, 1.045, 0, 1.07, 0.83, 1.66);
  add('round', C.teal, 0, 1.50, 0, 1.28, 1.86, 0.39, Math.PI / 2);
  add('block', C.icing, 0, 1.42, 0, 1.31, 0.1, 1.9);
  add('block', C.berry, 0, 0.69, 0, 1.14, 0.14, 1.72);
  for (const side of SIDES) {
    for (const z of [-0.42, 0.42]) {
      add('block', C.icing, side * 0.543, 1.09, z, 0.06, 0.46, 0.43);
      glow.add('block', C.gold, side * 0.581, 1.09, z, 0.041, 0.32, 0.268);
      add('block', C.icing, side * 0.609, 1.1, z, 0.019, 0.031, 0.292);
    }
    for (let i = -3; i <= 3; i++) {
      add('bead', C.white, side * 0.643, 1.396 + (i % 2) * 0.021, i * 0.246,
        0.074, 0.12, 0.128);
    }
  }
  add('ring', C.green, 0, 1.085, -0.86, 0.43, 0.43, 0.32);
  add('bead', C.berry, 0, 0.888, -0.883, 0.16, 0.086, 0.07);
}

export function createTrain({ scene, lowPower = false }) {
  const root = new THREE.Group();
  root.name = 'Peppermint railway';
  scene.add(root);
  const library = shapes(lowPower);
  const cookieMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
  const glowMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.68, emissive: 0xf58528, emissiveIntensity: 0.13,
  });
  createRailway(root, library, cookieMaterial, lowPower);

  const cars = [
    { name: 'Gingerbread locomotive', distance: 0, axles: [-0.87, 0.17, 0.87], build: locomotive },
    { name: 'Present wagon', distance: 2.65, axles: [-0.57, 0.57], build: presentCar },
    { name: 'Iced caboose', distance: 4.9, axles: [-0.57, 0.57], build: caboose },
  ];
  let wheelCount = 0;
  for (const car of cars) {
    const body = recipe(library);
    const glow = recipe(library);
    car.object = new THREE.Group();
    car.object.name = car.name;
    root.add(car.object);
    if (car.distance > 0) {
      body.add('block', C.green, 0, 0.51, 0, 1.17, 0.25, 1.94);
      body.add('block', C.cocoa, 0, 0.498, 1.12, 0.18, 0.14, 0.47);
    }
    car.build(body, glow);
    addMesh(car.object, body, cookieMaterial);
    if (car.build !== presentCar) addMesh(car.object, glow, glowMaterial);
    wheelCount += car.axles.length * 2;
  }

  const wheel = recipe(library);
  wheel.add('round', C.cocoa, 0, 0, 0, 0.56, 0.18, 0.56, 0, 0, Math.PI / 2);
  wheel.add('round', C.crust, 0.092, 0, 0, 0.47, 0.038, 0.47, 0, 0, Math.PI / 2);
  wheel.add('ring', C.icing, 0.111, 0, 0, 0.441, 0.441, 0.29, 0, Math.PI / 2);
  for (let i = 0; i < 5; i++) {
    const theta = i / 5 * TAU;
    wheel.add('bead', C.icing, 0.121, Math.cos(theta) * 0.112, Math.sin(theta) * 0.112,
      0.03, 0.137, 0.04, theta);
  }
  wheel.add('bead', C.berry, 0.125, 0, 0, 0.081, 0.15, 0.15);
  const wheels = new THREE.InstancedMesh(wheel.geometry(), cookieMaterial, wheelCount);
  wheels.name = 'Iced cookie wheels';
  wheels.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  wheels.frustumCulled = false;
  root.add(wheels);

  const puffCount = lowPower ? 5 : 8;
  const puffRecipe = recipe(library);
  puffRecipe.add('bead', C.white, -0.16, 0, 0, 0.65, 0.62, 0.66);
  puffRecipe.add('bead', C.icing, 0.128, 0.02, 0, 0.64, 0.63, 0.65);
  puffRecipe.add('bead', C.white, -0.008, 0.184, 0.008, 0.59, 0.64, 0.59);
  const puffs = new THREE.InstancedMesh(puffRecipe.geometry(), cookieMaterial, puffCount);
  puffs.name = 'Marshmallow steam puffs';
  puffs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  puffs.frustumCulled = false;
  root.add(puffs);

  const atDistance = arcSampler();
  const point = {};
  const pose = new THREE.Object3D();
  const matrix = new THREE.Matrix4();
  function update(_dt, t, night) {
    const distance = t * SPEED;
    const spin = (distance / 0.28) % TAU;
    glowMaterial.emissiveIntensity = 0.13 + night * 0.85;
    let index = 0;
    for (const { object, axles, distance: spacing } of cars) {
      atDistance(distance - spacing, point);
      object.position.set(point.x, 0, point.z);
      object.rotation.y = point.yaw;
      object.updateMatrix();
      for (const axle of axles) {
        for (const side of SIDES) {
          pose.position.set(side * 0.54, 0.477, axle);
          pose.rotation.set(side * spin, side < 0 ? Math.PI : 0, 0, 'YXZ');
          pose.scale.setScalar(1);
          pose.updateMatrix();
          wheels.setMatrixAt(index++, matrix.multiplyMatrices(object.matrix, pose.matrix));
        }
      }
    }
    wheels.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < puffCount; i++) {
      const phase = (t / 1.8 + i / puffCount) % 1;
      atDistance(distance - phase * 1.8 * SPEED, point);
      const drift = phase * (0.42 + 0.07 * Math.sin(t + i * 2));
      pose.position.set(
        point.x + Math.sin(point.yaw) * 0.63 + drift * point.nx,
        1.84 + 0.94 * phase,
        point.z + Math.cos(point.yaw) * 0.63 + drift * point.nz,
      );
      pose.rotation.set(0, phase * 2 + i, phase * 0.6);
      const s = (0.22 + 0.37 * phase) * Math.min(1, phase * 22, (1 - phase) * 5);
      pose.scale.setScalar(Math.max(0.001, s));
      pose.updateMatrix();
      puffs.setMatrixAt(i, pose.matrix);
    }
    puffs.instanceMatrix.needsUpdate = true;
  }
  update(0, 0, 0);
  return { update };
}

function frosting(parts, a, b, c, radius = 0.019) {
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(...a), new THREE.Vector3(...b), new THREE.Vector3(...c),
  );
  const tube = new THREE.TubeGeometry(curve, 9, radius, 5, false);
  parts.add(tube, C.white, 0, 0, 0);
}

function makeGreeter(parent, library, material, scarf, name) {
  const anchor = new THREE.Group();
  anchor.name = name;
  parent.add(anchor);
  const figure = new THREE.Group();
  anchor.add(figure);
  const body = recipe(library);
  const { add } = body;
  for (const side of SIDES) {
    add('ball', C.crust, 0.16 * side, 0.269, 0, 0.26, 0.49, 0.285, 0, 0, side * 0.25);
    add('ball', C.ginger, 0.177 * side, 0.132, 0.021, 0.25, 0.236, 0.34, 0, 0, side * 0.15);
    frosting(body, [side * 0.1, 0.235, 0.151], [side * 0.16, 0.277, 0.17], [side * 0.254, 0.217, 0.144]);
  }
  add('ball', C.crust, 0, 0.585, 0, 0.582, 0.65, 0.335);
  add('ball', C.ginger, 0, 0.594, 0.062, 0.539, 0.59, 0.306);
  add('ball', C.crust, -0.327, 0.62, 0.01, 0.245, 0.449, 0.277, 0, 0, -0.57);
  frosting(body, [-0.506, 0.544, 0.102], [-0.42, 0.52, 0.159], [-0.38, 0.482, 0.11]);
  add('ball', C.crust, 0, 1.066, 0, 0.643, 0.64, 0.334);
  add('ball', C.ginger, 0, 1.068, 0.056, 0.596, 0.593, 0.321);
  for (const side of SIDES) {
    add('bead', C.dark, side * 0.107, 1.12, 0.209, 0.073, 0.096, 0.037);
    add('bead', C.white, side * 0.107 - 0.009, 1.14, 0.228, 0.022, 0.028, 0.011);
    add('bead', C.pink, side * 0.174, 1.036, 0.188, 0.111, 0.052, 0.033);
    frosting(body, [side * 0.071, 1.212, 0.188], [side * 0.128, 1.236, 0.176],
      [side * 0.189, 1.205, 0.157], 0.014);
  }
  frosting(body, [-0.107, 1.029, 0.211], [0, 0.926, 0.222], [0.107, 1.029, 0.211], 0.022);
  add('ball', scarf, 0, 0.825, 0.029, 0.54, 0.158, 0.35);
  add('block', scarf, 0.15, 0.695, 0.175, 0.128, 0.286, 0.076, 0, 0, 0.2);
  add('block', C.icing, 0.172, 0.608, 0.2, 0.117, 0.027, 0.054, 0, 0, 0.2);
  add('bead', C.berry, -0.06, 0.665, 0.21, 0.089, 0.089, 0.034);
  add('bead', C.gold, -0.057, 0.503, 0.214, 0.093, 0.093, 0.034);
  addMesh(figure, body, material);

  const arm = new THREE.Group();
  arm.position.set(0.215, 0.746, 0.01);
  figure.add(arm);
  const sleeve = recipe(library);
  sleeve.add('ball', C.crust, 0.133, -0.136, 0, 0.246, 0.429, 0.273, 0, 0, 0.72);
  sleeve.add('ball', C.ginger, 0.218, -0.247, 0.022, 0.23, 0.2, 0.245, 0, 0, 0.69);
  frosting(sleeve, [0.136, -0.254, 0.106], [0.203, -0.191, 0.151], [0.255, -0.193, 0.103]);
  addMesh(arm, sleeve, material);
  return { anchor, figure, arm };
}

export function createCharacters({ scene, houses, lowPower = false }) {
  const root = new THREE.Group();
  root.name = 'Gingerbread villagers';
  scene.add(root);
  const library = shapes(lowPower);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.83 });
  const doors = new Map(houses.map(({ id, door }) => [id, door]));
  const available = [...doors.values()].filter(Boolean);
  const greeter = makeGreeter(root, library, material, C.teal, 'Waving gingerbread villager');
  greeter.anchor.visible = false;
  const position = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const idle = [];
  const waveLength = 3.7;
  let age = waveLength;

  function place(villager, door, side, forward) {
    door.getWorldPosition(position);
    door.getWorldQuaternion(rotation);
    direction.set(0, 0, 1).applyQuaternion(rotation);
    const yaw = Math.atan2(direction.x, direction.z);
    villager.anchor.position.set(
      position.x + Math.sin(yaw) * forward + Math.cos(yaw) * side,
      0.03,
      position.z + Math.cos(yaw) * forward - Math.sin(yaw) * side,
    );
    villager.anchor.rotation.y = yaw;
  }

  for (let i = 0; i < Math.min(2, available.length); i++) {
    const visitor = makeGreeter(root, library, material, i ? C.green : C.berry, 'Idle gingerbread villager');
    place(visitor, available[i * Math.floor(available.length / 2)], -0.74, 0.67);
    idle.push(visitor);
  }

  function wave(id) {
    const door = doors.get(id);
    if (!door) return;
    place(greeter, door, 0.42, 0.91);
    greeter.anchor.visible = true;
    age = 0;
  }

  function update(dt, t, _night) {
    for (let i = 0; i < idle.length; i++) {
      const phase = t * 1.91 + i * 2.1;
      idle[i].figure.rotation.z = Math.sin(phase) * 0.042;
      idle[i].arm.rotation.z = Math.sin(phase + 0.6) * 0.11;
      idle[i].figure.position.y = Math.sin(phase * 1.7) * 0.017;
    }
    if (age >= waveLength) return;
    age += Math.max(0, dt);
    greeter.anchor.visible = age < waveLength;
    const envelope = THREE.MathUtils.smoothstep(age, 0, 0.22)
      * (1 - THREE.MathUtils.smoothstep(age, waveLength - 0.36, waveLength));
    greeter.figure.scale.setScalar(0.63 + envelope * 0.51);
    greeter.figure.position.y = Math.max(0, Math.sin(Math.min(age * 6, Math.PI))) * 0.18;
    greeter.figure.rotation.z = Math.sin(age * 7) * envelope * 0.073;
    greeter.arm.rotation.z = (2.22 + Math.sin(age * 15) * 0.48) * envelope;
  }

  return { wave, update };
}
