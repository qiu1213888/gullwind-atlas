// Heads-up display, minimap, full atlas map, and overlay panels.
import { WORLD, LANDMARKS, NODES, EDGES, RIVER, LAKE, shoreX } from './world.js';
import { VIEW, roundRect } from './render.js';

const nodeById = new Map(NODES.map((n) => [n.id, n]));
export const BUTTONS = [
  { id: 'map', label: 'Map  M', x: 972, y: 240, w: 68, h: 34 },
  { id: 'help', label: 'Help  H', x: 1046, y: 240, w: 68, h: 34 },
  { id: 'sound', label: 'Sound  N', x: 1120, y: 240, w: 70, h: 34 },
  { id: 'pause', label: 'Pause  P', x: 1196, y: 240, w: 66, h: 34 },
];
export const MINIMAP = { x: 972, y: 16, w: 290, h: 212 };

function panel(ctx, x, y, w, h, alpha = 0.82) {
  ctx.fillStyle = `rgba(20,32,30,${alpha})`;
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,225,160,0.75)'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14); ctx.stroke();
}

function wrap(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, yy); line = word; yy += lineHeight;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
  return yy;
}

function mapProject(rect) {
  return (x, y) => [rect.x + (x / WORLD.w) * rect.w, rect.y + (y / WORLD.h) * rect.h];
}

function drawMapBase(ctx, g, rect, detailed) {
  const P = mapProject(rect);
  ctx.save();
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, detailed ? 18 : 12);
  ctx.clip();
  const grad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
  grad.addColorStop(0, '#8fbc6e'); grad.addColorStop(1, '#6f9f52');
  ctx.fillStyle = grad; ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  // Sea
  ctx.beginPath();
  for (let y = 0; y <= WORLD.h; y += 120) {
    const [x, sy] = P(shoreX(y), y);
    if (y === 0) ctx.moveTo(x, sy); else ctx.lineTo(x, sy);
  }
  ctx.lineTo(rect.x + rect.w, rect.y + rect.h);
  ctx.lineTo(rect.x + rect.w, rect.y);
  ctx.closePath();
  ctx.fillStyle = '#3f8fb8'; ctx.fill();
  ctx.strokeStyle = '#f2e2ac'; ctx.lineWidth = detailed ? 7 : 4; ctx.stroke();
  // Lake and river
  const [lx, ly] = P(LAKE.x, LAKE.y);
  ctx.fillStyle = '#5aa7c9';
  ctx.beginPath();
  ctx.ellipse(lx, ly, (LAKE.rx / WORLD.w) * rect.w, (LAKE.ry / WORLD.h) * rect.h, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5aa7c9'; ctx.lineWidth = detailed ? 15 : 8; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  RIVER.forEach((p, i) => { const [x, y] = P(p.x, p.y); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
  ctx.stroke();
  // Mountains
  ctx.fillStyle = 'rgba(125,139,150,0.9)';
  for (const [mx, my, s] of [[1980, 330, 1], [2320, 300, 0.85], [1660, 300, 0.75], [330, 330, 0.8]]) {
    const [x, y] = P(mx, my);
    const w = (detailed ? 66 : 34) * s, h = (detailed ? 52 : 27) * s;
    ctx.beginPath(); ctx.moveTo(x - w / 2, y + h / 2); ctx.lineTo(x, y - h / 2); ctx.lineTo(x + w / 2, y + h / 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(x - w * 0.16, y - h * 0.18); ctx.lineTo(x, y - h / 2); ctx.lineTo(x + w * 0.16, y - h * 0.18); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(125,139,150,0.9)';
  }
  // Roads
  ctx.strokeStyle = '#e8d5a0'; ctx.lineWidth = detailed ? 7 : 4;
  for (const [a, b] of EDGES) {
    const A = nodeById.get(a), B = nodeById.get(b);
    const [ax, ay] = P(A.x, A.y), [bx, by] = P(B.x, B.y);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  }
  // Quest route
  if (g.route && g.route.length > 1) {
    ctx.strokeStyle = '#ffd83e'; ctx.lineWidth = detailed ? 6 : 4;
    ctx.setLineDash(detailed ? [10, 8] : [6, 5]);
    ctx.lineDashOffset = -g.elapsed * 30;
    ctx.beginPath();
    g.route.forEach((p, i) => { const [x, y] = P(p.x, p.y); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
    ctx.stroke(); ctx.setLineDash([]);
  }
  // Landmarks
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const l of LANDMARKS) {
    const [x, y] = P(l.x, l.y);
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath(); ctx.arc(x, y, detailed ? 7 : 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 2; ctx.stroke();
    if (detailed) {
      ctx.font = '700 19px Georgia, serif';
      const w = ctx.measureText(l.name).width + 16;
      const lx2 = Math.max(rect.x + w / 2 + 4, Math.min(rect.x + rect.w - w / 2 - 4, x));
      ctx.fillStyle = 'rgba(20,32,30,0.82)';
      roundRect(ctx, lx2 - w / 2, y - 34, w, 26, 7); ctx.fill();
      ctx.fillStyle = '#ffedbe'; ctx.fillText(l.name, lx2, y - 20);
    } else if (['village', 'lighthouse', 'port', 'tower'].includes(l.id)) {
      ctx.font = '700 12.5px Georgia, serif';
      const w = ctx.measureText(l.short).width + 10;
      const lx2 = Math.max(rect.x + w / 2 + 2, Math.min(rect.x + rect.w - w / 2 - 2, x));
      const ly = y < rect.y + 64 ? y + 8 : y - 24;
      ctx.fillStyle = 'rgba(20,32,30,0.78)';
      roundRect(ctx, lx2 - w / 2, ly, w, 19, 5); ctx.fill();
      ctx.fillStyle = '#ffedbe'; ctx.fillText(l.short, lx2, ly + 10);
    }
  }
  // Target star
  if (g.target) {
    const [tx, ty] = P(g.target.x, g.target.y);
    const r = (detailed ? 17 : 12) + Math.sin(g.elapsed * 4) * 2.5;
    ctx.fillStyle = '#ffd83e';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.45 : r;
      const x = tx + Math.cos(a) * rr, y = ty + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 2; ctx.stroke();
  }
  // Player arrow
  const [px, py] = P(g.player.x, g.player.y);
  ctx.save(); ctx.translate(px, py); ctx.rotate(g.player.angle);
  ctx.fillStyle = '#e03a2e';
  ctx.beginPath();
  const s = detailed ? 15 : 11;
  ctx.moveTo(s, 0); ctx.lineTo(-s * 0.75, -s * 0.62); ctx.lineTo(-s * 0.4, 0); ctx.lineTo(-s * 0.75, s * 0.62);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.restore();
  if (detailed) {
    ctx.font = '900 18px Georgia, serif';
    ctx.fillStyle = 'rgba(20,32,30,0.85)';
    const w = 58;
    roundRect(ctx, px - w / 2, py + 16, w, 25, 7); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.fillText('YOU', px, py + 29);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,225,160,0.9)'; ctx.lineWidth = detailed ? 3.5 : 2.5;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, detailed ? 18 : 12); ctx.stroke();
}

export function drawMinimap(ctx, g) {
  drawMapBase(ctx, g, MINIMAP, false);
  ctx.fillStyle = 'rgba(20,32,30,0.85)';
  roundRect(ctx, MINIMAP.x + 8, MINIMAP.y + 8, 158, 26, 7); ctx.fill();
  ctx.fillStyle = '#ffedbe'; ctx.font = '900 14px Georgia, serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('✦ GULLWIND VALLEY', MINIMAP.x + 16, MINIMAP.y + 22);
  ctx.fillStyle = 'rgba(20,32,30,0.85)';
  ctx.beginPath(); ctx.arc(MINIMAP.x + MINIMAP.w - 24, MINIMAP.y + 24, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd83e'; ctx.font = '900 16px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('N', MINIMAP.x + MINIMAP.w - 24, MINIMAP.y + 25);
}

export function drawFullMap(ctx, g) {
  ctx.fillStyle = 'rgba(10,20,26,0.72)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const rect = { x: 150, y: 58, w: 980, h: 604 };
  panel(ctx, rect.x - 18, rect.y - 44, rect.w + 36, rect.h + 76, 0.94);
  ctx.fillStyle = '#ffedbe'; ctx.font = '900 30px Georgia, serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('✦ The Gullwind Atlas', rect.x, rect.y - 24);
  ctx.font = '700 18px Georgia, serif'; ctx.textAlign = 'right';
  ctx.fillText('Gold route = your quest road · ★ = objective · M / Esc to close', rect.x + rect.w, rect.y - 24);
  drawMapBase(ctx, g, rect, true);
}

function compass(ctx, g) {
  const x = VIEW.w / 2 - 190, y = 16, w = 380, h = 40;
  panel(ctx, x, y, w, h, 0.78);
  const heading = ((g.player.angle * 180) / Math.PI + 90 + 360) % 360;
  const points = [[0, 'N'], [45, 'NE'], [90, 'E'], [135, 'SE'], [180, 'S'], [225, 'SW'], [270, 'W'], [315, 'NW']];
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const [deg, name] of points) {
    let rel = ((deg - heading + 540) % 360) - 180;
    if (Math.abs(rel) > 82) continue;
    const px = VIEW.w / 2 + rel * 2.05;
    ctx.fillStyle = name === 'N' ? '#ffd83e' : '#e8f0e2';
    ctx.font = `900 ${name.length === 1 ? 21 : 16}px Georgia, serif`;
    ctx.fillText(name, px, y + 21);
  }
  if (g.target) {
    const bearing = ((Math.atan2(g.target.y - g.player.y, g.target.x - g.player.x) * 180) / Math.PI + 90 + 360) % 360;
    let rel = ((bearing - heading + 540) % 360) - 180;
    rel = Math.max(-84, Math.min(84, rel));
    const px = VIEW.w / 2 + rel * 2.05;
    ctx.fillStyle = '#ffd83e';
    ctx.beginPath(); ctx.moveTo(px, y + 5); ctx.lineTo(px + 8, y + 16); ctx.lineTo(px - 8, y + 16); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(VIEW.w / 2, y + h - 3); ctx.lineTo(VIEW.w / 2 - 7, y + h - 13); ctx.lineTo(VIEW.w / 2 + 7, y + h - 13); ctx.closePath(); ctx.fill();
}

export function drawHUD(ctx, g) {
  // Quest card
  panel(ctx, 16, 16, 392, g.stage ? 158 : 118, 0.84);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd83e'; ctx.font = '900 16px Georgia, serif';
  ctx.fillText(g.stage ? `★ QUEST ${g.stageIdx + 1} OF 6` : '★ FESTIVAL COMPLETE', 34, 44);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 27px Georgia, serif';
  ctx.fillText(g.stage ? g.stage.title : 'Free Roam — the valley is yours', 34, 76);
  ctx.fillStyle = '#eaf3e2'; ctx.font = '19px Georgia, serif';
  if (g.stage) {
    const endY = wrap(ctx, g.stage.text, 34, 104, 356, 24);
    ctx.fillStyle = '#ffedbe'; ctx.font = '700 18px Georgia, serif';
    const dist = g.target ? Math.round(Math.hypot(g.target.x - g.player.x, g.target.y - g.player.y) / 10) : 0;
    const progress = g.stage.kind === 'collect' ? `  ·  ${g.collected.size} / ${g.stage.items.length} gathered` : '';
    ctx.fillText(`→ ${g.stage.place} · ${dist} m${progress}`, 34, Math.min(endY + 30, 162));
  } else {
    wrap(ctx, 'Every lantern is lit. Roam, drive, talk, and enjoy dusk. R restarts the errands.', 34, 104, 356, 24);
  }
  compass(ctx, g);
  drawMinimap(ctx, g);
  // Buttons
  for (const b of BUTTONS) {
    panel(ctx, b.x, b.y, b.w, b.h, 0.8);
    ctx.fillStyle = (b.id === 'sound' && g.muted) || (b.id === 'pause' && g.paused) ? '#ff9a8a' : '#ffedbe';
    ctx.font = '700 14.5px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(b.id === 'sound' && g.muted ? 'Muted  N' : b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  }
  // Status card, bottom left
  panel(ctx, 16, VIEW.h - 118, 330, 102, 0.82);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffffff'; ctx.font = '900 21px Georgia, serif';
  const mode = g.drivingVehicle ? `Driving · ${g.drivingVehicle.name}` : 'On foot · Atlas Courier';
  ctx.fillText(mode, 34, VIEW.h - 90);
  ctx.font = '700 17px Georgia, serif'; ctx.fillStyle = '#ffedbe';
  const speed = Math.round(Math.abs(g.speedNow) / 10);
  ctx.fillText(`${speed} m/s   ·   ${g.coins} coins   ·   ${g.clockText} ${g.raining ? '· rain' : ''}`, 34, VIEW.h - 52);
  ctx.fillStyle = '#cfe3c8'; ctx.font = '16px Georgia, serif';
  ctx.fillText(`Now in ${g.placeText}`, 34, VIEW.h - 28);
  // Stamina / speed bar
  const ratio = g.drivingVehicle ? Math.min(1, Math.abs(g.speedNow) / g.drivingVehicle.topSpeed) : g.stamina;
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  roundRect(ctx, 118, VIEW.h - 80, 208, 12, 6); ctx.fill();
  ctx.fillStyle = g.drivingVehicle ? '#ffb13e' : '#7fe8a8';
  if (ratio > 0.02) { roundRect(ctx, 118, VIEW.h - 80, 208 * ratio, 12, 6); ctx.fill(); }
  ctx.fillStyle = '#eaf3e2'; ctx.font = '700 12px Georgia, serif'; ctx.textAlign = 'right';
  ctx.fillText(g.drivingVehicle ? 'SPEED' : 'STAMINA', 110, VIEW.h - 69);
  // Controls, bottom right
  panel(ctx, VIEW.w - 356, VIEW.h - 76, 340, 60, 0.72);
  ctx.fillStyle = '#eaf3e2'; ctx.font = '16.5px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('WASD move · Shift sprint · E interact / vehicle', VIEW.w - 186, VIEW.h - 50);
  ctx.fillText('M atlas · H help · N sound · P pause · R restart', VIEW.w - 186, VIEW.h - 27);
  // Prompt
  if (g.prompt) {
    ctx.font = '900 22px Georgia, serif';
    const w = ctx.measureText(g.prompt).width + 52;
    panel(ctx, VIEW.w / 2 - w / 2, VIEW.h - 132, w, 48, 0.9);
    ctx.fillStyle = '#ffd83e'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(g.prompt, VIEW.w / 2, VIEW.h - 107);
  }
  // Toast
  if (g.toast && g.toastUntil > g.elapsed) {
    ctx.font = '700 20px Georgia, serif';
    const w = Math.min(880, ctx.measureText(g.toast).width + 56);
    panel(ctx, VIEW.w / 2 - w / 2, VIEW.h - 196, w, 50, 0.9);
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(g.toast, VIEW.w / 2, VIEW.h - 170);
  }
  // Discovered banner
  if (g.banner && g.bannerUntil > g.elapsed) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20,32,30,0.55)';
    roundRect(ctx, VIEW.w / 2 - 270, 188, 540, 74, 16); ctx.fill();
    ctx.fillStyle = '#ffd83e'; ctx.font = '900 14px Georgia, serif';
    ctx.fillText('✦  DISCOVERED  ✦', VIEW.w / 2, 214);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 32px Georgia, serif';
    ctx.fillText(g.banner, VIEW.w / 2, 248);
  }
}

export function drawTitle(ctx, g) {
  ctx.fillStyle = 'rgba(12,24,30,0.42)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, 290, 104, 700, 512, 0.92);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd83e'; ctx.font = '900 19px Georgia, serif';
  ctx.fillText('✦  AN OPEN-WORLD DELIVERY ADVENTURE  ✦', VIEW.w / 2, 160);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 66px Georgia, serif';
  ctx.fillText('The Gullwind Atlas', VIEW.w / 2, 230);
  ctx.fillStyle = '#eaf3e2'; ctx.font = '22px Georgia, serif';
  wrap(ctx, 'Cross a whole valley on foot, by bicycle and by post buggy: village, bridge, tower, peak, falls, lighthouse and quay — one festival errand chain, ten named landmarks, and a gold route that always follows the roads.', VIEW.w / 2 - 300, 282, 600, 31);
  ctx.font = '700 20px Georgia, serif'; ctx.fillStyle = '#ffedbe';
  ctx.fillText('WASD / arrows move · Shift sprint · E interact & drive', VIEW.w / 2, 430);
  ctx.fillText('M atlas map · H help · N sound · P pause · R restart', VIEW.w / 2, 462);
  const pulse = 1 + Math.sin(g.elapsed * 4) * 0.025;
  ctx.save(); ctx.translate(VIEW.w / 2, 536); ctx.scale(pulse, pulse);
  ctx.fillStyle = '#c23b2e';
  roundRect(ctx, -170, -34, 340, 68, 16); ctx.fill();
  ctx.strokeStyle = '#ffd83e'; ctx.lineWidth = 3;
  roundRect(ctx, -170, -34, 340, 68, 16); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.font = '900 30px Georgia, serif'; ctx.textBaseline = 'middle';
  ctx.fillText('▶  Start the errands', 0, 2);
  ctx.restore();
  ctx.font = '16px Georgia, serif'; ctx.fillStyle = '#cfe3c8';
  ctx.fillText('Click Start or press Enter · sound begins after your first click or key', VIEW.w / 2, 592);
}

export function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(10,20,26,0.68)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, 330, 92, 620, 536, 0.95);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff'; ctx.font = '900 38px Georgia, serif';
  ctx.fillText('How to roam Gullwind', 386, 158);
  const lines = [
    ['Move', 'WASD or arrow keys; Shift sprints and drains stamina.'],
    ['Interact', 'E picks up, delivers, talks — and hops in or out of vehicles.'],
    ['Drive', 'W / S throttle and brake, A / D steer. Roads are fastest.'],
    ['Route', 'The gold dashed line follows real roads to your objective.'],
    ['Atlas', 'M opens the full map. The minimap always shows the valley.'],
    ['World', 'Day turns to dusk; rain comes and goes; lamps light at night.'],
    ['People', 'Walk up to named folk and press E to hear their news.'],
    ['Finish', 'Six errands light the festival. Then roam freely, or R.'],
  ];
  ctx.font = '20px Georgia, serif';
  lines.forEach(([k, v], i) => {
    const y = 208 + i * 44;
    ctx.fillStyle = '#ffd83e'; ctx.font = '900 20px Georgia, serif';
    ctx.fillText(k, 386, y);
    ctx.fillStyle = '#eaf3e2'; ctx.font = '20px Georgia, serif';
    ctx.fillText(v, 500, y);
  });
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffedbe'; ctx.font = '700 19px Georgia, serif';
  ctx.fillText('H or Esc closes this help', VIEW.w / 2, 592);
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(10,20,26,0.55)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, 440, 252, 400, 216, 0.94);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff'; ctx.font = '900 46px Georgia, serif';
  ctx.fillText('Paused', VIEW.w / 2, 332);
  ctx.fillStyle = '#ffedbe'; ctx.font = '700 20px Georgia, serif';
  ctx.fillText('P or Esc to keep roaming', VIEW.w / 2, 384);
  ctx.fillText('R restarts the festival errands', VIEW.w / 2, 418);
}

export function drawComplete(ctx, g) {
  panel(ctx, 340, 176, 600, 368, 0.94);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd83e'; ctx.font = '900 20px Georgia, serif';
  ctx.fillText('✦  FESTIVAL LIT  ✦', VIEW.w / 2, 232);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 48px Georgia, serif';
  ctx.fillText('The valley glows!', VIEW.w / 2, 292);
  ctx.fillStyle = '#eaf3e2'; ctx.font = '22px Georgia, serif';
  wrap(ctx, `Six errands done, ${g.coins} coins earned, ${g.discovered.size} of 10 landmarks discovered, in ${g.elapsedText}. The lanterns of Bramblewick are lit with tide-glass and ember.`, VIEW.w / 2 - 250, 344, 500, 31);
  ctx.fillStyle = '#ffedbe'; ctx.font = '700 21px Georgia, serif';
  ctx.fillText('Enter / click — keep roaming freely', VIEW.w / 2, 470);
  ctx.fillText('R — run the errands again', VIEW.w / 2, 504);
}
