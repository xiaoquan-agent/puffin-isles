// world.js — terrain heightfield, island mesh, roads, bridge, landmarks,
// village, vegetation, animals and collectible stars. All procedural, no assets.
'use strict';
window.PI = window.PI || {};
PI.colliders = [];      // {x,z,r} circles the player and car cannot enter
PI.animated = [];       // {update(t,dt)} windmill sails, boats, animals, water...
PI.stars = [];          // collectible golden stars
PI.lampGlows = [];      // emissive lamp materials lit at night

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function smoothstep(a, b, x) { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
function gauss(x, z, cx, cz, amp, sigma) {
  const dx = x - cx, dz = z - cz;
  return amp * Math.exp(-(dx * dx + dz * dz) / (2 * sigma * sigma));
}
function seededRand(seed) { let s = seed; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
PI.seededRand = seededRand;

// Distance from a point to the lighthouse bridge polyline (for deck height).
function bridgeDistance(x, z) {
  const pts = PI.ROADS[PI.ROADS.length - 1].points;
  let best = 1e9;
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1];
    const dx = bx - ax, dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    const px = ax + dx * t, pz = az + dz * t;
    best = Math.min(best, Math.hypot(x - px, z - pz));
  }
  return best;
}

// The island heightfield: dome + named hills, flattened at village/harbor/farm,
// a small lighthouse islet, and the bridge deck over the water.
PI.terrainHeight = function (x, z) {
  const r = Math.hypot(x, z);
  let h = 11 * Math.exp(-Math.pow(r / 155, 2)) - 2.2;
  h += gauss(x, z, -68, -84, 17, 40);    // Sakura Peak
  h += gauss(x, z, 2, -112, 10, 46);     // Castle Hill
  h += gauss(x, z, -104, -18, 9, 36);    // Windmill Hill
  h += gauss(x, z, 96, -70, 7, 38);      // east cliffs
  h += gauss(x, z, -30, 20, 3.5, 55);    // gentle meadow swell
  h += 0.7 * Math.sin(x * 0.045) * Math.cos(z * 0.05);
  const flat = function (cx, cz, target, radius) {
    const d = Math.hypot(x - cx, z - cz);
    h = h * (1 - smoothstep(radius, radius * 0.45, d)) + target * smoothstep(radius, radius * 0.45, d);
  };
  flat(0, 66, 3.4, 46);      // village
  flat(104, 78, 1.1, 34);    // harbor
  flat(-86, 76, 3.0, 34);    // farm
  flat(2, -112, 13.5, 26);   // castle terrace
  flat(-104, -18, 10.5, 22); // windmill terrace
  const islet = Math.hypot(x - 168, z + 118);
  h = Math.max(h, 6.5 * Math.exp(-Math.pow(islet / 20, 2)) - 1.5);
  if (bridgeDistance(x, z) < 5.2) h = Math.max(h, 2.6); // bridge deck
  return h;
};
PI.onBridge = function (x, z) { return bridgeDistance(x, z) < 5.2; };

function mat(color, opts) {
  return new THREE.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.9, metalness: 0 }, opts || {}));
}
PI.mat = mat;
function box(w, h, d, color, x, y, z, ry) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  m.position.set(x, y, z); if (ry) m.rotation.y = ry;
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
PI.box = box;
function cyl(rt, rb, h, color, x, y, z, seg) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 14), mat(color));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
PI.cyl = cyl;
function cone(r, h, color, x, y, z, seg) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg || 12), mat(color));
  m.position.set(x, y, z); m.castShadow = true;
  return m;
}
PI.cone = cone;
function ball(r, color, x, y, z) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 11), mat(color));
  m.position.set(x, y, z); m.castShadow = true;
  return m;
}
PI.ball = ball;

// Floating name label so landmarks read at a glance (and in screenshots).
PI.makeLabel = function (text, scale) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 112;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(255,252,244,0.92)';
  g.beginPath(); g.roundRect(56, 14, 400, 72, 36); g.fill();
  g.strokeStyle = '#e2603f'; g.lineWidth = 6; g.stroke();
  g.fillStyle = '#33566b'; g.font = '900 44px Trebuchet MS, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 52);
  const tex = new THREE.CanvasTexture(c);
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  spr.scale.set(17 * (scale || 1), 3.7 * (scale || 1), 1);
  return spr;
};

function buildIsland(scene) {
  const size = 470, seg = 150;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cSand = new THREE.Color(PI.WORLD.palette.sand);
  const cGrass = new THREE.Color(PI.WORLD.palette.grass);
  const cDark = new THREE.Color(PI.WORLD.palette.grassDark);
  const cRock = new THREE.Color(PI.WORLD.palette.rock);
  const cPink = new THREE.Color(0xf3c6d8);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = PI.terrainHeight(x, z);
    pos.setY(i, h);
    if (h < 0.7) tmp.copy(cSand);
    else if (h > 15) tmp.copy(cRock).lerp(new THREE.Color(0xffffff), smoothstep(17, 23, h));
    else {
      tmp.copy(cGrass).lerp(cDark, 0.5 + 0.5 * Math.sin(x * 0.11 + z * 0.07));
      const sakura = Math.exp(-(Math.pow(x + 68, 2) + Math.pow(z + 84, 2)) / (2 * 42 * 42));
      tmp.lerp(cPink, sakura * 0.55);
      if (h > 11) tmp.lerp(cRock, smoothstep(11, 15, h) * 0.6);
    }
    colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const island = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  island.receiveShadow = true;
  scene.add(island);

  const water = new THREE.Mesh(
    new THREE.CircleGeometry(620, 48),
    new THREE.MeshStandardMaterial({ color: PI.WORLD.palette.water, transparent: true, opacity: 0.86, roughness: 0.35 })
  );
  water.rotation.x = -Math.PI / 2; water.position.y = 0.02;
  scene.add(water);
  // Animated foam rings lapping the shore.
  const foamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 });
  const foam = new THREE.Mesh(new THREE.RingGeometry(166, 171, 64), foamMat);
  foam.rotation.x = -Math.PI / 2; foam.position.y = 0.12;
  scene.add(foam);
  PI.animated.push({ update: function (t) {
    foam.scale.setScalar(1 + 0.012 * Math.sin(t * 0.9));
    foamMat.opacity = 0.38 + 0.16 * Math.sin(t * 0.9 + 1);
    water.position.y = 0.02 + 0.05 * Math.sin(t * 0.6);
  }});
}

// A road is a cream ribbon that hugs the terrain, with a dashed centre line.
function buildRoad(scene, road) {
  const pts = road.points.map(function (p) { return new THREE.Vector2(p[0], p[1]); });
  if (road.loop) pts.push(pts[0].clone());
  const curve = new THREE.SplineCurve(pts);
  const N = road.loop ? 220 : 90;
  const width = road.bridge ? 7.4 : 6.4;
  const verts = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const p = curve.getPoint(t), tan = curve.getTangent(t);
    const nx = -tan.y, nz = tan.x;
    for (const side of [-1, 1]) {
      const x = p.x + nx * width / 2 * side, z = p.y + nz * width / 2 * side;
      const y = road.bridge ? Math.max(PI.terrainHeight(x, z), 2.6) : PI.terrainHeight(x, z);
      verts.push(x, y + 0.16, z);
    }
    if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat(road.bridge ? 0xc9a06b : PI.WORLD.palette.road));
  mesh.receiveShadow = true;
  scene.add(mesh);
  // Centre dashes.
  const dashMat = mat(0xffffff);
  for (let i = 2; i < N - 1; i += 4) {
    const p = curve.getPoint(i / N), tan = curve.getTangent(i / N);
    const y = road.bridge ? 2.78 : PI.terrainHeight(p.x, p.y) + 0.22;
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 2.2), dashMat);
    dash.position.set(p.x, y, p.y);
    dash.rotation.y = Math.atan2(tan.x, tan.y);
    scene.add(dash);
  }
  if (road.bridge) buildBridgeRails(scene, curve);
}

function buildBridgeRails(scene, curve) {
  const postMat = mat(0x8a5a36);
  for (let i = 0; i <= 40; i++) {
    const t = i / 40, p = curve.getPoint(t), tan = curve.getTangent(t);
    for (const side of [-1, 1]) {
      const x = p.x - tan.y * 3.6 * side, z = p.y + tan.x * 3.6 * side;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.5, 6), postMat);
      post.position.set(x, 3.5, z); scene.add(post);
    }
    if (i % 8 === 0) { // stone pier down into the sea
      const pier = cyl(1.5, 2.0, 5.4, 0xb8a89a, p.x, 0.4, p.y, 10);
      scene.add(pier);
    }
  }
}

function buildHouse(scene, x, z, ry, wallColor, roofColor, scale) {
  const s = scale || 1, y = PI.terrainHeight(x, z);
  const g = new THREE.Group();
  g.add(box(7 * s, 4.6 * s, 6 * s, wallColor, 0, 2.3 * s, 0));
  const roof = cone(5.6 * s, 3.4 * s, roofColor, 0, 6.3 * s, 0, 4);
  roof.rotation.y = Math.PI / 4; roof.scale.z = 0.86;
  g.add(roof);
  g.add(box(1.5 * s, 2.6 * s, 0.24, 0x7a4a2b, 0, 1.3 * s, 3.05 * s));           // door
  const winMat = new THREE.MeshStandardMaterial({ color: 0xffe9a8, emissive: 0xffc65c, emissiveIntensity: 0.15 });
  PI.lampGlows.push(winMat);
  for (const wx of [-2.1, 2.1]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.3 * s, 1.3 * s, 0.18), winMat);
    win.position.set(wx * s, 2.7 * s, 3.05 * s); g.add(win);
  }
  g.add(cyl(0.42 * s, 0.42 * s, 2.0 * s, 0xb8a89a, 2.2 * s, 6.6 * s, -1 * s, 8)); // chimney
  g.position.set(x, y, z); g.rotation.y = ry;
  scene.add(g);
  PI.colliders.push({ x: x, z: z, r: 4.6 * s });
  return g;
}

function buildVillage(scene) {
  const walls = [0xfff6e3, 0xffe3ec, 0xe3f2fd, 0xfff3d6, 0xe8f5e9, 0xfce4ec];
  const roofs = [0xe2603f, 0x2b7fb8, 0xe56aa0, 0x4da35f, 0xd99a2b, 0x7a5fb0];
  const spots = [[-16, 52, 0.4], [16, 50, -0.4], [-22, 72, 1.2], [20, 74, -1.1], [-12, 88, 0.1],
                 [34, 62, -1.5], [-34, 58, 1.5], [12, 34, 3.1], [-14, 32, 2.8]];
  spots.forEach(function (s, i) { buildHouse(scene, s[0], s[1], s[2], walls[i % 6], roofs[i % 6], 0.95 + (i % 3) * 0.12); });
  // Post Office: bigger, red roof, parcel sign and a flag.
  const post = buildHouse(scene, 0, 58, 0, 0xffffff, 0xe2603f, 1.35);
  const sign = PI.makeLabel('✉️ Post Office', 0.9);
  sign.position.set(0, PI.terrainHeight(0, 58) + 13.5, 58); scene.add(sign);
  const flagPole = cyl(0.09, 0.09, 6, 0x8a5a36, 6.5, PI.terrainHeight(6.5, 62) + 3, 62, 6);
  scene.add(flagPole);
  const flag = box(2.6, 1.5, 0.08, 0xe2603f, 7.9, PI.terrainHeight(6.5, 62) + 5.2, 62);
  scene.add(flag);
  PI.animated.push({ update: function (t) { flag.rotation.y = 0.35 * Math.sin(t * 2.4); } });
  // Market stalls with striped awnings.
  for (let i = 0; i < 4; i++) {
    const x = 20 + i * 6.5, z = 88, y = PI.terrainHeight(x, z);
    scene.add(box(4.4, 1.6, 3, 0xa9744f, x, y + 0.8, z));
    const awn = box(5, 0.18, 3.8, [0xe2603f, 0x2b7fb8, 0xe56aa0, 0x4da35f][i], x, y + 3.1, z);
    awn.rotation.x = 0.22; scene.add(awn);
    for (let j = 0; j < 5; j++) scene.add(ball(0.42, [0xff8c42, 0xffd23f, 0xe56aa0][j % 3], x - 1.6 + j * 0.8, y + 1.9, z));
    PI.colliders.push({ x: x, z: z, r: 2.8 });
  }
  const mSign = PI.makeLabel('🧺 Market', 0.8);
  mSign.position.set(26, PI.terrainHeight(26, 84) + 8.5, 84); scene.add(mSign);
  // Village well + lamp posts.
  const wy = PI.terrainHeight(0, 74);
  scene.add(cyl(1.7, 1.9, 1.2, 0xb8a89a, 0, wy + 0.6, 74, 12));
  scene.add(cone(2.4, 1.4, 0xe2603f, 0, wy + 3.4, 74, 8));
  PI.colliders.push({ x: 0, z: 74, r: 2.2 });
}

function buildLamp(scene, x, z) {
  const y = PI.terrainHeight(x, z);
  scene.add(cyl(0.13, 0.17, 4.4, 0x33566b, x, y + 2.2, z, 7));
  const glowMat = new THREE.MeshStandardMaterial({ color: 0xfff2c4, emissive: 0xffd76a, emissiveIntensity: 0.2 });
  PI.lampGlows.push(glowMat);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), glowMat);
  bulb.position.set(x, y + 4.7, z); scene.add(bulb);
}

function buildLighthouse(scene) {
  const x = 168, z = -118, y = PI.terrainHeight(x, z);
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    g.add(cyl(2.5 - i * 0.22, 2.7 - i * 0.22, 3.4, i % 2 ? 0xe64545 : 0xffffff, 0, 1.7 + i * 3.4, 0, 16));
  }
  g.add(cyl(2.1, 2.1, 0.5, 0x33566b, 0, 17.3, 0, 16));
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff6c9, emissive: 0xffdf7a, emissiveIntensity: 0.6 });
  PI.lampGlows.push(lampMat);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 2.2, 12), lampMat);
  lamp.position.y = 18.6; g.add(lamp);
  g.add(cone(2.0, 2.2, 0x33566b, 0, 20.8, 0, 12));
  g.add(box(1.4, 2.6, 0.2, 0x33566b, 0, 1.3, 2.62));
  // Rotating light beam, strongest at night.
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xffeeb0, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(7, 46, 18, 1, true), beamMat);
  beam.rotation.z = Math.PI / 2; beam.position.x = 23;
  const beamPivot = new THREE.Group(); beamPivot.position.y = 18.6; beamPivot.add(beam);
  g.add(beamPivot);
  g.position.set(x, y, z);
  scene.add(g);
  PI.colliders.push({ x: x, z: z, r: 3.4 });
  const label = PI.makeLabel('🗼 Lighthouse', 0.95);
  label.position.set(x, y + 25, z); scene.add(label);
  PI.animated.push({ update: function (t) { beamPivot.rotation.y = t * 0.55; } });
  PI.lighthouseBeamMat = beamMat;
}

function buildWindmill(scene) {
  const x = -104, z = -18, y = PI.terrainHeight(x, z);
  const g = new THREE.Group();
  g.add(cyl(3.2, 4.6, 13, 0xfff6e3, 0, 6.5, 0, 14));
  g.add(cone(4.2, 4.2, 0xd99a2b, 0, 15, 0, 14));
  g.add(box(1.6, 3, 0.2, 0x7a4a2b, 0, 1.5, 4.35));
  const sails = new THREE.Group(); sails.position.set(0, 12.6, 4.1);
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group(); arm.rotation.z = i * Math.PI / 2;
    arm.add(box(0.32, 9.5, 0.18, 0x8a5a36, 0, 4.4, 0));
    arm.add(box(2.3, 6.4, 0.1, 0xffffff, 1.25, 5.6, 0));
    sails.add(arm);
  }
  g.add(sails);
  g.position.set(x, y, z); g.rotation.y = 0.7;
  scene.add(g);
  PI.colliders.push({ x: x, z: z, r: 5 });
  const label = PI.makeLabel('🌾 Windmill', 0.9);
  label.position.set(x, y + 20.5, z); scene.add(label);
  PI.animated.push({ update: function (t, dt) { sails.rotation.z += dt * 0.55; } });
  // Wheat field: golden tufts in rows.
  const rand = PI.seededRand(77);
  for (let i = 0; i < 130; i++) {
    const wx = x + 12 + rand() * 30, wz = z + 4 + rand() * 26;
    scene.add(cone(0.42, 1.35, 0xf7d774, wx, PI.terrainHeight(wx, wz) + 0.8, wz, 6));
  }
}

function buildCastle(scene) {
  const x = 2, z = -112, y = PI.terrainHeight(x, z);
  const g = new THREE.Group();
  g.add(box(20, 11, 15, 0xe8ddf2, 0, 5.5, 0));
  for (const [tx, tz] of [[-10, -7.5], [10, -7.5], [-10, 7.5], [10, 7.5]]) {
    g.add(cyl(3.4, 3.8, 17, 0xdccdf0, tx, 8.5, tz, 14));
    g.add(cone(4.4, 6, 0x7a5fb0, tx, 20, tz, 14));
  }
  g.add(cyl(4.6, 5.2, 21, 0xe8ddf2, 0, 10.5, -2, 16));
  g.add(cone(6, 8, 0x5b4390, 0, 25, -2, 16));
  g.add(box(4.4, 6.5, 0.4, 0x5b3a6e, 0, 3.2, 7.7));              // gate
  const winMat = new THREE.MeshStandardMaterial({ color: 0xffe9a8, emissive: 0xffc65c, emissiveIntensity: 0.15 });
  PI.lampGlows.push(winMat);
  for (let i = -2; i <= 2; i++) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.4, 0.2), winMat);
    win.position.set(i * 4, 8.4, 7.6); g.add(win);
  }
  const flag = box(3.4, 1.9, 0.1, 0xe56aa0, 1.8, 30.4, -2);
  g.add(flag);
  g.add(cyl(0.1, 0.1, 4.4, 0x8a5a36, 0, 29.6, -2, 6));
  g.position.set(x, y, z);
  scene.add(g);
  PI.colliders.push({ x: x, z: z, r: 13 });
  const label = PI.makeLabel('🏰 Castle Hill', 1.05);
  label.position.set(x, y + 35, z); scene.add(label);
  PI.animated.push({ update: function (t) { flag.rotation.y = 0.4 * Math.sin(t * 2); } });
}

function buildHarbor(scene) {
  const x = 104, z = 78, y = PI.terrainHeight(x, z);
  buildHouse(scene, x - 12, z - 12, 2.4, 0xe3f2fd, 0x2b7fb8, 1.05);
  buildHouse(scene, x - 4, z + 14, -2.2, 0xfff6e3, 0xe2603f, 0.95);
  // Wooden pier into the sea with posts and crates.
  const pier = box(30, 0.7, 5, 0xa9744f, x + 17, 1.5, z + 4);
  scene.add(pier);
  for (let i = 0; i < 6; i++) scene.add(cyl(0.35, 0.35, 3.4, 0x8a5a36, x + 5 + i * 5.4, 0.2, z + 6.2, 7));
  for (let i = 0; i < 5; i++) scene.add(box(1.8, 1.8, 1.8, [0xc98d54, 0xe2603f, 0x2b7fb8][i % 3], x + 2 + i * 2.4, y + 0.9, z - 6, i * 0.4));
  const label = PI.makeLabel('⚓ Sunny Harbor', 0.95);
  label.position.set(x, y + 12, z); scene.add(label);
  // Two bobbing sailboats.
  [[x + 34, z - 12, 0xe2603f], [x + 26, z + 22, 0x2b7fb8], [x + 52, z + 6, 0xe56aa0]].forEach(function (b, i) {
    const boat = new THREE.Group();
    boat.add(box(7, 1.8, 2.8, 0xffffff, 0, 0.9, 0));
    boat.add(box(7.4, 0.7, 3.1, b[2], 0, 1.9, 0));
    boat.add(cyl(0.14, 0.14, 8, 0x8a5a36, 0, 5.4, 0, 6));
    const sailShape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0, 6.4), new THREE.Vector2(3.6, 0.6)]);
    const sail = new THREE.Mesh(new THREE.ShapeGeometry(sailShape),
      new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
    sail.position.set(0.2, 2.4, 0); boat.add(sail);
    boat.position.set(b[0], 0.1, b[1]); boat.rotation.y = i * 1.1;
    scene.add(boat);
    PI.animated.push({ update: function (t) {
      boat.position.y = 0.1 + 0.28 * Math.sin(t * 1.1 + i * 2);
      boat.rotation.z = 0.05 * Math.sin(t * 0.9 + i);
    }});
  });
}

function buildFarm(scene) {
  const x = -86, z = 76, y = PI.terrainHeight(x, z);
  const barn = new THREE.Group();
  barn.add(box(13, 7, 10, 0xc94f42, 0, 3.5, 0));
  const roof = cone(9.4, 4.6, 0x8a4a3a, 0, 9.3, 0, 4);
  roof.rotation.y = Math.PI / 4; roof.scale.z = 0.78; barn.add(roof);
  barn.add(box(4.6, 5, 0.3, 0xffffff, 0, 2.5, 5.1));
  barn.add(box(0.35, 5, 0.36, 0xc94f42, 0, 2.5, 5.15));
  barn.position.set(x - 6, y, z - 8); barn.rotation.y = 0.35;
  scene.add(barn);
  PI.colliders.push({ x: x - 6, z: z - 8, r: 8 });
  scene.add(cyl(2.2, 2.4, 10, 0xd8dee6, x + 6, y + 5, z - 12, 14));       // silo
  scene.add(ball(2.25, 0xe2603f, x + 6, y + 10.2, z - 12));
  // Fenced pasture.
  const fenceMat = mat(0xffffff);
  for (let i = 0; i <= 12; i++) {
    for (const [fx, fz] of [[x - 18 + i * 3.2, z + 16], [x - 18 + i * 3.2, z + 34]]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.5, 0.28), fenceMat);
      p.position.set(fx, PI.terrainHeight(fx, fz) + 0.75, fz); scene.add(p);
    }
  }
  const label = PI.makeLabel('🐑 Clover Farm', 0.9);
  label.position.set(x, y + 15, z); scene.add(label);
  // Crop rows.
  for (let rI = 0; rI < 5; rI++) for (let cI = 0; cI < 9; cI++) {
    const cx = x + 14 + cI * 3, cz = z + 2 + rI * 3.4;
    scene.add(ball(0.85, rI % 2 ? 0xffb84d : 0x7ecb6f, cx, PI.terrainHeight(cx, cz) + 0.6, cz));
  }
}

function buildSakuraShrine(scene) {
  const x = -68, z = -84, y = PI.terrainHeight(x, z);
  const g = new THREE.Group();
  for (const px of [-3.4, 3.4]) g.add(cyl(0.5, 0.55, 7, 0xd64545, px, 3.5, 0, 10));
  g.add(box(10.5, 0.9, 0.9, 0xd64545, 0, 7.2, 0));
  g.add(box(8.4, 0.7, 0.7, 0xd64545, 0, 5.4, 0));
  g.position.set(x, y, z); g.rotation.y = 0.6;
  scene.add(g);
  const label = PI.makeLabel('🌸 Sakura Peak', 0.95);
  label.position.set(x, y + 12.5, z); scene.add(label);
  // Falling petals around the peak.
  const petalGeo = new THREE.BufferGeometry();
  const N = 260, pPos = new Float32Array(N * 3), rand = PI.seededRand(9);
  for (let i = 0; i < N; i++) {
    pPos[i * 3] = x + (rand() - 0.5) * 90;
    pPos[i * 3 + 1] = y + rand() * 22;
    pPos[i * 3 + 2] = z + (rand() - 0.5) * 90;
  }
  petalGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const petals = new THREE.Points(petalGeo, new THREE.PointsMaterial({ color: 0xf9c6dc, size: 0.85, transparent: true, opacity: 0.9 }));
  scene.add(petals);
  PI.animated.push({ update: function (t, dt) {
    const arr = petalGeo.attributes.position.array;
    for (let i = 0; i < N; i++) {
      arr[i * 3 + 1] -= dt * 1.7;
      arr[i * 3] += Math.sin(t * 1.6 + i) * dt * 1.4;
      if (arr[i * 3 + 1] < PI.terrainHeight(arr[i * 3], arr[i * 3 + 2]) + 0.3) arr[i * 3 + 1] = y + 20;
    }
    petalGeo.attributes.position.needsUpdate = true;
  }});
}

function buildVegetation(scene) {
  const rand = PI.seededRand(2026);
  const trunkMat = mat(0x8a5a36);
  let placed = 0, guard = 0;
  while (placed < 240 && guard++ < 4000) {
    const a = rand() * Math.PI * 2, r = 24 + rand() * 138;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const h = PI.terrainHeight(x, z);
    if (h < 1.1 || PI.onBridge(x, z)) continue;
    if (PI.LANDMARKS.some(function (l) { return Math.hypot(x - l.x, z - l.z) < 34; })) continue;
    if (Math.hypot(x, z - 66) < 34) continue; // keep the village clear
    const sakuraZone = Math.hypot(x + 68, z + 84) < 52;
    const pine = !sakuraZone && rand() < 0.38;
    const s = 0.8 + rand() * 0.9;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * s, 0.45 * s, 2.6 * s, 7), trunkMat);
    trunk.position.set(x, h + 1.3 * s, z); trunk.castShadow = true; scene.add(trunk);
    if (pine) {
      scene.add(cone(2.3 * s, 5.6 * s, 0x2f7d5b, x, h + 5.2 * s, z, 9));
      scene.add(cone(1.7 * s, 4.2 * s, 0x3a9468, x, h + 7.6 * s, z, 9));
    } else {
      const leafColor = sakuraZone ? 0xf7a8c4 : [0x4da35f, 0x63b96e, 0x8fce62][Math.floor(rand() * 3)];
      scene.add(ball(2.5 * s, leafColor, x, h + 4.3 * s, z));
      scene.add(ball(1.7 * s, leafColor, x + 1.4 * s, h + 3.4 * s, z + 0.6));
      if (rand() < 0.3) for (let j = 0; j < 4; j++) // apples / blossom dots
        scene.add(ball(0.3, sakuraZone ? 0xffffff : 0xe64545, x + (rand() - 0.5) * 3.6, h + 3.6 + rand() * 1.8, z + (rand() - 0.5) * 3.6));
    }
    PI.colliders.push({ x: x, z: z, r: 0.9 * s });
    placed++;
  }
  // Rocks and flower patches.
  for (let i = 0; i < 70; i++) {
    const a = rand() * Math.PI * 2, r = 30 + rand() * 135;
    const x = Math.cos(a) * r, z = Math.sin(a) * r, h = PI.terrainHeight(x, z);
    if (h < 0.6) continue;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.7 + rand() * 1.5), mat(0xb8a89a));
    rock.position.set(x, h + 0.4, z); rock.rotation.set(rand() * 3, rand() * 3, 0);
    rock.castShadow = true; scene.add(rock);
  }
  const flowerColors = [0xff8fab, 0xffd23f, 0xffffff, 0xb388ff, 0xff8c42];
  for (let i = 0; i < 420; i++) {
    const a = rand() * Math.PI * 2, r = 18 + rand() * 140;
    const x = Math.cos(a) * r, z = Math.sin(a) * r, h = PI.terrainHeight(x, z);
    if (h < 1 || PI.onBridge(x, z)) continue;
    scene.add(ball(0.3, flowerColors[i % 5], x, h + 0.42, z));
  }
  // Clouds drifting overhead.
  PI.clouds = [];
  for (let i = 0; i < 16; i++) {
    const cloud = new THREE.Group();
    const cm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.92 });
    for (let j = 0; j < 4; j++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(4 + rand() * 4.5, 12, 9), cm);
      puff.position.set(j * 5 - 7.5, rand() * 1.6, (rand() - 0.5) * 5);
      puff.scale.y = 0.55; cloud.add(puff);
    }
    cloud.position.set((rand() - 0.5) * 460, 62 + rand() * 26, (rand() - 0.5) * 460);
    scene.add(cloud); PI.clouds.push(cloud);
  }
  PI.animated.push({ update: function (t, dt) {
    for (const c of PI.clouds) { c.position.x += dt * 1.6; if (c.position.x > 280) c.position.x = -280; }
  }});
}

function buildAnimals(scene) {
  const rand = PI.seededRand(4242);
  // Sheep wandering the farm pasture.
  for (let i = 0; i < 7; i++) {
    const sheep = new THREE.Group();
    sheep.add(ball(1.05, 0xffffff, 0, 1.05, 0));
    sheep.add(ball(0.52, 0x4a4038, 1.15, 1.25, 0));
    for (const [lx, lz] of [[-0.6, -0.4], [0.6, -0.4], [-0.6, 0.4], [0.6, 0.4]])
      sheep.add(cyl(0.13, 0.13, 0.8, 0x4a4038, lx, 0.4, lz, 6));
    const home = { x: -86 + (rand() - 0.5) * 26, z: 92 + (rand() - 0.5) * 12 };
    sheep.position.set(home.x, PI.terrainHeight(home.x, home.z), home.z);
    scene.add(sheep);
    const phase = rand() * 10;
    PI.animated.push({ update: function (t) {
      const x = home.x + Math.sin(t * 0.14 + phase) * 7;
      const z = home.z + Math.cos(t * 0.11 + phase) * 4.5;
      sheep.position.set(x, PI.terrainHeight(x, z) + Math.abs(Math.sin(t * 3 + phase)) * 0.12, z);
      sheep.rotation.y = Math.atan2(Math.cos(t * 0.14 + phase), -Math.sin(t * 0.11 + phase));
    }});
  }
  // Ducks paddling at the harbor, gulls circling the lighthouse.
  for (let i = 0; i < 5; i++) {
    const duck = new THREE.Group();
    duck.add(ball(0.55, 0xffffff, 0, 0.35, 0));
    duck.add(ball(0.34, 0xffd23f, 0.55, 0.75, 0));
    duck.add(cone(0.2, 0.45, 0xff8c42, 0.95, 0.72, 0, 8)).children;
    duck.children[2].rotation.z = -Math.PI / 2;
    scene.add(duck);
    PI.animated.push({ update: function (t) {
      const a = t * 0.25 + i * 1.3;
      duck.position.set(128 + Math.cos(a) * 9, 0.15 + 0.12 * Math.sin(t * 2 + i), 66 + Math.sin(a) * 7);
      duck.rotation.y = -a;
    }});
  }
  for (let i = 0; i < 9; i++) {
    const bird = new THREE.Group();
    const wingMat = mat(0xffffff);
    const wl = box(2.2, 0.08, 0.7, 0xffffff, -1.1, 0, 0); wl.material = wingMat;
    const wr = box(2.2, 0.08, 0.7, 0xffffff, 1.1, 0, 0); wr.material = wingMat;
    bird.add(wl); bird.add(wr); bird.add(ball(0.42, 0xffffff, 0, 0, 0));
    scene.add(bird);
    const cx = [168, 104, 0][i % 3], cz = [-118, 78, -112][i % 3], rad = 22 + (i % 4) * 6, hgt = 34 + (i % 3) * 7;
    PI.animated.push({ update: function (t) {
      const a = t * 0.32 + i * 2.1;
      bird.position.set(cx + Math.cos(a) * rad, hgt + Math.sin(t * 1.3 + i) * 1.6, cz + Math.sin(a) * rad);
      bird.rotation.y = -a;
      const flap = Math.sin(t * 9 + i * 2) * 0.55;
      wl.rotation.z = flap; wr.rotation.z = -flap;
    }});
  }
  // A village cat that follows a little patrol.
  const cat = new THREE.Group();
  cat.add(ball(0.55, 0xffa04d, 0, 0.55, 0));
  cat.add(ball(0.4, 0xffa04d, 0.62, 0.85, 0));
  cat.add(cone(0.16, 0.34, 0xffa04d, 0.5, 1.28, -0.2, 6));
  cat.add(cone(0.16, 0.34, 0xffa04d, 0.5, 1.28, 0.2, 6));
  scene.add(cat);
  PI.animated.push({ update: function (t) {
    const x = Math.sin(t * 0.22) * 15, z = 70 + Math.cos(t * 0.22) * 9;
    cat.position.set(x, PI.terrainHeight(x, z) + Math.abs(Math.sin(t * 6)) * 0.08, z);
    cat.rotation.y = Math.atan2(Math.cos(t * 0.22), -Math.sin(t * 0.22)) + Math.PI / 2;
  }});
}

function buildStars(scene) {
  // 30 golden stars to collect, many placed to reward exploring off-road.
  const rand = PI.seededRand(31337);
  const starMat = new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xffb84d, emissiveIntensity: 0.75, roughness: 0.3 });
  const spots = [];
  PI.LANDMARKS.forEach(function (l) { spots.push([l.x + 9, l.z + 7]); });
  while (spots.length < 30) {
    const a = rand() * Math.PI * 2, r = 26 + rand() * 132;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (PI.terrainHeight(x, z) > 0.8) spots.push([x, z]);
  }
  spots.forEach(function (s, i) {
    const shape = new THREE.Shape();
    for (let k = 0; k < 10; k++) {
      const ang = k * Math.PI / 5 - Math.PI / 2, rad = k % 2 ? 0.55 : 1.25;
      const px = Math.cos(ang) * rad, py = Math.sin(ang) * rad;
      if (k === 0) shape.moveTo(px, py); else shape.lineTo(px, py);
    }
    shape.closePath();
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.35, bevelEnabled: false }), starMat);
    const y = PI.terrainHeight(s[0], s[1]) + 2.1;
    mesh.position.set(s[0], y, s[1]);
    scene.add(mesh);
    PI.stars.push({ mesh: mesh, x: s[0], z: s[1], y: y, taken: false, phase: i * 0.7 });
  });
  PI.animated.push({ update: function (t) {
    for (const s of PI.stars) {
      if (s.taken) continue;
      s.mesh.rotation.y = t * 2.2 + s.phase;
      s.mesh.position.y = s.y + Math.sin(t * 2.4 + s.phase) * 0.35;
    }
  }});
}

PI.buildWorld = function (scene) {
  buildIsland(scene);
  PI.ROADS.forEach(function (road) { buildRoad(scene, road); });
  buildVillage(scene);
  buildHarbor(scene);
  buildWindmill(scene);
  buildCastle(scene);
  buildFarm(scene);
  buildSakuraShrine(scene);
  buildLighthouse(scene);
  buildVegetation(scene);
  buildAnimals(scene);
  buildStars(scene);
  // Lamps along the ring road and in the village.
  const ring = PI.ROADS[0].points;
  ring.forEach(function (p) { buildLamp(scene, p[0] + 5, p[1] + 3); });
  [[-8, 64], [8, 70], [0, 84], [104, 66], [-86, 64]].forEach(function (p) { buildLamp(scene, p[0], p[1]); });
};
