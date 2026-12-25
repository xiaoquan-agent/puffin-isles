// player.js — the puffin courier character, the delivery car and village NPCs,
// with walk-cycle and driving animation.
'use strict';
window.PI = window.PI || {};

// A round little puffin in a courier cap, parcel backpack on its back.
PI.buildPuffin = function () {
  const g = new THREE.Group();
  const body = PI.ball(0.95, 0x2e3440, 0, 1.05, 0); body.scale.set(1, 1.12, 0.92); g.add(body);
  const belly = PI.ball(0.78, 0xffffff, 0, 0.95, 0.34); belly.scale.set(0.92, 1.05, 0.72); g.add(belly);
  g.add(PI.ball(0.66, 0xffffff, 0, 2.25, 0.08));                                   // face
  const beak = PI.cone(0.34, 0.85, 0xff7b33, 0, 2.12, 0.78, 10);                  // orange beak
  beak.rotation.x = Math.PI / 2 + 0.25; g.add(beak);
  for (const sx of [-1, 1]) {
    g.add(PI.ball(0.11, 0x1c2129, sx * 0.3, 2.42, 0.58));                        // eyes
    const cheek = PI.ball(0.17, 0xffb3c1, sx * 0.52, 2.12, 0.5); cheek.scale.z = 0.4; g.add(cheek);
    const wing = PI.ball(0.52, 0x2e3440, sx * 0.95, 1.25, 0);                     // flippers
    wing.scale.set(0.42, 1.15, 0.7); wing.name = sx < 0 ? 'wingL' : 'wingR'; g.add(wing);
    const foot = PI.box(0.5, 0.18, 0.85, 0xff7b33, sx * 0.42, 0.1, 0.18);        // feet
    foot.name = sx < 0 ? 'footL' : 'footR'; g.add(foot);
  }
  const cap = PI.ball(0.7, 0xe2603f, 0, 2.62, 0.02); cap.scale.set(1, 0.55, 1); g.add(cap);
  g.add(PI.box(0.95, 0.12, 0.62, 0xc94f42, 0, 2.56, 0.72));                      // cap brim
  const pack = PI.box(1.05, 1.15, 0.55, 0xc98d54, 0, 1.45, -0.85);                // parcel backpack
  pack.name = 'parcel'; g.add(pack);
  g.add(PI.box(1.1, 0.22, 0.58, 0xe2603f, 0, 1.45, -0.85));                      // parcel ribbon
  g.add(PI.box(0.22, 1.2, 0.58, 0xe2603f, 0, 1.45, -0.85));
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.17, 8, 16), PI.mat(0xffd23f));
  scarf.position.set(0, 1.86, 0.05); scarf.rotation.x = Math.PI / 2 - 0.25; g.add(scarf);
  g.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
  return g;
};

PI.animatePuffin = function (g, speed, t, carrying) {
  const run = Math.min(1, speed / 9);
  const swing = Math.sin(t * (6 + run * 5)) * (0.25 + run * 0.75);
  const wl = g.getObjectByName('wingL'), wr = g.getObjectByName('wingR');
  const fl = g.getObjectByName('footL'), fr = g.getObjectByName('footR');
  if (speed > 0.4) {
    wl.rotation.x = swing; wr.rotation.x = -swing;
    fl.position.z = 0.18 + swing * 0.42; fr.position.z = 0.18 - swing * 0.42;
    g.position.y += Math.abs(Math.sin(t * (6 + run * 5))) * 0.16; // happy bounce, added to terrain y by caller base
    g.rotation.z = Math.sin(t * (6 + run * 5)) * 0.07;
  } else {
    wl.rotation.x = Math.sin(t * 1.8) * 0.12; wr.rotation.x = -Math.sin(t * 1.8) * 0.12;
    g.rotation.z = 0;
  }
  const parcel = g.getObjectByName('parcel');
  if (parcel) parcel.visible = carrying;
};

// A cheerful rounded delivery car with a parcel on the roof.
PI.buildCar = function () {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe2603f, roughness: 0.45, metalness: 0.08 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.05, 4.6), bodyMat);
  body.position.y = 0.95; g.add(body);
  const nose = PI.ball(1.18, 0xe2603f, 0, 0.92, 2.25); nose.scale.set(1.05, 0.62, 0.8); g.add(nose);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.25, 1.15, 2.3),
    new THREE.MeshStandardMaterial({ color: 0xbfe8f5, roughness: 0.15, metalness: 0.1 }));
  cabin.position.set(0, 1.95, -0.25); g.add(cabin);
  const roof = PI.box(2.45, 0.24, 2.55, 0xfff6e3, 0, 2.62, -0.25); g.add(roof);
  g.add(PI.box(1.5, 0.95, 1.5, 0xc98d54, 0, 3.25, -0.25));                        // roof parcel
  g.add(PI.box(1.56, 0.2, 1.56, 0xe2603f, 0, 3.25, -0.25));
  for (const sx of [-1, 1]) {
    const lightMat = new THREE.MeshStandardMaterial({ color: 0xfff2c4, emissive: 0xffd76a, emissiveIntensity: 0.35 });
    PI.lampGlows.push(lightMat);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), lightMat);
    head.position.set(sx * 0.85, 1.05, 2.95); g.add(head);
    g.add(PI.ball(0.22, 0xd64545, sx * 0.9, 1.1, -2.32));                        // tail lights
  }
  g.add(PI.box(2.56, 0.4, 0.3, 0xfff6e3, 0, 0.55, 2.42));                        // bumpers
  g.add(PI.box(2.56, 0.4, 0.3, 0xfff6e3, 0, 0.55, -2.42));
  const wheels = [];
  const tyreMat = PI.mat(0x2e3440), hubMat = PI.mat(0xfff6e3);
  for (const [wx, wz] of [[-1.28, 1.55], [1.28, 1.55], [-1.28, -1.55], [1.28, -1.55]]) {
    const wheel = new THREE.Group();
    const tyre = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.45, 16), tyreMat);
    tyre.rotation.z = Math.PI / 2; wheel.add(tyre);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.5, 12), hubMat);
    hub.rotation.z = Math.PI / 2; wheel.add(hub);
    wheel.position.set(wx, 0.62, wz);
    g.add(wheel); wheels.push(wheel);
  }
  g.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
  return { group: g, wheels: wheels };
};

// Friendly round villagers who receive the parcels.
PI.buildNpc = function (name, coatColor, hatColor) {
  const g = new THREE.Group();
  const body = PI.ball(0.85, coatColor, 0, 1.15, 0); body.scale.set(1, 1.2, 0.9); g.add(body);
  g.add(PI.ball(0.58, 0xffd9b3, 0, 2.55, 0));
  g.add(PI.cone(0.72, 0.85, hatColor, 0, 3.25, 0, 12));
  for (const sx of [-1, 1]) {
    g.add(PI.ball(0.09, 0x1c2129, sx * 0.24, 2.66, 0.5));
    const arm = PI.ball(0.42, coatColor, sx * 0.92, 1.5, 0);
    arm.scale.set(0.4, 1.1, 0.55); arm.name = sx < 0 ? 'armL' : 'armR'; g.add(arm);
    g.add(PI.box(0.42, 0.16, 0.7, 0x5b4030, sx * 0.36, 0.09, 0.12));
  }
  const label = PI.makeLabel(name, 0.52);
  label.position.y = 4.6; g.add(label);
  g.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
  return g;
};

PI.animateNpcWave = function (g, t, excited) {
  const arm = g.getObjectByName('armR');
  if (arm) arm.rotation.z = excited ? -2.4 + Math.sin(t * 9) * 0.55 : Math.sin(t * 1.6) * 0.14;
  g.position.y = g.userData.baseY + (excited ? Math.abs(Math.sin(t * 7)) * 0.34 : Math.sin(t * 2) * 0.04);
};
