import * as THREE from 'three';

const icing = 0xffefd5;
const snow = 0xfffaf1;
const cocoa = 0x66333a;
const crust = 0x914c36;
const gold = 0xffbe69;
const speckles = [0xe2a367, 0x9b5340, 0xf6b77e, 0xcc7d51];
const housespecs = [
  { id: 'peppermint', name: 'Peppermint Cottage', x: -6, z: 4, yaw: 0.23, width: 2.95, depth: 2.12, height: 1.98,
    cookie: 0xc47944, roof: 0xac4c50, sweet: 0xd74057, trim: 0xf58e9f, dark: 0x6f3042, profile: [[-1, 0], [0, 1.45], [1, 0]] },
  { id: 'cocoa', name: 'Cocoa Lodge', x: 6, z: 4, yaw: -0.26, width: 3.46, depth: 2.48, height: 1.74,
    cookie: 0x9b5846, roof: 0x73434a, sweet: 0x5a9d88, trim: 0x9dd3af, dark: 0x513138, profile: [[-1, 0], [-0.3, 1.06], [0.27, 1.06], [1, 0]] },
  { id: 'sugarplum', name: 'Sugarplum House', x: -8, z: -1, yaw: 0.22, width: 3.09, depth: 2.22, height: 1.85,
    cookie: 0xc0805e, roof: 0x86567d, sweet: 0x9c5daa, trim: 0xe6a7d0, dark: 0x633d64, profile: [[-1, 0], [-0.63, 0.97], [0, 1.4], [0.63, 0.97], [1, 0]] },
  { id: 'butterscotch', name: 'Butterscotch Bakery', x: 8, z: -1, yaw: -0.22, width: 3.5, depth: 2.35, height: 1.87,
    cookie: 0xcb8a48, roof: 0xb66a41, sweet: 0xd7763e, trim: 0xffcd73, dark: 0x7d4532, profile: [[-1, 0], [-0.23, 0.88], [1, 0]] },
  { id: 'clockhouse', name: 'Frosted Clockhouse', x: -4.5, z: -5.8, yaw: 0.16, width: 3.13, depth: 2.14, height: 2.34,
    cookie: 0xbb7354, roof: 0xa75660, sweet: 0x659eb2, trim: 0x98d8e3, dark: 0x563a5a, profile: [[-1, 0], [0, 1.45], [1, 0]] },
  { id: 'gumdrop', name: 'Gumdrop Chalet', x: 4.5, z: -5.8, yaw: -0.16, width: 3.27, depth: 2.22, height: 1.93,
    cookie: 0xbb704c, roof: 0xa45067, sweet: 0x648bbd, trim: 0xffb4ba, dark: 0x61415e, profile: [[-1, 0], [0.27, 1.48], [1, 0]] },
];

// Each house is two draw calls: cookie and icing geometry, then its independent window light.
function makeBaker(lowPower) {
  const box = new THREE.BoxGeometry(1, 1, 1);
  const sphere = new THREE.SphereGeometry(1, lowPower ? 7 : 8, lowPower ? 4 : 6);
  const cylinder = new THREE.CylinderGeometry(1, 1, 1, lowPower ? 8 : 12);
  const gumdrop = new THREE.CylinderGeometry(0.54, 1, 1, lowPower ? 7 : 10);
  const pos = new THREE.Vector3();
  const norm = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const matrix = new THREE.Matrix4();
  const normalMatrix = new THREE.Matrix3();
  const direction = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const colors = new Map();

  function layer() {
    const positions = [], normals = [], colorValues = [], indices = [];
    function add(geo, tint) {
      const p = geo.attributes.position;
      const n = geo.attributes.normal;
      const start = positions.length / 3;
      if (!colors.has(tint)) colors.set(tint, new THREE.Color(tint));
      const color = colors.get(tint);
      normalMatrix.getNormalMatrix(matrix);
      for (let i = 0; i < p.count; i++) {
        pos.fromBufferAttribute(p, i).applyMatrix4(matrix);
        norm.fromBufferAttribute(n, i).applyNormalMatrix(normalMatrix);
        positions.push(pos.x, pos.y, pos.z);
        normals.push(norm.x, norm.y, norm.z);
        colorValues.push(color.r, color.g, color.b);
      }
      if (geo.index) {
        for (let i = 0; i < geo.index.count; i++) indices.push(start + geo.index.getX(i));
      } else {
        for (let i = 0; i < p.count; i++) indices.push(start + i);
      }
    }
    function place(geo, tint, x, y, z, sx = 1, sy = 1, sz = 1, pitch = 0, yaw = 0, roll = 0) {
      quat.setFromEuler(euler.set(pitch, yaw, roll));
      matrix.compose(pos.set(x, y, z), quat, scale.set(sx, sy, sz));
      add(geo, tint);
    }
    return {
      box: (tint, ...args) => place(box, tint, ...args),
      blob: (tint, ...args) => place(sphere, tint, ...args),
      disc: (tint, ...args) => place(cylinder, tint, ...args),
      drop: (tint, ...args) => place(gumdrop, tint, ...args),
      rod(tint, x1, y1, z1, x2, y2, z2, radius) {
        direction.set(x2 - x1, y2 - y1, z2 - z1);
        const length = direction.length();
        quat.setFromUnitVectors(up, direction.divideScalar(length));
        matrix.compose(pos.set((x1 + x2) * 0.5, (y1 + y2) * 0.5, (z1 + z2) * 0.5), quat,
          scale.set(radius, length, radius));
        add(cylinder, tint);
      },
      polygon(tint, points, x, y, z, yaw = 0) {
        const shape = new THREE.Shape();
        shape.moveTo(...points[0]);
        for (let i = 1; i < points.length; i++) shape.lineTo(...points[i]);
        shape.closePath();
        const geo = new THREE.ShapeGeometry(shape);
        place(geo, tint, x, y, z, 1, 1, 1, 0, yaw);
        geo.dispose();
      },
      bake(material) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(colorValues, 3));
        geo.setIndex(indices);
        geo.computeBoundingBox();
        geo.computeBoundingSphere();
        return new THREE.Mesh(geo, material);
      },
    };
  }
  return layer;
}

function facade(layer, x, z, yaw = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const worldX = (u, d) => x + c * u + s * d;
  const worldZ = (u, d) => z - s * u + c * d;
  return {
    box: (tint, u, y, d, w, h, thickness) =>
      layer.box(tint, worldX(u, d), y, worldZ(u, d), w, h, thickness, 0, yaw),
    blob: (tint, u, y, d, sx, sy, sz) =>
      layer.blob(tint, worldX(u, d), y, worldZ(u, d), sx, sy, sz, 0, yaw),
    disc: (tint, u, y, d, radius, thickness) =>
      layer.disc(tint, worldX(u, d), y, worldZ(u, d), radius, thickness, radius, Math.PI / 2, yaw),
    rod: (tint, u1, y1, d1, u2, y2, d2, radius) =>
      layer.rod(tint, worldX(u1, d1), y1, worldZ(u1, d1), worldX(u2, d2), y2, worldZ(u2, d2), radius),
    polygon: (tint, points, u, y, d) =>
      layer.polygon(tint, points, worldX(u, d), y, worldZ(u, d), yaw),
  };
}

function arch(width, height, crown) {
  const points = [[-width / 2, 0], [width / 2, 0]];
  for (let i = 0; i <= 10; i++) {
    const a = i * Math.PI / 10;
    points.push([width * 0.5 * Math.cos(a), height - crown + crown * Math.sin(a)]);
  }
  return points;
}

function windowAt(body, glass, spec, x, y, z, yaw = 0, width = 0.61, height = 0.76) {
  const front = facade(body, x, z, yaw);
  const pane = facade(glass, x, z, yaw);
  front.polygon(spec.dark, arch(width + 0.15, height + 0.17, 0.22), 0, y - 0.08, 0.016);
  front.polygon(icing, arch(width + 0.085, height + 0.095, 0.19), 0, y - 0.045, 0.021);
  pane.polygon(0xffb447, arch(width, height, 0.16), 0, y, 0.028);
  pane.polygon(0xffe287, arch(width * 0.78, height - 0.045, 0.13), 0, y + 0.025, 0.032);
  front.box(cocoa, 0, y + height * 0.53, 0.04, width + 0.035, 0.041, 0.047);
  front.box(cocoa, 0, y + (height - 0.04) * 0.5, 0.04, 0.04, height - 0.04, 0.047);
  front.box(spec.sweet, 0, y - 0.05, 0.062, width + 0.17, 0.092, 0.15);
  front.box(snow, 0, y - 0.003, 0.073, width + 0.15, 0.03, 0.16);
  for (const side of [-1, 1]) {
    front.blob(spec.trim, side * (width / 2 + 0.115), y + 0.14, 0.064, 0.045, 0.045, 0.04);
  }
}

function makeDoor(body, glass, spec, frontZ) {
  const face = facade(body, 0, frontZ);
  const pane = facade(glass, 0, frontZ);
  const width = spec.id === 'butterscotch' ? 0.9 : 0.75;
  face.polygon(crust, arch(width + 0.2, 1.42, 0.31), 0, 0.118, 0.019);
  face.polygon(icing, arch(width + 0.12, 1.37, 0.28), 0, 0.135, 0.028);
  face.polygon(spec.dark, arch(width, 1.28, 0.25), 0, 0.16, 0.038);
  for (let i = -1; i <= 1; i++) {
    face.box(spec.sweet, i * width * 0.29, 0.68, 0.04, width * 0.23, 0.99, 0.026);
  }
  face.disc(icing, 0, 1.14, 0.062, 0.155, 0.038);
  pane.disc(0xffca62, 0, 1.14, 0.086, 0.118, 0.027);
  face.box(spec.dark, 0, 1.14, 0.101, 0.21, 0.026, 0.025);
  face.box(spec.dark, 0, 1.14, 0.101, 0.026, 0.21, 0.025);
  face.blob(gold, width * 0.31, 0.68, 0.08, 0.058, 0.058, 0.047);
  face.box(crust, 0, 0.058, 0.27, width + 0.36, 0.12, 0.49);
  face.box(icing, 0, 0.105, 0.27, width + 0.32, 0.039, 0.46);
  face.box(spec.cookie, 0, 0.145, 0.155, width + 0.22, 0.11, 0.31);
  face.box(icing, 0, 0.2, 0.16, width + 0.19, 0.035, 0.3);
}

function candyCane(body, x, y, z, size, side, tint) {
  const radius = 0.073 * size;
  const points = [[x, y, z], [x, y + 0.61 * size, z]];
  for (let i = 1; i <= 8; i++) {
    const a = Math.PI * (1 - i / 8);
    points.push([x + side * 0.17 * size * (1 + Math.cos(a)), y + (0.61 + 0.17 * Math.sin(a)) * size, z]);
  }
  points.push([x + side * 0.34 * size, y + 0.48 * size, z]);
  const p = new THREE.Vector3();
  const q = new THREE.Vector3();
  for (let i = 1; i < points.length; i++) {
    p.fromArray(points[i - 1]);
    q.fromArray(points[i]);
    const bands = Math.ceil(p.distanceTo(q) / (0.079 * size));
    for (let j = 0; j < bands; j++) {
      const t = j / bands, end = (j + 1) / bands;
      body.rod((i + j) % 2 === 0 ? tint : icing, THREE.MathUtils.lerp(p.x, q.x, t),
        THREE.MathUtils.lerp(p.y, q.y, t), z, THREE.MathUtils.lerp(p.x, q.x, end),
        THREE.MathUtils.lerp(p.y, q.y, end), z, radius);
    }
    const tip = i === points.length - 1 ? tint : (i + bands) % 2 === 0 ? tint : icing;
    body.blob(tip, q.x, q.y, z, radius, radius, radius);
  }
}

function pinwheel(face, x, y, z, radius, tint) {
  face.disc(icing, x, y, z, radius, 0.08);
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 0.4;
    const swirl = [[0, 0], [radius * 0.58, -radius * 0.22], [radius * 0.95, radius * 0.12],
      [radius * 0.85, radius * 0.39], [radius * 0.43, radius * 0.18]];
    face.polygon(tint, swirl.map(([u, v]) => [u * Math.cos(a) - v * Math.sin(a),
      u * Math.sin(a) + v * Math.cos(a)]), x, y, z + 0.042);
  }
}

function roofPanels(body, points, depth, spec, lowPower) {
  const front = depth * 0.5 + 0.16;
  body.polygon(spec.cookie, points, 0, 0, depth * 0.5 - 0.018);
  body.polygon(spec.cookie, points.map(([x, y]) => [-x, y]), 0, 0, -depth * 0.5 + 0.018, Math.PI);
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1], [x1, y1] = points[i];
    const run = x1 - x0, rise = y1 - y0;
    const angle = Math.atan2(rise, run);
    const len = Math.hypot(run, rise);
    const nx = -Math.sin(angle), ny = Math.cos(angle);
    const x = (x0 + x1) * 0.5, y = (y0 + y1) * 0.5;
    body.box(spec.roof, x, y, 0, len + 0.09, 0.18, 2 * front, 0, 0, angle);
    body.box(snow, x + nx * 0.11, y + ny * 0.11, 0, len + 0.031, 0.085, front * 2 - 0.085, 0, 0, angle);
    for (const side of [-1, 1]) {
      body.rod(icing, x0 + nx * 0.066, y0 + ny * 0.066, side * (front + 0.01),
        x1 + nx * 0.066, y1 + ny * 0.066, side * (front + 0.01), 0.063);
    }
    const count = Math.ceil(len / 0.23);
    for (let j = 0; j < count; j++) {
      const t = (j + 0.5) / count;
      const d = 0.035 + (j % 3) * 0.019;
      body.blob(icing, x0 + run * t, y0 + rise * t - 0.04, front + 0.024, 0.076, 0.074 + d, 0.044);
    }
    const rows = lowPower ? 2 : 3;
    const columns = lowPower ? 4 : 6;
    for (let row = 0; row < rows; row++) {
      for (let j = 0; j < columns; j++) {
        const t = (row + 0.54) / rows;
        const z = (j + 0.45 + (row % 2) * 0.26) / columns * (front * 1.82) - front * 0.91;
        body.box((j + row) % 3 === 0 ? icing : 0xf7d9c9, x0 + run * t + nx * 0.151,
          y0 + rise * t + ny * 0.151, z, Math.min(0.22, len * 0.24), 0.027, 0.11, 0, 0, angle);
      }
    }
  }
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i];
    body.rod(snow, x, y + 0.093, -front + 0.03, x, y + 0.093, front - 0.03, 0.072);
  }
}

function chimney(body, spec, x, z, roofY, tall) {
  const y = roofY + tall * 0.5 - 0.12;
  body.box(spec.dark, x, y, z, 0.4, tall + 0.32, 0.39);
  body.box(spec.roof, x, y + 0.037, z + 0.025, 0.38, tall + 0.19, 0.38);
  for (let i = 0; i < 3; i++) {
    body.box(spec.cookie, x + (i % 2 ? -0.07 : 0.065), y - 0.18 + i * 0.17, z + 0.224,
      0.15, 0.065, 0.04);
  }
  body.box(cocoa, x, roofY + tall - 0.025, z, 0.53, 0.14, 0.51);
  body.box(snow, x, roofY + tall + 0.052, z, 0.54, 0.078, 0.51);
  body.box(spec.dark, x, roofY + tall + 0.095, z, 0.27, 0.019, 0.227);
  body.blob(icing, x + 0.19, roofY + tall - 0.022, z + 0.245, 0.08, 0.13, 0.062);
}

function ornaments(body, glass, spec, frontZ, h, width) {
  const face = facade(body, 0, frontZ);
  const pane = facade(glass, 0, frontZ);
  if (spec.id === 'peppermint') {
    pinwheel(face, 0, h + 0.48, 0.076, 0.27, spec.sweet);
    candyCane(body, -0.66, 0.2, frontZ + 0.23, 1.2, 1, spec.sweet);
    candyCane(body, 0.66, 0.2, frontZ + 0.23, 1.2, -1, spec.sweet);
  } else if (spec.id === 'cocoa') {
    face.box(spec.dark, 0, 1.6, 0.28, 1.47, 0.18, 0.67);
    face.box(snow, 0, 1.72, 0.29, 1.5, 0.091, 0.71);
    for (const side of [-1, 1]) {
      face.box(spec.roof, side * 0.6, 0.83, 0.53, 0.115, 1.57, 0.11);
      face.blob(icing, side * 0.6, 1.46, 0.53, 0.1, 0.076, 0.1);
    }
    for (let i = -3; i <= 3; i++) face.blob(spec.trim, i * 0.2, 1.65, 0.64, 0.078, 0.082, 0.058);
    face.disc(spec.dark, 0, h + 0.49, 0.032, 0.32, 0.05);
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI * 0.2;
      face.blob(i % 2 === 0 ? spec.sweet : spec.trim, 0.24 * Math.cos(a), h + 0.49 + 0.24 * Math.sin(a),
        0.082, 0.084, 0.079, 0.056);
    }
    face.blob(0xcc5160, -0.08, h + 0.27, 0.12, 0.105, 0.054, 0.035);
    face.blob(0xcc5160, 0.08, h + 0.27, 0.12, 0.105, 0.054, 0.035);
  } else if (spec.id === 'sugarplum') {
    windowAt(body, glass, spec, 0, h + 0.18, frontZ, 0, 0.52, 0.68);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const x = side * (0.43 + i * 0.2), y = h + 0.58 - i * 0.095;
        face.disc(spec.dark, x, y, 0.033, 0.088, 0.043);
        face.blob(i % 2 === 0 ? spec.trim : spec.sweet, x, y, 0.073, 0.062, 0.073, 0.032);
      }
    }
  } else if (spec.id === 'butterscotch') {
    face.box(spec.sweet, 0, 1.61, 0.17, 1.36, 0.2, 0.36);
    for (let i = -3; i <= 3; i++) {
      face.box(i % 2 ? spec.trim : icing, i * 0.19, 1.69, 0.18, 0.175, 0.06, 0.38);
      face.blob(i % 2 ? spec.trim : icing, i * 0.19, 1.57, 0.35, 0.092, 0.1, 0.042);
    }
    face.box(spec.dark, -0.18, h + 0.31, 0.028, 1.21, 0.28, 0.06);
    face.box(spec.trim, -0.18, h + 0.31, 0.065, 1.105, 0.209, 0.03);
    for (let i = -1; i <= 1; i++) {
      face.blob(0xa75138, -0.18 + i * 0.25, h + 0.308, 0.087, 0.086, 0.062, 0.029);
      face.blob(icing, -0.2 + i * 0.25, h + 0.33, 0.105, 0.032, 0.018, 0.014);
    }
  } else if (spec.id === 'clockhouse') {
    const y = h + 0.5;
    face.disc(spec.dark, 0, y, 0.054, 0.389, 0.098);
    face.disc(gold, 0, y, 0.108, 0.345, 0.05);
    face.disc(icing, 0, y, 0.143, 0.299, 0.052);
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      const r = i % 3 === 0 ? 0.033 : 0.02;
      face.blob(spec.dark, 0.25 * Math.sin(a), y + 0.25 * Math.cos(a), 0.172, r, r, 0.016);
    }
    face.rod(spec.sweet, 0, y, 0.185, -0.145, y + 0.089, 0.185, 0.022);
    face.rod(spec.dark, 0, y, 0.19, 0.082, y + 0.197, 0.19, 0.017);
    face.blob(gold, 0, y, 0.208, 0.037, 0.037, 0.025);
    pane.disc(0xffbc50, 0, h + 1.03, 0.03, 0.09, 0.028);
  } else {
    windowAt(body, glass, spec, 0.36, h + 0.24, frontZ, 0, 0.59, 0.65);
    face.box(spec.roof, 0, 1.49, 0.17, width * 0.86, 0.08, 0.29);
    for (let i = -6; i <= 6; i++) {
      face.blob(i % 2 ? icing : spec.trim, i * 0.2, 1.67, 0.265, 0.048, 0.048, 0.035);
      face.box(spec.sweet, i * 0.2, 1.57, 0.24, 0.048, 0.19, 0.06);
    }
    face.box(icing, 0, 1.69, 0.235, 2.51, 0.035, 0.06);
  }
}

function buildHouse(makeLayer, spec, material, lowPower) {
  const { width: w, depth: d, height: h } = spec;
  const body = makeLayer(), glass = makeLayer();
  const group = new THREE.Group();
  group.name = spec.name;
  group.userData.houseId = spec.id;
  group.position.set(spec.x, 0, spec.z);
  group.rotation.y = spec.yaw;
  body.box(crust, 0, 0.105, 0, w + 0.2, 0.21, d + 0.19);
  body.box(spec.cookie, 0, h * 0.5 + 0.1, 0, w, h - 0.2, d);
  body.box(icing, 0, 0.179, 0, w + 0.23, 0.06, d + 0.23);
  const roof = spec.profile.map(([x, y]) => [x * (w / 2 + 0.115), y + h - 0.012]);
  roofPanels(body, roof, d, spec, lowPower);
  const rightChimney = spec.id === 'cocoa' || spec.id === 'gumdrop' || spec.id === 'peppermint';
  const chimneyX = rightChimney ? w * 0.31 : -w * 0.31;
  const j = roof.findIndex(([x]) => x >= chimneyX);
  const chimneyY = THREE.MathUtils.lerp(roof[j - 1][1], roof[j][1],
    (chimneyX - roof[j - 1][0]) / (roof[j][0] - roof[j - 1][0]));
  chimney(body, spec, chimneyX, -d * 0.26, chimneyY, spec.id === 'cocoa' ? 0.78 : 0.57);

  for (const side of [-1, 1]) {
    windowAt(body, glass, spec, side * w * 0.31, spec.id === 'gumdrop' ? 0.58 : 0.71, d * 0.5);
    windowAt(body, glass, spec, side * w * 0.5, 0.73, 0.05, side * Math.PI / 2, 0.68, 0.78);
    windowAt(body, glass, spec, side * w * 0.28, 0.72, -d * 0.5, Math.PI, 0.56, 0.71);
    const x = w / 2 * side, frontZ = d / 2;
    body.rod(icing, x, 0.21, frontZ, x, h - 0.11, frontZ, 0.041);
    body.rod(icing, x, 0.21, -frontZ, x, h - 0.11, -frontZ, 0.041);
    for (let i = 0; i < (lowPower ? 7 : 11); i++) {
      const u = (i + 0.5) / (lowPower ? 7 : 11);
      const y = 0.31 + ((i * 7 + 2) % 13) * 0.097;
      body.blob(speckles[i % 4], x + side * 0.009, y, u * d - d / 2, 0.017, 0.025, 0.034);
      if (i % 2 === 0) {
        body.blob(speckles[i % 4], side * (w / 2 - 0.07 - u * 0.52), y - 0.07, frontZ + 0.009,
          0.035, 0.024, 0.017);
      }
    }
    const sweets = [spec.sweet, spec.trim, 0x8fbbc6, 0xeda2a7, gold];
    const drops = spec.id === 'gumdrop' ? 5 : 3;
    for (let k = 0; k < drops; k++) {
      const x = side * (w * 0.45 - k * 0.19), z = frontZ + 0.28 + (k % 2) * 0.17;
      const r = 0.113 + (k % 3) * 0.026;
      const height = 0.17 + (k % 3) * 0.047;
      body.blob(snow, x, 0.017, z, r + 0.065, 0.032, r + 0.055);
      body.drop(sweets[(k + (side === 1 ? 1 : 0)) % sweets.length], x, height / 2 + 0.023, z, r, height, r);
      body.blob(icing, x - r * 0.18, height + 0.023, z + r * 0.18, r * 0.44, 0.027, r * 0.34);
    }
  }
  makeDoor(body, glass, spec, d / 2);
  ornaments(body, glass, spec, d / 2, h, w);
  const windowLight = new THREE.MeshBasicMaterial({ vertexColors: true });
  group.add(body.bake(material), glass.bake(windowLight));
  const door = new THREE.Object3D();
  door.name = `${spec.name} entrance`;
  door.position.set(0, 0, d / 2 + 0.76);
  group.add(door);
  let lit = false, brightness = 0.115;
  windowLight.color.setScalar(brightness);
  return {
    descriptor: { id: spec.id, name: spec.name, group, door, setLit(value) { lit = Boolean(value); } },
    update(blend, night, t) {
      const target = lit ? 0.75 + night * (0.78 + 0.045 * Math.sin(t * 1.6 + spec.x)) : 0.16 - night * 0.045;
      brightness += (target - brightness) * blend;
      windowLight.color.setScalar(brightness);
    },
  };
}

export function createHouses({ scene, lowPower = false }) {
  const makeLayer = makeBaker(lowPower);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.87 });
  const baked = housespecs.map((spec) => buildHouse(makeLayer, spec, material, lowPower));
  const houses = baked.map(({ descriptor }) => descriptor);
  for (const { group } of houses) scene.add(group);
  return {
    houses,
    update(dt, t, night) {
      const blend = 1 - Math.exp(-8 * dt);
      for (const house of baked) house.update(blend, night, t);
    },
  };
}
