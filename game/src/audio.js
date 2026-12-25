// audio.js — tiny WebAudio synth: pickup/deliver chimes, jump boing, car hum,
// gentle bird chirps. No audio files; starts on first key press, P mutes.
'use strict';
window.PI = window.PI || {};

PI.Audio = function () {
  this.ctx = null;
  this.muted = false;
  this.engineOsc = null;
  this.engineGain = null;
  this.nextChirp = 4;
};

PI.Audio.prototype.ensure = function () {
  if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
  try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.ctx = null; }
};

PI.Audio.prototype.tone = function (freq, dur, type, vol, slideTo, delay) {
  if (!this.ctx || this.muted) return;
  const t0 = this.ctx.currentTime + (delay || 0);
  const osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol || 0.14, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain); gain.connect(this.ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
};

PI.Audio.prototype.pickup = function () { this.tone(660, 0.14, 'sine', 0.16); this.tone(990, 0.2, 'sine', 0.16, null, 0.09); };
PI.Audio.prototype.deliver = function () {
  [523, 659, 784, 1047].forEach(function (f, i) { this.tone(f, 0.26, 'triangle', 0.18, null, i * 0.11); }, this);
};
PI.Audio.prototype.star = function () { this.tone(1319, 0.16, 'sine', 0.15, 1760); };
PI.Audio.prototype.jump = function () { this.tone(320, 0.18, 'sine', 0.1, 640); };
PI.Audio.prototype.door = function () { this.tone(196, 0.12, 'square', 0.06, 147); };

PI.Audio.prototype.setEngine = function (on, speedRatio) {
  if (!this.ctx) return;
  if (on && !this.engineOsc) {
    this.engineOsc = this.ctx.createOscillator();
    this.engineGain = this.ctx.createGain();
    this.engineOsc.type = 'sawtooth';
    this.engineGain.gain.value = 0;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    this.engineOsc.connect(filter); filter.connect(this.engineGain);
    this.engineGain.connect(this.ctx.destination);
    this.engineOsc.start();
  }
  if (this.engineOsc) {
    const target = on && !this.muted ? 0.035 + speedRatio * 0.05 : 0;
    this.engineGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.12);
    this.engineOsc.frequency.setTargetAtTime(58 + speedRatio * 95, this.ctx.currentTime, 0.1);
  }
};

PI.Audio.prototype.ambient = function (t, dt, isDay) {
  if (!this.ctx || this.muted || !isDay) return;
  this.nextChirp -= dt;
  if (this.nextChirp <= 0) {
    this.nextChirp = 3 + Math.random() * 6;
    const base = 2200 + Math.random() * 900;
    this.tone(base, 0.12, 'sine', 0.035, base * 1.25);
    this.tone(base * 1.1, 0.1, 'sine', 0.03, base * 0.9, 0.16);
  }
};
