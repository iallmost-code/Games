// Block Builder: walk around a little block island and build anything.
import { VoxelWorld, WorldMesh, stepCharacter, OUTFITS, savedOutfit, THREE } from './engine.js';
import { B, BLOCKS, BUILDABLE } from './blocks-data.js';

const SX = 48, SY = 30, SZ = 48, WATER = 8, KEY = 'playclub.blocks.world.v1';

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
  const n1 = valueNoise(seed), n2 = valueNoise(seed + 7), r = rng(seed + 99);
  const heights = [];
  for (let z = 0; z < SZ; z++) for (let x = 0; x < SX; x++) {
    const dx = (x - SX / 2) / (SX / 2), dz = (z - SZ / 2) / (SZ / 2), edge = Math.max(0, Math.hypot(dx, dz) - 0.55);
    let h = 9 + n1(x / 9, z / 9) * 5 + n2(x / 4, z / 4) * 2 - edge * 9;
    h = Math.max(3, Math.min(18, Math.round(h))); heights[z * SX + x] = h;
    for (let y = 0; y <= h; y++) {
      let id = y < h - 3 ? B.stone : y < h ? B.dirt : B.grass;
      if (h <= WATER + 1 && y >= h - 2) id = B.sand;
      w.set(x, y, z, id);
    }
    for (let y = h + 1; y <= WATER; y++) w.set(x, y, z, B.water);
  }
  // trees
  for (let k = 0; k < 26; k++) {
    const x = 3 + Math.floor(r() * (SX - 6)), z = 3 + Math.floor(r() * (SZ - 6)), h = heights[z * SX + x];
    if (h <= WATER + 1 || Math.hypot(x - SX / 2, z - SZ / 2) < 5) continue;
    const t = 3 + Math.floor(r() * 2);
    for (let y = 1; y <= t; y++) w.set(x, h + y, z, B.log);
    for (let y = t - 1; y <= t + 2; y++) { const rad = y > t ? 1 : 2;
      for (let dz = -rad; dz <= rad; dz++) for (let dx = -rad; dx <= rad; dx++)
        if (Math.abs(dx) + Math.abs(dz) <= rad + 1 && !w.get(x + dx, h + y, z + dz)) w.set(x + dx, h + y, z + dz, B.leaves); }
  }
  // a few clouds
  for (let k = 0; k < 5; k++) { const x = Math.floor(r() * (SX - 8)), z = Math.floor(r() * (SZ - 8)), y = 25 + Math.floor(r() * 3);
    w.fill(x, y, z, x + 3 + Math.floor(r() * 4), y, z + 2 + Math.floor(r() * 3), B.cloud); }
  w.markAllDirty();
}
function topAt(w, x, z) { for (let y = w.sy - 1; y >= 0; y--) if (w.solidAt(x, y, z)) return y + 1; return 1; }

export function createGame(ctx) {
  const { stage, assets, player, cam, toast, sound, $, input } = ctx;
  const world = new VoxelWorld(SX, SY, SZ, { edgeSolid: true });
  const mesh = new WorldMesh(world, stage.scene, assets.atlas);
  let saved = null; try { saved = localStorage.getItem(KEY); } catch {}
  if (saved) { try { world.load(saved); } catch { saved = null; } }
  if (!saved) generate(world, (Date.now() & 0xffff) + 1);
  mesh.update(999);
  const spawn = () => { const x = SX / 2 + 0.5, z = SZ / 2 + 0.5; player.pos.set(x, topAt(world, Math.floor(x), Math.floor(z)) + 0.01, z); player.vel.set(0, 0, 0); };
  spawn(); cam.yaw = Math.PI * 0.75; cam.target.copy(player.pos);
  $('title').textContent = 'Block Builder';

  // ---- saving
  let saveTimer = 0;
  const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => {
    try { localStorage.setItem(KEY, world.serialize()); } catch { toast('This device is out of room to save.'); } }, 700); };

  // ---- tools: build / break + hotbar
  let mode = 'build', slots = ['grass', 'planks', 'glass', 'pink', 'purple', 'sky'], sel = 0;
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
      b.innerHTML = `<img src="assets/icons/${k}.png" alt="">`; b.setAttribute('aria-label', BLOCKS[B[k]].name + ' block');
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
    for (const k of BUILDABLE) {
      const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<img src="assets/icons/${k}.png" alt="">`; b.setAttribute('aria-label', BLOCKS[B[k]].name);
      b.onclick = () => { const i = slots.indexOf(k), vis = shownSlots(); if (i < 0 || i >= vis) { const t = Math.min(sel, vis - 1); if (i >= 0) slots[i] = slots[t]; slots[t] = k; sel = t; } else sel = i; mode = 'build'; close(); };
      grid.append(b);
    }
    const close = () => { p.hidden = true; ctx.paused = false; drawTools(); };
    p.querySelector('.big').onclick = close;
  }
  drawTools();
  $('hint').textContent = 'Arrows: walk · Space: jump · Click: build · Right-click: break · Drag: look';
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
    if (!hit) return;
    const breaking = btn === 'alt' || mode === 'break';
    if (breaking) {
      if (hit.y === 0) return toast('That is the bottom of the world!');
      world.set(hit.x, hit.y, hit.z, 0);
      // let water flow back into a hole next to it (one step, keeps it simple)
      sound.play('break');
    } else {
      const x = hit.x + hit.nx, y = hit.y + hit.ny, z = hit.z + hit.nz;
      if (!world.inside(x, y, z)) return toast('That is the edge of the world.');
      const p = player.pos, hw = player.hw;
      if (x + 1 > p.x - hw && x < p.x + hw && z + 1 > p.z - hw && z < p.z + hw && y + 1 > p.y && y < p.y + player.h) return;
      world.set(x, y, z, B[slots[sel]]);
      sound.play('place');
    }
    mesh.update(); save();
  }

  // ---- start panel
  function menu() {
    ctx.paused = true; const p = $('panel'); p.hidden = false;
    p.innerHTML = `<div class="card"><h1>Block Builder</h1><p class="sub">Walk around your island and build anything you like.</p>
      <p class="pick" style="margin-bottom:4px">Pick your player</p><div class="row outfits"></div>
      <div class="row"><button class="big" data-go type="button">Play</button><button class="big soft" data-new type="button">New island</button></div></div>`;
    const row = p.querySelector('.outfits');
    OUTFITS.forEach((o, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'outfit' + (i === savedOutfit() ? ' on' : '');
      b.innerHTML = `<i style="background:${o.shirt}"></i>${o.name}`; b.onclick = () => { localStorage.setItem('playclub.play3d.outfit', i); player.setOutfit(i); row.querySelectorAll('.outfit').forEach(x => x.classList.remove('on')); b.classList.add('on'); };
      row.append(b); });
    p.querySelector('[data-go]').onclick = () => { p.hidden = true; ctx.paused = false; sound.play('check'); toast(input.touch ? 'Tap the ground to build!' : 'Click the ground to build!'); };
    p.querySelector('[data-new]').onclick = () => {
      const c = p.querySelector('[data-new]');
      if (c.dataset.sure) { generate(world, (Date.now() & 0xffff) + 1); mesh.update(999); spawn(); save(); p.hidden = true; ctx.paused = false; toast('A brand new island!'); }
      else { c.dataset.sure = '1'; c.textContent = 'Sure? Tap again'; }
    };
  }
  menu();

  const events = {
    jump: () => sound.play('jump'), bounce: () => sound.play('bounce'),
    fall: () => { spawn(); sound.play('fall'); },
  };
  return {
    world, onTap,
    update(dt, now) {
      mesh.update(4);
      if (ctx.paused) return;
      const i = input.read(), v = cam.moveVector(i.x, i.y), mv = ctx.bot ? ctx.bot() : { x: v.x, z: v.z, jump: i.jump };
      stepCharacter(player, world, ctx.plats, mv, dt, events);
    },
  };
}
