// Static layout of Morro da Esperança: streets, districts, building lots and prop placements.
import { mulberry32 } from './utils.js';

export const W = 2800;
export const H = 2000;

export const PLAZAS = [
  { id: 'start', name: 'Portal do Morro', x: 240, y: 1620, w: 560, h: 310 },
  { id: 'samba', district: 0, name: 'Beco do Samba', x: 140, y: 770, w: 640, h: 470 },
  { id: 'dende', district: 1, name: 'Ladeira do Dendê', x: 1080, y: 700, w: 580, h: 520 },
  { id: 'feira', district: 2, name: 'Feira da Resistência', x: 2020, y: 720, w: 620, h: 560 },
  { id: 'largo', name: 'Largo do Cristo', x: 1020, y: 150, w: 800, h: 420, boss: true },
];

export const ROAD_RECTS = [
  { id: 'roadStart', x: 420, y: 1080, w: 200, h: 620 },
  { id: 'road12', x: 740, y: 900, w: 380, h: 200 },
  { id: 'road23', x: 1600, y: 900, w: 470, h: 200 },
  { id: 'roadBoss', x: 1270, y: 470, w: 200, h: 290 },
];

export const WALK_RECTS = [
  ...PLAZAS.map((p) => ({ x: p.x, y: p.y, w: p.w, h: p.h })),
  ...ROAD_RECTS.map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h })),
];

export const GATE_RECT = { x: 1248, y: 574, w: 244, h: 26 };
export const CRISTO = { x: 1420, y: 254 };
export const PLAYER_START = { x: 502, y: 1806 };
export const NPC_START = { x: 694, y: 1756 };

export const DISTRICTS = [
  {
    id: 0,
    key: 'samba',
    name: 'Beco do Samba',
    label: 'ÁREA 1',
    tagline: 'O samba virou silêncio',
    color: '#f2b05a',
    center: { x: 462, y: 1010 },
    captain: { name: 'BETO BUMBO', title: 'O TAMBOREIRO DO COMANDO', x: 556, y: 960 },
    spawns: [
      { type: 'brawler', x: 532, y: 1476 },
      { type: 'brawler', x: 470, y: 1318 },
      { type: 'brawler', x: 336, y: 1100 },
      { type: 'brawler', x: 668, y: 1118 },
      { type: 'shooter', x: 700, y: 1000 },
    ],
  },
  {
    id: 1,
    key: 'dende',
    name: 'Ladeira do Dendê',
    label: 'ÁREA 2',
    tagline: 'A ladeira é do povo',
    color: '#59c9bd',
    center: { x: 1370, y: 950 },
    captain: { name: 'RUSSO DA LADEIRA', title: 'O DONO DO BECO', x: 1420, y: 930 },
    spawns: [
      { type: 'brawler', x: 1220, y: 1080 },
      { type: 'brawler', x: 1520, y: 1080 },
      { type: 'brawler', x: 1320, y: 860 },
      { type: 'shooter', x: 1580, y: 930 },
      { type: 'shooter', x: 1160, y: 900 },
    ],
  },
  {
    id: 2,
    key: 'feira',
    name: 'Feira da Resistência',
    label: 'ÁREA 3',
    tagline: 'A feira não se entrega',
    color: '#ef6b62',
    center: { x: 2320, y: 1000 },
    captain: { name: 'MÃO DE FERRO', title: 'O REI DA FERIA', x: 2310, y: 980 },
    spawns: [
      { type: 'brawler', x: 2140, y: 960 },
      { type: 'brawler', x: 2430, y: 950 },
      { type: 'brawler', x: 2250, y: 1120 },
      { type: 'brawler', x: 2470, y: 1180 },
      { type: 'shooter', x: 2570, y: 890 },
      { type: 'shooter', x: 2160, y: 1130 },
    ],
  },
];

export const BOSS_INFO = {
  name: 'CORONEL JAGUAR',
  title: 'O DONO DO MORRO',
  x: 1420,
  y: 442,
  spawns: [
    { type: 'brawler', x: 1210, y: 482 },
    { type: 'brawler', x: 1640, y: 482 },
  ],
};

export const BUILDING_PALETTES = [
  { wall: '#cf5c4d', roof: '#7c3f40', trim: '#f2dcb5', accent: '#2c8c8a', door: '#2e5456' },
  { wall: '#dd9c4a', roof: '#8c553f', trim: '#f6e6c4', accent: '#b63a3a', door: '#465b78' },
  { wall: '#2f8e8b', roof: '#594b4d', trim: '#f3e1bd', accent: '#e8a04a', door: '#7b3d39' },
  { wall: '#c56888', roof: '#7a3c57', trim: '#f5e3be', accent: '#3b6574', door: '#2e4452' },
  { wall: '#7e66a8', roof: '#564272', trim: '#eedbb8', accent: '#e8a44c', door: '#4b3e5f' },
  { wall: '#9a7250', roof: '#6a4938', trim: '#eed9b1', accent: '#3a8684', door: '#2d5c5e' },
  { wall: '#dcc49c', roof: '#8b5b44', trim: '#40302e', accent: '#c95646', door: '#7e3a35' },
  { wall: '#71a05d', roof: '#7c4c3d', trim: '#f4e5c5', accent: '#df8e44', door: '#5d3e2d' },
  { wall: '#b9523f', roof: '#c99e63', trim: '#f8e6bf', accent: '#2b777b', door: '#40343e' },
  { wall: '#e08a5d', roof: '#7e4342', trim: '#fae8c5', accent: '#2d8d8a', door: '#323a55' },
  { wall: '#3e849c', roof: '#514a5c', trim: '#f6e5c3', accent: '#e29a4e', door: '#7a3f3b' },
];

function intersects(a, b, pad = 0) {
  return a.x < b.x + b.w + pad && a.x + a.w + pad > b.x && a.y < b.y + b.h + pad && a.y + a.h + pad > b.y;
}

const GRAFFITI_WORDS = ['MORRO', 'SAMBA', 'VIDA', 'LUTA', 'PAZ', 'FEIRA', 'AXÉ', 'RESISTE', 'ESPERANÇA', 'JUNTOS'];

function generateBuildings() {
  const rng = mulberry32(77123);
  const list = [];
  const lb = 0.355; // visual depth (roof) as a fraction of total height
  const exclusions = [{ x: 1300, y: 30, w: 240, h: 210 }];
  const cols = 11, rows = 9;
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      if (rng() < 0.08) continue;
      const w = 166 + rng() * 72;
      const total = 166 + rng() * 58;
      const depth = Math.round(total * lb);
      const elev = Math.round(total - depth);
      const x = 6 + gx * 253 + (rng() - 0.5) * 36;
      const y = 6 + gy * 224 + (rng() - 0.5) * 24;
      const rect = { x, y, w, h: total };
      if (x < 4 || y < 4 || x + w > W - 4 || y + total > H - 4) continue;
      if (WALK_RECTS.some((r) => intersects(rect, r, 20))) continue;
      if (exclusions.some((r) => intersects(rect, r, 0))) continue;
      if (list.some((o) => intersects(rect, { x: o.x, y: o.y, w: o.w, h: o.depth + o.elev }, 9))) continue;
      const seed = Math.floor(rng() * 1e9);
      const pr = mulberry32(seed * 7 + 3);
      const pal = BUILDING_PALETTES[Math.floor(pr() * BUILDING_PALETTES.length)];
      list.push({
        id: list.length,
        x, y, w, depth, elev,
        seed,
        pal,
        flat: pr() > 0.36,
        doorPos: 0.16 + pr() * 0.5,
        litSeed: Math.floor(pr() * 1e6),
        hasTank: pr() > 0.35,
        hasDish: pr() > 0.55,
        hasClothes: pr() > 0.65,
        hasRoom: pr() > 0.6,
        hasAc: pr() > 0.6,
        awning: pr() > 0.55,
        graffiti: pr() > 0.7 ? GRAFFITI_WORDS[Math.floor(pr() * GRAFFITI_WORDS.length)] : null,
        sign: pr() > 0.74 ? ['BAR', 'AÇAÍ', 'LAJE', 'SALÃO', 'OFICINA', 'MERCADO'][Math.floor(pr() * 6)] : null,
      });
    }
  }
  return list;
}

/** Build the static world skeleton (no ground canvas or sprites yet). */
export function createWorldData() {
  const world = {
    W, H,
    walkRects: WALK_RECTS.map((r) => ({ ...r })),
    plazas: PLAZAS,
    roads: ROAD_RECTS,
    gateRect: { ...GATE_RECT },
    cristo: { ...CRISTO },
    buildings: [],
    props: [],
    blockers: { circles: [], rects: [] },
    overheads: [],
    lights: [],
    npcs: [],
    tags: [],
  };
  world.buildings = generateBuildings();

  const P = world.props;
  const addCircle = (x, y, r) => world.blockers.circles.push({ x, y, r });
  const addRect = (x, y, w, h) => world.blockers.rects.push({ x, y, w, h });
  const addLight = (x, y, r, color, intensity = 1) => world.lights.push({ x, y, r, color, intensity });
  const addString = (ax, ay, bx, by, sag, type, colors, count) => world.overheads.push({ ax, ay, bx, by, sag, type, colors, count });

  const lamp = (x, y) => { P.push({ kind: 'lamp', x, y, sortY: y, seed: x * 0.13 + y * 0.07 }); addCircle(x, y, 9); addLight(x, y - 8, 150, '#ffb45a', 0.85); };
  const palm = (x, y, s = 1, v = 0) => { P.push({ kind: 'palm', x, y, s, v, sortY: y }); addCircle(x, y, 12); };
  const flag = (x, y, owner, ref = 0) => { P.push({ kind: 'flag', x, y, owner, ref, sortY: y, seed: x + y }); addCircle(x, y, 5); };
  const stall = (x, y, w, h, opts) => { P.push({ kind: 'stall', x, y, w, h, opts, sortY: y + h }); addRect(x + 4, y + 10, w - 8, h - 10); };
  const spriteProp = (kind, x, y, w, h, opts = {}) => { P.push({ kind, x, y, w, h, opts, sortY: y + h }); if (opts.solid !== false) addRect(x + 4, y + h * 0.3, w - 8, h * 0.7); };

  // ---------------- START PLAZA ----------------
  lamp(286, 1658);
  palm(746, 1890, 1.02, 1);
  P.push({ kind: 'bike', x: 300, y: 1842, w: 52, h: 66, sortY: 1842 + 66 }); addCircle(326, 1878, 23);
  P.push({ kind: 'barrels', x: 740, y: 1636, w: 62, h: 54, opts: { theme: 'start' }, sortY: 1690 }); addRect(744, 1652, 54, 38);
  flag(258, 1612, 'start', '#f2b05a');
  addString(252, 1684, 796, 1706, 26, 'bulbs', ['#ffd27a', '#ff8d6b', '#7fe3d4', '#ffd27a'], 11);
  addString(258, 1878, 790, 1898, 20, 'bulbs', ['#ffd27a', '#ffe6a3', '#ff9d76'], 9);

  // ---------------- BECO DO SAMBA ----------------
  P.push({ kind: 'stage', x: 172, y: 790, w: 244, h: 98, sortY: 888 }); addRect(176, 800, 236, 88);
  P.push({ kind: 'paredao', x: 424, y: 806, w: 58, h: 84, opts: { theme: 'samba', banner: 'SAMBA' }, sortY: 890 }); addRect(426, 834, 54, 56);
  palm(750, 794, 1.05, 0);
  lamp(162, 1212);
  palm(176, 1214, 0.92, 2);
  flag(756, 1158, 'district', 0);
  flag(162, 944, 'district', 0);
  addString(150, 868, 778, 850, 24, 'bulbs', ['#ffd27a', '#ff8d6b', '#7fe3d4', '#ffd27a', '#ffb0d0'], 13);
  addString(164, 1158, 768, 1172, 26, 'bandeirinhas', ['#e4553f', '#f2b05a', '#2f9e97', '#f4e2be', '#c95b8d'], 13);

  // ---------------- LADEIRA DO DENDÊ ----------------
  stall(1118, 730, 150, 82, { colors: ['#d9563e', '#f3e2bd'], name: 'TAPIOCA', goods: 'food' });
  stall(1494, 732, 150, 82, { colors: ['#2d918c', '#f3e2bd'], name: 'AÇAÍ', goods: 'acai' });
  palm(1116, 1188, 1.0, 1);
  P.push({ kind: 'barrels', x: 1592, y: 1140, w: 62, h: 56, opts: { theme: 'dende' }, sortY: 1196 }); addRect(1596, 1158, 54, 40);
  lamp(1094, 716);
  lamp(1646, 1202);
  flag(1100, 880, 'district', 1);
  flag(1640, 1040, 'district', 1);
  addString(1088, 838, 1652, 856, 30, 'bandeirinhas', ['#efc14f', '#e4553f', '#2f9e97', '#f4e2be', '#c95b8d'], 15);
  addString(1098, 1070, 1642, 1100, 24, 'bulbs', ['#ffd27a', '#ff9d76', '#8ff0dc'], 11);

  // ---------------- FEIRA DA RESISTÊNCIA ----------------
  stall(2066, 732, 152, 82, { colors: ['#2d918c', '#f2b05a'], name: 'ACARAJÉ', goods: 'food' });
  stall(2288, 724, 152, 82, { colors: ['#d9563e', '#f5e3c0'], name: 'MILHO', goods: 'corn' });
  stall(2484, 738, 140, 80, { colors: ['#d7a13e', '#7b4c9a'], name: 'DOCES', goods: 'candy' });
  P.push({ kind: 'paredao', x: 2550, y: 962, w: 82, h: 116, opts: { theme: 'feira', banner: 'SOM DO MORRO' }, sortY: 1078 }); addRect(2556, 1000, 72, 74);
  palm(2046, 830, 1.0, 0);
  P.push({ kind: 'barrels', x: 2046, y: 1188, w: 68, h: 58, opts: { theme: 'feira' }, sortY: 1246 }); addRect(2050, 1208, 58, 40);
  lamp(2640, 1246);
  lamp(2038, 1262);
  flag(2616, 886, 'district', 2);
  flag(2038, 1026, 'district', 2);
  addString(2028, 848, 2634, 870, 30, 'bandeirinhas', ['#efc14f', '#e4553f', '#2f9e97', '#f4e2be', '#c95b8d'], 16);
  addString(2038, 1090, 2634, 1114, 26, 'bulbs', ['#ffd27a', '#ff8d6b', '#7fe3d4', '#ffd27a'], 12);

  // ---------------- LARGO DO CRISTO (boss) ----------------
  P.push({ kind: 'cristo', x: CRISTO.x, y: CRISTO.y, sortY: CRISTO.y + 4 });
  addCircle(CRISTO.x, CRISTO.y - 14, 42);
  P.push({ kind: 'brazier', x: 1068, y: 548, sortY: 548 }); addCircle(1068, 548, 14); addLight(1068, 520, 170, '#ff9a4a', 1);
  P.push({ kind: 'brazier', x: 1772, y: 548, sortY: 548 }); addCircle(1772, 548, 14); addLight(1772, 520, 170, '#ff9a4a', 1);
  flag(1042, 302, 'boss', '#e34a3e');
  flag(1798, 302, 'boss', '#e34a3e');
  lamp(1038, 548);
  lamp(1802, 548);
  addString(1034, 402, 1806, 414, 34, 'bulbs', ['#ffd27a', '#ff8d6b', '#7fe3d4', '#ffd27a'], 15);
  addString(1044, 268, 1798, 278, 26, 'bulbs', ['#ffd27a', '#ffe6a3', '#ff9d76'], 13);

  // gate
  P.push({ kind: 'gate', x: GATE_RECT.x, y: GATE_RECT.y, w: GATE_RECT.w, h: GATE_RECT.h, sortY: 600 });

  P.sort((a, b) => a.sortY - b.sortY);
  return world;
}
