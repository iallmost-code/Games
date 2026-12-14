// Block Builder's wider world: snowy and desert lands, caves with ore, and a village.
// Everything here only changes blocks the world came with, so things the kids built stay put.
import { B, NATURAL } from './blocks-data.js?v=5';

const NAT = new Set(NATURAL.map(k => B[k]));
const SOFT = new Set([B.grass, B.dirt, B.snowgrass, B.sand]);

export function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
export function valueNoise(seed) {
  const r = rng(seed), g = new Float32Array(256); for (let i = 0; i < 256; i++) g[i] = r();
  const h = (x, z) => g[(x * 31 + z * 17 + ((x * z) & 7)) & 255];
  const s = t => t * t * (3 - 2 * t);
  return (x, z) => { const xi = Math.floor(x), zi = Math.floor(z), xf = s(x - xi), zf = s(z - zi);
    const a = h(xi, zi), b = h(xi + 1, zi), c = h(xi, zi + 1), d = h(xi + 1, zi + 1);
    return a + (b - a) * xf + (c - a) * zf + (a - b - c + d) * xf * zf; };
}

// snow in one corner of the map, desert in the opposite one, green lands in the middle
const BIOME_NOISE = valueNoise(4242);
export function biomeAt(x, z, sx) {
  const b = (x - z) / sx + (BIOME_NOISE(x / 16, z / 16) - 0.5) * 0.3;
  return b < -0.36 ? 'snow' : b > 0.36 ? 'desert' : 'plain';
}

// columns that hold anything the kids placed (plus a ring around them) are left alone
export function builtMap(w, top) {
  const m = new Uint8Array(w.sx * w.sz);
  for (let z = 0; z < w.sz; z++) for (let x = 0; x < w.sx; x++) {
    for (let y = 0; y < top; y++) { const id = w.get(x, y, z); if (id && !NAT.has(id)) { m[z * w.sx + x] = 1; break; } }
  }
  const out = new Uint8Array(m.length);
  for (let z = 0; z < w.sz; z++) for (let x = 0; x < w.sx; x++) if (m[z * w.sx + x])
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) { const X = x + dx, Z = z + dz; if (X >= 0 && Z >= 0 && X < w.sx && Z < w.sz) out[Z * w.sx + X] = 1; }
  return out;
}
function topSolid(w, x, z, maxY) { for (let y = maxY; y >= 0; y--) { const id = w.get(x, y, z); if (id && id !== B.cloud) return y; } return -1; }

export function applyBiomes(w, seed, { water, cloudY, skip }) {
  const r = rng(seed + 501);
  for (let z = 0; z < w.sz; z++) for (let x = 0; x < w.sx; x++) {
    if (skip(x, z)) continue;
    const bio = biomeAt(x, z, w.sx); if (bio === 'plain') continue;
    const t = topSolid(w, x, z, cloudY - 1); if (t < 0) continue;
    const top = w.get(x, t, z);
    if (bio === 'snow') {
      if (top === B.grass || top === B.dirt) w.set(x, t, z, B.snowgrass);
      else if (top === B.water && t === water) w.set(x, t, z, B.ice);
      else if (top === B.leaves && t + 1 < cloudY) w.set(x, t + 1, z, B.snow);
    } else {
      // desert: no trees, sand on top, sandstone under it
      for (let y = t; y > 0; y--) { const id = w.get(x, y, z); if (id === B.log || id === B.leaves) w.set(x, y, z, 0); }
      const g = topSolid(w, x, z, cloudY - 1); if (g < 0) continue;
      for (let y = g, k = 0; y > 0 && k < 5; y--, k++) {
        const id = w.get(x, y, z); if (id === B.water) break;
        if (id === B.grass || id === B.dirt || id === B.sand || id === B.snow) w.set(x, y, z, k < 3 ? B.sand : B.sandstone);
        else if (id === B.stone && k >= 2) w.set(x, y, z, B.sandstone);
      }
      if (w.get(x, g, z) === B.sand && g > water + 1 && r() < 0.009 && !w.get(x, g + 1, z)) {
        const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => w.get(x + dx, g + 1, z + dz));
        if (!near) { const hgt = 2 + Math.floor(r() * 2); for (let y = 1; y <= hgt; y++) w.set(x, g + y, z, B.cactus); }
      }
    }
  }
}

// caves: wiggly tunnels through the stone, a few of them open onto hillsides
export function carveCaves(w, seed, { water, cloudY, skip, closed = 16, open = 5, ore = true }) {
  const r = rng(seed + 777);
  const carve = (cx, cy, cz, rad, open) => {
    const R = Math.ceil(rad);
    for (let dy = -R; dy <= R; dy++) for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
      if (dx * dx + dy * dy * 1.6 + dz * dz > rad * rad) continue;
      const x = Math.round(cx + dx), y = Math.round(cy + dy), z = Math.round(cz + dz);
      if (x < 2 || z < 2 || x >= w.sx - 2 || z >= w.sz - 2 || y < 1) continue;
      if (skip(x, z)) continue;
      const id = w.get(x, y, z); if (!id || !NAT.has(id) || id === B.water || id === B.ice || id === B.log || id === B.leaves) continue;
      if (w.get(x, y + 1, z) === B.water || w.get(x, y + 1, z) === B.ice) continue;
      const t = topSolid(w, x, z, cloudY - 1);
      if (!open && y > t - 3) continue; // keep a roof over closed caves
      w.set(x, y, z, 0);
    }
  };
  const worms = [];
  for (let i = 0; i < closed; i++) worms.push({ open: false });
  for (let i = 0; i < open; i++) worms.push({ open: true });
  for (const wm of worms) {
    let x = 0, z = 0, y = 0, tries = 0;
    do { x = 8 + r() * (w.sx - 16); z = 8 + r() * (w.sz - 16); tries++; }
    while (tries < 40 && (skip(Math.floor(x), Math.floor(z)) || (wm.open && topSolid(w, Math.floor(x), Math.floor(z), cloudY - 1) < water + 4)));
    if (tries >= 40) continue;
    const t = topSolid(w, Math.floor(x), Math.floor(z), cloudY - 1);
    y = wm.open ? t : 3 + r() * Math.max(1, t - 7);
    let yaw = r() * Math.PI * 2, pitch = wm.open ? -0.55 : (r() - 0.5) * 0.3;
    const len = 45 + Math.floor(r() * 50);
    for (let s = 0; s < len; s++) {
      // now and then the tunnel opens into a bigger room
      const rad = (s % 23 === 11 && r() < 0.5 ? 2.9 : 1.3 + Math.sin(s * 0.3) * 0.3 + r() * 0.4);
      carve(x, y, z, rad, wm.open && s < 14);
      x += Math.cos(yaw) * Math.cos(pitch); z += Math.sin(yaw) * Math.cos(pitch); y += Math.sin(pitch);
      yaw += (r() - 0.5) * 0.5; pitch = Math.max(-0.6, Math.min(0.35, pitch * 0.85 + (r() - 0.5) * 0.2));
      if (wm.open && s === 14) pitch = 0;
      if (y < 2.5) { y = 2.5; pitch = Math.abs(pitch); }
      if (!wm.open && y > topSolid(w, Math.floor(x), Math.floor(z), cloudY - 1) - 4) pitch = -Math.abs(pitch) - 0.1;
    }
  }
  // ore: easy to spot on cave walls, rarer deep in the rock
  if (ore) for (let y = 1; y < cloudY - 6; y++) for (let z = 1; z < w.sz - 1; z++) for (let x = 1; x < w.sx - 1; x++) {
    if (w.get(x, y, z) !== B.stone || skip(x, z)) continue;
    const open = !w.get(x + 1, y, z) || !w.get(x - 1, y, z) || !w.get(x, y + 1, z) || !w.get(x, y - 1, z) || !w.get(x, y, z + 1) || !w.get(x, y, z - 1);
    const k = open ? 1 : 0.25, v = r();
    if (v < 0.05 * k) w.set(x, y, z, B.coalore);
    else if (y < 11 && v < 0.08 * k) w.set(x, y, z, B.ironore);
    else if (y < 7 && v < 0.098 * k) w.set(x, y, z, B.goldore);
  }
}

// ---- the village: a plaza with a well, four little houses, a farm patch, lantern posts and a horse paddock
export function findVillageSpot(w, home, opts, strict = true) {
  const { cloudY, built } = opts;
  let best = null, bestScore = -1e9;
  for (let k = 0; k < 18; k++) for (const rad of [36, 42]) {
    const a = k / 18 * Math.PI * 2, cx = Math.round(home.x + Math.cos(a) * rad), cz = Math.round(home.z + 6 + Math.sin(a) * rad);
    if (cx < 22 || cz < 22 || cx > w.sx - 22 || cz > w.sz - 22) continue;
    if ((strict ? [[0, 0], [-16, -16], [16, -16], [-16, 16], [16, 16]] : [[0, 0]]).some(([dx, dz]) => biomeAt(cx + dx, cz + dz, w.sx) !== 'plain')) continue;
    let score = -Math.abs(cx - cz) * 2;
    for (let z = cz - 14; z <= cz + 14; z += 2) for (let x = cx - 14; x <= cx + 14; x += 2) {
      if (built && built[z * w.sx + x]) score -= 500;
      const t = topSolid(w, x, z, cloudY - 1), id = w.get(x, t, z);
      score += id === B.water ? -3 : 1; score -= Math.abs(t - 11) * 0.4;
    }
    if (score > bestScore) { bestScore = score; best = { x: cx, z: cz }; }
  }
  if (bestScore > -200) return best;
  return strict ? findVillageSpot(w, home, opts, false) : null;
}

export function buildVillage(w, cx, cz, { water, cloudY }) {
  // ground level: the middle height of the area
  const hs = []; for (let z = cz - 10; z <= cz + 10; z += 2) for (let x = cx - 10; x <= cx + 10; x += 2) hs.push(topSolid(w, x, z, cloudY - 1));
  hs.sort((a, b) => a - b); const h0 = Math.max(water + 2, Math.min(15, hs[hs.length >> 1]));
  const R = 17;
  for (let z = cz - R; z <= cz + R; z++) for (let x = cx - R; x <= cx + R; x++) {
    if (!w.inside(x, 0, z)) continue;
    const d = Math.max(Math.abs(x - cx), Math.abs(z - cz)), edge = Math.max(0, d - 14);
    for (let y = 1; y < cloudY - 1; y++) {
      if (y < h0 - edge * 2 - 1) { if (!w.get(x, y, z)) w.set(x, y, z, B.stone); }
      else if (y < h0) w.set(x, y, z, B.dirt);
      else if (y === h0) w.set(x, y, z, edge > 2 ? w.get(x, y, z) || B.grass : B.grass);
      else if (edge < 3) w.set(x, y, z, 0);
    }
  }
  const f = h0 + 1, set = (x, y, z, id) => w.set(x, y, z, id);
  // paths
  for (let i = -13; i <= 13; i++) { set(cx + i, h0, cz, B.sand); set(cx, h0, cz + i, B.sand); set(cx + i, h0, cz + 1, B.sand); set(cx + 1, h0, cz + i, B.sand); }
  // plaza with a well
  for (let z = cz - 3; z <= cz + 4; z++) for (let x = cx - 3; x <= cx + 4; x++) set(x, h0, z, B.cobble);
  for (let z = cz - 1; z <= cz + 2; z++) for (let x = cx - 1; x <= cx + 2; x++) {
    const rim = x === cx - 1 || x === cx + 2 || z === cz - 1 || z === cz + 2;
    if (rim) set(x, f, z, B.cobble); else { set(x, h0, z, B.water); set(x, h0 - 1, z, B.water); }
  }
  for (const [x, z] of [[cx - 1, cz - 1], [cx + 2, cz - 1], [cx - 1, cz + 2], [cx + 2, cz + 2]]) { set(x, f + 1, z, B.log); set(x, f + 2, z, B.log); }
  for (let z = cz - 1; z <= cz + 2; z++) for (let x = cx - 1; x <= cx + 2; x++) set(x, f + 3, z, B.planks);
  // lantern posts around the plaza
  for (const [x, z] of [[cx - 4, cz - 4], [cx + 5, cz - 4], [cx - 4, cz + 5], [cx + 5, cz + 5]]) { set(x, f, z, B.log); set(x, f + 1, z, B.log); set(x, f + 2, z, B.lantern); }
  // four little houses, doors facing the plaza
  const house = (hx, hz, W, D, door) => {
    for (let z = hz; z < hz + D; z++) for (let x = hx; x < hx + W; x++) {
      set(x, h0, z, B.planks);
      const edge = x === hx || x === hx + W - 1 || z === hz || z === hz + D - 1;
      const corner = (x === hx || x === hx + W - 1) && (z === hz || z === hz + D - 1);
      for (let y = f; y < f + 4; y++) set(x, y, z, edge ? (corner ? B.log : y === f ? B.cobble : B.planks) : 0);
    }
    // windows
    for (const [x, z] of [[hx + 1, hz], [hx + W - 2, hz], [hx + 1, hz + D - 1], [hx + W - 2, hz + D - 1], [hx, hz + 2], [hx + W - 1, hz + 2]]) set(x, f + 1, z, B.glass);
    const [dx, dz] = door; set(dx, f, dz, 0); set(dx, f + 1, dz, 0); set(dx, f + 2, dz, 0);
    // hay roof in steps
    for (let k = 0; k < 4; k++) for (let z = hz - 1 + k; z <= hz + D - k; z++) for (let x = hx - 1 + k; x <= hx + W - k; x++) {
      if (k === 3 || x === hx - 1 + k || x === hx + W - k || z === hz - 1 + k || z === hz + D - k) set(x, f + 4 + k, z, B.hay);
    }
    set(hx + (W >> 1), f + 3, hz + (D >> 1), B.lantern);
  };
  house(cx - 4, cz - 13, 7, 6, [cx, cz - 8]);
  house(cx - 2, cz + 8, 7, 6, [cx + 1, cz + 8]);
  house(cx - 13, cz - 2, 6, 7, [cx - 8, cz + 1]);
  house(cx + 9, cz - 4, 6, 7, [cx + 9, cz]);
  // a farm patch with hay bales
  const fx = cx + 6, fz = cz + 6;
  for (let z = fz; z < fz + 5; z++) for (let x = fx; x < fx + 6; x++) set(x, h0, z, x === fx + 2 ? B.water : B.dirt);
  set(fx - 1, f, fz, B.hay); set(fx - 1, f, fz + 1, B.hay); set(fx - 1, f + 1, fz, B.hay);
  const crops = [];
  for (let z = fz; z < fz + 5; z++) for (const x of [fx, fx + 1, fx + 3, fx + 4, fx + 5]) if ((x + z) % 2 === 0) crops.push({ x, y: f, z });
  // a horse paddock
  const px = cx - 13, pz = cz + 6, PW = 8, PD = 7;
  for (let z = pz; z < pz + PD; z++) for (let x = px; x < px + PW; x++) {
    set(x, h0, z, B.grass);
    const fence = x === px || x === px + PW - 1 || z === pz || z === pz + PD - 1;
    if (fence && !(z === pz && (x === px + PW - 3 || x === px + PW - 4))) set(x, f, z, (x === px || x === px + PW - 1) && (z === pz || z === pz + PD - 1) ? B.log : B.planks);
  }
  set(px + 2, f, pz + 4, B.hay); set(px + 3, h0, pz + 2, B.water);
  w.markAllDirty();
  return { x: cx + 0.5, y: f, z: cz + 0.5, r: 12, paddock: [px + 1, pz + 1, px + PW - 2, pz + PD - 2], crops, campfire: [cx + 4, f, cz - 5] };
}
