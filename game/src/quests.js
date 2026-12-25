// quests.js — the six-delivery courier chain: pickup, golden navigation arrow,
// target light beam, NPC handover, coins and confetti.
'use strict';
window.PI = window.PI || {};

PI.QuestSystem = function (scene) {
  this.scene = scene;
  this.index = 0;
  this.phase = 'pickup';            // 'pickup' -> 'deliver' -> next quest
  this.coins = 0;
  this.done = false;
  this.npcs = {};                   // landmark id -> npc group

  const npcStyles = {
    post: [0xe2603f, 0x33566b], harbor: [0x2b7fb8, 0xffd23f], windmill: [0xd99a2b, 0x8a5a36],
    castle: [0x7a5fb0, 0xb8a89a], sakura: [0xe56aa0, 0xffffff], lighthouse: [0xd64545, 0x33566b],
    farm: [0x4da35f, 0xf2c14e]
  };
  const names = { post: 'Postmaster', harbor: 'Captain Marina', windmill: 'Miller Bram',
    castle: 'Guard Pippa', sakura: 'Keeper Yuki', lighthouse: 'Keeper Tom', farm: 'Farmer June' };
  for (const id of Object.keys(names)) {
    const lm = PI.landmarkById(id);
    const npc = PI.buildNpc(names[id], npcStyles[id][0], npcStyles[id][1]);
    const nx = lm.x + 7.5, nz = lm.z + 6;
    npc.position.set(nx, PI.terrainHeight(nx, nz), nz);
    npc.userData.baseY = npc.position.y;
    npc.rotation.y = Math.atan2(-7.5, -6) + Math.PI;
    scene.add(npc);
    this.npcs[id] = npc;
  }

  // Golden beam of light over the current objective, visible across the island.
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide });
  this.beam = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.6, 46, 18, 1, true), beamMat);
  scene.add(this.beam);
  this.ring = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.32, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0xffd23f }));
  this.ring.rotation.x = Math.PI / 2;
  scene.add(this.ring);

  // Floating golden arrow above the player pointing at the objective.
  const arrow = new THREE.Group();
  const shaft = PI.box(0.34, 0.34, 1.7, 0xffd23f, 0, 0, 0.4);
  shaft.material = new THREE.MeshBasicMaterial({ color: 0xffd23f });
  const head = PI.cone(0.72, 1.5, 0xffb84d, 0, 0, 1.9, 10);
  head.material = new THREE.MeshBasicMaterial({ color: 0xffb84d });
  head.rotation.x = Math.PI / 2;
  arrow.add(shaft); arrow.add(head);
  this.arrow = arrow;
  scene.add(arrow);

  this.confetti = [];
  this.refreshMarker();
};

PI.QuestSystem.prototype.current = function () { return PI.QUESTS[this.index]; };

PI.QuestSystem.prototype.target = function () {
  const q = this.current();
  if (!q) return PI.landmarkById('post');
  const lm = PI.landmarkById(this.phase === 'pickup' ? q.from : q.to);
  return { id: lm.id, name: lm.name, icon: lm.icon, x: lm.x + 7.5, z: lm.z + 6 };
};

PI.QuestSystem.prototype.refreshMarker = function () {
  const t = this.target();
  const y = PI.terrainHeight(t.x, t.z);
  this.beam.position.set(t.x, y + 23, t.z);
  this.ring.position.set(t.x, y + 0.5, t.z);
};

PI.QuestSystem.prototype.hudText = function () {
  const q = this.current();
  if (this.done) return { title: 'All parcels delivered! 🎉', step: '6/6',
    text: 'You are the Courier of the Isles. Keep exploring and find all 30 stars!' };
  if (this.phase === 'pickup') {
    const from = PI.landmarkById(q.from);
    return { title: q.title, step: (this.index + 1) + '/6',
      text: 'Pick up ' + q.parcel + ' at ' + from.icon + ' ' + from.name + '.' };
  }
  const to = PI.landmarkById(q.to);
  return { title: q.title, step: (this.index + 1) + '/6',
    text: 'Deliver ' + q.parcel + ' to ' + q.npc + ' at ' + to.icon + ' ' + to.name + '.' };
};

// Returns a toast string when the player interacts at the objective, else null.
PI.QuestSystem.prototype.interact = function (playerPos) {
  if (this.done) return null;
  const q = this.current(), t = this.target();
  if (Math.hypot(playerPos.x - t.x, playerPos.z - t.z) > 6.5) return null;
  if (this.phase === 'pickup') {
    this.phase = 'deliver';
    this.refreshMarker();
    return '📦 Picked up ' + q.parcel + '!';
  }
  this.coins += q.reward;
  this.burst(t.x, PI.terrainHeight(t.x, t.z) + 3, t.z);
  const line = PI.NPC_LINES[q.to] || '';
  this.index++;
  this.phase = 'pickup';
  if (this.index >= PI.QUESTS.length) { this.done = true; this.beam.visible = false; this.ring.visible = false; this.arrow.visible = false; }
  else this.refreshMarker();
  return '✅ Delivered to ' + q.npc + '! +' + q.reward + ' coins\n“' + line + '”';
};

PI.QuestSystem.prototype.burst = function (x, y, z) {
  const colors = [0xffd23f, 0xe56aa0, 0x4da35f, 0x2b7fb8, 0xe2603f];
  for (let i = 0; i < 90; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.06),
      new THREE.MeshBasicMaterial({ color: colors[i % 5] }));
    p.position.set(x, y, z);
    const a = Math.random() * Math.PI * 2, sp = 4 + Math.random() * 7;
    p.userData.vel = new THREE.Vector3(Math.cos(a) * sp, 8 + Math.random() * 7, Math.sin(a) * sp);
    p.userData.life = 1.6 + Math.random();
    this.scene.add(p);
    this.confetti.push(p);
  }
};

PI.QuestSystem.prototype.update = function (t, dt, playerPos, playerY) {
  const target = this.target();
  if (!this.done) {
    this.ring.rotation.z = t * 1.4;
    this.ring.position.y = PI.terrainHeight(target.x, target.z) + 0.5 + Math.sin(t * 2.6) * 0.3;
    this.arrow.position.set(playerPos.x, playerY + 4.6 + Math.sin(t * 3) * 0.22, playerPos.z);
    this.arrow.rotation.y = Math.atan2(target.x - playerPos.x, target.z - playerPos.z);
  }
  for (const id of Object.keys(this.npcs)) {
    const npc = this.npcs[id];
    const near = Math.hypot(playerPos.x - npc.position.x, playerPos.z - npc.position.z) < 15;
    PI.animateNpcWave(npc, t, near);
    if (near) npc.rotation.y = Math.atan2(playerPos.x - npc.position.x, playerPos.z - npc.position.z);
  }
  for (let i = this.confetti.length - 1; i >= 0; i--) {
    const p = this.confetti[i];
    p.userData.life -= dt;
    p.userData.vel.y -= 13 * dt;
    p.position.addScaledVector(p.userData.vel, dt);
    p.rotation.x += dt * 7; p.rotation.y += dt * 9;
    if (p.userData.life <= 0) { this.scene.remove(p); this.confetti.splice(i, 1); }
  }
};
