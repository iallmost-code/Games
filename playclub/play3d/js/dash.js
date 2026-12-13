// Street Dash: run down a sunny street, switch lanes, jump and slide, grab coins.
// Laptop: arrow keys (or WASD), Space jumps. Phone: swipe, or tap left / right / middle.
import { THREE, loadModels, poof } from './engine.js?v=4';

const LANES = [-2.1, 0, 2.1], BEST_KEY = 'playclub.dash.best', COINS_KEY = 'playclub.dash.coins';
const SEG = 24, AHEAD = 150, START_SPEED = 8, MAX_SPEED = 17;

function roadTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#7f8796'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.06})`; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  g.fillStyle = '#ffffff'; for (const x of [83, 170]) for (let y = 0; y < 256; y += 64) g.fillRect(x - 3, y + 8, 6, 36);
  g.fillStyle = '#ffd54a'; g.fillRect(0, 0, 8, 256); g.fillRect(248, 0, 8, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}

export async function createGame(ctx) {
  const { stage, player, toast, sound, $, input } = ctx;
  const models = await loadModels(['coin', 'hurdle', 'bar', 'van', 'house0', 'house1', 'house2', 'house3']);
  const { scene, camera } = stage;
  input.buildOnly = true; // no joystick here
  $('title').textContent = 'Street Dash';
  scene.fog.near = 50; scene.fog.far = 140;

  // ---- road and sidewalks (recycled tiles)
  const roadTex = roadTexture(); roadTex.repeat.set(1, SEG / 6.3);
  const roadMat = new THREE.MeshLambertMaterial({ map: roadTex }), walkMat = new THREE.MeshLambertMaterial({ color: 0xf1e6d2 }), grassMat = new THREE.MeshLambertMaterial({ color: 0x8fd36a });
  const tiles = [];
  for (let i = 0; i < Math.ceil(AHEAD / SEG) + 2; i++) {
    const g = new THREE.Group();
    const road = new THREE.Mesh(new THREE.PlaneGeometry(6.6, SEG), roadMat); road.rotation.x = -Math.PI / 2; g.add(road);
    for (const s of [-1, 1]) {
      const walk = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.25, SEG), walkMat); walk.position.set(s * 4.5, 0.12, 0); g.add(walk);
      const grass = new THREE.Mesh(new THREE.PlaneGeometry(30, SEG), grassMat); grass.rotation.x = -Math.PI / 2; grass.position.set(s * 20.7, 0.01, 0); g.add(grass);
    }
    scene.add(g); tiles.push(g);
  }
  // houses along both sides
  const houseKinds = ['house0', 'house1', 'house2', 'house3'], houses = [];
  for (let i = 0; i < 24; i++) {
    const side = i % 2 ? 1 : -1, h = models[houseKinds[(i * 7 + (i >> 1)) % 4]].clone(true);
    h.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2; h.userData.side = side; scene.add(h); houses.push(h);
  }
  // little trees between houses (simple shapes, cheap)
  const trunkG = new THREE.CylinderGeometry(0.15, 0.2, 1.2, 8), topG = new THREE.SphereGeometry(0.9, 12, 8);
  const trunkM = new THREE.MeshLambertMaterial({ color: 0x8a5a3c }), topM = new THREE.MeshLambertMaterial({ color: 0x5fbf5a });
  const trees = [];
  for (let i = 0; i < 20; i++) { const t = new THREE.Group(); const a = new THREE.Mesh(trunkG, trunkM); a.position.y = 0.6; const b = new THREE.Mesh(topG, topM); b.position.y = 1.7; t.add(a, b); t.userData.side = i % 2 ? 1 : -1; scene.add(t); trees.push(t); }

  // ---- state
  let z = 0, speed = START_SPEED, lane = 1, x = 0, y = 0, vy = 0, slideT = 0, hearts = 3, hurtT = 0, coins = 0, running = false, nextRow = 30, runTime = 0;
  let best = +localStorage.getItem(BEST_KEY) || 0, bank = +localStorage.getItem(COINS_KEY) || 0;
  const things = []; // obstacles and coins
  player.root.rotation.y = 0; player.yaw = 0; player.shadow.visible = true;

  const stats = $('stats');
  function drawStats() { stats.innerHTML = `<div class="pill" aria-label="${hearts} hearts">${'❤️'.repeat(hearts)}${'🤍'.repeat(3 - hearts)}</div><div class="pill" aria-label="${coins} coins">🪙 ${coins}</div><div class="pill" aria-label="${Math.floor(z)} meters">🏃 ${Math.floor(z)} m</div>`; }

  function place(kind, laneI, zz, yy = 0) {
    const m = models[kind].clone(true); m.position.set(LANES[laneI], yy, zz);
    if (kind === 'van') m.rotation.y = Math.PI; // vans face the runner
    scene.add(m); things.push({ kind, lane: laneI, z: zz, y: yy, m });
  }
  // a row of obstacles that always leaves a way through
  function makeRow(zz) {
    const level = Math.min(3, Math.floor(runTime / 25));
    const kinds = ['hurdle', 'bar', 'van'];
    const open = Math.floor(Math.random() * 3); // this lane always has no van
    const count = level === 0 ? 1 : Math.random() < 0.3 + level * 0.15 ? 2 : 1;
    const used = new Set();
    for (let k = 0; k < count; k++) {
      let l = Math.floor(Math.random() * 3); if (used.has(l)) continue; used.add(l);
      let kind = kinds[Math.floor(Math.random() * (level === 0 ? 2 : 3))];
      if (l === open && kind === 'van') kind = 'hurdle';
      place(kind, l, zz + (kind === 'van' ? 1.5 : 0));
    }
    // coins: a line in a free lane, or an arc over a hurdle
    const free = [0, 1, 2].filter(l => !used.has(l));
    const cl = free.length ? free[Math.floor(Math.random() * free.length)] : open;
    for (let i = 0; i < 5; i++) place('coin', cl, zz - 8 + i * 2.2, 0.9);
  }
  function clearThings() { for (const t of things) scene.remove(t.m); things.length = 0; }

  function laneTo(d) { if (!running) return; const n = Math.max(0, Math.min(2, lane + d)); if (n !== lane) { lane = n; sound.play('swoosh'); } }
  function jump() { if (!running) return; if (y <= 0.001) { vy = 9.5; slideT = 0; sound.play('jump'); } }
  function slide() { if (!running) return; slideT = 0.75; if (y > 0) vy = -14; sound.play('swoosh'); }
  addEventListener('keydown', e => {
    if (!running) return;
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') laneTo(-1);
    else if (k === 'arrowright' || k === 'd') laneTo(1);
    else if (k === 'arrowup' || k === 'w' || k === ' ') jump();
    else if (k === 'arrowdown' || k === 's') slide();
  });
  // swipes and taps on the screen
  const el = stage.renderer.domElement; let sw = null;
  el.addEventListener('pointerdown', e => { sw = { x: e.clientX, y: e.clientY, t: performance.now(), done: false }; });
  el.addEventListener('pointermove', e => {
    if (!sw || sw.done) return; const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
    if (Math.hypot(dx, dy) > 34) { sw.done = true; if (Math.abs(dx) > Math.abs(dy)) laneTo(dx < 0 ? -1 : 1); else if (dy < 0) jump(); else slide(); }
  });
  el.addEventListener('pointerup', e => {
    if (!sw || sw.done) { sw = null; return; } sw = null;
    const r = el.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width;
    if (fx < 0.33) laneTo(-1); else if (fx > 0.67) laneTo(1); else jump();
  });

  function reset() {
    clearThings(); z = 0; speed = START_SPEED; lane = 1; x = 0; y = 0; vy = 0; slideT = 0; hearts = 3; hurtT = 0; coins = 0; nextRow = 30; runTime = 0;
    for (let k = 0; k < 6; k++) { makeRow(nextRow); nextRow += 22; }
    drawStats();
  }
  function hit(t) {
    if (hurtT > 0) return;
    hearts--; hurtT = 1.6; sound.play('oof'); poof(scene, t.m.position.clone().add(new THREE.Vector3(0, 0.8, 0)), 0xffffff, 10);
    scene.remove(t.m); things.splice(things.indexOf(t), 1); speed = Math.max(START_SPEED, speed - 2);
    drawStats();
    if (hearts <= 0) gameOver(); else toast(hearts === 1 ? 'Oops! Last heart!' : 'Oops! Watch out!', 1000);
  }
  function gameOver() {
    running = false; ctx.paused = true; sound.play('fall');
    const dist = Math.floor(z), score = dist + coins * 10, isBest = score > best;
    if (isBest) { best = score; localStorage.setItem(BEST_KEY, best); }
    bank += coins; localStorage.setItem(COINS_KEY, bank);
    const p = $('panel'); p.hidden = false;
    p.innerHTML = `<div class="card"><h1>${isBest ? 'New best run! 🎉' : 'Nice run!'}</h1>
      <p>🏃 ${dist} m · 🪙 ${coins} coins · ⭐ ${score} points${isBest ? '' : ` · Best: ${best}`}</p>
      <p class="sub">You have ${bank} coins saved up.</p>
      <div class="row"><button class="big" data-go type="button">Run again</button></div></div>`;
    p.querySelector('[data-go]').onclick = start;
  }
  function start() {
    $('panel').hidden = true; reset(); running = true; ctx.paused = false; sound.play('check');
    toast(input.touch ? 'Swipe, or tap left, right or middle!' : '← → to switch lanes · Space to jump · ↓ to slide', 2600);
  }
  function menu() {
    ctx.paused = true; const p = $('panel'); p.hidden = false;
    p.innerHTML = `<div class="card"><h1>Street Dash</h1><p class="sub">Run down the street, dodge the hurdles, bars and vans, and grab the coins.</p>
      <div class="howto">${input.touch
        ? '<div><b>⬅️ ➡️</b>Swipe or tap the sides to switch lanes</div><div><b>⬆️</b>Swipe up or tap the middle to jump</div><div><b>⬇️</b>Swipe down to slide</div>'
        : '<div><b>← →</b>Switch lanes</div><div><b>Space</b>Jump</div><div><b>↓</b>Slide</div>'}</div>
      <p class="pick">Best: ${best} points · ${bank} coins saved</p>
      <div class="row"><button class="big" data-go type="button">Run!</button></div></div>`;
    p.querySelector('[data-go]').onclick = start;
  }
  reset(); menu();

  const look = new THREE.Vector3();
  return {
    ownCamera: true, world: null,
    get state() { return { z, lane, y, hearts, coins, running, speed, things: things.length }; },
    act: { left: () => laneTo(-1), right: () => laneTo(1), jump, slide, start },
    update(dt) {
      if (running) {
        runTime += dt; speed = Math.min(MAX_SPEED, START_SPEED + runTime * 0.12);
        z += speed * dt;
        x += (LANES[lane] - x) * Math.min(1, dt * 14);
        vy -= 28 * dt; y = Math.max(0, y + vy * dt); if (y === 0) vy = 0;
        slideT = Math.max(0, slideT - dt); hurtT = Math.max(0, hurtT - dt);
        // spawn ahead, drop behind
        while (nextRow < z + AHEAD) { makeRow(nextRow); nextRow += Math.max(13, 24 - runTime * 0.12); }
        for (const t of [...things]) {
          if (t.z < z - 8) { scene.remove(t.m); things.splice(things.indexOf(t), 1); continue; }
          if (t.kind === 'coin') {
            t.m.rotation.y += dt * 4;
            if (Math.abs(LANES[t.lane] - x) < 0.9 && Math.abs(t.z - z) < 0.8 && Math.abs(t.y - (y + 0.7)) < 1.1) {
              coins++; sound.play('coin'); scene.remove(t.m); things.splice(things.indexOf(t), 1); drawStats();
            }
            continue;
          }
          const sameLane = Math.abs(LANES[t.lane] - x) < 1.1;
          if (!sameLane) continue;
          if (t.kind === 'hurdle' && Math.abs(t.z - z) < 0.45 && y < 0.7) hit(t);
          else if (t.kind === 'bar' && Math.abs(t.z - z) < 0.45 && slideT <= 0) hit(t);
          else if (t.kind === 'van' && Math.abs(t.z - z) < 2.1) hit(t);
        }
        if (Math.floor(z) % 5 === 0) drawStats();
      }
      // scenery follows the runner
      for (let i = 0; i < tiles.length; i++) { const base = Math.floor((z - 10) / SEG) * SEG; tiles[i].position.z = base + i * SEG + SEG / 2; }
      for (let i = 0; i < houses.length; i++) { const h = houses[i], k = i >> 1, span = 12 * (houses.length / 2), hz = Math.floor((z - 15 - k * 12) / span + 1) * span + k * 12; h.position.set(h.userData.side * 11, 0, hz); }
      for (let i = 0; i < trees.length; i++) { const t = trees[i], k = i >> 1, span = 12 * (trees.length / 2), tz = Math.floor((z - 9 - k * 12) / span + 1) * span + k * 12 + 6; t.position.set(t.userData.side * 6.4, 0, tz); }
      // the runner
      player.pos.set(x, y, z); player.vel.set(0, vy, running ? speed * 0.6 : 0); player.onGround = y <= 0.001;
      player.animate(dt);
      const sl = slideT > 0 ? 1 : 0;
      player.model.rotation.x += ((sl ? -1.15 : 0) - player.model.rotation.x) * Math.min(1, dt * 18);
      player.model.position.y = sl ? 0.35 : 0;
      player.model.visible = hurtT <= 0 || Math.floor(hurtT * 10) % 2 === 0;
      player.shadow.position.set(x, 0.02, z); player.shadow.scale.setScalar(1 / (1 + y * 0.4));
      // camera behind and above
      camera.position.set(x * 0.6, 3.6 + y * 0.3, z - 6.2); look.set(x * 0.8, 1.2, z + 7); camera.lookAt(look);
    },
  };
}
