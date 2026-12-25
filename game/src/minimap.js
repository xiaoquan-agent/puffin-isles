// minimap.js — canvas map of the isles: coastline, roads, bridge, landmark
// icons, the dashed quest route and the player arrow. Used for HUD + big map.
'use strict';
window.PI = window.PI || {};

const MAP_EXTENT = 215; // world units from centre to map edge (covers lighthouse islet)

function mapProject(x, z, w, h) {
  return [w / 2 + (x / MAP_EXTENT) * (w / 2), h / 2 + (z / MAP_EXTENT) * (h / 2)];
}

PI.drawMap = function (ctx, w, h, state) {
  ctx.clearRect(0, 0, w, h);
  const sea = ctx.createLinearGradient(0, 0, 0, h);
  sea.addColorStop(0, '#7fd4e8'); sea.addColorStop(1, '#3fb6c9');
  ctx.fillStyle = sea; ctx.fillRect(0, 0, w, h);

  // Island landmass sampled from the real heightfield, so the map matches the world.
  const cell = Math.max(4, Math.floor(w / 72));
  for (let py = 0; py < h; py += cell) {
    for (let px = 0; px < w; px += cell) {
      const wx = ((px + cell / 2) / w - 0.5) * 2 * MAP_EXTENT;
      const wz = ((py + cell / 2) / h - 0.5) * 2 * MAP_EXTENT;
      const height = PI.terrainHeight(wx, wz);
      if (height < 0.25) continue;
      ctx.fillStyle = height < 0.9 ? '#f6dfae'
        : Math.hypot(wx + 68, wz + 84) < 46 ? '#b5dfa4'
        : height > 13 ? '#cbb8a6' : '#8fd07e';
      ctx.fillRect(px, py, cell + 1, cell + 1);
    }
  }

  // Roads and the lighthouse bridge.
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const road of PI.ROADS) {
    ctx.beginPath();
    const pts = road.loop ? road.points.concat([road.points[0]]) : road.points;
    pts.forEach(function (p, i) {
      const q = mapProject(p[0], p[1], w, h);
      if (i === 0) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]);
    });
    ctx.strokeStyle = road.bridge ? '#a9744f' : '#fff3d6';
    ctx.lineWidth = Math.max(2.4, w / 62);
    ctx.stroke();
  }

  // Dashed golden route from the player to the quest objective.
  if (state.target && !state.questDone) {
    const a = mapProject(state.player.x, state.player.z, w, h);
    const b = mapProject(state.target.x, state.target.z, w, h);
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
    ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = Math.max(2.4, w / 70);
    ctx.setLineDash([7, 6]); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(b[0], b[1], Math.max(6, w / 34), 0, Math.PI * 2);
    ctx.fillStyle = '#ffd23f'; ctx.fill();
    ctx.strokeStyle = '#e2603f'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.font = '900 ' + Math.max(11, w / 22) + 'px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#8a4b00'; ctx.fillText('!', b[0], b[1] + 1);
  }

  // Landmark icons with names on the big map.
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const lm of PI.LANDMARKS) {
    const p = mapProject(lm.x, lm.z, w, h);
    ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(8, w / 30), 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,252,244,0.95)'; ctx.fill();
    ctx.strokeStyle = lm.color; ctx.lineWidth = 2; ctx.stroke();
    ctx.font = Math.max(11, w / 24) + 'px sans-serif';
    ctx.fillText(lm.icon, p[0], p[1] + 1);
    if (w > 380) {
      ctx.font = '800 ' + Math.max(12, w / 44) + 'px Trebuchet MS, sans-serif';
      ctx.fillStyle = '#33566b';
      ctx.fillText(lm.name, p[0], p[1] + Math.max(16, w / 26));
    }
  }

  // Player arrow (and car marker when driving).
  const pp = mapProject(state.player.x, state.player.z, w, h);
  ctx.save();
  ctx.translate(pp[0], pp[1]);
  ctx.rotate(Math.atan2(Math.sin(state.heading), -Math.cos(state.heading)) + Math.PI);
  ctx.beginPath();
  const s = Math.max(8, w / 26);
  ctx.moveTo(0, -s); ctx.lineTo(s * 0.72, s * 0.8); ctx.lineTo(0, s * 0.35); ctx.lineTo(-s * 0.72, s * 0.8);
  ctx.closePath();
  ctx.fillStyle = state.driving ? '#e2603f' : '#33566b'; ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.restore();

  // North marker.
  ctx.font = '900 ' + Math.max(13, w / 20) + 'px Trebuchet MS, sans-serif';
  ctx.fillStyle = '#33566b'; ctx.textAlign = 'right';
  ctx.fillText('N ↑', w - 8, Math.max(14, w / 22));
};
