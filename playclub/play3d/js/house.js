// Furniture ("props") and the big two-floor starter house for Block Builder.
import { B } from './blocks-data.js?v=5';

// size = [wide, tall, deep] in blocks. solid props fill their cells with invisible "prop" blocks.
export const PROPS = {
  campfire: { name: 'Campfire', size: [1, 1, 1], action: 'fire' },
  canopy: { name: 'Canopy', size: [2, 3, 2], flat: true },
  bed: { name: 'Bed', size: [1, 1, 2], action: 'sleep' },
  bunkbed: { name: 'Bunk bed', size: [1, 2, 2], action: 'sleep' },
  chest: { name: 'Chest', size: [1, 1, 1], action: 'store' },
  table: { name: 'Table', size: [1, 1, 1] },
  chair: { name: 'Chair', size: [1, 1, 1] },
  couch: { name: 'Couch', size: [2, 1, 1] },
  tv: { name: 'TV', size: [1, 1, 1], action: 'tv' },
  piano: { name: 'Piano', size: [2, 1, 1], action: 'piano' },
  lamp: { name: 'Lamp', size: [1, 1, 1], action: 'lamp', lightY: 1.1 },
  streetlamp: { name: 'Street lamp', size: [1, 3, 1], action: 'lamp', lightY: 2.7 },
  bookshelf: { name: 'Bookshelf', size: [1, 2, 1] },
  stove: { name: 'Stove', size: [1, 1, 1], action: 'cook' },
  fridge: { name: 'Fridge', size: [1, 2, 1], action: 'store' },
  bathtub: { name: 'Bathtub', size: [2, 1, 1] },
  flowerpot: { name: 'Flower pot', size: [1, 1, 1] },
  plant: { name: 'Little tree', size: [1, 2, 1] },
  door: { name: 'Door', size: [1, 2, 1], action: 'door' },
  rug: { name: 'Rug', size: [2, 1, 2], flat: true },
  fence: { name: 'Fence', size: [1, 1, 1] },
  bench: { name: 'Bench', size: [2, 1, 1] },
  doghouse: { name: 'Dog house', size: [1, 1, 1] },
  petbed: { name: 'Pet bed', size: [1, 1, 1], flat: true },
  snowman: { name: 'Snowman', size: [1, 2, 1] },
  xmastree: { name: 'Holiday tree', size: [1, 2, 1], action: 'lamp', lightY: 1.4 },
  present: { name: 'Present', size: [1, 1, 1], action: 'gift' },
  fireplace: { name: 'Fireplace', size: [1, 2, 1], action: 'fire' },
};
export const PROP_KEYS = Object.keys(PROPS);
export const BED_COLORS = ['#ff8fc0', '#b48cff', '#7fe0b8', '#7fb6ff', '#ffd166'];

// facing: r = 0..3 -> front direction F; R is the "wide" direction
export const FRONT = [[0, 1], [1, 0], [0, -1], [-1, 0]];
export function axes(r) { const [fx, fz] = FRONT[r & 3]; return { fx, fz, rx: fz, rz: -fx }; }
export function propCells(p) {
  const d = PROPS[p.k], [w, h, dep] = d.size, { fx, fz, rx, rz } = axes(p.r), out = [];
  for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) for (let k = 0; k < dep; k++)
    out.push([p.x + i * rx - k * fx, p.y + j, p.z + i * rz - k * fz]);
  return out;
}

// ---- the house. cx, cz: middle of the yard; f: first floor level (standing height)
export function buildBigHouse(w, cx, cz, f) {
  const props = [];
  const P = (k, x, y, z, r, extra = {}) => props.push({ k, x, y, z, r, ...extra });
  const W = 11, D = 13, hx = cx - 5, hz = cz + 4, top = f + 8; // walls f..f+7, roof from f+8
  // clear the space and lay a stone floor
  for (let z = hz - 1; z <= hz + D; z++) for (let x = hx; x < hx + W; x++) {
    if (!w.inside(x, 0, z)) continue;
    for (let y = f; y < Math.min(w.sy - 1, top + 7); y++) w.set(x, y, z, 0);
    w.set(x, f - 1, z, z >= hz && z < hz + D ? B.planks : B.grass);
    for (let y = f - 4; y < f - 1; y++) if (y > 0 && !w.get(x, y, z)) w.set(x, y, z, B.dirt);
  }
  // outer walls: stone bottom row, planks above, logs at the corners, a log band between floors
  for (let z = hz; z < hz + D; z++) for (let x = hx; x < hx + W; x++) {
    const edge = x === hx || x === hx + W - 1 || z === hz || z === hz + D - 1;
    const corner = (x === hx || x === hx + W - 1) && (z === hz || z === hz + D - 1);
    if (edge) for (let y = f; y < top; y++) w.set(x, y, z, corner || y === f + 4 ? B.log : y === f ? B.stone : B.planks);
    else w.set(x, f + 4, z, B.planks); // upstairs floor
  }
  // windows on both floors
  const win = (x, y, z) => { w.set(x, y, z, B.glass); w.set(x, y + 1, z, B.glass); };
  for (const y of [f + 1, f + 5]) {
    for (const x of [hx + 2, hx + 3, hx + 7, hx + 8]) { win(x, y, hz); win(x, y, hz + D - 1); }
    for (const z of [hz + 3, hz + 4, hz + 8, hz + 9]) { win(hx, y, z); win(hx + W - 1, y, z); }
  }
  // front door
  w.set(cx, f, hz, 0); w.set(cx, f + 1, hz, 0); P('door', cx, f, hz, 2);
  // a little porch roof and lamps by the door
  for (let x = cx - 1; x <= cx + 1; x++) w.set(x, f + 3, hz - 1, B.red);
  P('lamp', cx - 2, f, hz - 1, 2); P('lamp', cx + 2, f, hz - 1, 2);
  // inside wall between the front rooms and the back (storage + stairs)
  const wz = hz + 6;
  for (let x = hx + 1; x < hx + W - 1; x++) for (let y = f; y < f + 4; y++) w.set(x, y, wz, B.planks);
  for (let y = f; y < f + 2; y++) { w.set(hx + 3, y, wz, 0); w.set(hx + 8, y, wz, 0); w.set(hx + 9, y, wz, 0); }
  for (let y = f + 2; y < f + 4; y++) { w.set(hx + 8, y, wz, 0); w.set(hx + 9, y, wz, 0); }
  // wall between storage and stairs
  for (let z = wz + 1; z < hz + D - 1; z++) for (let y = f; y < f + 4; y++) w.set(hx + 7, y, z, B.planks);
  // stairs up (x hx+8..hx+9), rising toward the back
  for (let k = 0; k < 4; k++) for (const x of [hx + 8, hx + 9]) {
    for (let y = f; y <= f + k; y++) w.set(x, y, wz + 1 + k, B.planks);
    w.set(x, f + 4, wz + 1 + k, 0); // hole in the upstairs floor
  }
  for (let z = wz + 1; z <= wz + 4; z++) w.set(hx + 7, f + 5, z, B.glass); // railing upstairs
  // ---- living room (front left)
  P('couch', hx + 2, f, hz + 5, 2);
  P('rug', hx + 1, f, hz + 2, 0);
  P('lamp', hx + 1, f, hz + 1, 0); P('bookshelf', hx + 4, f, hz + 5, 2); P('flowerpot', hx + 4, f, hz + 1, 0);
  P('fireplace', hx + 5, f, hz + 5, 2);
  // ---- kitchen (front right)
  P('stove', hx + 9, f, hz + 5, 3); P('fridge', hx + 9, f, hz + 4, 3);
  w.set(hx + 9, f, hz + 3, B.planks); w.set(hx + 9, f, hz + 2, B.planks); P('flowerpot', hx + 9, f + 1, hz + 2, 3);
  P('table', hx + 7, f, hz + 3, 0); P('chair', hx + 7, f, hz + 2, 0); P('chair', hx + 7, f, hz + 4, 2); P('chair', hx + 6, f, hz + 3, 1);
  P('lamp', hx + 9, f + 1, hz + 3, 3);
  // ---- storage room (back left)
  P('chest', hx + 1, f, hz + 11, 2, { items: { carrot: 3, berry: 2 } });
  P('chest', hx + 2, f, hz + 11, 2, { items: { fish: 2, gem: 1 } });
  P('chest', hx + 3, f, hz + 11, 2, { items: { pumpkin: 1, pie: 1 } });
  for (const [x, z] of [[hx + 5, hz + 11], [hx + 6, hz + 11], [hx + 6, hz + 10]]) { w.set(x, f, z, B.log); }
  w.set(hx + 6, f + 1, hz + 11, B.log);
  P('bookshelf', hx + 1, f, hz + 8, 1); P('lamp', hx + 6, f, hz + 7, 3);
  // ---- upstairs bedroom: three beds, one for each sister
  const u = f + 5;
  [[hx + 2, BED_COLORS[0]], [hx + 4, BED_COLORS[1]], [hx + 6, BED_COLORS[2]]].forEach(([x, c]) => { P('bed', x, u, hz + 2, 0, { c }); P('chest', x, u, hz + 3, 0, { items: {} }); });
  P('lamp', hx + 3, u, hz + 1, 0); P('lamp', hx + 5, u, hz + 1, 0);
  P('rug', hx + 3, u, hz + 6, 0); P('bookshelf', hx + 1, u, hz + 11, 2); P('bookshelf', hx + 2, u, hz + 11, 2);
  P('table', hx + 5, u, hz + 10, 0); P('chair', hx + 5, u, hz + 9, 0); P('flowerpot', hx + 5, u + 1, hz + 10, 0);
  P('flowerpot', hx + 9, u, hz + 1, 0); P('couch', hx + 9, u, hz + 4, 3);
  // ---- roof: stepped layers of red blocks
  for (let k = 0; k < 7; k++) {
    const x0 = hx - 1 + k, x1 = hx + W - k, z0 = hz - 1 + k, z1 = hz + D - k; if (x0 > x1 || z0 > z1) break;
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++)
      if (k === 6 || x === x0 || x === x1 || z === z0 || z === z1) w.set(x, top + k, z, B.red);
  }
  for (let z = hz + 1; z < hz + D - 1; z++) for (let x = hx + 1; x < hx + W - 1; x++) w.set(x, top, z, B.planks); // ceiling
  w.markAllDirty();
  return { props, bed: { x: hx + 2 + 0.5, y: u, z: hz + 4.5 } };
}
