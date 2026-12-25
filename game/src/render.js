// render.js — renderer, sky, sun/moon, day-night cycle, fog and the
// third-person follow camera that frames landmarks on the horizon.
'use strict';
window.PI = window.PI || {};

PI.Renderer = function (canvas) {
  this.renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
  this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  this.renderer.shadowMap.enabled = true;
  this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  this.scene = new THREE.Scene();
  this.scene.fog = new THREE.Fog(0xbfeaf5, 150, 520);
  this.camera = new THREE.PerspectiveCamera(58, 1, 0.1, 1200);

  this.hemi = new THREE.HemisphereLight(0xcfefff, 0x8fce62, 0.95);
  this.scene.add(this.hemi);
  this.sun = new THREE.DirectionalLight(0xfff2d8, 2.1);
  this.sun.castShadow = true;
  this.sun.shadow.mapSize.set(2048, 2048);
  this.sun.shadow.camera.left = -95; this.sun.shadow.camera.right = 95;
  this.sun.shadow.camera.top = 95; this.sun.shadow.camera.bottom = -95;
  this.sun.shadow.camera.far = 420;
  this.scene.add(this.sun); this.scene.add(this.sun.target);

  this.sunBall = new THREE.Mesh(new THREE.SphereGeometry(13, 18, 14),
    new THREE.MeshBasicMaterial({ color: 0xffdf7a, fog: false }));
  this.scene.add(this.sunBall);
  this.moonBall = new THREE.Mesh(new THREE.SphereGeometry(9, 18, 14),
    new THREE.MeshBasicMaterial({ color: 0xf4f1de, fog: false }));
  this.scene.add(this.moonBall);

  // Stars that fade in at night.
  const rand = PI.seededRand(555), N = 700, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const a = rand() * Math.PI * 2, e = Math.asin(rand() * 0.92 + 0.06), r = 760;
    pos[i * 3] = Math.cos(a) * Math.cos(e) * r;
    pos[i * 3 + 1] = Math.sin(e) * r;
    pos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  this.starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.4, sizeAttenuation: false, transparent: true, opacity: 0, fog: false });
  this.scene.add(new THREE.Points(starGeo, this.starMat));

  this.dayT = 0.32; // 0 = dawn, 0.5 = dusk... see applyDayCycle
  this.resize();
  const self = this;
  window.addEventListener('resize', function () { self.resize(); });
};

PI.Renderer.prototype.resize = function () {
  this.renderer.setSize(window.innerWidth, window.innerHeight);
  this.camera.aspect = window.innerWidth / window.innerHeight;
  this.camera.updateProjectionMatrix();
};

// dayT in [0,1): 0.25 = noon, 0.5 = sunset, 0.75 = midnight, 0 = sunrise.
PI.Renderer.prototype.applyDayCycle = function (focus) {
  const ang = this.dayT * Math.PI * 2;               // 0 sunrise, 0.25 noon, 0.5 sunset, 0.75 midnight
  const elev = Math.sin(ang);                        // -1..1
  const day = THREE.MathUtils.clamp(elev * 2.4 + 0.35, 0, 1);
  const dusk = Math.max(0, 1 - Math.abs(elev) * 3.2);
  const skyDay = new THREE.Color(0x8fd8ef), skyNight = new THREE.Color(0x16263f),
        skyDusk = new THREE.Color(0xffb37a);
  const sky = skyNight.clone().lerp(skyDay, day).lerp(skyDusk, dusk * 0.55);
  this.scene.background = sky;
  this.scene.fog.color.copy(sky).lerp(new THREE.Color(0xffffff), 0.18 * day);
  this.hemi.intensity = 0.28 + day * 0.72;
  this.sun.intensity = 0.16 + day * 1.95;
  this.sun.color.setHex(0xfff2d8).lerp(new THREE.Color(0xff9a5c), dusk * 0.8);
  const sunDir = new THREE.Vector3(Math.cos(ang) * 0.72, Math.max(elev, -0.35), 0.42).normalize();
  this.sun.position.copy(focus).addScaledVector(sunDir, 210);
  this.sun.target.position.copy(focus);
  this.sunBall.position.copy(focus).addScaledVector(
    new THREE.Vector3(Math.cos(ang) * 0.72, elev, 0.42).normalize(), 780);
  this.moonBall.position.copy(focus).addScaledVector(
    new THREE.Vector3(-Math.cos(ang) * 0.6, -elev, -0.35).normalize(), 780);
  this.starMat.opacity = THREE.MathUtils.clamp(-elev * 1.6, 0, 0.95);
  const lampOn = 1 - day;
  for (const m of PI.lampGlows) m.emissiveIntensity = 0.15 + lampOn * 1.5;
  if (PI.lighthouseBeamMat) PI.lighthouseBeamMat.opacity = 0.05 + lampOn * 0.3;
  this.isDay = day > 0.45;
  this.clockLabel = dayTLabel(this.dayT);
  return day;
};

function dayTLabel(t) {
  if (t < 0.06 || t >= 0.94) return '🌅 Sunrise';
  if (t < 0.2) return '☀️ Morning';
  if (t < 0.34) return '☀️ Midday';
  if (t < 0.46) return '🌤️ Afternoon';
  if (t < 0.56) return '🌇 Sunset';
  if (t < 0.7) return '🌙 Evening';
  if (t < 0.88) return '✨ Night';
  return '🌌 Late night';
}

// Smooth third-person camera: orbit yaw/pitch/dist around the focus point,
// never dipping under the terrain.
PI.Renderer.prototype.followCamera = function (focus, yaw, pitch, dist, dt, snap) {
  const cx = focus.x - Math.sin(yaw) * Math.cos(pitch) * dist;
  const cz = focus.z - Math.cos(yaw) * Math.cos(pitch) * dist;
  let cy = focus.y + Math.sin(pitch) * dist + 2.2;
  cy = Math.max(cy, PI.terrainHeight(cx, cz) + 1.7);
  const target = new THREE.Vector3(cx, cy, cz);
  if (snap || !this.camPos) this.camPos = target.clone();
  else this.camPos.lerp(target, Math.min(1, dt * 7));
  this.camera.position.copy(this.camPos);
  this.camera.lookAt(focus.x, focus.y + 2.6, focus.z);
};

PI.Renderer.prototype.draw = function () { this.renderer.render(this.scene, this.camera); };
