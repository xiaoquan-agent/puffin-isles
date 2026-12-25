// main.js — game state and loop: walk/run/jump, enter and drive the car,
// collisions, star collecting, quest interaction, HUD and screenshot presets.
'use strict';
window.PI = window.PI || {};

const $ = function (id) { return document.getElementById(id); };
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');

const view = new PI.Renderer($('scene'));
const scene = view.scene;
PI.buildWorld(scene);
const quests = new PI.QuestSystem(scene);
const input = new PI.Input($('scene'));
const audio = new PI.Audio();

const puffin = PI.buildPuffin();
scene.add(puffin);
const car = PI.buildCar();
scene.add(car.group);

const state = {
  pos: new THREE.Vector3(4, 0, 80),       // start in the village, facing the Post Office
  heading: Math.PI,
  velY: 0, grounded: true, speed: 0,
  driving: false,
  carPos: new THREE.Vector3(10, 0, 76),
  carHeading: Math.PI * 0.92, carSpeed: 0, steer: 0,
  starsCollected: 0, bigMap: false, time: 0
};
state.pos.y = PI.terrainHeight(state.pos.x, state.pos.z);
car.group.position.set(state.carPos.x, PI.terrainHeight(state.carPos.x, state.carPos.z), state.carPos.z);
car.group.rotation.y = state.carHeading;

let toastUntil = 0;
function toast(msg, seconds) {
  const el = $('toast');
  el.innerText = msg;
  el.style.display = 'block';
  toastUntil = state.time + (seconds || 3.4);
}

function resolveCollisions(p, radius) {
  for (const c of PI.colliders) {
    const dx = p.x - c.x, dz = p.z - c.z;
    const d = Math.hypot(dx, dz), min = c.r + radius;
    if (d > 0.001 && d < min) { p.x = c.x + dx / d * min; p.z = c.z + dz / d * min; }
  }
  // Stay on the isles: land, the bridge, or the lighthouse islet.
  const h = PI.terrainHeight(p.x, p.z);
  if (h < 0.35 && !PI.onBridge(p.x, p.z)) {
    const back = 0.92;
    p.x *= back; p.z *= back;
    if (Math.hypot(p.x - 168, p.z + 118) < 30) { p.x = 168 + (p.x - 168) * 0.9; p.z = -118 + (p.z + 118) * 0.9; }
  }
}

function updateOnFoot(dt) {
  const ax = input.axis();
  const moveX = Math.sin(input.camYaw) * ax.forward + Math.cos(input.camYaw) * ax.strafe;
  const moveZ = Math.cos(input.camYaw) * ax.forward - Math.sin(input.camYaw) * ax.strafe;
  const moving = Math.hypot(moveX, moveZ) > 0.01;
  const maxSpeed = ax.run ? 13.5 : 7.6;
  state.speed += ((moving ? maxSpeed : 0) - state.speed) * Math.min(1, dt * 9);
  if (moving) {
    const targetHeading = Math.atan2(moveX, moveZ);
    let diff = targetHeading - state.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    state.heading += diff * Math.min(1, dt * 11);
    state.pos.x += Math.sin(state.heading) * state.speed * dt;
    state.pos.z += Math.cos(state.heading) * state.speed * dt;
  }
  const groundY = PI.terrainHeight(state.pos.x, state.pos.z);
  if (ax.jump && state.grounded) { state.velY = 8.6; state.grounded = false; audio.ensure(); audio.jump(); }
  state.velY -= 24 * dt;
  state.pos.y += state.velY * dt;
  if (state.pos.y <= groundY) { state.pos.y = groundY; state.velY = 0; state.grounded = true; }
  resolveCollisions(state.pos, 0.85);
  if (state.grounded) state.pos.y = Math.max(state.pos.y, PI.terrainHeight(state.pos.x, state.pos.z));
  puffin.position.copy(state.pos);
  puffin.rotation.y = state.heading;
  PI.animatePuffin(puffin, state.speed, state.time, quests.phase === 'deliver');
  puffin.position.y = state.pos.y + (state.grounded && state.speed > 0.4
    ? Math.abs(Math.sin(state.time * 8)) * 0.14 : 0);
}

function updateDriving(dt) {
  const ax = input.axis();
  const onRoad = PI.onBridge(state.carPos.x, state.carPos.z);
  const maxFwd = onRoad ? 34 : 30, accel = 17;
  if (ax.forward > 0) state.carSpeed += accel * dt;
  else if (ax.forward < 0) state.carSpeed -= (state.carSpeed > 1 ? 30 : 11) * dt;
  state.carSpeed -= state.carSpeed * 0.55 * dt;                    // rolling drag
  if (ax.jump) state.carSpeed -= state.carSpeed * 2.6 * dt;        // handbrake
  state.carSpeed = Math.max(-11, Math.min(maxFwd, state.carSpeed));
  const steerTarget = -ax.strafe * 0.62;
  state.steer += (steerTarget - state.steer) * Math.min(1, dt * 8);
  if (Math.abs(state.carSpeed) > 0.25) {
    state.carHeading += state.steer * dt * Math.min(1, Math.abs(state.carSpeed) / 9) * Math.sign(state.carSpeed) * 1.65;
  }
  state.carPos.x += Math.sin(state.carHeading) * state.carSpeed * dt;
  state.carPos.z += Math.cos(state.carHeading) * state.carSpeed * dt;
  resolveCollisions(state.carPos, 2.1);
  const gy = PI.terrainHeight(state.carPos.x, state.carPos.z);
  state.carPos.y = gy;
  // Pitch and roll from the slope under the car for a weighty feel.
  const ahead = PI.terrainHeight(state.carPos.x + Math.sin(state.carHeading) * 3,
                                 state.carPos.z + Math.cos(state.carHeading) * 3);
  const side = PI.terrainHeight(state.carPos.x + Math.cos(state.carHeading) * 2,
                                state.carPos.z - Math.sin(state.carHeading) * 2);
  car.group.position.copy(state.carPos);
  car.group.rotation.set(Math.atan2(gy - ahead, 3) * 0.8, state.carHeading,
                         Math.atan2(side - gy, 2) * 0.5 + state.steer * Math.min(1, Math.abs(state.carSpeed) / 26) * 0.07,
                         'YXZ');
  for (const w of car.wheels) w.rotation.x += state.carSpeed * dt / 0.62;
  car.wheels[0].rotation.y = car.wheels[1].rotation.y = state.steer * 0.8;
  state.pos.copy(state.carPos);
  state.heading = state.carHeading;
  state.speed = Math.abs(state.carSpeed);
  puffin.visible = false;
  audio.setEngine(true, Math.abs(state.carSpeed) / maxFwd);
}

function exitCar() {
  state.driving = false;
  puffin.visible = true;
  state.pos.set(state.carPos.x + Math.cos(state.carHeading) * 3.4, 0,
                state.carPos.z - Math.sin(state.carHeading) * 3.4);
  state.pos.y = PI.terrainHeight(state.pos.x, state.pos.z);
  state.speed = 0;
  audio.setEngine(false, 0); audio.door();
}

function collectStars() {
  for (const s of PI.stars) {
    if (s.taken) continue;
    if (Math.hypot(state.pos.x - s.x, state.pos.z - s.z) < 3.1 &&
        Math.abs(state.pos.y + 1.6 - s.y) < 3.6) {
      s.taken = true; s.mesh.visible = false;
      state.starsCollected++;
      quests.coins += 15;
      audio.ensure(); audio.star();
      toast('⭐ Star found! ' + state.starsCollected + '/30  (+15 coins)', 2.2);
    }
  }
}

function nearestPrompt() {
  const t = quests.target();
  const nearTarget = !quests.done && Math.hypot(state.pos.x - t.x, state.pos.z - t.z) < 6.5;
  const nearCar = Math.hypot(state.pos.x - state.carPos.x, state.pos.z - state.carPos.z) < 5.2;
  if (state.driving) return nearTarget ? 'Press E to hop out and deliver 📦' : 'Press E to hop out of the car';
  if (nearTarget) return quests.phase === 'pickup' ? 'Press E to pick up the parcel 📦' : 'Press E to deliver the parcel 🎁';
  if (nearCar) return 'Press E to drive the delivery car 🚗';
  return null;
}

function interact() {
  audio.ensure();
  const t = quests.target();
  const nearTarget = !quests.done && Math.hypot(state.pos.x - t.x, state.pos.z - t.z) < 6.5;
  if (state.driving) { exitCar(); return; }
  if (nearTarget) {
    const wasPhase = quests.phase;
    const msg = quests.interact(state.pos);
    if (msg) {
      toast(msg, 4.2);
      if (wasPhase === 'pickup') audio.pickup(); else audio.deliver();
      if (quests.done) quests.burst(state.pos.x, state.pos.y + 4, state.pos.z);
    }
    return;
  }
  if (Math.hypot(state.pos.x - state.carPos.x, state.pos.z - state.carPos.z) < 5.2) {
    state.driving = true;
    audio.door();
    toast('🚗 Delivery car — WASD to drive, Space handbrake', 2.6);
  }
}

const compassNames = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
function updateHud() {
  const hud = quests.hudText();
  $('questTitle').textContent = hud.title;
  $('questText').textContent = hud.text;
  $('questStep').textContent = hud.step;
  const t = quests.target();
  const dist = Math.round(Math.hypot(state.pos.x - t.x, state.pos.z - t.z));
  $('questMeta').textContent = quests.done ? '🏆 Courier of the Isles'
    : '➤ ' + dist + ' m to ' + t.icon + ' ' + t.name + ' · follow the golden arrow';
  $('coins').textContent = quests.coins;
  $('stars').textContent = state.starsCollected;
  $('clock').textContent = view.clockLabel || '☀️ Morning';
  const bearing = Math.atan2(Math.sin(input.camYaw), -Math.cos(input.camYaw));
  const facing = compassNames[Math.round(((bearing % (Math.PI * 2)) + Math.PI * 2) / (Math.PI / 4)) % 8];
  let nearest = PI.LANDMARKS[0], best = 1e9;
  for (const lm of PI.LANDMARKS) {
    const d = Math.hypot(state.pos.x - lm.x, state.pos.z - lm.z);
    if (d < best) { best = d; nearest = lm; }
  }
  $('compassText').textContent = facing + ' · near ' + nearest.icon + ' ' + nearest.name;
  const prompt = nearestPrompt();
  $('prompt').style.display = prompt ? 'block' : 'none';
  if (prompt) $('prompt').textContent = prompt;
  if (state.time > toastUntil) $('toast').style.display = 'none';
  $('speedo').style.display = state.driving ? 'block' : 'none';
  if (state.driving) $('speedVal').textContent = Math.round(Math.abs(state.carSpeed) * 3.2);
  const mapState = { player: state.pos, heading: state.heading, target: t,
                     questDone: quests.done, driving: state.driving };
  const mm = $('minimap');
  PI.drawMap(mm.getContext('2d'), mm.width, mm.height, mapState);
  if (state.bigMap) {
    const bm = $('bigmapCanvas');
    PI.drawMap(bm.getContext('2d'), bm.width, bm.height, mapState);
  }
}

// Screenshot presets (?shot=1..4): real game states posed for the dossier.
function applyShotPreset(n) {
  if (n === '1') {           // Cover: village foreground, castle + windmill on the horizon
    state.pos.set(36, 0, 106); state.heading = -2.82;
    state.carPos.set(43, 0, 101); state.carHeading = -2.82;
    input.camYaw = -2.82; input.camPitch = 0.3; input.camDist = 25;
    view.dayT = 0.3;
  } else if (n === '2') {    // Driving the lighthouse bridge
    quests.index = 4; quests.phase = 'deliver'; quests.coins = 340; state.starsCollected = 11;
    quests.refreshMarker();
    state.driving = true;
    state.carPos.set(136, 0, -82); state.carHeading = Math.atan2(168 - 136, -118 + 82);
    state.carSpeed = 19;
    state.pos.copy(state.carPos); state.heading = state.carHeading;
    input.camYaw = state.carHeading; input.camPitch = 0.3; input.camDist = 23;
    view.dayT = 0.42;
  } else if (n === '3') {    // Delivering at the windmill, confetti moment
    quests.index = 1; quests.phase = 'deliver'; quests.coins = 140; state.starsCollected = 6;
    const t = quests.target();
    state.pos.set(t.x + 2, 0, t.z + 5); state.heading = Math.atan2(t.x - state.pos.x, t.z - state.pos.z);
    state.carPos.set(t.x + 17, 0, t.z + 15); state.carHeading = -2.2;
    input.camYaw = 2.82; input.camPitch = 0.3; input.camDist = 23;
    view.dayT = 0.24;
    setTimeout(function () {
      const msg = quests.interact(state.pos);
      if (msg) toast(msg, 30);
    }, 350);
  } else if (n === '4') {    // Night over the harbor with the big route map open
    quests.index = 3; quests.phase = 'deliver'; quests.coins = 520; state.starsCollected = 19;
    quests.refreshMarker();
    state.pos.set(88, 0, 58); state.heading = 2.2;
    state.carPos.set(94, 0, 64); state.carHeading = 2.2;
    input.camYaw = 2.35; input.camPitch = 0.5; input.camDist = 34;
    view.dayT = 0.78;
    state.bigMap = true; $('bigmap').style.display = 'block';
  }
  state.pos.y = PI.terrainHeight(state.pos.x, state.pos.z);
  state.carPos.y = PI.terrainHeight(state.carPos.x, state.carPos.z);
  car.group.position.copy(state.carPos);
  car.group.rotation.y = state.carHeading;
  puffin.position.copy(state.pos);
  puffin.rotation.y = state.heading;
  puffin.visible = !state.driving;
}
if (SHOT) applyShotPreset(SHOT);
else toast('🐧 Welcome to Puffin Isles! Pick up your first parcel at the Post Office ✉️', 5);

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  if (!SHOT) view.dayT = (view.dayT + dt / PI.WORLD.dayLengthSeconds) % 1;

  if (input.consume('e')) interact();
  if (input.consume('m')) {
    state.bigMap = !state.bigMap;
    $('bigmap').style.display = state.bigMap ? 'block' : 'none';
  }
  if (input.consume('n')) view.dayT = (view.dayT + 0.5) % 1;
  if (input.consume('p')) { audio.muted = !audio.muted; toast(audio.muted ? '🔇 Sound off' : '🔊 Sound on', 1.6); }
  if (Object.keys(input.keys).some(function (k) { return input.keys[k]; })) audio.ensure();

  if (state.driving) updateDriving(dt); else updateOnFoot(dt);
  collectStars();
  quests.update(state.time, dt, state.pos, state.pos.y);
  for (const a of PI.animated) a.update(state.time, dt);
  audio.ambient(state.time, dt, view.isDay);

  const focus = state.driving ? state.carPos : state.pos;
  view.applyDayCycle(focus);
  view.followCamera(new THREE.Vector3(focus.x, focus.y + 1.2, focus.z),
                    input.camYaw, input.camPitch, input.camDist, dt, !!SHOT && state.time < 0.2);
  updateHud();
  view.draw();
  input.endFrame();
}
requestAnimationFrame(frame);
