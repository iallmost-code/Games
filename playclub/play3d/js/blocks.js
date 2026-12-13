// Block Builder: walk around a little block island and build anything.
import { VoxelWorld, WorldMesh, stepCharacter, OUTFITS, savedOutfit, THREE, loadModels, tint, poof } from './engine.js?v=2';
import { B, BLOCKS, BUILDABLE } from './blocks-data.js';
import { PETS, PET_MODELS, petModel, petPortrait, PetTrain } from './pets.js?v=1';

// v2: a much bigger world. v1 islands (48x30x48) are moved into the middle of a new big world.
const SX = 128, SY = 32, SZ = 128, WATER = 8, KEY = 'playclub.blocks.world.v2', OLD_KEY = 'playclub.blocks.world.v1', OLD = [48, 30, 48];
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
function generate(w, seed) {
  w.data.fill(0);
  const n1 = valueNoise(seed), n2 = valueNoise(seed + 7), n3 = valueNoise(seed + 13), r = rng(seed + 99);
  const heights = new Int16Array(SX * SZ);
  for (let z = 0; z < SZ; z++) for (let x = 0; x < SX; x++) {
    const dx = (x - SX / 2) / (SX / 2), dz = (z - SZ / 2) / (SZ / 2), edge = Math.max(0, Math.hypot(dx, dz) - 0.68);
    const hills = n3(x / 26, z / 26);
    let h = 9 + n1(x / 11, z / 11) * 5 + n2(x / 4.5, z / 4.5) * 2 + Math.max(0, hills - 0.55) * 26 - edge * 22;
    h = Math.max(2, Math.min(SY - 9, Math.round(h))); heights[z * SX + x] = h;
    for (let y = 0; y <= h; y++) {
      let id = y < h - 3 ? B.stone : y < h ? B.dirt : B.grass;
      if (h <= WATER + 1 && y >= h - 2) id = B.sand;
      if (h >= 19 && y === h) id = B.snow;
      w.set(x, y, z, id);
    }
    for (let y = h + 1; y <= WATER; y++) w.set(x, y, z, B.water);
  }
  // trees
  for (let k = 0; k < 230; k++) {
    const x = 3 + Math.floor(r() * (SX - 6)), z = 3 + Math.floor(r() * (SZ - 6)), h = heights[z * SX + x];
    if (h <= WATER + 1 || h >= 18 || Math.hypot(x - SX / 2, z - SZ / 2) < 6) continue;
    const t = 3 + Math.floor(r() * 2);
    for (let y = 1; y <= t; y++) w.set(x, h + y, z, B.log);
    for (let y = t - 1; y <= t + 2; y++) { const rad = y > t ? 1 : 2;
      for (let dz = -rad; dz <= rad; dz++) for (let dx = -rad; dx <= rad; dx++)
        if (Math.abs(dx) + Math.abs(dz) <= rad + 1 && !w.get(x + dx, h + y, z + dz)) w.set(x + dx, h + y, z + dz, B.leaves); }
  }
  // clouds
  for (let k = 0; k < 26; k++) { const x = Math.floor(r() * (SX - 8)), z = Math.floor(r() * (SZ - 8)), y = SY - 4 + Math.floor(r() * 2);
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

// A ready-made home: a little house, a fenced farm with crops planted, and an animal pen.
// Everything is ordinary blocks, so the kids can change it however they like.
function buildHome(w, cx, cz) {
  let h0 = 0; for (let y = SY - 6; y >= 0; y--) if (w.solidAt(cx, y, cz) && w.get(cx, y, cz) !== B.leaves && w.get(cx, y, cz) !== B.log) { h0 = y; break; }
  h0 = Math.max(WATER + 2, Math.min(16, h0));
  // flatten the yard
  for (let z = cz - 8; z <= cz + 14; z++) for (let x = cx - 17; x <= cx + 17; x++) {
    if (!w.inside(x, 0, z)) continue;
    const edge = Math.max(Math.abs(x - cx) - 15, z < cz - 6 ? cz - 6 - z : z > cz + 12 ? z - cz - 12 : 0, 0);
    for (let y = 0; y < SY - 5; y++) {
      if (y < h0 - edge * 2 - 2) w.set(x, y, z, w.get(x, y, z) || B.stone);
      else if (y < h0) w.set(x, y, z, B.dirt);
      else if (y === h0) w.set(x, y, z, B.grass);
      else w.set(x, y, z, 0);
    }
  }
  const f = h0 + 1; // first floor level
  // house: 7 wide (x), 6 deep (z), door faces the yard (low z)
  const hx = cx - 3, hz = cz + 4;
  for (let z = hz; z < hz + 6; z++) for (let x = hx; x < hx + 7; x++) {
    w.set(x, h0, z, B.planks);
    const wall = x === hx || x === hx + 6 || z === hz || z === hz + 5;
    if (!wall) continue;
    const corner = (x === hx || x === hx + 6) && (z === hz || z === hz + 5);
    for (let y = f; y < f + 3; y++) w.set(x, y, z, corner ? B.log : B.planks);
  }
  // door gap, windows
  w.set(cx, f, hz, 0); w.set(cx, f + 1, hz, 0);
  for (const x of [hx + 1, hx + 5]) w.set(x, f + 1, hz, B.glass);
  for (const z of [hz + 2, hz + 3]) { w.set(hx, f + 1, z, B.glass); w.set(hx + 6, f + 1, z, B.glass); }
  w.set(cx, f + 1, hz + 5, B.glass);
  // roof: three stepped layers
  for (let k = 0; k < 3; k++) for (let z = hz - 1 + k; z <= hz + 6 - k; z++) for (let x = hx - 1 + k; x <= hx + 7 - k; x++)
    if (k === 2 || z === hz - 1 + k || z === hz + 6 - k || x === hx - 1 + k || x === hx + 7 - k) w.set(x, f + 3 + k, z, B.red);
  for (let z = hz + 1; z < hz + 5; z++) for (let x = hx + 1; x < hx + 6; x++) w.set(x, f + 3, z, B.planks); // ceiling
  // inside: bed, table, lamp
  w.set(hx + 1, f, hz + 3, B.pink); w.set(hx + 1, f, hz + 4, B.white);
  w.set(hx + 5, f, hz + 4, B.planks); w.set(hx + 5, f, hz + 3, B.yellow);
  // path to the door
  for (let z = cz - 2; z < hz; z++) w.set(cx, h0, z, B.sand);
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
  return { home: { x: cx + 0.5, y: f, z: cz - 1.5, pen: [px + 1, pz + 1, px + PW - 2, pz + PD - 2], farm: [fx, fz, fx + FW - 1, fz + FD - 1] }, crops };
}
function topAt(w, x, z) { for (let y = w.sy - 1; y >= 0; y--) if (w.solidAt(x, y, z)) return y + 1; return 1; }

export async function createGame(ctx) {
  const { stage, assets, player, cam, toast, sound, $, input } = ctx;
  const models = await loadModels(['grump', 'crop_sprout', 'crop_grow', 'crop_carrot', 'crop_pumpkin', 'crop_berry', 'cow', 'sheep', ...PET_MODELS]);
  const world = new VoxelWorld(SX, SY, SZ, { edgeSolid: true });
  const mesh = new WorldMesh(world, stage.scene, assets.atlas);
  let ok = false, moved = false;
  try { const saved = localStorage.getItem(KEY); if (saved) { world.load(saved); ok = true; } } catch { ok = false; }
  let home = null, crops = [];
  try { home = JSON.parse(localStorage.getItem(HOME_KEY)); crops = JSON.parse(localStorage.getItem(CROPS_KEY)) || []; } catch { home = null; crops = []; }
  function newWorld(fromOld) {
    generate(world, (Date.now() & 0xffff) + 1);
    if (fromOld) bringOver(world, fromOld);
    // the house and farm go in the middle, or just north of an island that was brought over
    const made = buildHome(world, SX / 2, fromOld ? (SZ - OLD[2]) / 2 - 15 : SZ / 2);
    home = made.home; crops = made.crops;
    localStorage.setItem(HOME_KEY, JSON.stringify(home)); localStorage.setItem(CROPS_KEY, JSON.stringify(crops));
  }
  if (!ok) {
    let old = null; try { old = localStorage.getItem(OLD_KEY); } catch {}
    newWorld(old); moved = !!old;
  }
  mesh.update(999);
  const spawn = () => { const x = home ? home.x : SX / 2 + 0.5, z = home ? home.z : SZ / 2 + 0.5; player.pos.set(x, topAt(world, Math.floor(x), Math.floor(z)) + 0.01, z); player.vel.set(0, 0, 0); };
  spawn(); cam.yaw = Math.PI; cam.target.copy(player.pos);
  $('title').textContent = 'Block Builder';

  // ---- saving
  let saveTimer = 0;
  const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => {
    try { localStorage.setItem(KEY, world.serialize()); } catch { toast('This device is out of room to save.'); } }, 700); };

  if (moved || !ok) save();

  // ---- tools: build / break + hotbar
  let mode = 'build', slots = ['seeds', 'grass', 'planks', 'glass', 'pink', 'purple'], sel = 0;
  const slotName = k => k === 'seeds' ? 'Seeds' : BLOCKS[B[k]].name + ' block';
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
      b.innerHTML = `<img src="assets/icons/${k}.png" alt="">`; b.setAttribute('aria-label', slotName(k));
      b.onclick = () => { sel = i; mode = 'build'; drawTools(); };
      tools.append(b);
    });
    const more = document.createElement('button'); more.type = 'button'; more.className = 'slot'; more.innerHTML = '<b style="font-size:30px;color:#45307a">＋</b>';
    more.setAttribute('aria-label', 'More blocks'); more.onclick = picker; tools.append(more);
  }
  function picker() {
    ctx.paused = true; const p = $('panel'); p.hidden = false;
    p.innerHTML = '<div class="card"><h1>Pick a block</h1><div class="picker"></div><div class="row"><button class="big soft" type="button">Done</button></div></div>';
    const grid = p.querySelector('.picker');
    for (const k of ['seeds', ...BUILDABLE]) {
      const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<img src="assets/icons/${k}.png" alt="">`; b.setAttribute('aria-label', slotName(k));
      b.onclick = () => { const i = slots.indexOf(k), vis = shownSlots(); if (i < 0 || i >= vis) { const t = Math.min(sel, vis - 1); if (i >= 0) slots[i] = slots[t]; slots[t] = k; sel = t; } else sel = i; mode = 'build'; close(); };
      grid.append(b);
    }
    const close = () => { p.hidden = true; ctx.paused = false; drawTools(); };
    p.querySelector('.big').onclick = close;
  }
  drawTools();
  $('hint').textContent = 'Arrows: walk · Space: jump · Click: build · Right-click: break · F: bonk · Drag: look';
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
    // crops, farm animals and pets first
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
      world.set(hit.x, hit.y, hit.z, 0);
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

  // ---- Grumps: grumpy puffballs. Two bonks and they go poof. They only bump you.
  const COLORS = ['#8fd16a', '#b48cff', '#ffa45c', '#6cc8ff', '#ff8fc0'];
  const grumps = [], MAX_GRUMPS = 5;
  // Grumps stay out of the yard, so the farm animals and pets are never bothered
  const nearHome = (x, z, r) => home && Math.hypot(x - home.x, z - (home.z + 4)) < r;
  let grumpsOn = localStorage.getItem(MOBS_KEY) !== 'off';
  let bonks = +localStorage.getItem(BONKS_KEY) || 0, hearts = 3, hurtT = 0, regenT = 0, spawnT = 2;
  const stats = $('stats');
  function drawStats() {
    const picked = basket.carrot + basket.pumpkin + basket.berry;
    stats.innerHTML = (grumpsOn ? `<div class="pill" id="b-hearts" aria-label="${hearts} hearts">${'❤️'.repeat(hearts)}${'🤍'.repeat(3 - hearts)}</div><div class="pill" aria-label="${bonks} Grumps bonked">💥 ${bonks}</div>` : '')
      + `<div class="pill" aria-label="${picked} crops picked">🧺 ${picked}</div><button class="pill" id="b-pets" type="button">🐾 Pets</button>`;
    $('b-pets').onclick = petsPanel;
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
    p.innerHTML = `<div class="card"><h1>Block Builder</h1><p class="sub">Your house, farm and pets are waiting. Build anything, grow veggies, and bonk the grumpy Grumps.</p>
      <p class="pick" style="margin-bottom:4px">Pick your player</p><div class="row outfits"></div>
      <div class="row"><button class="big" data-go type="button">Play</button><button class="big soft" data-mobs type="button"></button><button class="big soft" data-new type="button">New world</button></div></div>`;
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
      if (c.dataset.sure) { newWorld(null); mesh.update(999); resetFarm(); spawn(); save(); p.hidden = true; ctx.paused = false; toast('A brand new world!'); clearGrumps(); }
      else { c.dataset.sure = '1'; c.textContent = 'Sure? Tap again'; }
    };
  }
  menu();

  let farmT = 0; resetFarm(); placePets();
  const events = {
    jump: () => sound.play('jump'), bounce: () => sound.play('bounce'),
    fall: () => { spawn(); sound.play('fall'); },
  };
  return {
    world, onTap, get crops() { return crops; }, get home() { return home; }, get basket() { return basket; }, tapCrop, get pets() { return train.list.length; }, get animals() { return animals.length; }, get grumps() { return grumps; }, bonk, spawnGrump, get hearts() { return hearts; }, get bonks() { return bonks; },
    update(dt, now) {
      mesh.update(4);
      if (ctx.paused) return;
      const i = input.read(), v = cam.moveVector(i.x, i.y), mv = ctx.bot ? ctx.bot() : { x: v.x, z: v.z, jump: i.jump };
      stepCharacter(player, world, ctx.plats, mv, dt, events);
      updateGrumps(dt, now);
      updateAnimals(dt); train.update(dt, player);
      if ((farmT += dt) > 1) { farmT = 0; crops.forEach(showCrop); }
      // ripe crops wiggle, and walking over one picks it
      for (const o of cropObjs) if (o.stage === 2) {
        o.m.scale.setScalar(1 + Math.abs(Math.sin(now * 3 + o.ref.x)) * 0.08);
        if (Math.abs(player.pos.x - (o.ref.x + 0.5)) < 0.6 && Math.abs(player.pos.z - (o.ref.z + 0.5)) < 0.6 && Math.abs(player.pos.y - o.ref.y) < 1) tapCrop(o.ref);
      }
    },
  };
}
