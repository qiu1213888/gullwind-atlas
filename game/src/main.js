// The Gullwind Atlas — game state, movement, vehicles, quests, input.
// A complete open world: walk or drive anywhere in the valley, follow the
// gold road-route through six festival errands, discover ten landmarks.
import { WORLD, LANDMARKS, buildDecor, routeTo, distToRoad, inRiver, inLake, inSea, seeded } from './world.js';
import { STAGES, NPCS, VEHICLES, stageTarget, placeName } from './quests.js';
import { VIEW, drawWorld } from './render.js';
import { BUTTONS, drawHUD, drawFullMap, drawTitle, drawHelp, drawPause, drawComplete } from './hud.js';
import { SoundBank } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sound = new SoundBank();
const params = new URLSearchParams(location.search);
const shot = params.get('shot') || '';

function freshAnimals() {
  const rnd = seeded(777);
  const animals = [];
  for (let i = 0; i < 14; i++) {
    animals.push({
      kind: i < 9 ? 'sheep' : 'deer',
      x: 820 + rnd() * 700, y: 1850 + rnd() * 420,
      homeX: 820 + rnd() * 700, homeY: 1850 + rnd() * 420,
      dir: rnd() > 0.5 ? 1 : -1, phase: rnd() * 9, tx: 0, ty: 0, wait: rnd() * 3,
    });
  }
  animals.forEach((a) => { a.homeX = a.x; a.homeY = a.y; a.tx = a.x; a.ty = a.y; });
  return animals;
}

function freshState() {
  return {
    decor: buildDecor(),
    player: { x: 700, y: 1835, angle: -Math.PI / 2, phase: 0, moving: false },
    vehicles: VEHICLES.map((v) => ({ ...v, speed: 0 })),
    drivingVehicle: null,
    npcs: NPCS.map((n) => ({ ...n, phase: Math.random() * 6, moving: false, tx: n.x, ty: n.y, wait: 1 + Math.random() * 3 })),
    animals: freshAnimals(),
    birds: Array.from({ length: 9 }, (_, i) => ({
      x: 400 + i * 360, y: 300 + (i % 4) * 420, vx: 46 + (i % 3) * 14, phase: i * 1.7,
    })),
    particles: [],
    cam: { x: 60, y: 1280 },
    stageIdx: 0, collected: new Set(), coins: 0,
    discovered: new Set(['village']),
    mode: 'title', paused: false, help: false, mapOpen: false, muted: false,
    elapsed: 0, playTime: 0, timeOfDay: 0.34, darkness: 0, sunset: 0,
    raining: false, rainTimer: 95, stamina: 1, speedNow: 0,
    prompt: '', toast: '', toastUntil: 0, banner: '', bannerUntil: 0,
    route: [], target: null, routeTimer: 0,
    festivalLit: false, completeShown: false,
    placeText: 'Bramblewick Village', clockText: 'Morning',
    elapsedText: '0:00',
    keys: new Set(), interactQueued: false,
  };
}

let g = freshState();

function stage() { return STAGES[g.stageIdx] || null; }
function toast(text, seconds = 4.2) { g.toast = text; g.toastUntil = g.elapsed + seconds; }
function burst(x, y, colors, n = 26, power = 130) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.sin(i * 7.3) * 0.4;
    g.particles.push({
      x, y, vx: Math.cos(a) * power * (0.4 + (i % 5) / 6), vy: Math.sin(a) * power * 0.7 - 60,
      r: 3 + (i % 4), color: colors[i % colors.length], life: 1,
    });
  }
}

function refreshRoute() {
  const s = stage();
  g.target = s ? stageTarget(s, g.collected) : null;
  if (g.target) {
    // For collect stages, aim at the nearest remaining pickup.
    if (s.kind === 'collect') {
      let best = null, bd = Infinity;
      s.items.forEach((item, i) => {
        if (g.collected.has(i)) return;
        const d = Math.hypot(item.x - g.player.x, item.y - g.player.y);
        if (d < bd) { bd = d; best = item; }
      });
      if (best) g.target = best;
    }
    g.route = routeTo(g.player.x, g.player.y, g.target.x, g.target.y);
  } else {
    g.route = [];
  }
}

function completeStage() {
  const s = stage();
  if (!s) return;
  g.coins += s.reward || 0;
  toast(s.done, 5.2);
  burst(g.player.x, g.player.y - 30, ['#ffd83e', '#7fe8dc', '#e88bb0', '#ffffff'], 34, 170);
  if (s.reward) sound.questDone(); else sound.pickup();
  g.stageIdx += 1;
  g.collected = new Set();
  if (g.stageIdx >= STAGES.length) {
    g.festivalLit = true;
    g.mode = 'complete';
    g.completeShown = true;
    sound.bell();
    setTimeout(() => sound.questDone(), 450);
    burst(g.player.x, g.player.y - 90, ['#ffd83e', '#ff8a3e', '#7fe8dc', '#e88bb0', '#ffffff'], 70, 260);
  }
  refreshRoute();
}

function nearestVehicle() {
  let best = null, bd = 120;
  for (const v of g.vehicles) {
    const d = Math.hypot(v.x - g.player.x, v.y - g.player.y);
    if (d < bd) { bd = d; best = v; }
  }
  return best;
}
function nearestNpc() {
  let best = null, bd = 96;
  for (const n of g.npcs) {
    const d = Math.hypot(n.x - g.player.x, n.y - g.player.y);
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}

function interact() {
  const s = stage();
  if (g.drivingVehicle) {
    const v = g.drivingVehicle;
    // Still allow delivery from the saddle / driver seat.
    if (s && s.kind === 'interact' && g.target &&
        Math.hypot(g.target.x - g.player.x, g.target.y - g.player.y) < 150) {
      completeStage();
      return;
    }
    g.drivingVehicle = null;
    v.speed = 0;
    g.player.x = v.x + Math.cos(v.angle + Math.PI / 2) * 62;
    g.player.y = v.y + Math.sin(v.angle + Math.PI / 2) * 62;
    sound.door();
    toast(`You hop off the ${v.name}.`, 2.4);
    refreshRoute();
    return;
  }
  if (s && s.kind === 'interact' && g.target &&
      Math.hypot(g.target.x - g.player.x, g.target.y - g.player.y) < 120) {
    completeStage();
    return;
  }
  const v = nearestVehicle();
  if (v) {
    g.drivingVehicle = v;
    g.player.x = v.x; g.player.y = v.y; g.player.angle = v.angle;
    sound.door();
    toast(`Driving the ${v.name} — W/S throttle, A/D steer, E to hop off.`, 3.6);
    refreshRoute();
    return;
  }
  const npc = nearestNpc();
  if (npc) {
    toast(`${npc.name}: “${npc.line}”`, 4.6);
    sound.pickup();
    return;
  }
  sound.denied();
}

function blockedAt(x, y, driving) {
  if (x < 50 || y < 50 || x > WORLD.w - 40 || y > WORLD.h - 40) return true;
  if (inSea(x, y)) return true;
  if (driving && (inRiver(x, y) || inLake(x, y))) {
    // The bridge deck and shallow ford near the falls stay drivable.
    const onBridge = Math.hypot(x - 1720, y - 1310) < 190 && distToRoad(x, y) < 46;
    if (!onBridge) return true;
  }
  for (const h of g.decor.houses) {
    if (Math.abs(x - h.x) < h.w / 2 + 14 && Math.abs(y - h.y) < h.h / 2 + 22) return true;
  }
  return false;
}

function tryMove(entity, nx, ny, driving) {
  if (!blockedAt(nx, ny, driving)) { entity.x = nx; entity.y = ny; return true; }
  if (!blockedAt(nx, entity.y, driving)) { entity.x = nx; return true; }
  if (!blockedAt(entity.x, ny, driving)) { entity.y = ny; return true; }
  return false;
}

function updatePlayer(dt) {
  const k = g.keys;
  const up = k.has('KeyW') || k.has('ArrowUp');
  const down = k.has('KeyS') || k.has('ArrowDown');
  const left = k.has('KeyA') || k.has('ArrowLeft');
  const right = k.has('KeyD') || k.has('ArrowRight');
  if (g.drivingVehicle) {
    const v = g.drivingVehicle;
    const onRoad = distToRoad(v.x, v.y) < 40;
    const top = v.topSpeed * (onRoad ? 1 : 0.55) * (g.raining ? 0.88 : 1);
    if (up) v.speed += v.accel * dt;
    else if (down) v.speed -= (v.speed > 8 ? 520 : v.accel * 0.55) * dt;
    else v.speed -= v.speed * 0.55 * dt;
    v.speed = Math.max(-top * 0.36, Math.min(top, v.speed));
    if (Math.abs(v.speed) < 2 && !up && !down) v.speed = 0;
    const steer = (left ? -1 : 0) + (right ? 1 : 0);
    if (steer && Math.abs(v.speed) > 4) {
      v.angle += steer * 2.05 * dt * Math.sign(v.speed) * Math.min(1, Math.abs(v.speed) / 130);
    }
    const nx = v.x + Math.cos(v.angle) * v.speed * dt;
    const ny = v.y + Math.sin(v.angle) * v.speed * dt;
    if (!tryMove(v, nx, ny, true)) v.speed *= 0.35;
    g.player.x = v.x; g.player.y = v.y; g.player.angle = v.angle;
    g.player.moving = Math.abs(v.speed) > 6;
    g.speedNow = v.speed;
    if (Math.abs(v.speed) > 190 && Math.random() < dt * 14) {
      g.particles.push({
        x: v.x - Math.cos(v.angle) * 48, y: v.y - Math.sin(v.angle) * 48 + 14,
        vx: -Math.cos(v.angle) * 40, vy: -26, r: 5, color: 'rgba(216,192,138,0.8)', life: 0.7,
      });
    }
    sound.setEngine(Math.min(1, Math.abs(v.speed) / v.topSpeed), true);
  } else {
    sound.setEngine(0, false);
    let dx = (right ? 1 : 0) - (left ? 1 : 0);
    let dy = (down ? 1 : 0) - (up ? 1 : 0);
    const len = Math.hypot(dx, dy);
    g.player.moving = len > 0;
    if (len > 0) {
      dx /= len; dy /= len;
      const sprint = (k.has('ShiftLeft') || k.has('ShiftRight')) && g.stamina > 0.04;
      let speed = sprint ? 318 : 205;
      if (inRiver(g.player.x, g.player.y) || inLake(g.player.x, g.player.y)) speed *= 0.52;
      if (distToRoad(g.player.x, g.player.y) < 40) speed *= 1.12;
      g.stamina = Math.max(0, Math.min(1, g.stamina + (sprint ? -dt * 0.24 : dt * 0.16)));
      const targetAngle = Math.atan2(dy, dx);
      let turn = targetAngle - g.player.angle;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      g.player.angle += turn * Math.min(1, dt * 14);
      tryMove(g.player, g.player.x + dx * speed * dt, g.player.y + dy * speed * dt, false);
      g.player.phase += dt * (sprint ? 13 : 9.5);
      g.speedNow = speed;
      if ((inRiver(g.player.x, g.player.y) || inLake(g.player.x, g.player.y)) && Math.random() < dt * 3) sound.splash();
    } else {
      g.speedNow = 0;
      g.stamina = Math.min(1, g.stamina + dt * 0.2);
    }
  }
  // Collect pickups by walking / riding over them.
  const s = stage();
  if (s && s.kind === 'collect') {
    s.items.forEach((item, i) => {
      if (g.collected.has(i)) return;
      if (Math.hypot(item.x - g.player.x, item.y - g.player.y) < 62) {
        g.collected.add(i);
        sound.collect(g.collected.size);
        burst(item.x, item.y - 16, ['#ffd83e', '#7fe8dc', '#ffffff'], 22, 120);
        toast(`${s.itemName} gathered — ${g.collected.size} of ${s.items.length}.`, 2.8);
        if (g.collected.size >= s.items.length) completeStage();
        else refreshRoute();
      }
    });
  }
  // Discover landmarks.
  for (const l of LANDMARKS) {
    if (!g.discovered.has(l.id) && Math.hypot(l.x - g.player.x, l.y - g.player.y) < 330) {
      g.discovered.add(l.id);
      g.banner = l.name;
      g.bannerUntil = g.elapsed + 3.4;
      g.coins += 5;
      sound.collect(3);
    }
  }
  // Prompt text
  const v = g.drivingVehicle;
  if (s && s.kind === 'interact' && g.target &&
      Math.hypot(g.target.x - g.player.x, g.target.y - g.player.y) < (v ? 150 : 120)) {
    g.prompt = `E — ${s.verb}`;
  } else if (v) {
    g.prompt = Math.abs(v.speed) < 30 ? `E — hop off the ${v.name}` : '';
  } else {
    const nearV = nearestVehicle();
    const npc = nearestNpc();
    if (nearV) g.prompt = `E — ride the ${nearV.name}`;
    else if (npc) g.prompt = `E — talk to ${npc.name}`;
    else g.prompt = '';
  }
}

function updateAmbient(dt) {
  for (const npc of g.npcs) {
    npc.wait -= dt;
    const d = Math.hypot(npc.tx - npc.x, npc.ty - npc.y);
    if (d < 8) {
      npc.moving = false;
      if (npc.wait <= 0) {
        npc.tx = npc.home[0] + (Math.random() - 0.5) * 190;
        npc.ty = npc.home[1] + (Math.random() - 0.5) * 150;
        npc.wait = 2 + Math.random() * 4;
      }
    } else {
      npc.moving = true;
      npc.phase += dt * 8;
      npc.x += ((npc.tx - npc.x) / d) * 52 * dt;
      npc.y += ((npc.ty - npc.y) / d) * 52 * dt;
    }
  }
  for (const a of g.animals) {
    a.wait -= dt;
    const d = Math.hypot(a.tx - a.x, a.ty - a.y);
    if (d < 10) {
      if (a.wait <= 0) {
        a.tx = a.homeX + (Math.random() - 0.5) * 420;
        a.ty = a.homeY + (Math.random() - 0.5) * 300;
        a.wait = 1.5 + Math.random() * 4;
        a.dir = a.tx >= a.x ? 1 : -1;
      }
    } else {
      a.phase += dt * 6;
      a.x += ((a.tx - a.x) / d) * 38 * dt;
      a.y += ((a.ty - a.y) / d) * 38 * dt;
      a.dir = a.tx >= a.x ? 1 : -1;
    }
  }
  for (const b of g.birds) {
    b.x += b.vx * dt;
    b.y += Math.sin(g.elapsed * 0.9 + b.phase) * 18 * dt;
    if (b.x > WORLD.w + 120) { b.x = -120; b.y = 240 + (b.phase * 173) % 1900; }
  }
  if (Math.random() < dt * 0.14 && !g.raining) sound.bird();
  g.particles = g.particles.filter((p) => {
    p.life -= dt * 0.9;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += 190 * dt; p.vx *= (1 - dt * 1.4);
    return p.life > 0;
  });
}

function updateClock(dt) {
  if (!shot) g.timeOfDay = (g.timeOfDay + dt / 420) % 1; // a valley day ≈ 7 minutes
  const t = g.timeOfDay;
  // 0 dawn, 0.5 noon-ish, 0.78 sunset, 1 night wrapping to dawn
  g.darkness = t < 0.62 ? 0 : t < 0.84 ? (t - 0.62) / 0.22 : 1 - Math.max(0, (t - 0.96) / 0.04) * 0;
  if (t >= 0.96) g.darkness = 1 - (t - 0.96) / 0.04 * 0.55;
  g.sunset = Math.max(0, 1 - Math.abs(t - 0.76) / 0.13);
  g.clockText = t < 0.18 ? 'Morning' : t < 0.45 ? 'Midday' : t < 0.66 ? 'Afternoon'
    : t < 0.84 ? 'Golden dusk' : 'Lantern night';
  g.rainTimer -= dt;
  if (g.rainTimer <= 0 && !shot) {
    g.raining = !g.raining;
    g.rainTimer = g.raining ? 38 : 110 + Math.random() * 70;
    if (g.raining) toast('A soft rain crosses the valley. Roads get slick.', 3.4);
  }
}

function update(dt) {
  g.elapsed += dt;
  const frozen = g.paused || g.help || g.mapOpen || g.mode === 'title';
  if (!frozen) {
    g.playTime += dt;
    updatePlayer(dt);
    updateAmbient(dt);
    updateClock(dt);
    g.routeTimer -= dt;
    if (g.routeTimer <= 0) { refreshRoute(); g.routeTimer = 0.6; }
  } else if (g.mode === 'title') {
    updateAmbient(dt * 0.6);
    g.timeOfDay = 0.36; g.darkness = 0; g.sunset = 0.15;
  }
  // Camera follows with a look-ahead toward travel.
  const lookX = g.drivingVehicle ? Math.cos(g.player.angle) * 120 : 0;
  const lookY = g.drivingVehicle ? Math.sin(g.player.angle) * 80 : 0;
  const tx = Math.max(0, Math.min(WORLD.w - VIEW.w, g.player.x + lookX - VIEW.w / 2));
  const ty = Math.max(0, Math.min(WORLD.h - VIEW.h, g.player.y + lookY - VIEW.h / 2));
  const ease = shot ? 1 : Math.min(1, dt * 4.2);
  g.cam.x += (tx - g.cam.x) * ease;
  g.cam.y += (ty - g.cam.y) * ease;
  g.placeText = placeName(g.player.x, g.player.y);
  const mins = Math.floor(g.playTime / 60), secs = Math.floor(g.playTime % 60);
  g.elapsedText = `${mins}:${String(secs).padStart(2, '0')}`;
  g.stage = stage();
}

function draw() {
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  drawWorld(ctx, g);
  if (g.mode !== 'title') drawHUD(ctx, g);
  if (g.mapOpen) drawFullMap(ctx, g);
  if (g.help) drawHelp(ctx);
  if (g.paused && !g.help && !g.mapOpen) drawPause(ctx);
  if (g.mode === 'title') drawTitle(ctx, g);
  if (g.mode === 'complete') drawComplete(ctx, g);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

function startGame() {
  sound.unlock();
  if (g.mode === 'title') {
    g.mode = 'playing';
    toast('First errand: collect the festival parcel in Bramblewick.', 4.4);
    refreshRoute();
  } else if (g.mode === 'complete') {
    g.mode = 'playing';
    toast('Free roam — the whole valley is yours.', 3.6);
  }
}

function restart() {
  const keepMode = 'playing';
  g = freshState();
  g.mode = keepMode;
  g.muted = sound.muted;
  refreshRoute();
  toast('A fresh morning in Bramblewick. The parcel waits.', 3.6);
}

window.addEventListener('keydown', (ev) => {
  const code = ev.code;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) ev.preventDefault();
  sound.unlock();
  if (ev.repeat) { g.keys.add(code); return; }
  g.keys.add(code);
  if (g.mode === 'title' && (code === 'Enter' || code === 'Space')) { startGame(); return; }
  if (g.mode === 'complete' && (code === 'Enter' || code === 'Space')) { startGame(); return; }
  if (code === 'KeyM') { g.mapOpen = !g.mapOpen; sound.pickup(); return; }
  if (code === 'KeyH') { g.help = !g.help; return; }
  if (code === 'KeyN') {
    g.muted = !g.muted; sound.setMuted(g.muted);
    toast(g.muted ? 'Sound off.' : 'Sound on.', 1.8);
    return;
  }
  if (code === 'KeyP') { g.paused = !g.paused; return; }
  if (code === 'Escape') {
    if (g.mapOpen) g.mapOpen = false;
    else if (g.help) g.help = false;
    else if (g.mode === 'playing') g.paused = !g.paused;
    return;
  }
  if (code === 'KeyR' && g.mode !== 'title') { restart(); return; }
  if (code === 'KeyE' && g.mode === 'playing' && !g.paused && !g.help && !g.mapOpen) interact();
});
window.addEventListener('keyup', (ev) => g.keys.delete(ev.code));
window.addEventListener('blur', () => g.keys.clear());

canvas.addEventListener('pointerdown', (ev) => {
  sound.unlock();
  const rect = canvas.getBoundingClientRect();
  const x = ((ev.clientX - rect.left) / rect.width) * VIEW.w;
  const y = ((ev.clientY - rect.top) / rect.height) * VIEW.h;
  if (g.mode === 'title') { startGame(); return; }
  if (g.mode === 'complete') { startGame(); return; }
  for (const b of BUTTONS) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      if (b.id === 'map') g.mapOpen = !g.mapOpen;
      if (b.id === 'help') g.help = !g.help;
      if (b.id === 'pause') g.paused = !g.paused;
      if (b.id === 'sound') { g.muted = !g.muted; sound.setMuted(g.muted); }
      sound.pickup();
      return;
    }
  }
  if (g.mapOpen) { g.mapOpen = false; return; }
  // Clicking the world pings a direction marker toast with the place name.
  const wx = x + g.cam.x, wy = y + g.cam.y;
  toast(`That way lies ${placeName(wx, wy)}.`, 2.2);
  burst(wx, wy, ['#ffd83e', '#ffffff'], 12, 80);
});

// Screenshot staging: ?shot=cover|coast|map|festival positions a real scene.
function applyShot(name) {
  g.mode = 'playing';
  if (name === 'cover') {
    g.stageIdx = 1; g.coins = 12; g.timeOfDay = 0.34;
    const v = g.vehicles[0];
    v.x = 1118; v.y = 1648; v.angle = -0.48; v.speed = 260;
    g.drivingVehicle = v;
    g.player.x = v.x; g.player.y = v.y; g.player.angle = v.angle;
    g.discovered = new Set(['village', 'mill', 'bridge']);
    toast('Parcel aboard — east over Stonearch Bridge to Gullwind Light!', 99);
  } else if (name === 'coast') {
    g.stageIdx = 2; g.coins = 52; g.timeOfDay = 0.74;
    g.collected = new Set([2, 3]);
    const v = g.vehicles[0];
    v.x = 2905; v.y = 1065; v.angle = 0.55; v.speed = 0;
    g.player.x = 3010; g.player.y = 965; g.player.angle = 0.9;
    g.discovered = new Set(['village', 'mill', 'bridge', 'falls', 'lighthouse']);
    toast('Tide-glass glows along the shore — 2 of 4 gathered.', 99);
  } else if (name === 'map') {
    g.stageIdx = 3; g.coins = 52; g.timeOfDay = 0.42;
    const v = g.vehicles[0];
    v.x = 2210; v.y = 1210; v.angle = -2.5; v.speed = 0;
    g.player.x = 2140; g.player.y = 1270; g.player.angle = -2.4;
    g.discovered = new Set(['village', 'mill', 'bridge', 'falls', 'lighthouse', 'peak', 'tower']);
    g.mapOpen = true;
  } else if (name === 'festival') {
    g.stageIdx = 5; g.coins = 147; g.timeOfDay = 0.8;
    g.festivalLit = true;
    const v = g.vehicles[0];
    v.x = 905; v.y = 1812; v.angle = 2.75; v.speed = 0;
    g.player.x = 728; g.player.y = 1888; g.player.angle = -1.2;
    g.discovered = new Set(LANDMARKS.map((l) => l.id));
    toast('Home at dusk — ring the festival bell to light the lanterns!', 99);
  }
  refreshRoute();
  update(0.016);
  g.elapsed = 2.4; // settle animations at a lively phase
  if (g.toast) g.toastUntil = 999;
}
if (shot) applyShot(shot);
else refreshRoute();

// A tiny read-only handle for automated play-testing.
window.__gullwind = {
  get state() {
    return {
      mode: g.mode, stageIdx: g.stageIdx, coins: g.coins,
      player: { x: Math.round(g.player.x), y: Math.round(g.player.y) },
      driving: g.drivingVehicle ? g.drivingVehicle.id : null,
      speed: Math.round(g.speedNow), collected: g.collected.size,
      discovered: g.discovered.size, mapOpen: g.mapOpen, help: g.help,
      paused: g.paused, muted: g.muted, prompt: g.prompt,
      target: g.target ? { x: Math.round(g.target.x), y: Math.round(g.target.y) } : null,
      routePoints: g.route.length, festivalLit: g.festivalLit,
    };
  },
  teleport(x, y) { g.player.x = x; g.player.y = y; if (g.drivingVehicle) { g.drivingVehicle.x = x; g.drivingVehicle.y = y; } refreshRoute(); },
};

requestAnimationFrame(frame);
