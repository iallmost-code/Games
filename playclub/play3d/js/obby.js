// Sky Run: three obstacle courses made of blocks. Jump from platform to
// platform, grab the stars, touch the checkpoints and reach the finish.
import { VoxelWorld, WorldMesh, stepCharacter, OUTFITS, savedOutfit, THREE } from './engine.js?v=3';
import { B, TILES, ATLAS } from './blocks-data.js?v=2';

const SAVE = 'playclub.obby.v1';
function loadProgress() { try { const p = JSON.parse(localStorage.getItem(SAVE)); if (p && p.best) return p; } catch {} return { unlocked: 1, best: {} }; }

// ---- course builder helpers
function maker(w) {
  const c = { stars: [], checks: [], movers: [], spawn: null, floor: null };
  c.pad = (x, y, z, wd, dp, key = 'white') => w.fill(x, y, z, x + wd - 1, y, z + dp - 1, B[key]);
  c.star = (x, y, z) => c.stars.push(new THREE.Vector3(x + 0.5, y, z + 0.5));
  c.check = (x, y, z) => { w.fill(x, y, z, x + 1, y, z + 1, B.checkpoint); c.checks.push(new THREE.Vector3(x + 1, y + 1, z + 1)); };
  c.finish = (x, y, z, wd, dp) => { w.fill(x, y, z, x + wd - 1, y, z + dp - 1, B.finish); c.finishAt = new THREE.Vector3(x + wd / 2, y + 1, z + dp / 2); };
  c.mover = (x, y, z, wd, dp, tx, tz, period, key = 'sky', phase = 0) => c.movers.push({ x, y, z, wd, dp, tx, tz, period, key, phase });
  return c;
}
const COURSES = [
  { name: 'Sunny Steps', tip: 'Easy jumps to warm up.', sea: 'water', build(c) {
    c.pad(7, 8, 0, 6, 6, 'mint'); c.check(9, 8, 2); c.spawn = new THREE.Vector3(10, 9, 3);
    c.pad(8, 8, 7, 4, 4, 'yellow'); c.star(9, 10, 8);
    c.pad(8, 9, 12, 4, 4, 'pink'); c.star(9, 11, 13);
    c.pad(8, 10, 17, 4, 4, 'sky');
    c.pad(13, 10, 17, 4, 4, 'purple'); c.star(14, 12, 18);
    c.pad(13, 10, 22, 4, 4, 'orange'); c.pad(14, 10, 23, 2, 2, 'bounce'); c.star(14, 15.5, 25);
    c.pad(13, 14, 28, 4, 4, 'white'); c.check(14, 14, 29);
    c.pad(13, 13, 33, 4, 3, 'mint');
    c.pad(8, 12, 34, 4, 4, 'yellow'); c.star(9, 14, 35);
    c.pad(8, 12, 39, 4, 4, 'pink');
    c.pad(9, 12, 44, 2, 7, 'planks'); c.star(9, 14, 47);
    c.finish(7, 12, 52, 6, 6);
  } },
  { name: 'Candy Clouds', tip: 'Ride the moving cloud and hop the lava.', sea: 'water', build(c) {
    c.pad(7, 10, 0, 6, 6, 'pink'); c.check(9, 10, 2); c.spawn = new THREE.Vector3(10, 11, 3);
    c.pad(9, 10, 8, 3, 3, 'white'); c.star(10, 12, 9);
    c.pad(9, 11, 13, 3, 3, 'purple');
    c.pad(12, 11, 18, 3, 3, 'yellow'); c.star(13, 13, 19);
    c.mover(12, 11, 23, 3, 3, -8, 0, 6, 'cloud'); c.star(8, 13.5, 24);
    c.pad(3, 11, 28, 4, 4, 'mint'); c.check(4, 11, 29);
    c.pad(3, 11, 33, 6, 9, 'white');
    c.pad(3, 11, 35, 6, 1, 'lava'); c.star(5, 13.5, 35);
    c.pad(3, 11, 38, 6, 1, 'lava'); c.star(6, 13.5, 38);
    c.pad(5, 11, 41, 2, 1, 'bounce');
    c.pad(3, 15, 45, 6, 4, 'sky'); c.check(5, 15, 46); c.star(5, 17.5, 43);
    c.pad(9, 15, 50, 2, 2, 'orange');
    c.pad(12, 15, 53, 2, 2, 'pink'); c.star(12, 17, 53);
    c.pad(12, 15, 57, 2, 2, 'purple');
    c.mover(11, 15, 61, 3, 3, 0, 5, 5, 'cloud'); c.star(12, 17.5, 64);
    c.finish(9, 15, 70, 7, 6);
  } },
  { name: 'Lava Leap', tip: 'For brave jumpers. Watch out for the lava!', sea: 'lava', build(c) {
    c.pad(7, 12, 0, 6, 6, 'dark'); c.check(9, 12, 2); c.spawn = new THREE.Vector3(10, 13, 3);
    c.pad(9, 12, 8, 2, 2, 'red'); c.star(9, 14, 8);
    c.pad(12, 12, 12, 2, 2, 'orange');
    c.pad(9, 13, 16, 2, 2, 'yellow');
    c.pad(6, 14, 20, 2, 2, 'pink'); c.star(6, 16, 20);
    c.pad(7, 14, 24, 1, 8, 'planks'); c.star(7, 16, 28);
    c.pad(5, 14, 34, 5, 4, 'stone'); c.check(6, 14, 35);
    c.mover(6, 14, 40, 3, 3, 7, 0, 4.5, 'cloud', 0); c.star(13, 16.5, 41);
    c.mover(13, 14, 45, 3, 3, -7, 0, 4.5, 'cloud', 0);
    c.pad(5, 14, 50, 5, 4, 'stone'); c.check(6, 14, 51);
    c.pad(10, 15, 56, 2, 2, 'purple');
    c.pad(13, 16, 59, 2, 2, 'sky'); c.star(13, 18, 59);
    c.pad(10, 17, 62, 2, 2, 'mint');
    c.pad(7, 18, 65, 2, 2, 'pink'); c.star(7, 20, 65);
    // lava floor with a zigzag safe path
    c.pad(5, 18, 69, 6, 10, 'white');
    for (let z = 69; z < 79; z++) for (let x = 5; x < 11; x++) {
      const safe = (z - 69) % 4 < 2 ? x <= 6 : x >= 9; const across = (z - 69) % 2 === 1;
      if (!safe && !across) c.pad(x, 18, z, 1, 1, 'lava');
    }
    c.star(5, 20, 70); c.star(10, 20, 74);
    c.pad(7, 18, 81, 2, 2, 'bounce');
    c.pad(5, 22, 85, 6, 4, 'gold'); c.check(7, 22, 86); c.star(7, 24.5, 83);
    c.pad(7, 22, 91, 1, 8, 'planks'); c.star(7, 24, 95);
    c.finish(4, 22, 101, 8, 6);
  } },
];

function tileBox(wd, h, dp, key, atlas) {
  const g = new THREE.BoxGeometry(wd, h, dp), uv = g.attributes.uv, t = TILES.indexOf(key), C = ATLAS.tile + ATLAS.pad * 2;
  const W = C * ATLAS.cols, H = C * ATLAS.rows, col = t % ATLAS.cols, row = Math.floor(t / ATLAS.cols);
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (col * C + ATLAS.pad + uv.getX(i) * ATLAS.tile) / W, 1 - (row * C + ATLAS.pad + (1 - uv.getY(i)) * ATLAS.tile) / H);
  }
  return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: atlas }));
}

export function createGame(ctx) {
  const { stage, assets, player, cam, toast, sound, $, input } = ctx;
  let world = null, mesh = null, course = null, idx = 0, items = [], got = 0, startT = 0, elapsed = 0, respawn = null, lastCheck = null, done = false, sea = null;
  const prog = loadProgress();
  const stats = $('stats');
  stats.innerHTML = '<div class="pill" id="o-stars">⭐ 0</div><div class="pill" id="o-time">⏱ 0:00</div><button class="pill" id="o-reset" type="button" aria-label="Back to the last checkpoint">↺</button>';
  $('o-reset').onclick = () => { if (!ctx.paused && !done) back(); };
  $('hint').textContent = 'Arrows: walk · Space: jump · Drag: look around';

  function clear() {
    if (mesh) for (const ms of mesh.meshes.values()) for (const m of ms) { stage.scene.remove(m); m.geometry.dispose(); }
    for (const it of items) stage.scene.remove(it.obj);
    for (const p of ctx.plats) { stage.scene.remove(p.mesh); p.mesh.geometry.dispose(); }
    if (sea) stage.scene.remove(sea);
    items = []; ctx.plats.length = 0;
  }
  function start(i) {
    clear(); idx = i; course = COURSES[i]; done = false; got = 0; elapsed = 0;
    world = new VoxelWorld(24, 40, 116); api.world = world;
    const c = maker(world); course.build(c);
    mesh = new WorldMesh(world, stage.scene, assets.atlas); mesh.update(999);
    // the sea far below: water for the first courses, lava for the last
    const sg = new THREE.PlaneGeometry(400, 400); sg.rotateX(-Math.PI / 2);
    sea = new THREE.Mesh(sg, new THREE.MeshLambertMaterial({ color: course.sea === 'lava' ? 0xff6a1f : 0x3f9be8, emissive: course.sea === 'lava' ? 0x8a2200 : 0x0a2a55 }));
    sea.position.set(12, 3, 58); stage.scene.add(sea);
    for (const s of c.stars) { const o = assets.star.clone(true); o.position.copy(s); o.scale.setScalar(1.1); stage.scene.add(o); items.push({ kind: 'star', obj: o, at: s, got: false }); }
    for (const k of c.checks) { const o = assets.flag.clone(true); o.position.set(k.x + 0.6, k.y, k.z - 0.6); stage.scene.add(o); items.push({ kind: 'flag', obj: o, at: k }); }
    for (const m of c.movers) {
      const box = tileBox(m.wd, 0.6, m.dp, m.key, assets.atlas); stage.scene.add(box);
      ctx.plats.push({ ...m, mesh: box, min: new THREE.Vector3(), max: new THREE.Vector3(), delta: new THREE.Vector3(), t: m.phase });
    }
    c.total = c.stars.length; course.c = c;
    respawn = c.spawn.clone(); lastCheck = null;
    $('title').textContent = course.name;
    placeAt(respawn); cam.yaw = Math.PI; cam.target.copy(player.pos);
    updatePlats(0);
    startT = 0; drawStats();
  }
  function placeAt(p) { player.pos.copy(p); player.vel.set(0, 0, 0); player.yaw = 0; player.platform = null; }
  function back() { placeAt(respawn); cam.yaw = Math.PI; sound.play('fall'); }
  function drawStats() {
    $('o-stars').textContent = `⭐ ${got} / ${course ? course.c.total : 0}`;
    const s = Math.floor(elapsed); $('o-time').textContent = `⏱ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }
  function updatePlats(dt) {
    for (const p of ctx.plats) {
      p.t += dt; const k = 0.5 - 0.5 * Math.cos((p.t / p.period) * Math.PI * 2);
      const x = p.x + p.tx * k, z = p.z + p.tz * k, y = p.y;
      const nx = x + p.wd / 2, nz = z + p.dp / 2;
      p.delta.set(nx - (p.min.x + p.max.x) / 2 || 0, 0, nz - (p.min.z + p.max.z) / 2 || 0);
      if (!p.init) { p.delta.set(0, 0, 0); p.init = true; }
      p.min.set(x, y + 0.4, z); p.max.set(x + p.wd, y + 1, z + p.dp);
      p.mesh.position.set(nx, y + 0.7, nz);
    }
  }
  function win() {
    if (done) return; done = true; ctx.paused = true; sound.play('win');
    const t = Math.round(elapsed), best = prog.best[idx];
    const better = !best || got > best.stars || (got === best.stars && t < best.time);
    if (better) prog.best[idx] = { stars: got, time: t };
    prog.unlocked = Math.max(prog.unlocked, Math.min(COURSES.length, idx + 2));
    try { localStorage.setItem(SAVE, JSON.stringify(prog)); } catch {}
    const p = $('panel'); p.hidden = false;
    const last = idx === COURSES.length - 1;
    p.innerHTML = `<div class="card"><h1>You made it! 🎉</h1><p>${course.name}: ⭐ ${got} of ${course.c.total} stars · ⏱ ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}${better && best ? ' · New best!' : ''}</p>
      <div class="row">${last ? '' : '<button class="big" data-next type="button">Next course</button>'}<button class="big alt" data-again type="button">Play again</button><button class="big soft" data-menu type="button">All courses</button></div></div>`;
    p.querySelector('[data-next]')?.addEventListener('click', () => { p.hidden = true; start(idx + 1); ctx.paused = false; });
    p.querySelector('[data-again]').onclick = () => { p.hidden = true; start(idx); ctx.paused = false; };
    p.querySelector('[data-menu]').onclick = menu;
  }
  function menu() {
    ctx.paused = true; const p = $('panel'); p.hidden = false;
    p.innerHTML = `<div class="card"><h1>Sky Run</h1><p class="sub">Jump across the floating blocks, grab the stars and reach the finish.</p>
      <p class="pick" style="margin-bottom:4px">Pick your player</p><div class="row outfits"></div><div class="row courses"></div></div>`;
    const row = p.querySelector('.outfits');
    OUTFITS.forEach((o, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'outfit' + (i === savedOutfit() ? ' on' : '');
      b.innerHTML = `<i style="background:${o.shirt}"></i>${o.name}`; b.onclick = () => { localStorage.setItem('playclub.play3d.outfit', i); player.setOutfit(i); row.querySelectorAll('.outfit').forEach(x => x.classList.remove('on')); b.classList.add('on'); };
      row.append(b); });
    const cs = p.querySelector('.courses');
    COURSES.forEach((co, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'course'; const best = prog.best[i];
      const open = i < prog.unlocked;
      b.innerHTML = `${open ? '' : '🔒 '}${i + 1}. ${co.name}<small>${open ? (best ? `⭐ ${best.stars} · best ${Math.floor(best.time / 60)}:${String(best.time % 60).padStart(2, '0')}` : co.tip) : `Finish course ${i} to open`}</small>`;
      b.disabled = !open; b.onclick = () => { p.hidden = true; start(i); ctx.paused = false; toast(input.touch ? 'Move with your thumb, tap JUMP!' : 'Arrow keys to move, Space to jump!', 2200); };
      cs.append(b);
    });
  }
  const events = {
    jump: () => sound.play('jump'), bounce: () => sound.play('bounce'),
    hazard: () => { toast('Ouch, hot lava!', 1000); back(); },
    fall: () => back(),
    checkpoint: (x, y, z) => {
      const k = course.c.checks.find(c => Math.abs(c.x - (x + 0.5)) <= 1.01 && Math.abs(c.z - (z + 0.5)) <= 1.01);
      if (k && k !== lastCheck) { lastCheck = k; respawn = k.clone(); if (k !== course.c.checks[0]) { sound.play('check'); toast('Checkpoint!', 1000); } }
    },
    finish: win,
  };
  const api = {
    world, onTap: null, get course() { return course; }, start: i => { start(i); ctx.paused = false; $('panel').hidden = true; },
    update(dt, now) {
      if (mesh) mesh.update(4);
      for (const it of items) if (it.kind === 'star' && !it.got) { it.obj.rotation.y = now * 2.2; it.obj.position.y = it.at.y + Math.sin(now * 3 + it.at.z) * 0.12; }
      if (ctx.paused) return;
      elapsed += dt;
      updatePlats(dt);
      const i = input.read(), v = cam.moveVector(i.x, i.y), mv = ctx.bot ? ctx.bot() : { x: v.x, z: v.z, jump: i.jump };
      stepCharacter(player, world, ctx.plats, mv, dt, events);
      if (player.pos.y < 5) back();
      for (const it of items) if (it.kind === 'star' && !it.got && it.at.distanceTo(new THREE.Vector3(player.pos.x, player.pos.y + 0.8, player.pos.z)) < 1.25) {
        it.got = true; it.obj.visible = false; got++; sound.play('coin');
        if (got === course.c.total) toast('All the stars! ⭐', 1400);
      }
      drawStats();
    },
  };
  start(Math.min(prog.unlocked, COURSES.length) - 1);
  menu();
  return api;
}
