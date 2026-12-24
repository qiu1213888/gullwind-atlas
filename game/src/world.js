// The valley of Gullwind: one hand-placed map, generated decoration.
// Coordinates are world pixels; the world is far larger than one screen.
export const WORLD = { w: 3600, h: 2600 };

export const LANDMARKS = [
  { id: 'village', name: 'Bramblewick Village', short: 'Bramblewick', x: 700, y: 1750, icon: '⌂' },
  { id: 'farm', name: 'Willowmere Farm', short: 'Willowmere Farm', x: 1180, y: 2120, icon: '♣' },
  { id: 'bridge', name: 'Stonearch Bridge', short: 'Stonearch Bridge', x: 1720, y: 1310, icon: '∩' },
  { id: 'mill', name: 'Mossbridge Mill', short: 'Mossbridge Mill', x: 1470, y: 1460, icon: '✿' },
  { id: 'tower', name: 'Pinewatch Tower', short: 'Pinewatch Tower', x: 1260, y: 640, icon: '♜' },
  { id: 'peak', name: 'Cinderpeak Lookout', short: 'Cinderpeak', x: 2150, y: 470, icon: '▲' },
  { id: 'falls', name: 'Crystal Falls', short: 'Crystal Falls', x: 2480, y: 980, icon: '≋' },
  { id: 'lighthouse', name: 'Gullwind Lighthouse', short: 'Gullwind Light', x: 3220, y: 820, icon: '✦' },
  { id: 'port', name: 'Saffron Quay', short: 'Saffron Quay', x: 3030, y: 1960, icon: '⚓' },
  { id: 'lake', name: 'Mirror Lake', short: 'Mirror Lake', x: 620, y: 760, icon: '◍' },
];

export const landmark = (id) => LANDMARKS.find((l) => l.id === id);

// Road graph: named nodes joined by drivable roads. The quest route is a
// shortest path over this graph, so the gold line always follows real roads.
export const NODES = [
  ['village', 700, 1750], ['vEast', 1050, 1680], ['mill', 1470, 1460],
  ['bridgeW', 1580, 1330], ['bridge', 1720, 1310], ['bridgeE', 1880, 1280],
  ['fallsS', 2280, 1160], ['falls', 2480, 1030], ['coastN', 2860, 900],
  ['lighthouse', 3180, 880], ['farm', 1180, 2120], ['southMid', 1750, 2080],
  ['portW', 2480, 2020], ['port', 3000, 1960], ['coastS', 3080, 1500],
  ['towerS', 1120, 1080], ['tower', 1260, 700], ['ridge', 1720, 560],
  ['peak', 2120, 540], ['peakE', 2380, 760], ['lakeS', 760, 1120],
  ['vNorth', 720, 1420], ['quayN', 2960, 1720],
].map(([id, x, y]) => ({ id, x, y }));

export const EDGES = [
  ['village', 'vEast'], ['vEast', 'mill'], ['mill', 'bridgeW'],
  ['bridgeW', 'bridge'], ['bridge', 'bridgeE'], ['bridgeE', 'fallsS'],
  ['fallsS', 'falls'], ['falls', 'coastN'], ['coastN', 'lighthouse'],
  ['village', 'farm'], ['farm', 'southMid'], ['southMid', 'portW'],
  ['portW', 'port'], ['port', 'quayN'], ['quayN', 'coastS'],
  ['coastS', 'coastN'], ['village', 'vNorth'], ['vNorth', 'lakeS'],
  ['lakeS', 'towerS'], ['towerS', 'tower'], ['tower', 'ridge'],
  ['ridge', 'peak'], ['peak', 'peakE'], ['peakE', 'falls'],
  ['bridgeE', 'southMid'], ['fallsS', 'portW'], ['vEast', 'towerS'],
];

const nodeById = new Map(NODES.map((n) => [n.id, n]));
const adjacency = new Map(NODES.map((n) => [n.id, []]));
for (const [a, b] of EDGES) {
  const d = Math.hypot(nodeById.get(a).x - nodeById.get(b).x, nodeById.get(a).y - nodeById.get(b).y);
  adjacency.get(a).push([b, d]);
  adjacency.get(b).push([a, d]);
}

export function nearestNode(x, y) {
  let best = NODES[0], bd = Infinity;
  for (const n of NODES) {
    const d = (n.x - x) ** 2 + (n.y - y) ** 2;
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}

// Dijkstra over the road graph; returns world points from player to target.
export function routeTo(px, py, tx, ty) {
  const start = nearestNode(px, py).id;
  const goal = nearestNode(tx, ty).id;
  const dist = new Map([[start, 0]]);
  const prev = new Map();
  const open = new Set([start]);
  while (open.size) {
    let cur = null, cd = Infinity;
    for (const id of open) if (dist.get(id) < cd) { cd = dist.get(id); cur = id; }
    open.delete(cur);
    if (cur === goal) break;
    for (const [next, w] of adjacency.get(cur)) {
      const nd = cd + w;
      if (nd < (dist.get(next) ?? Infinity)) {
        dist.set(next, nd); prev.set(next, cur); open.add(next);
      }
    }
  }
  const ids = [goal];
  while (ids[0] !== start && prev.has(ids[0])) ids.unshift(prev.get(ids[0]));
  const pts = ids.map((id) => ({ x: nodeById.get(id).x, y: nodeById.get(id).y }));
  return [{ x: px, y: py }, ...pts, { x: tx, y: ty }];
}

export function distToSegment(px, py, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / len2));
  return Math.hypot(px - (a.x + dx * t), py - (a.y + dy * t));
}

export function distToRoad(x, y) {
  let best = Infinity;
  for (const [a, b] of EDGES) {
    best = Math.min(best, distToSegment(x, y, nodeById.get(a), nodeById.get(b)));
  }
  return best;
}

// The river runs north to south under Stonearch Bridge; the sea is east.
export const RIVER = [
  { x: 1960, y: -60 }, { x: 1840, y: 420 }, { x: 1760, y: 860 },
  { x: 1720, y: 1310 }, { x: 1820, y: 1780 }, { x: 2020, y: 2240 },
  { x: 2160, y: 2660 },
];
export const LAKE = { x: 620, y: 760, rx: 330, ry: 215 };

export function inRiver(x, y) {
  for (let i = 0; i < RIVER.length - 1; i++) {
    if (distToSegment(x, y, RIVER[i], RIVER[i + 1]) < 62) return true;
  }
  return false;
}
export function inLake(x, y) {
  return ((x - LAKE.x) / LAKE.rx) ** 2 + ((y - LAKE.y) / LAKE.ry) ** 2 < 1;
}
export function inSea(x, y) {
  const shore = 3340 - 130 * Math.sin(y / 620) - (y > 1650 ? (y - 1650) * 0.16 : 0);
  return x > shore;
}
export function shoreX(y) {
  return 3340 - 130 * Math.sin(y / 620) - (y > 1650 ? (y - 1650) * 0.16 : 0);
}

// Deterministic decoration: a seeded generator, so the valley is the same
// for every player and every screenshot.
export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildDecor() {
  const rnd = seeded(20261224);
  const trees = [], rocks = [], flowers = [], grassTufts = [], houses = [], lamps = [];
  const clearOf = (x, y, d) =>
    distToRoad(x, y) > d && !inRiver(x, y) && !inLake(x, y) && !inSea(x, y) &&
    LANDMARKS.every((l) => Math.hypot(l.x - x, l.y - y) > 120);
  for (let i = 0; i < 900 && trees.length < 340; i++) {
    const x = 60 + rnd() * (WORLD.w - 120), y = 60 + rnd() * (WORLD.h - 120);
    const forestBias = (x < 1500 && y < 1200) || (x > 1900 && y < 900) ? 0.92 : 0.42;
    if (rnd() < forestBias && clearOf(x, y, 58)) {
      trees.push({ x, y, r: 22 + rnd() * 26, pine: rnd() < 0.55, tone: rnd() });
    }
  }
  for (let i = 0; i < 260 && rocks.length < 90; i++) {
    const x = 60 + rnd() * (WORLD.w - 120), y = 60 + rnd() * (WORLD.h - 120);
    if (clearOf(x, y, 46)) rocks.push({ x, y, r: 9 + rnd() * 20, tone: rnd() });
  }
  for (let i = 0; i < 700; i++) {
    const x = 40 + rnd() * (WORLD.w - 80), y = 40 + rnd() * (WORLD.h - 80);
    if (!inRiver(x, y) && !inLake(x, y) && !inSea(x, y)) {
      flowers.push({ x, y, hue: rnd(), r: 2.4 + rnd() * 2.6 });
    }
  }
  for (let i = 0; i < 900; i++) {
    const x = 30 + rnd() * (WORLD.w - 60), y = 30 + rnd() * (WORLD.h - 60);
    if (!inSea(x, y)) grassTufts.push({ x, y, a: rnd() * Math.PI, s: 0.7 + rnd() * 0.8 });
  }
  const roofColors = ['#b5523c', '#8a5a3b', '#5d7a8c', '#a03d4e', '#6d8a4f'];
  const houseSpots = [
    [590, 1620], [800, 1610], [560, 1880], [850, 1900], [660, 1990],
    [1080, 2030], [1290, 2030], [1120, 2240], [1390, 1370], [1550, 1560],
    [2920, 1840], [3130, 1860], [2960, 2090], [3160, 2080], [1180, 760],
    [1360, 560], [3060, 1010],
  ];
  houseSpots.forEach(([x, y], i) => {
    houses.push({ x, y, w: 86 + (i % 3) * 14, h: 64 + (i % 2) * 12, roof: roofColors[i % roofColors.length], flip: i % 2 === 0 });
  });
  for (const [a, b] of EDGES) {
    const A = nodeById.get(a), B = nodeById.get(b);
    const steps = Math.floor(Math.hypot(B.x - A.x, B.y - A.y) / 330);
    for (let i = 1; i <= steps; i++) {
      const t = i / (steps + 1);
      lamps.push({ x: A.x + (B.x - A.x) * t + 34, y: A.y + (B.y - A.y) * t + 20 });
    }
  }
  return { trees, rocks, flowers, grassTufts, houses, lamps };
}

export const MOUNTAINS = [
  { x: 1980, y: 330, r: 300 }, { x: 2320, y: 300, r: 260 },
  { x: 1660, y: 300, r: 230 }, { x: 2580, y: 560, r: 210 },
  { x: 330, y: 330, r: 240 }, { x: 760, y: 260, r: 200 },
];

export const FIELDS = [
  { x: 980, y: 1960, w: 330, h: 210, c: '#d9b45c' },
  { x: 1330, y: 2210, w: 360, h: 200, c: '#9dbb5e' },
  { x: 430, y: 1240, w: 300, h: 230, c: '#c8a24e' },
  { x: 2560, y: 1620, w: 340, h: 220, c: '#a8c46a' },
  { x: 900, y: 420, w: 320, h: 200, c: '#b7c96e' },
];
