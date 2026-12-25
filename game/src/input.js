// input.js — keyboard state, mouse-drag orbit camera and wheel zoom.
'use strict';
window.PI = window.PI || {};

PI.Input = function (canvas) {
  this.keys = {};
  this.camYaw = Math.PI;        // start looking north across the village
  this.camPitch = 0.42;
  this.camDist = 21;
  this.pressed = {};            // one-frame key presses, cleared by main loop
  const self = this;
  window.addEventListener('keydown', function (e) {
    const k = e.key.toLowerCase();
    if (!self.keys[k]) self.pressed[k] = true;
    self.keys[k] = true;
    if ([' ', 'arrowup', 'arrowdown'].includes(k)) e.preventDefault();
  });
  window.addEventListener('keyup', function (e) { self.keys[e.key.toLowerCase()] = false; });
  let dragging = false, lastX = 0, lastY = 0;
  canvas.addEventListener('pointerdown', function (e) { dragging = true; lastX = e.clientX; lastY = e.clientY; });
  window.addEventListener('pointerup', function () { dragging = false; });
  window.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    self.camYaw -= (e.clientX - lastX) * 0.0052;
    self.camPitch = Math.max(0.06, Math.min(1.25, self.camPitch + (e.clientY - lastY) * 0.004));
    lastX = e.clientX; lastY = e.clientY;
  });
  window.addEventListener('wheel', function (e) {
    self.camDist = Math.max(9, Math.min(46, self.camDist + Math.sign(e.deltaY) * 2.4));
  }, { passive: true });
};

PI.Input.prototype.axis = function () {
  const k = this.keys;
  return {
    forward: (k['w'] || k['arrowup'] ? 1 : 0) - (k['s'] || k['arrowdown'] ? 1 : 0),
    strafe: (k['d'] || k['arrowright'] ? 1 : 0) - (k['a'] || k['arrowleft'] ? 1 : 0),
    run: !!(k['shift']),
    jump: !!k[' ']
  };
};

PI.Input.prototype.consume = function (key) {
  const hit = !!this.pressed[key];
  this.pressed[key] = false;
  return hit;
};
PI.Input.prototype.endFrame = function () { this.pressed = {}; };
