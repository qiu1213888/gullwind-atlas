// Canvas rendering: terrain, roads, landmarks, people, vehicles, weather.
// Everything is drawn in code; the valley has no image assets at all.
import {
  WORLD, LANDMARKS, NODES, EDGES, RIVER, LAKE, MOUNTAINS, FIELDS, shoreX,
} from './world.js';

export const VIEW = { w: 1280, h: 720 };
const nodeById = new Map(NODES.map((n) => [n.id, n]));

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
}

function labelPlate(ctx, x, y, text, scale = 1) {
  ctx.font = `700 ${Math.round(19 * scale)}px Georgia, serif`;
  const w = ctx.measureText(text).width + 26 * scale;
  const h = 34 * scale;
  ctx.fillStyle = 'rgba(24,34,28,0.78)';
  roundRect(ctx, x - w / 2, y - h / 2, w, h, 9 * scale); ctx.fill();
  ctx.strokeStyle = 'rgba(255,225,160,0.85)'; ctx.lineWidth = 1.6;
  roundRect(ctx, x - w / 2, y - h / 2, w, h, 9 * scale); ctx.stroke();
  ctx.fillStyle = '#ffedbe';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
}

function drawTerrain(ctx, g) {
  const { cam } = g;
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, '#86b464'); grad.addColorStop(1, '#6f9f52');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Mown patches on a coarse grid give the meadows a hand-painted grain.
  const cell = 180;
  const x0 = Math.floor(cam.x / cell) * cell, y0 = Math.floor(cam.y / cell) * cell;
  for (let x = x0; x < cam.x + VIEW.w + cell; x += cell) {
    for (let y = y0; y < cam.y + VIEW.h + cell; y += cell) {
      const n = Math.sin(x * 0.013 + y * 0.021) + Math.cos(x * 0.007 - y * 0.017);
      if (n > 0.55) ellipse(ctx, x - cam.x + 90, y - cam.y + 90, 130, 84, 'rgba(158,196,106,0.5)');
      else if (n < -0.95) ellipse(ctx, x - cam.x + 90, y - cam.y + 90, 120, 76, 'rgba(92,138,70,0.45)');
    }
  }
  for (const f of FIELDS) {
    const x = f.x - cam.x, y = f.y - cam.y;
    if (x + f.w < 0 || y + f.h < 0 || x > VIEW.w || y > VIEW.h) continue;
    ctx.fillStyle = f.c;
    roundRect(ctx, x, y, f.w, f.h, 18); ctx.fill();
    ctx.strokeStyle = 'rgba(90,70,30,0.35)'; ctx.lineWidth = 3;
    for (let i = 1; i < 7; i++) {
      ctx.beginPath(); ctx.moveTo(x + 8, y + (f.h / 7) * i); ctx.lineTo(x + f.w - 8, y + (f.h / 7) * i); ctx.stroke();
    }
  }
  // Mirror Lake
  ellipse(ctx, LAKE.x - cam.x, LAKE.y - cam.y, LAKE.rx + 16, LAKE.ry + 14, '#e6d29a');
  const lakeGrad = ctx.createRadialGradient(LAKE.x - cam.x - 80, LAKE.y - cam.y - 60, 40, LAKE.x - cam.x, LAKE.y - cam.y, LAKE.rx);
  lakeGrad.addColorStop(0, '#8fd0dd'); lakeGrad.addColorStop(1, '#4a93b8');
  ctx.fillStyle = lakeGrad;
  ctx.beginPath(); ctx.ellipse(LAKE.x - cam.x, LAKE.y - cam.y, LAKE.rx, LAKE.ry, 0, 0, Math.PI * 2); ctx.fill();
  drawWaves(ctx, g, LAKE.x - LAKE.rx, LAKE.y - LAKE.ry, LAKE.rx * 2, LAKE.ry * 2, 26);
  // River
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [width, color] of [[142, '#e6d29a'], [124, '#57a6c4'], [86, '#79c2d8']]) {
    ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.beginPath();
    RIVER.forEach((p, i) => {
      const x = p.x - cam.x, y = p.y - cam.y;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }
  // Sea and shore
  ctx.beginPath();
  let started = false;
  for (let y = -40; y <= WORLD.h + 40; y += 80) {
    const x = shoreX(y) - cam.x, sy = y - cam.y;
    if (!started) { ctx.moveTo(x, sy); started = true; } else ctx.lineTo(x, sy);
  }
  ctx.lineTo(WORLD.w + 300 - cam.x, WORLD.h + 60 - cam.y);
  ctx.lineTo(WORLD.w + 300 - cam.x, -60 - cam.y);
  ctx.closePath();
  const seaGrad = ctx.createLinearGradient(VIEW.w * 0.55, 0, VIEW.w, 0);
  seaGrad.addColorStop(0, '#4fa8c8'); seaGrad.addColorStop(1, '#2b6f9e');
  ctx.fillStyle = seaGrad; ctx.fill();
  ctx.strokeStyle = '#f2e2ac'; ctx.lineWidth = 26; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 4;
  ctx.setLineDash([26, 34]); ctx.lineDashOffset = -g.elapsed * 26; ctx.stroke(); ctx.setLineDash([]);
  drawWaves(ctx, g, 3050, 0, 560, WORLD.h, 40);
  // Mountains
  for (const m of MOUNTAINS) {
    const x = m.x - cam.x, y = m.y - cam.y;
    if (x + m.r < 0 || y + m.r < 0 || x - m.r > VIEW.w || y - m.r > VIEW.h) continue;
    for (const [ox, oy, s, c] of [[-0.42, 0.18, 0.72, '#7d8b96'], [0.4, 0.2, 0.78, '#8d9aa4'], [0, -0.05, 1, '#9fb0ba']]) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(x + ox * m.r - m.r * s * 0.72, y + oy * m.r + m.r * 0.52);
      ctx.lineTo(x + ox * m.r, y + oy * m.r - m.r * s * 0.78);
      ctx.lineTo(x + ox * m.r + m.r * s * 0.72, y + oy * m.r + m.r * 0.52);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      const px = x + ox * m.r, py = y + oy * m.r - m.r * s * 0.78;
      ctx.moveTo(px - m.r * s * 0.2, py + m.r * s * 0.3);
      ctx.lineTo(px, py);
      ctx.lineTo(px + m.r * s * 0.2, py + m.r * s * 0.3);
      ctx.lineTo(px + m.r * s * 0.07, py + m.r * s * 0.22);
      ctx.lineTo(px - m.r * s * 0.05, py + m.r * s * 0.34);
      ctx.closePath(); ctx.fill();
    }
  }
  // Waterfall at Crystal Falls
  const fx = 2480 - cam.x, fy = 950 - cam.y;
  if (fx > -160 && fx < VIEW.w + 160 && fy > -220 && fy < VIEW.h + 160) {
    ctx.fillStyle = '#8d9aa4';
    ctx.beginPath(); ctx.moveTo(fx - 110, fy + 90); ctx.lineTo(fx - 40, fy - 130); ctx.lineTo(fx + 80, fy - 110); ctx.lineTo(fx + 120, fy + 90); ctx.closePath(); ctx.fill();
    const fall = ctx.createLinearGradient(0, fy - 120, 0, fy + 110);
    fall.addColorStop(0, 'rgba(220,245,255,0.95)'); fall.addColorStop(1, 'rgba(120,200,230,0.85)');
    ctx.fillStyle = fall;
    roundRect(ctx, fx - 24, fy - 118, 52, 218, 20); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(fx - 14 + i * 12, fy - 110);
      ctx.lineTo(fx - 14 + i * 12, fy + 92);
      ctx.stroke();
    }
    ellipse(ctx, fx, fy + 108, 92, 30, 'rgba(150,215,240,0.9)');
    ellipse(ctx, fx, fy + 104, 58, 18, 'rgba(255,255,255,0.75)');
  }
}

function drawWaves(ctx, g, wx, wy, w, h, count) {
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const px = wx + ((i * 173) % Math.max(60, w));
    const py = wy + ((i * 271) % Math.max(60, h));
    const x = px - g.cam.x + Math.sin(g.elapsed * 1.4 + i) * 6;
    const y = py - g.cam.y;
    if (x < -40 || x > VIEW.w + 40 || y < -20 || y > VIEW.h + 20) continue;
    ctx.beginPath(); ctx.arc(x, y, 13, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
  }
}

function drawRoads(ctx, g) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [width, color] of [[58, 'rgba(96,74,44,0.55)'], [48, '#cbb27e'], [38, '#dbc08a']]) {
    ctx.strokeStyle = color; ctx.lineWidth = width;
    for (const [a, b] of EDGES) {
      const A = nodeById.get(a), B = nodeById.get(b);
      ctx.beginPath();
      ctx.moveTo(A.x - g.cam.x, A.y - g.cam.y);
      ctx.lineTo(B.x - g.cam.x, B.y - g.cam.y);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = 'rgba(255,248,220,0.75)'; ctx.lineWidth = 3;
  ctx.setLineDash([20, 26]);
  for (const [a, b] of EDGES) {
    const A = nodeById.get(a), B = nodeById.get(b);
    ctx.beginPath();
    ctx.moveTo(A.x - g.cam.x, A.y - g.cam.y);
    ctx.lineTo(B.x - g.cam.x, B.y - g.cam.y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // Stonearch Bridge deck over the river
  const bx = 1720 - g.cam.x, by = 1310 - g.cam.y;
  if (bx > -260 && bx < VIEW.w + 260 && by > -160 && by < VIEW.h + 160) {
    ctx.save(); ctx.translate(bx, by); ctx.rotate(-0.06);
    ctx.fillStyle = '#9a8f7d'; roundRect(ctx, -170, -42, 340, 84, 14); ctx.fill();
    ctx.fillStyle = '#b3a68f'; roundRect(ctx, -170, -42, 340, 18, 9); ctx.fill();
    roundRect(ctx, -170, 24, 340, 18, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(70,58,40,0.5)'; ctx.lineWidth = 2;
    for (let i = -7; i <= 7; i++) { ctx.beginPath(); ctx.moveTo(i * 24, -40); ctx.lineTo(i * 24, 40); ctx.stroke(); }
    ctx.restore();
  }
}

function drawRoute(ctx, g) {
  if (!g.route || g.route.length < 2 || !g.target) return;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(90,52,0,0.55)'; ctx.lineWidth = 11;
  ctx.setLineDash([4, 22]); ctx.lineDashOffset = -g.elapsed * 46;
  ctx.beginPath();
  g.route.forEach((p, i) => {
    const x = p.x - g.cam.x, y = p.y - g.cam.y;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.strokeStyle = '#ffd83e'; ctx.lineWidth = 7; ctx.stroke();
  ctx.setLineDash([]);
  // Pulsing target beacon
  const tx = g.target.x - g.cam.x, ty = g.target.y - g.cam.y;
  const pulse = 26 + Math.sin(g.elapsed * 4) * 7;
  ctx.strokeStyle = 'rgba(255,216,62,0.95)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(tx, ty, pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffd83e';
  ctx.beginPath();
  ctx.moveTo(tx, ty - 58); ctx.lineTo(tx + 17, ty - 30); ctx.lineTo(tx - 17, ty - 30);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5a3400'; ctx.font = '900 26px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('!', tx, ty - 45);
  ctx.restore();
}

function drawHouse(ctx, g, h) {
  const x = h.x - g.cam.x, y = h.y - g.cam.y;
  if (x < -160 || x > VIEW.w + 160 || y < -160 || y > VIEW.h + 160) return;
  ellipse(ctx, x + 8, y + h.h / 2 + 8, h.w * 0.62, 17, 'rgba(30,50,30,0.28)');
  ctx.fillStyle = '#f3e3c2';
  roundRect(ctx, x - h.w / 2, y - h.h / 2 + 14, h.w, h.h - 8, 5); ctx.fill();
  ctx.fillStyle = h.roof;
  ctx.beginPath();
  ctx.moveTo(x - h.w / 2 - 13, y - h.h / 2 + 20);
  ctx.lineTo(x, y - h.h / 2 - 34);
  ctx.lineTo(x + h.w / 2 + 13, y - h.h / 2 + 20);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.moveTo(x, y - h.h / 2 - 34); ctx.lineTo(x + h.w / 2 + 13, y - h.h / 2 + 20); ctx.lineTo(x, y - h.h / 2 + 20);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6d4a2f';
  roundRect(ctx, x - 11, y + 2, 22, 34, 4); ctx.fill();
  const lit = g.darkness > 0.35;
  ctx.fillStyle = lit ? '#ffd970' : '#9fc6d8';
  roundRect(ctx, x - h.w / 2 + 12, y - 4, 19, 19, 3); ctx.fill();
  roundRect(ctx, x + h.w / 2 - 31, y - 4, 19, 19, 3); ctx.fill();
  if (lit) {
    const glow = ctx.createRadialGradient(x, y + 6, 8, x, y + 6, 95);
    glow.addColorStop(0, 'rgba(255,205,90,0.34)'); glow.addColorStop(1, 'rgba(255,205,90,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y + 6, 95, 0, Math.PI * 2); ctx.fill();
  }
}

function drawTree(ctx, g, t) {
  const x = t.x - g.cam.x, y = t.y - g.cam.y;
  if (x < -90 || x > VIEW.w + 90 || y < -110 || y > VIEW.h + 90) return;
  ellipse(ctx, x + 10, y + t.r * 0.72, t.r * 0.95, t.r * 0.34, 'rgba(28,52,30,0.3)');
  ctx.fillStyle = '#6d4a2f';
  roundRect(ctx, x - 5, y + t.r * 0.25, 10, t.r * 0.62, 4); ctx.fill();
  if (t.pine) {
    const greens = ['#2f6b46', '#377a4f', '#418a59'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = greens[i];
      const w = t.r * (1.25 - i * 0.3), top = y - t.r * (0.55 + i * 0.52);
      ctx.beginPath();
      ctx.moveTo(x - w, top + t.r * 0.95);
      ctx.lineTo(x, top);
      ctx.lineTo(x + w, top + t.r * 0.95);
      ctx.closePath(); ctx.fill();
    }
  } else {
    const base = t.tone > 0.72 ? '#7fae4a' : '#4d8a4e';
    ellipse(ctx, x - t.r * 0.42, y - t.r * 0.28, t.r * 0.66, t.r * 0.56, base);
    ellipse(ctx, x + t.r * 0.42, y - t.r * 0.3, t.r * 0.68, t.r * 0.58, base);
    ellipse(ctx, x, y - t.r * 0.68, t.r * 0.78, t.r * 0.66, t.tone > 0.72 ? '#93bc57' : '#5d9a57');
    ellipse(ctx, x - t.r * 0.2, y - t.r * 0.85, t.r * 0.34, t.r * 0.24, 'rgba(255,255,220,0.35)');
  }
}

function drawLandmarkStructures(ctx, g) {
  const at = (x, y) => [x - g.cam.x, y - g.cam.y];
  // Gullwind Lighthouse
  let [x, y] = at(3220, 820);
  if (x > -220 && x < VIEW.w + 220 && y > -320 && y < VIEW.h + 220) {
    ellipse(ctx, x + 16, y + 96, 92, 24, 'rgba(28,52,30,0.3)');
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#f6efe0' : '#c23b2e';
      const wBot = 76 - i * 8, wTop = 68 - i * 8, yBot = y + 92 - i * 34;
      ctx.beginPath();
      ctx.moveTo(x - wBot / 2, yBot); ctx.lineTo(x - wTop / 2, yBot - 34);
      ctx.lineTo(x + wTop / 2, yBot - 34); ctx.lineTo(x + wBot / 2, yBot);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#33414f'; roundRect(ctx, x - 34, y - 118, 68, 42, 6); ctx.fill();
    ctx.fillStyle = '#ffe27a'; roundRect(ctx, x - 22, y - 110, 44, 28, 4); ctx.fill();
    ctx.fillStyle = '#8a2f26';
    ctx.beginPath(); ctx.moveTo(x - 44, y - 116); ctx.lineTo(x, y - 160); ctx.lineTo(x + 44, y - 116); ctx.closePath(); ctx.fill();
    if (g.darkness > 0.18) {
      const a = g.elapsed * 0.55;
      ctx.save(); ctx.translate(x, y - 96); ctx.rotate(a);
      const beam = ctx.createLinearGradient(0, 0, 560, 0);
      beam.addColorStop(0, 'rgba(255,232,140,0.5)'); beam.addColorStop(1, 'rgba(255,232,140,0)');
      ctx.fillStyle = beam;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(560, -72); ctx.lineTo(560, 72); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
  // Pinewatch Tower
  [x, y] = at(1260, 640);
  if (x > -200 && x < VIEW.w + 200 && y > -300 && y < VIEW.h + 200) {
    ellipse(ctx, x + 12, y + 86, 76, 20, 'rgba(28,52,30,0.3)');
    ctx.fillStyle = '#a89a83'; roundRect(ctx, x - 42, y - 96, 84, 184, 8); ctx.fill();
    ctx.fillStyle = 'rgba(90,76,54,0.35)';
    for (let i = 0; i < 5; i++) ctx.fillRect(x - 42, y - 60 + i * 34, 84, 4);
    ctx.fillStyle = '#5d7a8c';
    ctx.beginPath(); ctx.moveTo(x - 62, y - 92); ctx.lineTo(x, y - 168); ctx.lineTo(x + 62, y - 92); ctx.closePath(); ctx.fill();
    ctx.fillStyle = g.darkness > 0.35 ? '#ffd970' : '#bfe0ee';
    roundRect(ctx, x - 14, y - 74, 28, 36, 12); ctx.fill();
    ctx.fillStyle = '#6d4a2f'; roundRect(ctx, x - 15, y + 34, 30, 54, 12); ctx.fill();
    ctx.strokeStyle = '#e8e2d0'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x, y - 168); ctx.lineTo(x, y - 204); ctx.stroke();
    ctx.fillStyle = '#c95d7a';
    ctx.beginPath(); ctx.moveTo(x, y - 204); ctx.lineTo(x + 42, y - 192); ctx.lineTo(x, y - 180); ctx.closePath(); ctx.fill();
  }
  // Mossbridge Mill with turning sails
  [x, y] = at(1470, 1460);
  if (x > -240 && x < VIEW.w + 240 && y > -300 && y < VIEW.h + 240) {
    ctx.save(); ctx.translate(x + 58, y - 104); ctx.rotate(g.elapsed * 0.5);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#f3e9d2'; roundRect(ctx, -7, -86, 26, 82, 5); ctx.fill();
      ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = 3; roundRect(ctx, -7, -86, 26, 82, 5); ctx.stroke();
    }
    ctx.restore();
  }
  // Festival bell arch in Bramblewick
  [x, y] = at(700, 1800);
  if (x > -220 && x < VIEW.w + 220 && y > -260 && y < VIEW.h + 220) {
    ellipse(ctx, x, y + 58, 96, 20, 'rgba(28,52,30,0.28)');
    ctx.fillStyle = '#7a5636';
    roundRect(ctx, x - 72, y - 88, 16, 146, 6); ctx.fill();
    roundRect(ctx, x + 56, y - 88, 16, 146, 6); ctx.fill();
    roundRect(ctx, x - 88, y - 108, 176, 20, 8); ctx.fill();
    ctx.fillStyle = '#e8b93e';
    ctx.beginPath();
    ctx.moveTo(x - 26, y - 38); ctx.quadraticCurveTo(x - 26, y - 84, x, y - 86);
    ctx.quadraticCurveTo(x + 26, y - 84, x + 26, y - 38);
    ctx.lineTo(x + 34, y - 24); ctx.lineTo(x - 34, y - 24); ctx.closePath(); ctx.fill();
    ellipse(ctx, x, y - 16, 9, 9, '#a87c1e');
    // Bunting
    const colors = ['#c95d7a', '#e8b93e', '#4f9e8a', '#5d8ac9', '#e07a3e'];
    for (let i = 0; i < 9; i++) {
      const bx = x - 150 + i * 37, by = y - 118 + Math.sin(i / 8 * Math.PI) * 22;
      ctx.fillStyle = colors[i % colors.length];
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + 26, by + 3); ctx.lineTo(bx + 13, by + 30); ctx.closePath(); ctx.fill();
    }
    if (g.festivalLit) {
      for (let i = 0; i < 14; i++) {
        const lx = x - 190 + i * 30, ly = y - 96 + Math.sin(i * 1.7 + g.elapsed * 2) * 8;
        const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 34);
        glow.addColorStop(0, 'rgba(255,214,100,0.95)'); glow.addColorStop(1, 'rgba(255,214,100,0)');
        ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(lx, ly, 34, 0, Math.PI * 2); ctx.fill();
        ellipse(ctx, lx, ly, 7, 9, '#ffdf8a');
      }
    }
  }
  // Saffron Quay docks and boats
  [x, y] = at(3120, 1980);
  if (x > -360 && x < VIEW.w + 360 && y > -260 && y < VIEW.h + 260) {
    ctx.fillStyle = '#8a6a4a'; roundRect(ctx, x - 190, y - 16, 300, 34, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(70,48,26,0.6)'; ctx.lineWidth = 3;
    for (let i = 0; i < 10; i++) { ctx.beginPath(); ctx.moveTo(x - 180 + i * 31, y - 16); ctx.lineTo(x - 180 + i * 31, y + 18); ctx.stroke(); }
    for (const [ox, oy, c] of [[-60, 78, '#c95d7a'], [90, 96, '#3e8a9e'], [170, 30, '#e8b93e']]) {
      const bob = Math.sin(g.elapsed * 1.6 + ox) * 4;
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(x + ox - 58, y + oy + bob); ctx.lineTo(x + ox + 58, y + oy + bob);
      ctx.lineTo(x + ox + 36, y + oy + 30 + bob); ctx.lineTo(x + ox - 36, y + oy + 30 + bob);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#6d4a2f'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(x + ox, y + oy + bob); ctx.lineTo(x + ox, y + oy - 76 + bob); ctx.stroke();
      ctx.fillStyle = '#fff6e0';
      ctx.beginPath(); ctx.moveTo(x + ox + 4, y + oy - 72 + bob); ctx.lineTo(x + ox + 44, y + oy - 6 + bob); ctx.lineTo(x + ox + 4, y + oy - 6 + bob); ctx.closePath(); ctx.fill();
    }
  }
  // Cinderpeak lookout cairn and flag
  [x, y] = at(2150, 470);
  if (x > -200 && x < VIEW.w + 200 && y > -240 && y < VIEW.h + 200) {
    ctx.fillStyle = '#8d9aa4';
    ellipse(ctx, x, y + 34, 56, 20, '#7d8b96');
    ellipse(ctx, x, y + 14, 42, 17, '#93a5b0');
    ellipse(ctx, x, y - 4, 28, 14, '#a9bcc6');
    ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x, y - 96); ctx.stroke();
    ctx.fillStyle = '#e07a3e';
    const wave = Math.sin(g.elapsed * 5) * 5;
    ctx.beginPath(); ctx.moveTo(x, y - 96); ctx.lineTo(x + 54, y - 82 + wave); ctx.lineTo(x, y - 66); ctx.closePath(); ctx.fill();
  }
}

function drawPerson(ctx, x, y, color, phase, moving, isPlayer = false, name = '') {
  ellipse(ctx, x + 4, y + 24, 20, 7, 'rgba(28,52,30,0.32)');
  const swing = moving ? Math.sin(phase) * 10 : 0;
  ctx.strokeStyle = '#3c4a5a'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 4, y + 8); ctx.lineTo(x - 5 + swing, y + 25); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 5, y + 8); ctx.lineTo(x + 6 - swing, y + 25); ctx.stroke();
  ctx.fillStyle = color;
  roundRect(ctx, x - 13, y - 20, 26, 32, 9); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(x - 13, y - 12); ctx.lineTo(x - 19 - swing * 0.6, y + 6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 13, y - 12); ctx.lineTo(x + 19 + swing * 0.6, y + 6); ctx.stroke();
  ellipse(ctx, x, y - 32, 12, 13, '#f2c49b');
  ctx.fillStyle = isPlayer ? '#e8b93e' : '#5a4632';
  ctx.beginPath(); ctx.arc(x, y - 36, 13, Math.PI, Math.PI * 2); ctx.fill();
  roundRect(ctx, x - 17, y - 39, 34, 6, 3); ctx.fill();
  if (isPlayer) {
    ctx.fillStyle = '#7a4a2e'; roundRect(ctx, x + 10, y - 14, 15, 20, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,190,0.95)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(x, y - 8, 30 + Math.sin(phase * 0.4) * 2, 0, Math.PI * 2); ctx.stroke();
  }
  if (name) labelPlate(ctx, x, y - 66, name, 0.72);
}

function drawVehicle(ctx, g, v) {
  const x = v.x - g.cam.x, y = v.y - g.cam.y;
  if (x < -140 || x > VIEW.w + 140 || y < -140 || y > VIEW.h + 140) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(v.angle);
  ellipse(ctx, 4, 16, v.id === 'buggy' ? 62 : 42, 15, 'rgba(28,52,30,0.32)');
  if (v.id === 'buggy') {
    ctx.fillStyle = '#2c2c30';
    for (const [wx, wy] of [[-34, -24], [34, -24], [-34, 24], [34, 24]]) {
      ellipse(ctx, wx, wy, 14, 9, '#2c2c30');
      ellipse(ctx, wx, wy, 6, 4, '#c9ccd2');
    }
    ctx.fillStyle = v.color;
    roundRect(ctx, -56, -27, 112, 54, 16); ctx.fill();
    ctx.fillStyle = '#a82e24'; roundRect(ctx, -56, -27, 112, 15, 8); ctx.fill();
    ctx.fillStyle = '#bfe0ee'; roundRect(ctx, 2, -21, 34, 42, 8); ctx.fill();
    ctx.fillStyle = '#f3e3c2'; roundRect(ctx, -50, -19, 42, 38, 6); ctx.fill();
    ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = 3; roundRect(ctx, -50, -19, 42, 38, 6); ctx.stroke();
    ctx.fillStyle = '#7a4a2e'; ctx.font = '900 17px Georgia, serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('POST', -29, 1);
    ctx.fillStyle = '#ffe9a8'; ellipse(ctx, 54, -16, 7, 6, '#ffe9a8'); ellipse(ctx, 54, 16, 7, 6, '#ffe9a8');
    if (g.darkness > 0.3 && Math.abs(v.speed) > 4) {
      const beam = ctx.createLinearGradient(56, 0, 250, 0);
      beam.addColorStop(0, 'rgba(255,232,150,0.4)'); beam.addColorStop(1, 'rgba(255,232,150,0)');
      ctx.fillStyle = beam;
      ctx.beginPath(); ctx.moveTo(56, -18); ctx.lineTo(250, -62); ctx.lineTo(250, 62); ctx.lineTo(56, 18); ctx.closePath(); ctx.fill();
    }
  } else {
    ctx.strokeStyle = v.color; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(-6, -4); ctx.lineTo(24, 0); ctx.lineTo(34, -12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(-14, -16); ctx.stroke();
    for (const wx of [-36, 32]) {
      ctx.strokeStyle = '#2c2c30'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(wx, 6, 17, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(220,225,230,0.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(wx - 15, 6); ctx.lineTo(wx + 15, 6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(wx, -9); ctx.lineTo(wx, 21); ctx.stroke();
    }
    ctx.fillStyle = '#6d4a2f'; roundRect(ctx, -24, -22, 20, 8, 4); ctx.fill();
    ctx.fillStyle = '#c9a35c'; roundRect(ctx, 22, -26, 24, 18, 4); ctx.fill();
  }
  ctx.restore();
  if (g.drivingVehicle === v) labelPlate(ctx, x, y - 72, v.name, 0.78);
}

function drawCollectibles(ctx, g) {
  if (!g.stage || g.stage.kind !== 'collect') return;
  g.stage.items.forEach((item, i) => {
    if (g.collected.has(i)) return;
    const x = item.x - g.cam.x, y = item.y - g.cam.y + Math.sin(g.elapsed * 3 + i * 1.7) * 5;
    if (x < -60 || x > VIEW.w + 60 || y < -60 || y > VIEW.h + 60) return;
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 46);
    const ember = g.stage.itemName.includes('ember');
    glow.addColorStop(0, ember ? 'rgba(255,150,60,0.85)' : 'rgba(120,230,220,0.85)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ember ? '#ff8a3e' : '#7fe8dc';
    ctx.beginPath();
    ctx.moveTo(x, y - 24); ctx.lineTo(x + 15, y); ctx.lineTo(x, y + 24); ctx.lineTo(x - 15, y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.moveTo(x, y - 24); ctx.lineTo(x + 8, y - 2); ctx.lineTo(x - 4, y - 2); ctx.closePath(); ctx.fill();
  });
}

export function drawWorld(ctx, g) {
  drawTerrain(ctx, g);
  drawRoads(ctx, g);
  drawRoute(ctx, g);
  // Flowers and grass under everything that walks
  for (const f of g.decor.flowers) {
    const x = f.x - g.cam.x, y = f.y - g.cam.y;
    if (x < -8 || x > VIEW.w + 8 || y < -8 || y > VIEW.h + 8) continue;
    ctx.fillStyle = ['#f2d06b', '#e88bb0', '#ffffff', '#b49ae0'][Math.floor(f.hue * 4) % 4];
    ellipse(ctx, x, y, f.r, f.r, ctx.fillStyle);
  }
  ctx.strokeStyle = 'rgba(70,120,55,0.7)'; ctx.lineWidth = 2;
  for (const t of g.decor.grassTufts) {
    const x = t.x - g.cam.x, y = t.y - g.cam.y;
    if (x < -12 || x > VIEW.w + 12 || y < -12 || y > VIEW.h + 12) continue;
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x - 4 * t.s, y - 11 * t.s);
    ctx.moveTo(x, y); ctx.lineTo(x + 1, y - 13 * t.s);
    ctx.moveTo(x, y); ctx.lineTo(x + 5 * t.s, y - 10 * t.s);
    ctx.stroke();
  }
  drawCollectibles(ctx, g);
  // Y-sorted layer: houses, trees, lamps, animals, NPCs, vehicles, player.
  const layer = [];
  for (const h of g.decor.houses) layer.push({ y: h.y + 40, draw: () => drawHouse(ctx, g, h) });
  for (const t of g.decor.trees) layer.push({ y: t.y + t.r * 0.6, draw: () => drawTree(ctx, g, t) });
  for (const r of g.decor.rocks) {
    layer.push({
      y: r.y + 8, draw: () => {
        const x = r.x - g.cam.x, y = r.y - g.cam.y;
        if (x < -60 || x > VIEW.w + 60 || y < -60 || y > VIEW.h + 60) return;
        ellipse(ctx, x, y, r.r, r.r * 0.66, r.tone > 0.5 ? '#9aa5a8' : '#87939a');
        ellipse(ctx, x - r.r * 0.3, y - r.r * 0.3, r.r * 0.45, r.r * 0.3, 'rgba(255,255,255,0.35)');
      },
    });
  }
  for (const lamp of g.decor.lamps) {
    layer.push({
      y: lamp.y + 10, draw: () => {
        const x = lamp.x - g.cam.x, y = lamp.y - g.cam.y;
        if (x < -70 || x > VIEW.w + 70 || y < -90 || y > VIEW.h + 70) return;
        ctx.strokeStyle = '#4a4238'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x, y + 16); ctx.lineTo(x, y - 42); ctx.stroke();
        if (g.darkness > 0.25) {
          const glow = ctx.createRadialGradient(x, y - 48, 2, x, y - 48, 58);
          glow.addColorStop(0, 'rgba(255,214,100,0.8)'); glow.addColorStop(1, 'rgba(255,214,100,0)');
          ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y - 48, 58, 0, Math.PI * 2); ctx.fill();
        }
        ellipse(ctx, x, y - 48, 9, 11, g.darkness > 0.25 ? '#ffdf8a' : '#d8e4e8');
      },
    });
  }
  for (const a of g.animals) {
    layer.push({
      y: a.y + 14, draw: () => {
        const x = a.x - g.cam.x, y = a.y - g.cam.y;
        if (x < -70 || x > VIEW.w + 70 || y < -70 || y > VIEW.h + 70) return;
        ellipse(ctx, x + 3, y + 16, 24, 7, 'rgba(28,52,30,0.28)');
        if (a.kind === 'sheep') {
          ellipse(ctx, x, y, 24, 17, '#f4efe2');
          ellipse(ctx, x - 12, y - 8, 14, 11, '#ffffff');
          ellipse(ctx, x + 12, y - 8, 14, 11, '#ffffff');
          ellipse(ctx, x + (a.dir > 0 ? 26 : -26), y - 4, 9, 8, '#4a4238');
        } else {
          ellipse(ctx, x, y, 23, 14, '#b07a4a');
          ellipse(ctx, x + (a.dir > 0 ? 24 : -24), y - 14, 9, 8, '#b07a4a');
          ctx.strokeStyle = '#7a5636'; ctx.lineWidth = 3;
          const hx = x + (a.dir > 0 ? 27 : -27);
          ctx.beginPath(); ctx.moveTo(hx, y - 20); ctx.lineTo(hx + 8 * a.dir, y - 34); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(hx, y - 20); ctx.lineTo(hx - 4 * a.dir, y - 33); ctx.stroke();
          ctx.fillStyle = '#fff6e0'; ellipse(ctx, x - 6, y - 4, 4, 3, '#fff6e0'); ellipse(ctx, x + 7, y + 2, 4, 3, '#fff6e0');
        }
        ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        for (const lx of [-13, 12]) { ctx.beginPath(); ctx.moveTo(x + lx, y + 10); ctx.lineTo(x + lx, y + 22); ctx.stroke(); }
      },
    });
  }
  for (const npc of g.npcs) {
    layer.push({
      y: npc.y + 24,
      draw: () => {
        const x = npc.x - g.cam.x, y = npc.y - g.cam.y;
        if (x < -90 || x > VIEW.w + 90 || y < -120 || y > VIEW.h + 90) return;
        const near = Math.hypot(npc.x - g.player.x, npc.y - g.player.y) < 260;
        drawPerson(ctx, x, y, npc.color, npc.phase, npc.moving, false, near ? npc.name : '');
      },
    });
  }
  for (const v of g.vehicles) layer.push({ y: v.y + 26, draw: () => drawVehicle(ctx, g, v) });
  if (!g.drivingVehicle) {
    layer.push({
      y: g.player.y + 26,
      draw: () => drawPerson(ctx, g.player.x - g.cam.x, g.player.y - g.cam.y, '#2e7a6b', g.player.phase, g.player.moving, true, 'You · Atlas Courier'),
    });
  } else {
    layer.push({
      y: g.drivingVehicle.y + 30,
      draw: () => {
        const v = g.drivingVehicle;
        const x = v.x - g.cam.x, y = v.y - g.cam.y;
        ellipse(ctx, x, y - 34, 13, 14, '#f2c49b');
        ctx.fillStyle = '#e8b93e';
        ctx.beginPath(); ctx.arc(x, y - 38, 14, Math.PI, Math.PI * 2); ctx.fill();
        roundRect(ctx, x - 18, y - 41, 36, 6, 3); ctx.fill();
      },
    });
  }
  layer.sort((a, b) => a.y - b.y).forEach((item) => item.draw());
  drawLandmarkStructures(ctx, g);
  // Landmark name plates for whatever is on screen
  for (const l of LANDMARKS) {
    const x = l.x - g.cam.x, y = l.y - g.cam.y;
    if (x < 90 || x > VIEW.w - 90 || y < 70 || y > VIEW.h - 40) continue;
    const lift = l.id === 'lighthouse' ? 192 : l.id === 'tower' ? 238 : l.id === 'village' ? 150 : 104;
    labelPlate(ctx, Math.min(828, x), Math.max(92, y - lift), `${l.icon} ${l.name}`, 0.94);
  }
  // Birds
  ctx.strokeStyle = 'rgba(40,55,70,0.8)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (const b of g.birds) {
    const x = b.x - g.cam.x, y = b.y - g.cam.y;
    if (x < -50 || x > VIEW.w + 50 || y < -50 || y > VIEW.h + 50) continue;
    const flap = Math.sin(g.elapsed * 9 + b.phase) * 7;
    ctx.beginPath();
    ctx.moveTo(x - 16, y + flap); ctx.quadraticCurveTo(x - 5, y - 6, x, y);
    ctx.quadraticCurveTo(x + 5, y - 6, x + 16, y + flap);
    ctx.stroke();
  }
  // Drifting cloud shadows
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 977 + g.elapsed * 22) % (WORLD.w + 700)) - 350 - g.cam.x;
    const cy = ((i * 613) % WORLD.h) - g.cam.y;
    if (cx < -360 || cx > VIEW.w + 360 || cy < -220 || cy > VIEW.h + 220) continue;
    ellipse(ctx, cx, cy, 300, 110, 'rgba(30,55,60,0.13)');
    ellipse(ctx, cx + 150, cy + 36, 210, 84, 'rgba(30,55,60,0.11)');
  }
  // Particles (pickup sparkles, festival confetti, dust)
  for (const p of g.particles) {
    const x = p.x - g.cam.x, y = p.y - g.cam.y;
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ellipse(ctx, x, y, p.r, p.r, p.color);
  }
  ctx.globalAlpha = 1;
  // Day / dusk / night tint
  if (g.darkness > 0.02) {
    ctx.fillStyle = `rgba(18,26,64,${(g.darkness * 0.42).toFixed(3)})`;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    if (g.sunset > 0.02) {
      ctx.fillStyle = `rgba(255,128,64,${(g.sunset * 0.16).toFixed(3)})`;
      ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    }
  }
  if (g.raining) {
    ctx.strokeStyle = 'rgba(190,225,255,0.55)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 130; i++) {
      const x = (i * 197 + g.elapsed * 620) % (VIEW.w + 80) - 40;
      const y = (i * 311 + g.elapsed * 880) % (VIEW.h + 60) - 30;
      ctx.moveTo(x, y); ctx.lineTo(x - 7, y + 22);
    }
    ctx.stroke();
  }
  const vig = ctx.createRadialGradient(VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.42, VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(10,24,24,0.28)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}
