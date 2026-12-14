// Egg Hunt: walk around a garden, find the eggs, and each one hatches a pet that follows you.
import { VoxelWorld, WorldMesh, stepCharacter, OUTFITS, savedOutfit, THREE, loadModels, tint, poof } from './engine.js?v=6';
import { B } from './blocks-data.js?v=5';
import { PETS, PET_MODELS, petModel as mkPet, petPortrait, PetTrain } from './pets.js?v=5';

const SX = 64, SY = 24, SZ = 64, WATER = 7, EGGS = 8, BOOK_KEY = 'playclub.eggs.pets';
const SHELLS = [['#ffd1e8', '#8a6cff'], ['#d6f0ff', '#ff6fae'], ['#fff1b0', '#3faa5f'], ['#e6dcff', '#ffa94d'], ['#d9f7d4', '#4f8cff'], ['#ffe2c7', '#e8507a']];

function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function noise(seed) {
  const r = rng(seed), g = new Float32Array(256); for (let i = 0; i < 256; i++) g[i] = r();
  const h = (x, z) => g[(x * 31 + z * 17 + ((x * z) & 7)) & 255], s = t => t * t * (3 - 2 * t);
  return (x, z) => { const xi = Math.floor(x), zi = Math.floor(z), xf = s(x - xi), zf = s(z - zi);
    const a = h(xi, zi), b = h(xi + 1, zi), c = h(xi, zi + 1), d = h(xi + 1, zi + 1);
    return a + (b - a) * xf + (c - a) * zf + (a - b - c + d) * xf * zf; };
}
function garden(w, seed) {
  w.data.fill(0);
  const n1 = noise(seed), n2 = noise(seed + 5), r = rng(seed + 3);
  for (let z = 0; z < SZ; z++) for (let x = 0; x < SX; x++) {
    const dx = (x - SX / 2) / (SX / 2), dz = (z - SZ / 2) / (SZ / 2), edge = Math.max(0, Math.hypot(dx, dz) - 0.8);
    let h = Math.round(9 + n1(x / 10, z / 10) * 3 + n2(x / 5, z / 5) * 1.2 - edge * 14);
    // a pond
    const pd = Math.hypot(x - SX * 0.68, z - SZ * 0.35); if (pd < 6) h = Math.min(h, WATER - 1 + Math.floor(pd / 3));
    h = Math.max(2, Math.min(15, h));
    for (let y = 0; y <= h; y++) w.set(x, y, z, y < h - 2 ? B.stone : y < h ? B.dirt : (h <= WATER ? B.sand : B.grass));
    for (let y = h + 1; y <= WATER; y++) w.set(x, y, z, B.water);
  }
  const top = (x, z) => { for (let y = SY - 1; y >= 0; y--) if (w.get(x, y, z)) return y; return 0; };
  // flower beds
  const flowers = [B.pink, B.yellow, B.purple, B.white, B.orange];
  for (let k = 0; k < 22; k++) {
    const x = 4 + Math.floor(r() * (SX - 8)), z = 4 + Math.floor(r() * (SZ - 8)), f = flowers[k % flowers.length];
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const t = top(x + dx, z + dz); if (w.get(x + dx, t, z + dz) === B.grass && r() < 0.7) w.set(x + dx, t, z + dz, f); }
  }
  // trees and little hedges
  for (let k = 0; k < 26; k++) {
    const x = 4 + Math.floor(r() * (SX - 8)), z = 4 + Math.floor(r() * (SZ - 8)), h = top(x, z);
    if (w.get(x, h, z) !== B.grass || Math.hypot(x - SX / 2, z - SZ / 2) < 5) continue;
    if (k % 3 === 0) { const len = 3 + Math.floor(r() * 4), dir = r() < 0.5; for (let i = 0; i < len; i++) { const xx = dir ? x + i : x, zz = dir ? z : z + i; const t = top(xx, zz); if (w.get(xx, t, zz) !== B.water) w.set(xx, t + 1, zz, B.leaves); } continue; }
    const t = 3 + Math.floor(r() * 2);
    for (let y = 1; y <= t; y++) w.set(x, h + y, z, B.log);
    for (let y = t - 1; y <= t + 2; y++) { const rad = y > t ? 1 : 2;
      for (let dz = -rad; dz <= rad; dz++) for (let dx = -rad; dx <= rad; dx++)
        if (Math.abs(dx) + Math.abs(dz) <= rad + 1 && !w.get(x + dx, h + y, z + dz)) w.set(x + dx, h + y, z + dz, B.leaves); }
  }
  w.markAllDirty();
}

export async function createGame(ctx) {
  const { stage, assets, player, cam, toast, sound, $, input } = ctx;
  const models = await loadModels(['egg', ...PET_MODELS]);
  const world = new VoxelWorld(SX, SY, SZ, { edgeSolid: true });
  const mesh = new WorldMesh(world, stage.scene, assets.atlas);
  garden(world, 4242); mesh.update(999);
  $('title').textContent = 'Egg Hunt';
  const surface = (x, z) => { const xi = Math.floor(x), zi = Math.floor(z); for (let y = SY - 1; y >= 0; y--) { const id = world.get(xi, y, zi); if (id && id !== B.leaves && id !== B.log) return { y: y + 1, wet: id === B.water }; } return { y: 1, wet: false }; };
  const spawn = () => { const s = surface(SX / 2, SZ / 2); player.pos.set(SX / 2 + 0.5, s.y + 0.01, SZ / 2 + 0.5); player.vel.set(0, 0, 0); };
  spawn(); cam.yaw = Math.PI * 0.75; cam.target.copy(player.pos);

  let book = {}; try { book = JSON.parse(localStorage.getItem(BOOK_KEY)) || {}; } catch {}
  const petModel = pet => mkPet(models, pet);

  // ---- eggs
  let eggs = [], found = 0, round = [];
  const train = new PetTrain(stage.scene, (x, z) => surface(x, z)), pets = train.list; // followers
  function clearRound() { for (const e of eggs) stage.scene.remove(e.m); eggs = []; found = 0; round = []; }
  function hideEggs() {
    clearRound();
    const spots = [];
    for (let tries = 0; tries < 400 && spots.length < EGGS; tries++) {
      const x = 3 + Math.random() * (SX - 6), z = 3 + Math.random() * (SZ - 6), s = surface(x, z);
      if (s.wet || Math.hypot(x - SX / 2, z - SZ / 2) < 6) continue;
      if (spots.some(p => Math.hypot(p.x - x, p.z - z) < 9)) continue;
      // something solid must not be right on top of the egg
      if (world.solidAt(Math.floor(x), s.y, Math.floor(z)) || world.solidAt(Math.floor(x), s.y + 1, Math.floor(z))) continue;
      spots.push({ x: Math.floor(x) + 0.5, z: Math.floor(z) + 0.5, y: s.y });
    }
    for (const sp of spots) {
      const m = models.egg.clone(true), sh = SHELLS[Math.floor(Math.random() * SHELLS.length)];
      tint(m, 'shell', sh[0]); tint(m, 'band', sh[1]);
      m.position.set(sp.x, sp.y, sp.z); stage.scene.add(m);
      eggs.push({ m, x: sp.x, y: sp.y, z: sp.z, hatchT: -1, spin: Math.random() * 6 });
    }
    drawStats();
  }
  const stats = $('stats');
  function drawStats() { stats.innerHTML = `<div class="pill" aria-label="${found} of ${EGGS} eggs found">🥚 ${found} / ${EGGS}</div><button class="pill" id="e-book" type="button">🐾 Pets</button>`; $('e-book').onclick = showBook; }

  // a big arrow over the player's head points at the closest egg
  const arrow = new THREE.Group();
  const am = new THREE.MeshLambertMaterial({ color: 0xffb020, emissive: 0x553300 });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 16), am); cone.rotation.x = Math.PI / 2; cone.position.z = 0.5;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.5, 10), am); shaft.rotation.x = Math.PI / 2; shaft.position.z = 0.0;
  arrow.add(cone, shaft); stage.scene.add(arrow);

  function hatch(e) {
    e.hatchT = 0; sound.play('hatch');
  }
  function finishHatch(e) {
    poof(stage.scene, e.m.position.clone().add(new THREE.Vector3(0, 0.4, 0)), 0xfff3b0, 18); sound.play('poof');
    stage.scene.remove(e.m); eggs.splice(eggs.indexOf(e), 1); found++;
    const pet = PETS[Math.floor(Math.random() * PETS.length)], isNew = !book[pet.id];
    book[pet.id] = (book[pet.id] || 0) + 1; localStorage.setItem(BOOK_KEY, JSON.stringify(book));
    train.add(petModel(pet), pet, new THREE.Vector3(e.x, e.y, e.z)); round.push(pet);
    if (pets.length > 10) train.removeFirst(); // the line of pets stays short
    toast(`${isNew ? 'New pet! ' : ''}A ${pet.name} hatched!`, 1800);
    drawStats();
    if (found >= EGGS) setTimeout(roundDone, 1400);
  }
  function roundDone() {
    ctx.paused = true; sound.play('win'); const p = $('panel'); p.hidden = false;
    p.innerHTML = `<div class="card"><h1>You found all ${EGGS} eggs! 🎉</h1><p class="sub">Your new pets:</p><div class="pets"></div>
      <div class="row"><button class="big" data-go type="button">Hunt again</button><button class="big soft" data-book type="button">Pet book</button></div></div>`;
    const list = p.querySelector('.pets'); round.forEach(pt => { const d = document.createElement('div'); d.className = 'pet'; d.innerHTML = `<img alt="" src="${portrait(pt)}"><span>${pt.name}</span>`; list.append(d); });
    p.querySelector('[data-go]').onclick = () => { p.hidden = true; hideEggs(); ctx.paused = false; toast('New eggs are hidden! Follow the arrow.'); };
    p.querySelector('[data-book]').onclick = showBook;
  }

  const portrait = pt => petPortrait(models, pt);
  function showBook() {
    ctx.paused = true; const p = $('panel'); p.hidden = false;
    const have = PETS.filter(pt => book[pt.id]).length;
    p.innerHTML = `<div class="card"><h1>Pet book</h1><p class="sub">You have found ${have} of ${PETS.length} kinds of pets.</p><div class="pets book"></div>
      <div class="row"><button class="big" data-go type="button">${eggs.length ? 'Keep hunting' : 'Hunt eggs'}</button></div></div>`;
    const list = p.querySelector('.pets');
    for (const pt of PETS) { const d = document.createElement('div'); d.className = 'pet' + (book[pt.id] ? '' : ' unknown');
      d.innerHTML = book[pt.id] ? `<img alt="" src="${portrait(pt)}"><span>${pt.name}</span><small>× ${book[pt.id]}</small>` : `<b>?</b><span>Not found yet</span>`; list.append(d); }
    p.querySelector('[data-go]').onclick = () => { p.hidden = true; if (!eggs.length) hideEggs(); ctx.paused = false; };
  }
  function menu() {
    ctx.paused = true; const p = $('panel'); p.hidden = false;
    p.innerHTML = `<div class="card"><h1>Egg Hunt</h1><p class="sub">Find the hidden eggs. Each one hatches a pet that follows you around!</p>
      <p class="pick" style="margin-bottom:4px">Pick your player</p><div class="row outfits"></div>
      <div class="row"><button class="big" data-go type="button">Hunt eggs</button><button class="big soft" data-book type="button">Pet book</button></div></div>`;
    const row = p.querySelector('.outfits');
    OUTFITS.forEach((o, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'outfit' + (i === savedOutfit() ? ' on' : '');
      b.innerHTML = `<i style="background:${o.shirt}"></i>${o.name}`; b.onclick = () => { localStorage.setItem('playclub.play3d.outfit', i); player.setOutfit(i); row.querySelectorAll('.outfit').forEach(x => x.classList.remove('on')); b.classList.add('on'); };
      row.append(b); });
    p.querySelector('[data-go]').onclick = () => { p.hidden = true; ctx.paused = false; sound.play('check'); toast('Follow the orange arrow to an egg!', 2400); };
    p.querySelector('[data-book]').onclick = showBook;
  }
  hideEggs(); menu();
  $('hint').textContent = 'Arrows: walk · Space: jump · Drag: look';

  const events = { jump: () => sound.play('jump'), bounce: () => sound.play('bounce'), fall: () => { spawn(); sound.play('fall'); } };
  return {
    world, onTap: null,
    get state() { return { found, eggs: eggs.map(e => ({ x: e.x, y: e.y, z: e.z })), pets: pets.length, book }; },
    hideEggs,
    update(dt, now) {
      mesh.update(4);
      // eggs bob and wobble, hatching ones shake
      for (const e of [...eggs]) {
        e.spin += dt;
        if (e.hatchT >= 0) { e.hatchT += dt; e.m.rotation.z = Math.sin(e.hatchT * 40) * 0.25; e.m.scale.setScalar(1 + e.hatchT * 0.5); if (e.hatchT > 0.6) finishHatch(e); continue; }
        e.m.position.y = e.y + Math.abs(Math.sin(e.spin * 2)) * 0.15; e.m.rotation.y = e.spin;
      }
      if (ctx.paused) { arrow.visible = false; return; }
      const i = input.read(), v = cam.moveVector(i.x, i.y), mv = ctx.bot ? ctx.bot() : { x: v.x, z: v.z, jump: i.jump };
      stepCharacter(player, world, ctx.plats, mv, dt, events);
      for (const e of eggs) if (e.hatchT < 0 && Math.hypot(e.x - player.pos.x, e.z - player.pos.z) < 1.3 && Math.abs(e.y - player.pos.y) < 2) hatch(e);
      // arrow to nearest egg
      let near = null, nd = 1e9; for (const e of eggs) { if (e.hatchT >= 0) continue; const d = Math.hypot(e.x - player.pos.x, e.z - player.pos.z); if (d < nd) { nd = d; near = e; } }
      arrow.visible = !!near && nd > 2.5;
      if (near) { arrow.position.set(player.pos.x, player.pos.y + 2.35 + Math.sin(now * 4) * 0.08, player.pos.z); arrow.rotation.y = Math.atan2(near.x - player.pos.x, near.z - player.pos.z); }
      train.update(dt, player);
    },
  };
}
