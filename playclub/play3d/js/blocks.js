// Block Builder: walk around a little block island and build anything.
import { VoxelWorld, WorldMesh, stepCharacter, OUTFITS, savedOutfit, THREE, loadModels, tint, poof } from './engine.js?v=5';
import { B, BLOCKS, BUILDABLE, SPECIAL } from './blocks-data.js?v=4';
import { applyBiomes, carveCaves, findVillageSpot, buildVillage, builtMap } from './outdoors.js?v=2';
import { createLife, HORSE_NAMES } from './life.js?v=2';
import { PETS, PET_MODELS, petModel, petPortrait, PetTrain } from './pets.js?v=4';
import { PROPS, PROP_KEYS, BED_COLORS, axes, propCells, buildBigHouse } from './house.js?v=3';

// v3: a 256 x 256 world. v2 worlds (128 x 128) are kept as they were in the middle of the new land,
// and v1 islands (48x30x48) are moved into the middle of a new world.
const SX = 256, SY = 32, SZ = 256, WATER = 8, KEY = 'playclub.blocks.world.v3', V2_KEY = 'playclub.blocks.world.v2', V2 = 128, OLD_KEY = 'playclub.blocks.world.v1', OLD = [48, 30, 48];
const SHIFT = (SX - V2) / 2, KEEP_R = 44; // a v2 world keeps everything within KEEP_R of its middle (and all builds), then blends into the new land
const VIEW = 100; // only the land this close is drawn; the fog hides the rest
const PROPS_KEY = 'playclub.blocks.props', TIME_KEY = 'playclub.blocks.time', ORE_KEY = 'playclub.blocks.ores';
const VILLAGE_KEY = 'playclub.blocks.village', ADV_KEY = 'playclub.blocks.outdoors', UNLOCK_KEY = 'playclub.blocks.unlocks', HORSES_KEY = 'playclub.blocks.horses';
const MOBS_KEY = 'playclub.blocks.grumps', BONKS_KEY = 'playclub.blocks.bonks', HOME_KEY = 'playclub.blocks.home', CROPS_KEY = 'playclub.blocks.crops', BASKET_KEY = 'playclub.blocks.basket', PETS_KEY = 'playclub.blocks.pets';
const CROP_KINDS = ['carrot', 'pumpkin', 'berry'], GROW = [18000, 40000]; // sprout -> growing -> ripe (ms)

function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function valueNoise(seed) {
  const r = rng(seed), g = new Float32Array(256); for (let i = 0; i < 256; i++) g[i] = r();
  const h = (x, z) => g[(x * 31 + z * 17 + ((x * z) & 7)) & 255];
  const s = t => t * t * (3 - 2 * t);
  return (x, z) => { const xi = Math.floor(x), zi = Math.floor(z), xf = s(x - xi), zf = s(z - zi);
    const a = h(xi, zi), b = h(xi + 1, zi), c = h(xi, zi + 1), d = h(xi + 1, zi + 1);
    return a + (b - a) * xf + (c - a) * zf + (a - b - c + d) * xf * zf; };
}
function generate(w, seed, blend) {
  w.data.fill(0);
  const n1 = valueNoise(seed), n2 = valueNoise(seed + 7), n3 = valueNoise(seed + 13), r = rng(seed + 99);
  const heights = new Int16Array(SX * SZ);
  for (let z = 0; z < SZ; z++) for (let x = 0; x < SX; x++) {
    const dx = (x - SX / 2) / (SX / 2), dz = (z - SZ / 2) / (SZ / 2), edge = Math.max(0, Math.hypot(dx, dz) - 0.68);
    const hills = n3(x / 26, z / 26);
    let h = 9 + n1(x / 11, z / 11) * 5 + n2(x / 4.5, z / 4.5) * 2 + Math.max(0, hills - 0.55) * 26 - edge * 22;
    const b = blend && blend(x, z);
    if (b && b.t <= 0) { heights[z * SX + x] = -1; continue; } // the old world goes here
    if (b) h = b.h + (h - b.h) * b.t;
    h = Math.max(2, Math.min(SY - 9, Math.round(h))); heights[z * SX + x] = h;
    for (let y = 0; y <= h; y++) {
      let id = y < h - 3 ? B.stone : y < h ? B.dirt : B.grass;
      if (h <= WATER + 1 && y >= h - 2) id = B.sand;
      if (h >= 19 && y === h) id = B.snow;
      if (id === B.stone && y < h - 4 && r() < 0.012) id = B.gemore;
      w.set(x, y, z, id);
    }
    for (let y = h + 1; y <= WATER; y++) w.set(x, y, z, B.water);
  }
  // trees
  const area = (SX * SZ) / (128 * 128);
  for (let k = 0; k < 230 * area; k++) {
    const x = 3 + Math.floor(r() * (SX - 6)), z = 3 + Math.floor(r() * (SZ - 6)), h = heights[z * SX + x];
    if (h <= WATER + 1 || h >= 18 || Math.hypot(x - SX / 2, z - SZ / 2) < 6) continue;
    if (blend && blend(x, z)) continue;
    const t = 3 + Math.floor(r() * 2);
    for (let y = 1; y <= t; y++) w.set(x, h + y, z, B.log);
    for (let y = t - 1; y <= t + 2; y++) { const rad = y > t ? 1 : 2;
      for (let dz = -rad; dz <= rad; dz++) for (let dx = -rad; dx <= rad; dx++)
        if (Math.abs(dx) + Math.abs(dz) <= rad + 1 && !w.get(x + dx, h + y, z + dz)) w.set(x + dx, h + y, z + dz, B.leaves); }
  }
  // clouds
  for (let k = 0; k < 26 * area; k++) { const x = Math.floor(r() * (SX - 8)), z = Math.floor(r() * (SZ - 8)), y = SY - 4 + Math.floor(r() * 2);
    if (blend && (blend(x, z) || blend(x + 6, z + 4))) continue;
    w.fill(x, y, z, x + 3 + Math.floor(r() * 5), y, z + 2 + Math.floor(r() * 4), B.cloud); }
  w.markAllDirty();
}
// put an old small island into the middle of a new big world
function bringOver(w, oldB64) {
  const [ox, oy, oz] = OLD, old = new VoxelWorld(ox, oy, oz); old.load(oldB64);
  const x0 = (SX - ox) / 2, z0 = (SZ - oz) / 2;
  for (let z = 0; z < oz; z++) for (let x = 0; x < ox; x++) {
    for (let y = 0; y < SY; y++) w.set(x0 + x, y, z0 + z, y < oy ? old.get(x, y, z) : 0);
  }
  w.markAllDirty();
}

// Bring a 128 x 128 world into the middle of a new 256 x 256 one. Everything near its middle and
// everything the kids built stays exactly as it was; the old coast blends into the new land around it.
function growFromV2(w, oldB64, seed, village) {
  const keepR = KEEP_R, blendR = KEEP_R + 16;
  const o = new VoxelWorld(V2, SY, V2); o.load(oldB64);
  const built = builtMap(o, SY - 5), C = V2 / 2;
  const tops = new Int16Array(V2 * V2);
  for (let z = 0; z < V2; z++) for (let x = 0; x < V2; x++) {
    let t = 2; for (let y = SY - 6; y >= 0; y--) { const id = o.get(x, y, z); if (id && BLOCKS[id].solid && id !== B.leaves && id !== B.log && id !== B.cloud) { t = y; break; } }
    // the old world sloped down into the sea near its edges; blend from the land as it was before that slope
    const dip = Math.max(0, Math.hypot((x - C) / C, (z - C) / C) - 0.68) * 22;
    tops[z * V2 + x] = t + dip;
  }
  const inVillage = (ox, oz) => village && Math.hypot(ox + 0.5 - village.x, oz + 0.5 - village.z) < (village.r || 12) + 3;
  const blend = (x, z) => {
    const ox = x - SHIFT, oz = z - SHIFT, d = Math.hypot(ox + 0.5 - C, oz + 0.5 - C);
    const inside = ox >= 0 && oz >= 0 && ox < V2 && oz < V2;
    if (inside && (built[oz * V2 + ox] || d <= keepR || inVillage(ox, oz))) return { t: 0 };
    if (d >= blendR) return null;
    const k = Math.max(0.05, (d - keepR) / (blendR - keepR)), cx = Math.max(0, Math.min(V2 - 1, ox)), cz = Math.max(0, Math.min(V2 - 1, oz));
    return { t: k * k * (3 - 2 * k), h: tops[cz * V2 + cx] };
  };
  generate(w, seed, blend);
  for (let oz = 0; oz < V2; oz++) for (let ox = 0; ox < V2; ox++) {
    const b = blend(ox + SHIFT, oz + SHIFT); if (!b || b.t > 0) continue;
    for (let y = 0; y < SY; y++) w.set(ox + SHIFT, y, oz + SHIFT, o.get(ox, y, oz));
  }
  w.markAllDirty();
  // where the old world is (no new snow or sand there, and no new caves under builds)
  return (x, z) => { const b = blend(x, z); return !!b && (b.t < 1); };
}
// every saved spot moves with the world
function shiftSaved(d, home, crops, props, village, horses) {
  const xz = o => { if (!o) return; if (o.x != null) o.x += d; if (o.z != null) o.z += d; if (o.cx != null) o.cx += d; if (o.cz != null) o.cz += d; if (o.ax != null) o.ax += d; if (o.az != null) o.az += d; };
  const box = a => Array.isArray(a) ? a.map(v => v + d) : a;
  if (home) { xz(home); xz(home.bed); home.pen = box(home.pen); home.farm = box(home.farm); }
  crops.forEach(xz); props.forEach(xz);
  if (village) { xz(village); village.paddock = box(village.paddock); }
  for (const h of horses) { xz(h); h.pen = box(h.pen); }
}

// A ready-made home: a little house, a fenced farm with crops planted, and an animal pen.
// Everything is ordinary blocks, so the kids can change it however they like.
function buildHome(w, cx, cz) {
  let h0 = 0; for (let y = SY - 6; y >= 0; y--) if (w.solidAt(cx, y, cz) && w.get(cx, y, cz) !== B.leaves && w.get(cx, y, cz) !== B.log) { h0 = y; break; }
  h0 = Math.max(WATER + 2, Math.min(16, h0));
  // flatten the yard
  for (let z = cz - 8; z <= cz + 21; z++) for (let x = cx - 17; x <= cx + 17; x++) {
    if (!w.inside(x, 0, z)) continue;
    const edge = Math.max(Math.abs(x - cx) - 15, z < cz - 6 ? cz - 6 - z : z > cz + 19 ? z - cz - 19 : 0, 0);
    for (let y = 0; y < SY - 5; y++) {
      if (y < h0 - edge * 2 - 2) w.set(x, y, z, w.get(x, y, z) || B.stone);
      else if (y < h0) w.set(x, y, z, B.dirt);
      else if (y === h0) w.set(x, y, z, B.grass);
      else w.set(x, y, z, 0);
    }
  }
  const f = h0 + 1; // first floor level
  // path to the door
  for (let z = cz - 2; z < cz + 4; z++) w.set(cx, h0, z, B.sand);
  // farm: fenced plot to the right with dirt rows and a water row
  const fx = cx + 6, fz = cz - 3, FW = 9, FD = 8;
  for (let z = fz; z < fz + FD; z++) for (let x = fx; x < fx + FW; x++) {
    const fence = x === fx || x === fx + FW - 1 || z === fz || z === fz + FD - 1;
    if (fence) { if (!(x === fx && (z === cz || z === cz + 1))) w.set(x, f, z, x === fx || x === fx + FW - 1 ? (z === fz || z === fz + FD - 1 ? B.log : B.planks) : B.planks); continue; }
    w.set(x, h0, z, x === fx + 4 ? B.water : B.dirt);
  }
  // pen for the farm animals, to the left
  const px = cx - 15, pz = cz - 3, PW = 9, PD = 8;
  for (let z = pz; z < pz + PD; z++) for (let x = px; x < px + PW; x++) {
    const fence = x === px || x === px + PW - 1 || z === pz || z === pz + PD - 1;
    if (fence) w.set(x, f, z, (x === px || x === px + PW - 1) && (z === pz || z === pz + PD - 1) ? B.log : B.planks);
  }
  w.set(px + 3, h0, pz + 3, B.water); w.set(px + 4, h0, pz + 3, B.water);
  w.markAllDirty();
  const crops = [];
  for (let z = fz + 1; z < fz + FD - 1; z++) for (let x = fx + 1; x < fx + FW - 1; x++) {
    if (x === fx + 4 || (x + z) % 2) continue;
    crops.push({ x, y: f, z, kind: CROP_KINDS[(x + z * 3) % 3], t: Date.now() - (z % 3 === 0 ? GROW[1] : z % 3 === 1 ? GROW[0] : 0) });
  }
  const house = buildBigHouse(w, cx, cz, f);
  return { home: { x: cx + 0.5, y: f, z: cz - 1.5, v: 2, cx, cz, bed: house.bed, pen: [px + 1, pz + 1, px + PW - 2, pz + PD - 2], farm: [fx, fz, fx + FW - 1, fz + FD - 1] }, crops, props: house.props };
}
// Snowy and desert lands, caves with ore, the village with its horses, and a campfire in the yard.
// fresh = a brand new world; otherwise only untouched natural ground changes.
function growOutdoors(w, seed, home, fresh, more = 1) {
  const opts = { water: WATER, cloudY: SY - 5 };
  const hx = home ? (home.cx ?? Math.floor(home.x)) : SX / 2, hz = home ? (home.cz ?? Math.round(home.z + 1.5)) : SZ / 2;
  const homeArea = (x, z) => x > hx - 21 && x < hx + 21 && z > hz - 12 && z < hz + 25;
  const built = fresh ? null : builtMap(w, SY - 5);
  const skip = (x, z) => homeArea(x, z) || !!(built && built[z * SX + x]);
  applyBiomes(w, seed, { ...opts, skip });
  const area = (w.sx * w.sz) / (128 * 128);
  carveCaves(w, seed, { ...opts, skip, closed: Math.round(14 * area * more), open: Math.round(7 * area * more) });
  const out = { village: null, crops: [], props: [], horses: [] };
  const spot = findVillageSpot(w, { x: hx + 0.5, z: hz }, { ...opts, built });
  if (spot) {
    const v = buildVillage(w, spot.x, spot.z, opts);
    out.village = { x: v.x, y: v.y, z: v.z, r: v.r, paddock: v.paddock };
    v.crops.forEach((c, i) => out.crops.push({ ...c, kind: CROP_KINDS[i % 3], t: Date.now() - GROW[1] }));
    out.props.push({ k: 'campfire', x: v.campfire[0], y: v.campfire[1], z: v.campfire[2], r: 0 });
    const [x0, z0, x1, z1] = v.paddock;
    for (let i = 0; i < 3; i++) out.horses.push({ c: 1 + i, name: HORSE_NAMES[1 + i], tame: false, x: x0 + 1.5 + i * 1.8, y: v.y, z: z0 + 1.5 + (i % 2) * 2, r: Math.random() * 6, pen: v.paddock });
  }
  if (home) {
    const f = home.y, cxf = hx - 4, czf = hz - 6;
    if (!w.get(cxf, f, czf) && w.solidAt(cxf, f - 1, czf)) out.props.push({ k: 'campfire', x: cxf, y: f, z: czf, r: 0 });
    out.horses.push({ c: 0, name: HORSE_NAMES[0], tame: true, x: hx + 3.5, y: f, z: hz - 6.5, r: Math.PI, ax: hx + 3.5, az: hz - 6.5 });
  }
  w.markAllDirty();
  return out;
}
function topAt(w, x, z) { for (let y = w.sy - 1; y >= 0; y--) if (w.solidAt(x, y, z)) return y + 1; return 1; }

export async function createGame(ctx) {
  const { stage, assets, player, cam, toast, sound, $, input } = ctx;
  const models = await loadModels(['villager', 'horse', 'grump', 'crop_sprout', 'crop_grow', 'crop_carrot', 'crop_pumpkin', 'crop_berry', 'cow', 'sheep', 'fish', ...PROP_KEYS, ...PET_MODELS]);
  const world = new VoxelWorld(SX, SY, SZ, { edgeSolid: true });
  const mesh = new WorldMesh(world, stage.scene, assets.atlas, { range: VIEW });
  let ok = false, moved = false;
  try { const saved = localStorage.getItem(KEY); if (saved) { world.load(saved); ok = true; } } catch { ok = false; }
  let home = null, crops = [], props = [], village = null;
  try { village = JSON.parse(localStorage.getItem(VILLAGE_KEY)); } catch { village = null; }
  let unlocked = []; try { unlocked = JSON.parse(localStorage.getItem(UNLOCK_KEY)) || []; } catch {}
  try { home = JSON.parse(localStorage.getItem(HOME_KEY)); crops = JSON.parse(localStorage.getItem(CROPS_KEY)) || []; props = JSON.parse(localStorage.getItem(PROPS_KEY)) || []; } catch { home = null; crops = []; props = []; }
  function newWorld(fromOld) {
    generate(world, (Date.now() & 0xffff) + 1);
    if (fromOld) bringOver(world, fromOld);
    // the house and farm go in the middle, or just north of an island that was brought over
    const made = buildHome(world, SX / 2, fromOld ? (SZ - OLD[2]) / 2 - 22 : SZ / 2);
    home = made.home; crops = made.crops; props = made.props;
    const extra = growOutdoors(world, (Date.now() & 0xffff) + 3, home, !fromOld);
    village = extra.village; crops.push(...extra.crops); props.push(...extra.props);
    localStorage.setItem(VILLAGE_KEY, JSON.stringify(village)); localStorage.setItem(HORSES_KEY, JSON.stringify(extra.horses)); localStorage.setItem(ADV_KEY, '1');
    localStorage.setItem(HOME_KEY, JSON.stringify(home)); localStorage.setItem(CROPS_KEY, JSON.stringify(crops)); localStorage.setItem(PROPS_KEY, JSON.stringify(props));
  }
  // a 128 x 128 world from before: keep it in the middle of the bigger land
  if (!ok) {
    let v2 = null; try { v2 = localStorage.getItem(V2_KEY); } catch {}
    if (v2) try {
      let horses = []; try { horses = JSON.parse(localStorage.getItem(HORSES_KEY)) || []; } catch {}
      const seed = (Date.now() & 0xffff) + 5, oldZone = growFromV2(world, v2, seed, village);
      shiftSaved(SHIFT, home, crops, props, village, horses);
      if (localStorage.getItem(ADV_KEY)) {
        const opts = { water: WATER, cloudY: SY - 5 };
        const hx = home ? home.cx ?? Math.floor(home.x) : SX / 2, hz = home ? home.cz ?? Math.round(home.z + 1.5) : SZ / 2;
        const homeArea = (x, z) => x > hx - 21 && x < hx + 21 && z > hz - 12 && z < hz + 25;
        // the new land gets its snowy and sandy parts and lots of caves
        applyBiomes(world, seed, { ...opts, skip: oldZone });
        carveCaves(world, seed, { ...opts, skip: oldZone, closed: 44, open: 22 });
        // and a few new caves pop up in the old land too, away from the house and anything built
        const built = builtMap(world, SY - 5);
        carveCaves(world, seed + 11, { ...opts, skip: (x, z) => !oldZone(x, z) || !!built[z * SX + x] || homeArea(x, z), closed: 5, open: 4 });
        world.markAllDirty();
      }
      localStorage.setItem(HOME_KEY, JSON.stringify(home)); localStorage.setItem(CROPS_KEY, JSON.stringify(crops)); localStorage.setItem(PROPS_KEY, JSON.stringify(props));
      localStorage.setItem(VILLAGE_KEY, JSON.stringify(village)); localStorage.setItem(HORSES_KEY, JSON.stringify(horses));
      ok = true; moved = true;
    } catch (e) { console.warn('could not bring the old world over', e); ok = false; }
  }
  if (!ok) {
    let old = null; try { old = localStorage.getItem(OLD_KEY); } catch {}
    newWorld(old); moved = !!old;
  }
  let life = null;
  // worlds made before the village: add the snowy and desert lands, caves, village, horses and fires once
  if (ok && !localStorage.getItem(ADV_KEY)) {
    const extra = growOutdoors(world, (Date.now() & 0xffff) + 3, home, false);
    village = extra.village; crops.push(...extra.crops);
    for (const p of extra.props) if (!world.get(p.x, p.y, p.z)) props.push(p);
    if (home && home.v === 2 && !props.some(p => p.k === 'fireplace')) {
      const fx = home.cx, fz = home.cz + 9, f = home.y;
      if (!world.get(fx, f, fz) && !world.get(fx, f + 1, fz)) props.push({ k: 'fireplace', x: fx, y: f, z: fz, r: 2 });
    }
    localStorage.setItem(VILLAGE_KEY, JSON.stringify(village)); localStorage.setItem(HORSES_KEY, JSON.stringify(extra.horses)); localStorage.setItem(ADV_KEY, '1');
    localStorage.setItem(CROPS_KEY, JSON.stringify(crops)); localStorage.setItem(PROPS_KEY, JSON.stringify(props));
    moved = true;
  }
  const saveUnlocks = () => { try { localStorage.setItem(UNLOCK_KEY, JSON.stringify(unlocked)); } catch {} };
  const spawn = () => { const x = home ? home.x : SX / 2 + 0.5, z = home ? home.z : SZ / 2 + 0.5; player.pos.set(x, topAt(world, Math.floor(x), Math.floor(z)) + 0.01, z); player.vel.set(0, 0, 0); };
  spawn(); cam.yaw = Math.PI; cam.target.copy(player.pos);
  mesh.focus(player.pos.x, player.pos.z); mesh.update(999, 72);
  stage.scene.fog.near = 34; stage.scene.fog.far = 98;
  $('title').textContent = 'Block Builder';

  // ---- saving
  let saveTimer = 0;
  const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => {
    const data = world.serialize();
    try { localStorage.setItem(KEY, data); }
    catch { // make room: the copy of the smaller world from before is not needed any more
      try { localStorage.removeItem(V2_KEY); localStorage.removeItem(OLD_KEY); localStorage.setItem(KEY, data); } catch { toast('This device is out of room to save.'); } }
    try { localStorage.setItem(TIME_KEY, dayT.toFixed(4)); } catch {} }, 700); };

  if (moved || !ok) save();

  // ---- tools: build / break + hotbar
  let mode = 'build', slots = ['seeds', 'planks', 'p:campfire', 'grass', 'p:bed', 'p:chest', 'rod'], sel = 0;
  const slotName = k => k === 'seeds' ? 'Seeds' : k === 'rod' ? 'Fishing rod' : k.startsWith('p:') ? PROPS[k.slice(2)].name : BLOCKS[B[k]].name + ' block';
  const slotIcon = k => k === 'rod' ? 'p_rod' : k.startsWith('p:') ? 'p_' + k.slice(2) : k;
  const tools = $('tools');
  const shownSlots = () => innerWidth < 600 ? 3 : slots.length;
  addEventListener('resize', () => drawTools());
  function drawTools() {
    tools.replaceChildren();
    const m = document.createElement('button'); m.type = 'button'; m.className = 'mode' + (mode === 'break' ? ' breaking' : '');
    m.innerHTML = mode === 'build' ? '🧱 Build' : '⛏️ Break'; m.setAttribute('aria-label', mode === 'build' ? 'Building. Tap to switch to breaking' : 'Breaking. Tap to switch to building');
    m.onclick = () => { mode = mode === 'build' ? 'break' : 'build'; drawTools(); };
    tools.append(m);
    const vis = shownSlots(); if (sel >= vis) sel = vis - 1;
    slots.slice(0, vis).forEach((k, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'slot' + (i === sel && mode === 'build' ? ' on' : '');
      b.innerHTML = `<img src="assets/icons/${slotIcon(k)}.png" alt="">`; b.setAttribute('aria-label', slotName(k));
      b.onclick = () => { sel = i; mode = 'build'; drawTools(); };
      tools.append(b);
    });
    const more = document.createElement('button'); more.type = 'button'; more.className = 'slot'; more.innerHTML = '<b style="font-size:30px;color:#45307a">＋</b>';
    more.setAttribute('aria-label', 'More blocks and furniture'); more.onclick = picker; tools.append(more);
  }
  function picker() {
    ctx.paused = true; const p = $('panel'); p.hidden = false;
    p.innerHTML = '<div class="card"><h1>Pick something</h1><h3 class="ph">Tools</h3><div class="picker" data-g="tools"></div><h3 class="ph">Furniture</h3><div class="picker" data-g="props"></div><h3 class="ph">Blocks</h3><div class="picker" data-g="blocks"></div><div class="row"><button class="big soft" type="button">Done</button></div></div>';
    const groups = { tools: ['seeds', 'rod'], props: PROP_KEYS.map(k => 'p:' + k), blocks: [...BUILDABLE, ...SPECIAL] };
    for (const [g, list] of Object.entries(groups)) {
      const grid = p.querySelector(`[data-g="${g}"]`);
      for (const k of list) {
        const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<img src="assets/icons/${slotIcon(k)}.png" alt="">`; b.setAttribute('aria-label', slotName(k)); b.title = slotName(k);
        const locked = SPECIAL.includes(k) && !unlocked.includes(k);
        if (locked) { b.classList.add('locked'); b.innerHTML += '<i>🔒</i>'; b.onclick = () => toast('Trade with Bo the builder in the village to get this block!', 2200); grid.append(b); continue; }
        b.onclick = () => { const i = slots.indexOf(k), vis = shownSlots(); if (i < 0 || i >= vis) { const t = Math.min(sel, vis - 1); if (i >= 0) slots[i] = slots[t]; slots[t] = k; sel = t; } else sel = i; mode = 'build'; close(); };
        grid.append(b);
      }
    }
    const close = () => { p.hidden = true; ctx.paused = false; drawTools(); };
    p.querySelector('.big').onclick = close;
  }
  drawTools();
  $('hint').textContent = 'Arrows: walk · Space: jump · Click: build or use · Right-click: break · F: bonk · Drag: look';
  addEventListener('keydown', e => {
    if (ctx.paused) return;
    const n = +e.key; if (n >= 1 && n <= slots.length) { sel = n - 1; mode = 'build'; drawTools(); }
    if (e.key.toLowerCase() === 'b') { mode = mode === 'build' ? 'break' : 'build'; drawTools(); }
  });

  // ---- tap / click on the world
  const ray = new THREE.Raycaster();
  function onTap(cx, cy, btn) {
    if (ctx.paused) return;
    const r = stage.renderer.domElement.getBoundingClientRect();
    ray.setFromCamera({ x: ((cx - r.left) / r.width) * 2 - 1, y: -((cy - r.top) / r.height) * 2 + 1 }, stage.camera);
    const hit = world.raycast(ray.ray.origin, ray.ray.direction, 45);
    const breakingNow = btn === 'alt' || mode === 'break';
    // furniture: doors, chests, beds, the stove and lamps do something when tapped
    const pHit = propObjs.size ? ray.intersectObjects([...propObjs.values()], true)[0] : null;
    if (pHit && (!hit || pHit.distance <= hit.t + 0.6)) {
      let o = pHit.object; while (o && !o.userData.prop) o = o.parent;
      const pr = o?.userData.prop;
      if (pr && pHit.distance < 14) {
        if (breakingNow) { removeProp(pr); sound.play('break'); mesh.update(); save(); return; }
        if (PROPS[pr.k].action) { propAction(pr); return; }
      }
    }
    // fishing: tap the water
    if (!breakingNow && slots[sel] === 'rod') {
      const wHit = world.raycast(ray.ray.origin, ray.ray.direction, 45, id => id > 0);
      if (wHit && world.get(wHit.x, wHit.y, wHit.z) === B.water) { castLine(wHit); return; }
      toast('Tap the water to fish! 🎣', 1300); return;
    }
    // crops, farm animals and pets first
    const lHit = life && btn !== 'alt' ? ray.intersectObjects(life.things(), true)[0] : null;
    if (lHit && (!hit || lHit.distance <= hit.t + 0.5)) {
      let o = lHit.object; while (o && !o.userData.kind) o = o.parent;
      if (o && lHit.distance < 16 && life.tapThing(o)) return;
      if (o && lHit.distance >= 16) { toast('Walk closer!', 1000); return; }
    }
    const things = [...cropObjs.map(c => c.m), ...animals.map(a => a.root), ...train.list.map(p => p.m)];
    const tHit = things.length ? ray.intersectObjects(things, true)[0] : null;
    if (tHit && (!hit || tHit.distance <= hit.t + 0.3) && btn !== 'alt') {
      const root = o => { while (o && !o.userData.kind) o = o.parent; return o; };
      const r0 = root(tHit.object);
      if (r0?.userData.kind === 'crop') { tapCrop(r0.userData.ref); return; }
      if (r0?.userData.kind === 'animal' || r0?.userData.kind === 'pet') { hearts3(r0.position); return; }
    }
    const mobHit = grumps.length ? ray.intersectObjects(grumps.map(g => g.root), true)[0] : null;
    if (mobHit && (!hit || mobHit.distance <= hit.t + 0.5)) {
      const g = grumps.find(m => { let o = mobHit.object; while (o) { if (o === m.root) return true; o = o.parent; } return false; });
      if (g) { if (g.root.position.distanceTo(player.pos) < 9) bonk(g); else toast('Walk closer to bonk it!'); return; }
    }
    if (!hit) return;
    const breaking = btn === 'alt' || mode === 'break';
    if (breaking) {
      if (hit.y === 0) return toast('That is the bottom of the world!');
      const was = world.get(hit.x, hit.y, hit.z);
      if (was === B.prop) { const pr = propAt(hit.x, hit.y, hit.z); if (pr) { removeProp(pr); sound.play('break'); mesh.update(); save(); } return; }
      world.set(hit.x, hit.y, hit.z, 0);
      const ORE = { [B.coalore]: ['coal', '⚫ Coal!', 0x55555f], [B.ironore]: ['iron', '🔩 Iron!', 0xf3d2b4], [B.goldore]: ['gold', '🪙 Gold!', 0xffd84d] }[was];
      if (ORE) { addItem(ORE[0]); poof(stage.scene, new THREE.Vector3(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5), ORE[2], 12); sound.play('coin'); toast(ORE[1], 1100); }
      if (was === B.gemore) { addItem('gem'); poof(stage.scene, new THREE.Vector3(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5), 0xff8fd8, 14); sound.play('coin'); toast('💎 You found a gem!', 1300); }
      removeCropAt(hit.x, hit.y + 1, hit.z); removeCropAt(hit.x, hit.y, hit.z);
      sound.play('break');
    } else {
      const x = hit.x + hit.nx, y = hit.y + hit.ny, z = hit.z + hit.nz;
      if (!world.inside(x, y, z)) return toast('That is the edge of the world.');
      const p = player.pos, hw = player.hw;
      if (cropAt(x, y, z)) return toast('Something is growing there!');
      if (slots[sel] === 'seeds') {
        const below = world.get(x, y - 1, z);
        if (hit.ny !== 1 || (below !== B.dirt && below !== B.grass)) return toast('Plant seeds on top of dirt or grass.');
        if (world.get(x, y, z)) return;
        plant(x, y, z); return;
      }
      if (slots[sel].startsWith('p:')) { placeProp(slots[sel].slice(2), x, y, z); return; }
      if (x + 1 > p.x - hw && x < p.x + hw && z + 1 > p.z - hw && z < p.z + hw && y + 1 > p.y && y < p.y + player.h) return;
      world.set(x, y, z, B[slots[sel]]);
      sound.play('place');
    }
    mesh.update(); save();
  }

  // ---- the farm: crops grow by themselves (even while the game is closed) and grow back after picking
  const cropObjs = []; // { ref, m, stage }
  let basket = { carrot: 0, pumpkin: 0, berry: 0 }; try { Object.assign(basket, JSON.parse(localStorage.getItem(BASKET_KEY)) || {}); } catch {}
  const saveCrops = () => localStorage.setItem(CROPS_KEY, JSON.stringify(crops));
  const cropStage = c => { const age = Date.now() - c.t; return age >= GROW[1] ? 2 : age >= GROW[0] ? 1 : 0; };
  const cropAt = (x, y, z) => crops.find(c => c.x === x && c.y === y && c.z === z);
  function cropModel(c, st) { const m = models[st === 0 ? 'crop_sprout' : st === 1 ? 'crop_grow' : 'crop_' + c.kind].clone(true); m.position.set(c.x + 0.5, c.y, c.z + 0.5); m.userData.kind = 'crop'; m.userData.ref = c; return m; }
  function showCrop(c) {
    const st = cropStage(c); let o = cropObjs.find(k => k.ref === c);
    if (o && o.stage === st) return;
    if (o) { stage.scene.remove(o.m); cropObjs.splice(cropObjs.indexOf(o), 1); }
    const m = cropModel(c, st); stage.scene.add(m); cropObjs.push({ ref: c, m, stage: st });
  }
  function resetFarm() { for (const o of cropObjs) stage.scene.remove(o.m); cropObjs.length = 0; crops.forEach(showCrop); placeAnimals(); }
  function plant(x, y, z) {
    const c = { x, y, z, kind: CROP_KINDS[Math.floor(Math.random() * 3)], t: Date.now() };
    crops.push(c); saveCrops(); showCrop(c); sound.play('place');
    if (crops.length === 1 || Math.random() < 0.15) toast('Planted! Come back when it is ripe.', 1600);
  }
  function removeCropAt(x, y, z) { const c = cropAt(x, y, z); if (!c) return; crops.splice(crops.indexOf(c), 1); saveCrops(); const o = cropObjs.find(k => k.ref === c); if (o) { stage.scene.remove(o.m); cropObjs.splice(cropObjs.indexOf(o), 1); } }
  const PICK = { carrot: '🥕 A carrot!', pumpkin: '🎃 A pumpkin!', berry: '🍓 Strawberries!' };
  function tapCrop(c) {
    if (cropStage(c) < 2) { toast('Still growing! 🌱', 1100); return; }
    basket[c.kind]++; localStorage.setItem(BASKET_KEY, JSON.stringify(basket));
    poof(stage.scene, new THREE.Vector3(c.x + 0.5, c.y + 0.4, c.z + 0.5), c.kind === 'carrot' ? 0xffa64d : c.kind === 'pumpkin' ? 0xffb347 : 0xff5c7a, 10);
    sound.play('coin'); player.swing(); toast(PICK[c.kind], 1000);
    c.t = Date.now(); saveCrops(); showCrop(c); drawStats();
  }
  // ---- farm animals live in their pen
  const animals = [];
  function placeAnimals() {
    for (const a of animals) stage.scene.remove(a.root); animals.length = 0;
    if (!home?.pen) return;
    const [x0, z0, x1, z1] = home.pen;
    ['cow', 'sheep', 'sheep'].forEach((k, i) => {
      const root = models[k].clone(true); root.userData.kind = 'animal';
      root.position.set(x0 + 1.5 + i * 2.2, home.y, z0 + 1.5 + (i % 2) * 2.5); stage.scene.add(root);
      animals.push({ root, dir: Math.random() * 6, t: Math.random() * 3, walk: 0 });
    });
  }
  function updateAnimals(dt) {
    if (!home?.pen) return;
    const [x0, z0, x1, z1] = home.pen;
    for (const a of animals) {
      a.t -= dt; if (a.t <= 0) { a.t = 2 + Math.random() * 3; a.walk = Math.random() < 0.6 ? 0.7 : 0; a.dir = Math.random() * Math.PI * 2; }
      const p = a.root.position, nx = p.x + Math.sin(a.dir) * a.walk * dt, nz = p.z + Math.cos(a.dir) * a.walk * dt;
      if (nx > x0 + 0.6 && nx < x1 + 0.4 && nz > z0 + 0.6 && nz < z1 + 0.4) { p.x = nx; p.z = nz; } else a.t = 0;
      let d = a.dir - a.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); a.root.rotation.y += d * Math.min(1, dt * 4);
      const s = surfaceTop(p.x, p.z); p.y += (s - p.y) * Math.min(1, dt * 10);
    }
  }
  const surfaceTop = (x, z) => { const xi = Math.floor(x), zi = Math.floor(z); for (let y = SY - 1; y >= 0; y--) { const id = world.get(xi, y, zi); if (id && BLOCKS[id].solid && id !== B.leaves && id !== B.log && id !== B.cloud) return y + 1; } return 1; };
  function hearts3(pos) {
    sound.play('check');
    const g = new THREE.Group(); stage.scene.add(g);
    for (let i = 0; i < 3; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: heartTex, transparent: true, depthWrite: false })); sp.scale.setScalar(0.45); sp.position.set(pos.x + (i - 1) * 0.35, pos.y + 1.2 + i * 0.1, pos.z); sp.userData.vy = 1 + i * 0.3; g.add(sp); }
    let t = 0; const tick = () => { t += 1 / 60; g.children.forEach(sp => { sp.position.y += sp.userData.vy / 60; sp.material.opacity = Math.max(0, 1 - t); }); if (t < 1) requestAnimationFrame(tick); else stage.scene.remove(g); }; requestAnimationFrame(tick);
  }
  const heartTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.font = '52px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('💖', 32, 36); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  // ---- pets that follow you around (pick up to 3)
  const train = new PetTrain(stage.scene, (x, z) => ({ y: surfaceTop(x, z) }));
  let petIds = []; try { petIds = JSON.parse(localStorage.getItem(PETS_KEY)) || []; } catch {}
  function placePets() {
    train.clear();
    petIds.forEach((id, i) => { const pt = PETS.find(p => p.id === id); if (!pt) return; const m = petModel(models, pt); m.userData.kind = 'pet'; train.add(m, pt, player.pos.clone().add(new THREE.Vector3(-1 - i, 0, -1))); });
  }
  function petsPanel() {
    ctx.paused = true; const p = $('panel'); p.hidden = false;
    p.innerHTML = `<div class="card"><h1>Your pets</h1><p class="sub">Tap up to 3 pets to take them with you.</p><div class="pets book"></div>
      <div class="row"><button class="big" data-go type="button">Done</button></div></div>`;
    const list = p.querySelector('.pets');
    const draw = () => { list.replaceChildren(); for (const pt of PETS) { const on = petIds.includes(pt.id), b = document.createElement('button'); b.type = 'button'; b.className = 'pet choose' + (on ? ' on' : '');
      b.setAttribute('aria-pressed', on); b.innerHTML = `<img alt="" src="${petPortrait(models, pt)}"><span>${pt.name}</span>${on ? '<small>With you ✓</small>' : ''}`;
      b.onclick = () => { if (on) petIds = petIds.filter(x => x !== pt.id); else { petIds.push(pt.id); if (petIds.length > 3) petIds.shift(); } localStorage.setItem(PETS_KEY, JSON.stringify(petIds)); draw(); };
      list.append(b); } };
    draw();
    p.querySelector('[data-go]').onclick = () => { p.hidden = true; placePets(); ctx.paused = false; if (petIds.length) toast('Your pets will follow you!', 1600); drawStats(); };
  }

  // ---- furniture: models on top of invisible solid cells
  const propObjs = new Map(), cellProp = new Map();
  const ck = (x, y, z) => x + ',' + y + ',' + z;
  const saveProps = () => { try { localStorage.setItem(PROPS_KEY, JSON.stringify(props)); } catch {} };
  const propAt = (x, y, z) => cellProp.get(ck(x, y, z));
  function propMesh(p) {
    const d = PROPS[p.k], m = models[p.k].clone(true), { fx, fz, rx, rz } = axes(p.r), [w, , dep] = d.size;
    m.traverse(o => { if (o.isMesh) o.material = o.material.clone(); });
    if (p.k === 'bed' && p.c) tint(m, 'blanket', p.c);
    m.position.set(p.x + 0.5 + rx * (w - 1) / 2 - fx * (dep - 1) / 2, p.y, p.z + 0.5 + rz * (w - 1) / 2 - fz * (dep - 1) / 2);
    m.rotation.y = Math.atan2(fx, fz);
    if (p.k === 'door' && p.open) { m.rotation.y += Math.PI / 2; m.position.x += -rx * 0.42 - fx * 0.42; m.position.z += -rz * 0.42 - fz * 0.42; }
    if (d.action === 'lamp' || d.action === 'tv') m.traverse(o => { if (o.isMesh && o.material.emissive && o.material.emissive.getHex()) { o.material.emissiveIntensity = p.off ? 0 : 1; if (p.k === 'tv') m.userData.screen = o.material; } });
    m.userData.prop = p; return m;
  }
  function showProp(p) { const old = propObjs.get(p); if (old) stage.scene.remove(old); const m = propMesh(p); stage.scene.add(m); propObjs.set(p, m); }
  function setCells(p, on) {
    const solid = !PROPS[p.k].flat && !(p.k === 'door' && p.open);
    for (const [x, y, z] of propCells(p)) {
      if (on) { cellProp.set(ck(x, y, z), p); if (solid) world.set(x, y, z, B.prop); else if (world.get(x, y, z) === B.prop) world.set(x, y, z, 0); }
      else { cellProp.delete(ck(x, y, z)); if (world.get(x, y, z) === B.prop) world.set(x, y, z, 0); }
    }
  }
  function addProp(p) { props.push(p); setCells(p, true); showProp(p); }
  function removeProp(p) {
    setCells(p, false); const m = propObjs.get(p); if (m) stage.scene.remove(m); propObjs.delete(p); props.splice(props.indexOf(p), 1);
    if (p.items) for (const [k, n] of Object.entries(p.items)) addItem(k, n, true); // what was inside goes to the bag
    saveProps(); drawStats();
  }
  function loadProps() { for (const m of propObjs.values()) stage.scene.remove(m); propObjs.clear(); cellProp.clear(); for (const p of props) { setCells(p, true); showProp(p); } }
  function placeProp(k, x, y, z) {
    const dx = player.pos.x - (x + 0.5), dz = player.pos.z - (z + 0.5);
    const r = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : (dz > 0 ? 0 : 2);
    const p = { k, x, y, z, r }; if (k === 'bed') p.c = BED_COLORS[props.filter(q => q.k === 'bed').length % BED_COLORS.length];
    if (k === 'chest' || k === 'fridge') p.items = {};
    for (const [cx, cy, cz] of propCells(p)) {
      if (!world.inside(cx, cy, cz) || world.get(cx, cy, cz) || propAt(cx, cy, cz) || cropAt(cx, cy, cz)) return toast('There is not enough room there.', 1300);
      if (!PROPS[k].flat && cx + 1 > player.pos.x - player.hw && cx < player.pos.x + player.hw && cz + 1 > player.pos.z - player.hw && cz < player.pos.z + player.hw && cy + 1 > player.pos.y && cy < player.pos.y + player.h) return;
    }
    addProp(p); sound.play('place'); mesh.update(); saveProps(); save();
  }
  function propAction(p) {
    const a = PROPS[p.k].action;
    if (a === 'door') { p.open = !p.open; setCells(p, true); showProp(p); sound.play('swoosh'); mesh.update(); saveProps(); save(); }
    else if (a === 'lamp' || a === 'tv') { p.off = !p.off; showProp(p); sound.play('place'); saveProps(); if (a === 'tv' && !p.off) toast('📺 Cartoon time!', 1100); }
    else if (a === 'piano') { sound.play('piano'); const m = propObjs.get(p); if (m) { m.scale.setScalar(1.04); setTimeout(() => m.scale.setScalar(1), 160); } }
    else if (a === 'gift') {
      const prize = ['cookie', 'cake', 'apple', 'gem', 'bread', 'gold'][Math.floor(Math.random() * 6)];
      removeProp(p); addItem(prize); mesh.update(); save(); sound.play('hatch'); poof(stage.scene, new THREE.Vector3(p.x + 0.5, p.y + 0.5, p.z + 0.5), 0xffd84d);
      toast(`🎁 A present! You got ${ITEMS[prize][0]} ${ITEMS[prize][1]}.`, 1900);
    }
    else if (a === 'store') storePanel(p);
    else if (a === 'cook') cookPanel();
    else if (a === 'sleep') sleep(p);
    else if (a === 'fire') life.fireAction(p);
  }

  // ---- the bag: crops, fish, gems and food you cooked
  const ITEMS = {
    carrot: ['🥕', 'Carrot'], pumpkin: ['🎃', 'Pumpkin'], berry: ['🍓', 'Strawberry'], fish: ['🐟', 'Fish'], gem: ['💎', 'Gem'], coal: ['⚫', 'Coal'], iron: ['🔩', 'Iron'], gold: ['🪙', 'Gold'],
    apple: ['🍎', 'Apple', true], bread: ['🍞', 'Bread', true], cookie: ['🍪', 'Cookie', true], cake: ['🎂', 'Cake', true],
    soup: ['🥣', 'Carrot soup', true], pie: ['🥧', 'Pumpkin pie', true], jam: ['🍯', 'Berry jam', true], dinner: ['🍽️', 'Fish dinner', true],
  };
  const RECIPES = [['soup', { carrot: 2 }], ['pie', { pumpkin: 1, berry: 1 }], ['jam', { berry: 3 }], ['dinner', { fish: 1, carrot: 1 }]];
  function addItem(k, n = 1, quiet) { basket[k] = (basket[k] || 0) + n; localStorage.setItem(BASKET_KEY, JSON.stringify(basket)); if (!quiet) drawStats(); }
  const bagCount = () => Object.values(basket).reduce((a, b) => a + (b || 0), 0);
  const chip = (k, n) => `<button type="button" class="item" data-k="${k}">${ITEMS[k][0]} <span>${ITEMS[k][1]}</span> <b>${n}</b></button>`;
  const listOf = obj => Object.entries(obj).filter(([k, n]) => n > 0 && ITEMS[k]);
  function bagPanel() {
    ctx.paused = true; const p = $('panel'); p.hidden = false;
    const draw = () => {
      const have = listOf(basket);
      p.innerHTML = `<div class="card"><h1>🎒 Your bag</h1>${have.length ? '<p class="sub">Tap food to eat it. Food fills up your hearts.</p>' : '<p class="sub">Your bag is empty. Pick crops, catch fish and dig for gems!</p>'}
        <div class="items">${have.map(([k, n]) => chip(k, n)).join('')}</div><div class="row"><button class="big" data-go type="button">Done</button></div></div>`;
      p.querySelectorAll('.item').forEach(b => b.onclick = () => {
        const k = b.dataset.k;
        if (ITEMS[k][2]) { basket[k]--; localStorage.setItem(BASKET_KEY, JSON.stringify(basket)); hearts = 3; sound.play('win'); toast(`Yum! ${ITEMS[k][0]} Hearts are full.`, 1400); draw(); }
        else toast(k === 'gem' ? 'So sparkly! Keep it safe in a chest.' : 'Cook it on the stove to make food!', 1400);
      });
      p.querySelector('[data-go]').onclick = () => { p.hidden = true; ctx.paused = false; drawStats(); };
    };
    draw();
  }
  function storePanel(chest) {
    ctx.paused = true; chest.items = chest.items || {}; const p = $('panel'); p.hidden = false; sound.play('place');
    const name = PROPS[chest.k].name;
    const draw = () => {
      const inside = listOf(chest.items), have = listOf(basket);
      p.innerHTML = `<div class="card"><h1>${chest.k === 'fridge' ? '🧊' : '📦'} ${name}</h1>
        <h3 class="ph">Inside the ${name.toLowerCase()} (tap to take)</h3><div class="items" data-from="chest">${inside.length ? inside.map(([k, n]) => chip(k, n)).join('') : '<p class="empty">Nothing in here yet.</p>'}</div>
        <h3 class="ph">Your bag (tap to put in)</h3><div class="items" data-from="bag">${have.length ? have.map(([k, n]) => chip(k, n)).join('') : '<p class="empty">Your bag is empty.</p>'}</div>
        <div class="row"><button class="big soft" data-all type="button">Take everything</button><button class="big" data-go type="button">Done</button></div></div>`;
      p.querySelectorAll('[data-from="chest"] .item').forEach(b => b.onclick = () => { const k = b.dataset.k; chest.items[k]--; addItem(k, 1, true); sound.play('coin'); draw(); });
      p.querySelectorAll('[data-from="bag"] .item').forEach(b => b.onclick = () => { const k = b.dataset.k; basket[k]--; chest.items[k] = (chest.items[k] || 0) + 1; localStorage.setItem(BASKET_KEY, JSON.stringify(basket)); sound.play('place'); draw(); });
      p.querySelector('[data-all]').onclick = () => { for (const [k, n] of listOf(chest.items)) { addItem(k, n, true); chest.items[k] = 0; } sound.play('coin'); draw(); };
      p.querySelector('[data-go]').onclick = () => { p.hidden = true; ctx.paused = false; saveProps(); drawStats(); };
      saveProps();
    };
    draw();
  }
  function cookPanel() {
    ctx.paused = true; const p = $('panel'); p.hidden = false;
    const draw = () => {
      p.innerHTML = `<div class="card"><h1>🍳 Cooking</h1><p class="sub">Use what is in your bag to cook yummy food.</p><div class="recipes"></div><div class="row"><button class="big" data-go type="button">Done</button></div></div>`;
      const list = p.querySelector('.recipes');
      for (const [out, need] of RECIPES) {
        const can = Object.entries(need).every(([k, n]) => (basket[k] || 0) >= n);
        const b = document.createElement('button'); b.type = 'button'; b.className = 'recipe' + (can ? '' : ' cant'); b.disabled = !can;
        b.innerHTML = `<b>${ITEMS[out][0]} ${ITEMS[out][1]}</b><small>${Object.entries(need).map(([k, n]) => `${n} ${ITEMS[k][0]}`).join(' + ')}</small>`;
        b.onclick = () => { for (const [k, n] of Object.entries(need)) basket[k] -= n; addItem(out, 1, true); sound.play('win'); toast(`You made ${ITEMS[out][1]}! ${ITEMS[out][0]}`, 1500); draw(); };
        list.append(b);
      }
      p.querySelector('[data-go]').onclick = () => { p.hidden = true; ctx.paused = false; drawStats(); };
    };
    draw();
  }

  // ---- day and night
  let dayT = 0.05; try { const t = +localStorage.getItem(TIME_KEY); if (t >= 0 && t < 1) dayT = t; } catch {}
  const DAY_LEN = 3600; // a whole day and night takes about an hour: ~35 min of day, ~20 min of night
  let timeSaveT = 0; const saveTime = () => { try { localStorage.setItem(TIME_KEY, dayT.toFixed(4)); } catch {} };
  addEventListener('pagehide', saveTime);
  const hemi = stage.scene.children.find(o => o.isHemisphereLight), sun = stage.scene.children.find(o => o.isDirectionalLight);
  const skyDay = new THREE.Color('#8fd3ff'), skyNight = new THREE.Color('#1d2a5c'), tmpC = new THREE.Color();
  const stars = (() => { const g = new THREE.BufferGeometry(), pts = [];
    for (let i = 0; i < 500; i++) { const a = Math.random() * Math.PI * 2, e = 0.12 + Math.random() * 1.3, r = 180; pts.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    stage.dome.add(m); return m; })();
  const lampLights = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight(0xffd27a, 0, 10, 1.4); stage.scene.add(l); return l; });
  const NIGHT = 0.62, MORNING = 0.95; // dusk 0.58-0.62, night until 0.95, then dawn
  const daylight = t => t < 0.58 ? 1 : t < NIGHT ? 1 - (t - 0.58) / 0.04 * 0.8 : t < MORNING ? 0.2 : 0.2 + (t - MORNING) / 0.05 * 0.8;
  const minsTo = t => Math.max(1, Math.round(((t - dayT + 1) % 1) * DAY_LEN / 60));
  let lampT = 0;
  function updateSky(dt) {
    dayT = (dayT + dt / DAY_LEN) % 1;
    if ((timeSaveT -= dt) <= 0) { timeSaveT = 15; saveTime(); }
    const L = daylight(dayT);
    if (hemi) { hemi.intensity = 2.3 * (0.14 + 0.86 * L); hemi.color.setRGB(0.92 - 0.3 * (1 - L), 0.96 - 0.2 * (1 - L), 1); } if (sun) sun.intensity = 2.0 * L * L;
    tmpC.copy(skyNight).lerp(skyDay, L); stage.scene.fog.color.copy(tmpC);
    const m = 0.035 + 0.965 * L * L; stage.dome.material.color.setRGB(m * 0.8, m * 0.95, Math.min(1, m * 1.9));
    stars.material.opacity = Math.max(0, 1 - L * 1.6);
    if ((lampT -= dt) <= 0) { lampT = 0.5;
      const lit = props.filter(p => PROPS[p.k] && PROPS[p.k].action === 'lamp' && !p.off).map(p => ({ p, d: Math.hypot(p.x - player.pos.x, p.z - player.pos.z) })).sort((a, b) => a.d - b.d).slice(0, 4);
      lampLights.forEach((l, i) => { const q = lit[i]; if (q) { l.position.set(q.p.x + 0.5, q.p.y + (PROPS[q.p.k].lightY || 1.1), q.p.z + 0.5); l.userData.on = true; } else l.userData.on = false; });
    }
    lampLights.forEach(l => { l.intensity = l.userData.on ? (1 - L) * 6 : 0; });
    if (life) life.tintSky(hemi, stage.scene.fog, stage.dome);
    const icon = (L > 0.5 ? '☀️' : '🌙') + (life ? life.icon() : ''); const el = document.querySelector('#b-time .tm'); if (el && el.textContent !== icon) el.textContent = icon;
  }
  function sleep(bed) {
    if (daylight(dayT) > 0.6) { napPanel(); return; }
    snooze(0.02, 'Good morning! ☀️', true);
  }
  // fade to "Z z z", jump the clock, fade back
  function snooze(toT, msg, heal) {
    ctx.paused = true; const z = document.createElement('div'); z.id = 'sleep'; z.textContent = 'Z z z …'; document.getElementById('game').append(z);
    requestAnimationFrame(() => z.classList.add('on'));
    setTimeout(() => { dayT = toT; updateSky(0); saveTime(); save(); }, 1300);
    setTimeout(() => { z.classList.remove('on'); setTimeout(() => z.remove(), 900); ctx.paused = false; if (heal) hearts = 3; drawStats(); toast(msg, 1600); }, 2200);
  }
  // daytime: beds can still be used for a nap that lasts until dark
  function napPanel() {
    ctx.paused = true; const p = $('panel'); p.hidden = false;
    p.innerHTML = `<div class="card"><h1>🛏️ It is daytime</h1><p>Night comes in about ${minsTo(NIGHT)} minute${minsTo(NIGHT) === 1 ? '' : 's'}. Want a nap until it gets dark?</p>
      <div class="row"><button class="big" data-nap type="button">😴 Nap until night</button><button class="big soft" data-go type="button">Stay up</button></div></div>`;
    p.querySelector('[data-nap]').onclick = () => { p.hidden = true; snooze(NIGHT + 0.01, 'Good night! 🌙 The lamps are on.', true); };
    p.querySelector('[data-go]').onclick = () => { p.hidden = true; ctx.paused = false; };
  }
  // ---- quick trips: home, the village, the snowy land, the desert and a cave
  function findSpot(test) {
    let best = null, bd = 1e9;
    for (let z = 6; z < SZ - 6; z += 2) for (let x = 6; x < SX - 6; x += 2) {
      const t = topAt(world, x, z); if (t >= SY - 6 || !test(x, t, z)) continue;
      const d = Math.hypot(x - SX / 2, z - SZ / 2); if (d < bd) { bd = d; best = [x + 0.5, t, z + 0.5]; }
    }
    return best;
  }
  function caveSpot() {
    for (let z = 8; z < SZ - 8; z += 2) for (let x = 8; x < SX - 8; x += 2) for (let y = 3; y < 12; y++)
      if (!world.get(x, y, z) && !world.get(x, y + 1, z) && world.solidAt(x, y - 1, z) && world.get(x, y + 3, z) && [B.coalore, B.ironore, B.goldore].some(o => [world.get(x + 1, y, z), world.get(x - 1, y, z), world.get(x, y, z + 1), world.get(x, y, z - 1)].includes(o))) return [x + 0.5, y, z + 0.5];
    return null;
  }
  function travelPanel() {
    ctx.paused = true; const p = $('panel'); p.hidden = false;
    const places = [['🏠', 'Home', () => home && [home.x, null, home.z]], ['🏘️', 'Village', () => village && [village.x + 0.5, null, village.z - 2.5]],
      ['❄️', 'Snowy land', () => findSpot((x, t, z) => world.get(x, t - 1, z) === B.snowgrass)], ['🏜️', 'Desert', () => findSpot((x, t, z) => world.get(x, t - 1, z) === B.sand && world.get(x + 2, t - 1, z) === B.sand && world.get(x, t - 1, z + 2) === B.sand && x - z > 30)],
      ['⛏️', 'A cave', caveSpot]];
    p.innerHTML = `<div class="card"><h1>🗺️ Go somewhere</h1><p>Pick a place to go. Your pets come too!</p><div class="row places"></div><div class="row"><button class="big soft" data-go type="button">Stay here</button></div></div>`;
    const row = p.querySelector('.places');
    for (const [ic, name, where] of places) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'course'; b.innerHTML = `<span style="font-size:38px">${ic}</span>${name}`;
      b.onclick = () => { const s0 = where(); if (!s0) { toast('That place is not in this world yet.', 1500); return; }
        if (life) life.getOff(); const y = s0[1] ?? topAt(world, Math.floor(s0[0]), Math.floor(s0[2]));
        player.pos.set(s0[0], y + 0.01, s0[2]); player.vel.set(0, 0, 0); p.hidden = true; ctx.paused = false; sound.play('swoosh'); toast(`${ic} ${name}!`, 1300); placePets(); };
      row.append(b);
    }
    p.querySelector('[data-go]').onclick = () => { p.hidden = true; ctx.paused = false; };
  }
  function timeTip() { if (life) setTimeout(() => toast(life.tip(), 1800), 2300); toast(daylight(dayT) > 0.6 ? `☀️ Night comes in about ${minsTo(NIGHT)} min` : `🌙 Morning comes in about ${minsTo(MORNING + 0.03)} min. Sleep in a bed to skip it!`, 2200); }

  // ---- fishing
  let fishing = null;
  const bobGeo = new THREE.SphereGeometry(0.13, 12, 8), bobMat = new THREE.MeshLambertMaterial({ color: 0xff4f7a });
  function castLine(h) {
    if (fishing) return;
    if (Math.hypot(h.x + 0.5 - player.pos.x, h.z + 0.5 - player.pos.z) > 14) return toast('Walk closer to the water!', 1200);
    let y = h.y; while (world.get(h.x, y + 1, h.z) === B.water) y++;
    const bob = new THREE.Mesh(bobGeo, bobMat); bob.position.set(h.x + 0.5, y + 0.95, h.z + 0.5); stage.scene.add(bob);
    const lg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]); const line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xffffff })); stage.scene.add(line);
    fishing = { bob, line, t: 0, wait: 1.8 + Math.random() * 2.5, y0: bob.position.y };
    player.swing(); sound.play('swoosh'); toast('Wait for a bite… 🎣', 1200);
  }
  function endFishing() { if (!fishing) return; stage.scene.remove(fishing.bob, fishing.line); fishing = null; }
  function updateFishing(dt) {
    if (!fishing) return; const f = fishing; f.t += dt;
    const hand = player.pos.clone().add(new THREE.Vector3(0, 1.3, 0));
    f.line.geometry.setFromPoints([hand, f.bob.position]);
    if (hand.distanceTo(f.bob.position) > 18) { endFishing(); toast('The fish got away. Try again!', 1200); return; }
    if (f.t < f.wait) { f.bob.position.y = f.y0 + Math.sin(f.t * 3) * 0.05; return; }
    // a bite! the fish jumps out and lands in your bag
    const fish = models.fish.clone(true); tint(fish, 'fish', ['#6cc8ff', '#ff8fc0', '#ffcc33', '#7fe0b8'][Math.floor(Math.random() * 4)]);
    const from = f.bob.position.clone(); fish.position.copy(from); fish.scale.setScalar(1.6); stage.scene.add(fish);
    poof(stage.scene, from, 0xbfe8ff, 10); sound.play('bounce'); endFishing();
    const t0 = performance.now(); const fly = () => { const t = (performance.now() - t0) / 1000; const k = Math.min(1, t / 0.7), to = player.pos.clone().add(new THREE.Vector3(0, 1.2, 0));
      fish.position.lerpVectors(from, to, k); fish.position.y += Math.sin(k * Math.PI) * 2.2; fish.rotation.x += 0.3;
      if (k < 1) requestAnimationFrame(fly); else { stage.scene.remove(fish); const roll = Math.random();
        if (roll < 0.08) { addItem('gem'); sound.play('win'); toast('Treasure! You fished up a 💎 gem!', 1800); }
        else if (roll < 0.14) { addItem('gold'); sound.play('win'); toast('Treasure! You fished up 🪙 gold!', 1800); }
        else { addItem('fish'); sound.play('coin'); toast(`You caught ${['a fish', 'a big fish', 'a rainbow fish', 'a silly fish', 'a sparkly fish', 'a tiny fish'][Math.floor(Math.random() * 6)]}! 🐟`, 1400); } } };
    requestAnimationFrame(fly);
  }

  // ---- a free upgrade: swap the little starter house for the big one
  function upgradeHouse() {
    const cx = home.cx ?? Math.floor(home.x), cz = home.cz ?? Math.round(home.z + 1.5);
    const before = props.slice(); for (const p of before) { const cs = propCells(p); if (cs.some(([x, , z]) => x >= cx - 6 && x <= cx + 6 && z >= cz + 3 && z <= cz + 17)) { setCells(p, false); const m = propObjs.get(p); if (m) stage.scene.remove(m); propObjs.delete(p); props.splice(props.indexOf(p), 1); } }
    const house = buildBigHouse(world, cx, cz, home.y);
    for (const p of house.props) addProp(p);
    home.v = 2; home.cx = cx; home.cz = cz; home.bed = house.bed; localStorage.setItem(HOME_KEY, JSON.stringify(home));
    mesh.update(999); saveProps(); save();
  }
  // gem rocks hidden in old worlds too (only inside solid stone, so nothing they built changes)
  if (!localStorage.getItem(ORE_KEY)) {
    for (let y = 2; y < SY - 8; y++) for (let z = 1; z < SZ - 1; z++) for (let x = 1; x < SX - 1; x++) {
      if (world.get(x, y, z) !== B.stone || Math.random() > 0.012) continue;
      if (world.get(x + 1, y, z) && world.get(x - 1, y, z) && world.get(x, y + 1, z) && world.get(x, y - 1, z) && world.get(x, y, z + 1) && world.get(x, y, z - 1)) world.set(x, y, z, B.gemore);
    }
    localStorage.setItem(ORE_KEY, '1'); world.markAllDirty(); mesh.update(999); save();
  }

  // ---- Grumps: grumpy puffballs. Two bonks and they go poof. They only bump you.
  const COLORS = ['#8fd16a', '#b48cff', '#ffa45c', '#6cc8ff', '#ff8fc0'];
  const grumps = [], MAX_GRUMPS = 5;
  // Grumps stay out of the yard, so the farm animals and pets are never bothered
  const nearHome = (x, z, r) => home && Math.hypot(x - home.x, z - (home.z + 4)) < r;
  let grumpsOn = localStorage.getItem(MOBS_KEY) !== 'off';
  let bonks = +localStorage.getItem(BONKS_KEY) || 0, hearts = 3, hurtT = 0, regenT = 0, spawnT = 2;
  const stats = $('stats');
  function drawStats() {
    stats.innerHTML = (grumpsOn ? `<div class="pill" id="b-hearts" aria-label="${hearts} hearts">${'❤️'.repeat(hearts)}${'🤍'.repeat(3 - hearts)}</div><div class="pill opt" aria-label="${bonks} Grumps bonked">💥 ${bonks}</div>` : '')
      + `<button class="pill" id="b-bag" type="button" aria-label="Bag, ${bagCount()} things">🎒 ${bagCount()}</button><button class="pill" id="b-pets" type="button" aria-label="Pets">🐾<span class="lbl"> Pets</span></button><button class="pill" id="b-map" type="button" aria-label="Go places">🗺️</button><button class="pill" id="b-time" type="button" aria-label="Day, night and weather"><span class="tm">${daylight(dayT) > 0.5 ? '☀️' : '🌙'}</span><span class="cf"></span></button>`;
    $('b-pets').onclick = petsPanel; $('b-bag').onclick = bagPanel; $('b-time').onclick = timeTip; $('b-map').onclick = travelPanel;
  }
  drawStats();
  const surface = (x, z) => { const xi = Math.floor(x), zi = Math.floor(z); const t = topAt(world, xi, zi); return { y: t, wet: world.get(xi, t, zi) === B.water || world.get(xi, t - 1, zi) === B.water }; };
  function spawnGrump() {
    for (let tries = 0; tries < 12; tries++) {
      const a = Math.random() * Math.PI * 2, d = 12 + Math.random() * 12;
      const x = player.pos.x + Math.cos(a) * d, z = player.pos.z + Math.sin(a) * d;
      if (x < 2 || z < 2 || x > SX - 2 || z > SZ - 2) continue;
      const s = surface(x, z); if (s.wet || s.y >= SY - 6 || nearHome(x, z, 20)) continue;
      const root = models.grump.clone(true); tint(root, 'fur', COLORS[Math.floor(Math.random() * COLORS.length)]);
      root.traverse(o => { if (o.isMesh) o.material = o.material.clone(); });
      root.position.set(x, s.y, z); root.scale.setScalar(0.01); stage.scene.add(root);
      grumps.push({ root, hp: 2, dir: Math.random() * Math.PI * 2, turnT: 1 + Math.random() * 2, hop: Math.random() * 6, flash: 0, push: new THREE.Vector3(), grow: 0, bump: 0 });
      return;
    }
  }
  function removeGrump(g) { stage.scene.remove(g.root); grumps.splice(grumps.indexOf(g), 1); }
  function bonk(g) {
    player.swing(); g.hp--; g.flash = 0.18; sound.play('bonk');
    const away = g.root.position.clone().sub(player.pos).setY(0); if (away.lengthSq() < 0.01) away.set(0, 0, 1);
    g.push.copy(away.normalize().multiplyScalar(7));
    if (g.hp <= 0) {
      poof(stage.scene, g.root.position.clone().add(new THREE.Vector3(0, 0.5, 0)), 0xffffff, 16); sound.play('poof');
      removeGrump(g); bonks++; localStorage.setItem(BONKS_KEY, bonks); drawStats();
      if (bonks === 1 || bonks % 10 === 0) toast(bonks === 1 ? 'Poof! You bonked your first Grump!' : `Wow, ${bonks} Grumps bonked!`);
    }
  }
  function nearestGrump(maxD) { let best = null, bd = maxD; for (const g of grumps) { const d = g.root.position.distanceTo(player.pos); if (d < bd) { bd = d; best = g; } } return best; }
  const bonkBtn = $('bonk');
  bonkBtn.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); const g = nearestGrump(4.5); if (g) bonk(g); };
  addEventListener('keydown', e => { if (!ctx.paused && grumpsOn && (e.key === 'f' || e.key === 'F' || e.key === 'Enter')) { const g = nearestGrump(4.5); if (g) bonk(g); } });
  function clearGrumps() { while (grumps.length) removeGrump(grumps[0]); }
  function updateGrumps(dt, now) {
    if (!grumpsOn) { bonkBtn.classList.remove('show'); return; }
    spawnT -= dt; if (spawnT <= 0) { spawnT = 5; if (grumps.length < MAX_GRUMPS) spawnGrump(); }
    hurtT = Math.max(0, hurtT - dt);
    if (hearts < 3) { regenT += dt; if (regenT > 8) { regenT = 0; hearts++; drawStats(); } } else regenT = 0;
    for (const g of [...grumps]) {
      const p = g.root.position, toP = player.pos.clone().sub(p); toP.y = 0; const dist = toP.length();
      if (dist > 40) { removeGrump(g); continue; }
      g.grow = Math.min(1, g.grow + dt * 2.5);
      // wander, or waddle slowly toward the player when close
      g.turnT -= dt; if (g.turnT <= 0) { g.dir += (Math.random() - 0.5) * 2.5; g.turnT = 1.5 + Math.random() * 2.5; }
      let want = g.dir, speed = 0.9;
      if (dist < 9 && dist > 0.9) { want = Math.atan2(toP.x, toP.z); speed = 1.5; }
      if (g.bump > 0) { g.bump -= dt; speed = -1.2; }
      const step = new THREE.Vector3(Math.sin(want), 0, Math.cos(want)).multiplyScalar(speed * dt).addScaledVector(g.push, dt);
      g.push.multiplyScalar(Math.max(0, 1 - dt * 6));
      const nx = p.x + step.x, nz = p.z + step.z, here = surface(p.x, p.z), there = surface(nx, nz);
      if (nx > 1 && nz > 1 && nx < SX - 1 && nz < SZ - 1 && !there.wet && there.y - here.y <= 1.05 && !nearHome(nx, nz, 16)) { p.x = nx; p.z = nz; } else { g.dir += Math.PI * (0.5 + Math.random()); g.push.set(0, 0, 0); }
      const ground = surface(p.x, p.z).y; g.hop += dt * 7;
      const hopY = Math.abs(Math.sin(g.hop)) * 0.28;
      p.y += (ground + hopY - p.y) * Math.min(1, dt * 14);
      g.root.rotation.y = speed >= 0 ? want : g.root.rotation.y;
      const sq = 1 - Math.abs(Math.cos(g.hop)) * 0.12, sc = g.grow;
      g.root.scale.set(sc / sq ** 0.5, sc * sq, sc / sq ** 0.5);
      g.flash = Math.max(0, g.flash - dt);
      g.root.traverse(o => { if (o.isMesh) o.material.emissive?.setScalar(g.flash > 0 ? 0.6 : 0); });
      // a gentle bump: push the player back and take one heart (hearts come back)
      if (dist < 0.85 && Math.abs(player.pos.y - p.y) < 1.4 && hurtT === 0) {
        hurtT = 1.4; g.bump = 0.6; hearts--; sound.play('oof');
        const away = toP.clone().normalize(); player.vel.x = away.x * 7; player.vel.z = away.z * 7; player.vel.y = 6;
        if (hearts <= 0) { hearts = 3; toast('Oof! Back to the middle of the island.'); spawn(); clearGrumps(); }
        else toast('Bump! Tap the Grump to bonk it.', 1400);
        drawStats();
      }
    }
    const near = nearestGrump(4.5);
    bonkBtn.classList.toggle('show', !!near && !ctx.paused);
  }

  // ---- start panel
  function menu() {
    ctx.paused = true; const p = $('panel'); p.hidden = false;
    p.innerHTML = `<div class="card"><h1>Block Builder</h1><p class="sub">Your house, farm and pets are waiting. Visit the village to trade, ride a horse, explore snowy and sandy lands, dig in caves, and warm up by the fire.</p>
      <p class="pick" style="margin-bottom:4px">Pick your player</p><div class="row outfits"></div>
      <div class="row"><button class="big" data-go type="button">Play</button><button class="big soft" data-mobs type="button"></button><button class="big soft" data-new type="button">New world</button></div>
      ${home && home.v !== 2 ? '<div class="row"><button class="big gold" data-house type="button">🏠 Get the big house</button></div>' : ''}</div>`;
    const hb = p.querySelector('[data-house]');
    if (hb) hb.onclick = () => { if (hb.dataset.sure) { upgradeHouse(); p.hidden = true; ctx.paused = false; spawn(); toast('Your big new house is ready! 🏠', 2200); } else { hb.dataset.sure = '1'; hb.textContent = 'This swaps the little house. Tap again'; } };
    const mb = p.querySelector('[data-mobs]');
    const showMobs = () => { mb.textContent = grumpsOn ? 'Grumps: On' : 'Grumps: Off'; mb.setAttribute('aria-pressed', grumpsOn); };
    showMobs(); mb.onclick = () => { grumpsOn = !grumpsOn; localStorage.setItem(MOBS_KEY, grumpsOn ? 'on' : 'off'); if (!grumpsOn) clearGrumps(); hearts = 3; drawStats(); showMobs(); };
    const row = p.querySelector('.outfits');
    OUTFITS.forEach((o, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'outfit' + (i === savedOutfit() ? ' on' : '');
      b.innerHTML = `<i style="background:${o.shirt}"></i>${o.name}`; b.onclick = () => { localStorage.setItem('playclub.play3d.outfit', i); player.setOutfit(i); row.querySelectorAll('.outfit').forEach(x => x.classList.remove('on')); b.classList.add('on'); };
      row.append(b); });
    p.querySelector('[data-go]').onclick = () => { p.hidden = true; ctx.paused = false; sound.play('check'); toast(input.touch ? 'Tap the ground to build. Tap a Grump to bonk it!' : 'Click the ground to build. Click a Grump to bonk it!', 2600); };
    p.querySelector('[data-new]').onclick = () => {
      const c = p.querySelector('[data-new]');
      if (c.dataset.sure) { life.getOff(); newWorld(null); loadProps(); resetFarm(); life.reset(); spawn(); mesh.focus(player.pos.x, player.pos.z); mesh.update(999, 72); save(); saveUnlocks(); p.hidden = true; ctx.paused = false; toast('A brand new world!'); clearGrumps(); }
      else { c.dataset.sure = '1'; c.textContent = 'Sure? Tap again'; }
    };
  }
  menu();

  let farmT = 0; loadProps(); resetFarm(); placePets();
  life = createLife({
    ctx, models, world, SY, CLOUD: SY - 5, ITEMS, basket, addItem, bagPanel, drawStats, hearts3, surfaceTop, propObjs, saveProps,
    get props() { return props; }, get village() { return village; }, get unlocked() { return unlocked; },
    saveBasket: () => { localStorage.setItem(BASKET_KEY, JSON.stringify(basket)); drawStats(); },
    unlock: k => { if (!unlocked.includes(k)) unlocked.push(k); saveUnlocks(); },
    rainGrow: dt => { for (const c of crops) c.t -= dt * 1000; },
  });
  const events = {
    jump: () => { sound.play('jump'); if (life && life.riding) player.vel.y = 12.6; }, bounce: () => sound.play('bounce'),
    fall: () => { life.getOff(); spawn(); sound.play('fall'); },
  };
  return {
    afterAnimate() { life.afterAnimate(); }, get life() { return life; }, travelPanel, get village() { return village; }, get unlocked() { return unlocked; },
    world, onTap, get props() { return props; }, propAction, placeProp, mesh, upgradeHouse, castLine, get fishing() { return !!fishing; }, get dayT() { return dayT; }, set dayT(v) { dayT = v; }, cookPanel, bagPanel, get crops() { return crops; }, get home() { return home; }, get basket() { return basket; }, tapCrop, get pets() { return train.list.length; }, get animals() { return animals.length; }, get grumps() { return grumps; }, bonk, spawnGrump, get hearts() { return hearts; }, get bonks() { return bonks; },
    update(dt, now) {
      mesh.focus(player.pos.x, player.pos.z); mesh.update(4);
      if (ctx.paused) return;
      const i = input.read(), v = cam.moveVector(i.x, i.y), mv = ctx.bot ? ctx.bot() : { x: v.x, z: v.z, jump: i.jump };
      if (life.riding) { mv.x *= 1.9; mv.z *= 1.9; }
      stepCharacter(player, world, ctx.plats, mv, dt, events);
      updateGrumps(dt, now);
      updateAnimals(dt); train.update(dt, player); updateSky(dt); updateFishing(dt); life.update(dt, now);
      if ((farmT += dt) > 1) { farmT = 0; crops.forEach(showCrop); }
      for (const m of propObjs.values()) if (m.userData.screen && !m.userData.prop.off) m.userData.screen.emissive.setHSL((now * 0.15 + Math.sin(now * 2.3) * 0.05) % 1, 0.75, 0.55);
      // ripe crops wiggle, and walking over one picks it
      for (const o of cropObjs) if (o.stage === 2) {
        o.m.scale.setScalar(1 + Math.abs(Math.sin(now * 3 + o.ref.x)) * 0.08);
        if (Math.abs(player.pos.x - (o.ref.x + 0.5)) < 0.6 && Math.abs(player.pos.z - (o.ref.z + 0.5)) < 0.6 && Math.abs(player.pos.y - o.ref.y) < 1) tapCrop(o.ref);
      }
    },
  };
}
